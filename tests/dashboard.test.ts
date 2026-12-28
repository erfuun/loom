import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, existsSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { dashboard } from '../engine/dashboard.ts'
import { acquire } from '../engine/actions.ts'
import { fixture } from '../engine/fixture.ts'
import { project } from '../engine/flow.ts'
import { setTimeout as delay } from 'node:timers/promises'
import { spawnSync } from 'node:child_process'

function workspace(t: TestContext) {
  const base = mkdtempSync(join(tmpdir(), 'dashboard-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const ui = dashboard(base, () => [{ id: '0-42' }], { inspect: async () => [], execute: fixture })
  return { base, ui }
}
async function settled(ui: ReturnType<typeof dashboard>, id: string) {
  for (let i = 0; i < 100; i++) {
    const p = ui.detail(id)
    if (!p.running) return p
    await delay(10)
  }
  throw Error('Dashboard did not settle')
}
test('AC-45 AC-47 isolate handoffs, links and CLI locks', async (t) => {
  const { base, ui } = workspace(t)
  const form = { idea: 'Test', provider: 'handoff' }
  assert.throws(() => ui.create('../escape', form), /INVALID_ID/)
  assert.throws(() => ui.create('workspace', form))
  assert.throws(() => ui.create('example', { ...form, provider: 'fixture' }))
  const a = ui.create('alpha', form)
  const b = ui.create('beta', form)
  assert.throws(() => ui.act('beta', 'run', a), /STALE/)
  assert.throws(() => ui.act('alpha', 'link', { ...a, issue: '99-9' }), /UNKNOWN_ISSUE/)
  const linked = ui.act('alpha', 'link', { ...a, issue: '0-42' })
  assert.equal(linked.issue, '0-42')
  assert.throws(() => ui.act('alpha', 'run', a), /STALE/)
  const unlock = acquire(join(base, 'alpha'))
  assert.throws(() => ui.act('alpha', 'run', linked), /BUSY/)
  unlock()
  ui.act('alpha', 'run', linked)
  assert.throws(() => acquire(join(base, 'alpha')), /busy/)
  assert.throws(() => ui.act('alpha', 'run', linked), /BUSY/)
  const result = await settled(ui, 'alpha')
  assert.equal(result.waiting.length, 3)
  const key = result.waiting[0]
  assert.match(ui.task('alpha', key), /JSON/)
  assert.throws(() => ui.task('beta', key), /NOT_FOUND/)
  assert.throws(() => ui.task('alpha', '../state.json'))
  assert.throws(() => ui.image('alpha', '../state.json'))
  assert.throws(
    () => ui.act('alpha', 'handoff', { ...result, key, answer: '{}' }),
    /INVALID_ANSWER/,
  )
  assert.equal(ui.detail('beta').version, b.version)
  assert.throws(() => ui.act('beta', 'deploy', b), /CONFIRM_REQUIRED/)
  symlinkSync(join(base, 'alpha'), join(base, 'alias'), 'junction')
  assert.throws(() => ui.detail('alias'), /INVALID_PATH/)
})
test('AC-46 require fresh provider consent and exact approval, invalidate revisions', async (t) => {
  const { ui } = workspace(t)
  const initial = ui.create('local', { provider: 'codex', idea: 'Synthetic project' })
  assert.throws(() => ui.act('local', 'run', initial), /PROVIDER_CONSENT/)
  assert.equal(ui.detail('local').calls, 0)
  ui.act('local', 'run', { ...initial, consent: initial.version })
  const questions = await settled(ui, 'local')
  assert.equal(questions.stage, 'questions')
  const revision = ui.act('local', 'answer', { ...questions, answer: 'No duplicates' })
  assert.throws(
    () => ui.act('local', 'run', { ...revision, consent: initial.version }),
    /PROVIDER_CONSENT/,
  )
  ui.act('local', 'run', { ...revision, consent: revision.version })
  const review = await settled(ui, 'local')
  assert.equal(review.stage, 'review')
  assert.throws(
    () => ui.act('local', 'approve', { ...review, review: 'wrong', owner: 'test' }),
    /STALE/,
  )
  const approved = ui.act('local', 'approve', { ...review, owner: 'test' })
  assert.equal(approved.stage, 'approved')
  const changed = ui.act('local', 'answer', { ...approved, answer: 'Revise' })
  assert.equal(changed.approval, null)
  assert.throws(() => ui.act('local', 'approve', { ...review, owner: 'test' }), /STALE/)
})
test('AC-47 restart after interrupted run preserves project and allows resume', async (t) => {
  const { base, ui } = workspace(t)
  const p = ui.create('restart', { idea: 'Test', provider: 'handoff' })
  const child = spawnSync(process.execPath, [
    '--input-type=module',
    '-e',
    `import {dashboard} from './engine/dashboard.ts';const d=dashboard(process.argv[1],()=>[]);d.act('restart','run',d.detail('restart'));process.exit(0)`,
    base,
  ])
  assert.equal(child.status, 0, String(child.stderr))
  assert.equal(ui.detail('restart').error, 'INTERRUPTED')
  assert.throws(() => ui.act('restart', 'run', p), /STALE/)
  ui.act('restart', 'run', ui.detail('restart'))
  assert.equal((await settled(ui, 'restart')).waiting.length, 3)
  assert.equal(existsSync(join(base, 'restart', 'lock')), false)
})
test('AC-48 recorded examples cannot run workers or supply issue gates', (t) => {
  const { ui, base } = workspace(t)
  const demo = project(join(base, 'example'))
  demo.start('Sample', 'fixture')
  const longReason = 'server/api.ts: ' + 'detail '.repeat(110) + 'token=redact-this'
  demo.state.failure = [longReason]
  demo.save()
  demo.event('repair-needed', { reason: [longReason, 'web/App.tsx: second issue'] })
  const p = ui.detail('example')
  assert.doesNotMatch(JSON.stringify(p), /redact-this/)
  assert.ok((p.failure?.[0]?.length ?? 0) > 500)
  assert.match(p.failure?.[0] ?? '', /\[redacted\]$/)
  const repairEvent = p.events.find((e) => e.type === 'repair-needed')
  assert.equal(repairEvent?.detail, '')
  assert.equal(repairEvent?.items?.length, 2)
  assert.ok((repairEvent?.items?.[0]?.length ?? 0) > 500)
  assert.match(repairEvent?.items?.[0] ?? '', /\[redacted\]$/)
  assert.throws(() => ui.act('example', 'run', p), /INVALID_STAGE/)
  assert.throws(() => ui.act('example', 'approve', p), /EXAMPLE/)
  assert.throws(() => ui.act('example', 'export', { ...p, confirm: p.version }), /INVALID_STAGE/)
})

test('stale dashboard error clears once CLI advances project stage or calls', async (t) => {
  const { ui, base } = workspace(t)
  const dir = join(base, 'cli-advance')
  const created = ui.create('cli-advance', { idea: 'Test', provider: 'codex' })
  const failing = dashboard(base, () => [], {
    execute: async () => {
      throw Error('BOOM')
    },
  })
  failing.act('cli-advance', 'run', { ...created, consent: created.version })
  const failed = await settled(failing, 'cli-advance')
  assert.equal(failed.error, 'RUN_FAILED')
  const flow = project(dir)
  flow.answer('Proceed with updated scope')
  assert.equal(ui.detail('cli-advance').error, '')
})

test('dashboard surfaces quality/audit reviews and partial captures even when blocked', (t) => {
  const { ui, base } = workspace(t)
  const dir = join(base, 'blocked-proof')
  const flow = project(dir)
  flow.start('Proof', 'codex')
  flow.state.stage = 'blocked'
  flow.state.reviews = {
    quality: { verdict: 'pass', evidence: 'Checked all files token=secret-value', issues: [] },
    audit: { verdict: 'fail', evidence: 'Found issue', issues: ['Fix header'] },
  }
  flow.save()
  const pngName = 'chromium-fa-375-AC-1-finish.png'
  writeFileSync(join(dir, pngName), Buffer.from('PNG'))
  const detail = ui.detail('blocked-proof')
  assert.equal(detail.reviews?.quality.verdict, 'pass')
  assert.doesNotMatch(detail.reviews?.quality.evidence ?? '', /secret-value/)
  assert.equal(detail.reviews?.audit.issues[0], 'Fix header')
  assert.deepEqual(detail.captures, [pngName])
  assert.equal(ui.image('blocked-proof', pngName).toString(), 'PNG')
  assert.throws(() => ui.image('blocked-proof', '../state.json'), /NOT_FOUND/)
  flow.answer('Reconsider layout')
  const revised = ui.detail('blocked-proof')
  assert.equal(revised.reviews, undefined)
  assert.deepEqual(revised.captures, [])
  assert.throws(() => ui.image('blocked-proof', pngName), /NOT_FOUND/)
  assert.equal(revised.routes.find((r) => r.role === 'visual')?.provider, 'handoff')
})
