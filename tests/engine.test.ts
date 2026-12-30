import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { archive, verifyCaptures } from '../engine/visual.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { project } from '../engine/flow.ts'
import { fixture, idea } from '../engine/fixture.ts'
import { check, digest } from '../engine/protocol.ts'
import { adapter, decode } from '../engine/worker.ts'
import { assemble, materialize, quality } from '../engine/delivery.ts'
function setup(
  t: import('node:test').TestContext,
  overrides: NonNullable<Parameters<typeof project>[1]> = {},
) {
  const root = mkdtempSync('./test-')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const options: NonNullable<Parameters<typeof project>[1]> = {
    execute: fixture,
    inspect: async (p) => p,
    build: async (_dir, files, scope) => {
      assemble(files, scope)
      return { image: 'verified' }
    },
    ...overrides,
  }
  const open = () => project(root, options)
  const flow = open()
  flow.start(idea, 'fixture')
  return { flow, root, open }
}
async function plan(flow: ReturnType<typeof project>) {
  await flow.run()
  assert.equal(flow.state.stage, 'questions')
  flow.answer('Decline duplicate claims')
  await flow.run()
  assert.equal(flow.state.stage, 'review')
  return digest(flow.state.scope).slice(0, 12)
}
test('owner gate, repair, resume, re-review and release evidence', async (t) => {
  const { flow, open } = setup(t)
  const code = await plan(flow)
  await assert.rejects(flow.run(), /approved/)
  assert.throws(() => flow.approve('stale', 'Ada'), /stale/)
  flow.approve(code, 'Ada')
  const resumed = open()
  await resumed.run()
  assert.equal(resumed.state.attempt, 1)
  assert.equal(resumed.state.release?.image, 'verified')
  resumed.answer('Change policy')
  assert.equal(resumed.state.approval, null)
  assert.equal(resumed.state.release, null)
})
test('generated projects enforce code quality and ship contribution guidance', async (t) => {
  const { flow, root } = setup(t)
  flow.approve(await plan(flow), 'Ada')
  await flow.run()
  const { files, scope } = flow.state
  assert.ok(files && scope)
  for (const path of ['README.md', 'ops/RUNBOOK.md'])
    assert.throws(() => assemble({ ...files, [path]: '  ' }, scope), /Missing documentation/)
  const source: Record<string, string | Buffer> = assemble(files, scope)
  assert.match(String(source['.github/workflows/verify.yml']), /lint --error-on-warnings/)
  assert.match(String(source['.github/pull_request_template.md']), /Verification/)
  assert.ok(source['.github/ISSUE_TEMPLATE/bug.md'])
  assert.ok(source['.github/ISSUE_TEMPLATE/change.md'])
  assert.ok(source['CONTRIBUTING.md'])
  const dir = join(root, 'candidate')
  materialize(dir, { ...source, 'package-lock.json': '{}' })
  await quality(dir)
  const file = join(dir, 'server/bad.js')
  writeFileSync(file, 'export const value=1')
  await assert.rejects(quality(dir), /format/i)
  writeFileSync(file, 'debugger\n')
  await assert.rejects(quality(dir), /noDebugger/)
})
test('only executed passing tests satisfy approved criteria', (t) => {
  const { root } = setup(t)
  mkdirSync(join(root, 'tests'))
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ type: 'module', scripts: { test: 'node --test tests/test.ts' } }),
  )
  writeFileSync(join(root, 'loom-criteria.txt'), 'AC-1\nAC-2\n')
  writeFileSync(join(root, 'tests/unused.ts'), "import test from 'node:test';test('AC-2',()=>{})")
  const execute = (extra: string) => {
    writeFileSync(
      join(root, 'tests/test.ts'),
      "import test from 'node:test';test('AC-1',()=>{});" + extra,
    )
    const env = { ...process.env }
    delete env.NODE_TEST_CONTEXT
    return spawnSync(process.execPath, [resolve('engine/blueprint/run.ts')], {
      cwd: root,
      encoding: 'utf8',
      env,
    })
  }
  assert.match(execute('// AC-2').stderr, /Uncovered criteria AC-2/)
  assert.notEqual(execute("test.skip('AC-2',()=>{})").status, 0)
  assert.notEqual(execute("test('AC-2',()=>{throw Error('broken')})").status, 0)
  const ok = execute("test('AC-2',()=>{})")
  assert.equal(ok.status, 0, ok.stderr)
})
test('Docker connection failure pauses without consuming another repair', async (t) => {
  let offline = true
  const { flow, open } = setup(t, {
    build: async () => {
      if (offline) throw Error('failed to connect to the docker API at npipe:////./pipe/kiri')
      return { image: 'verified' }
    },
  })
  flow.approve(await plan(flow), 'Ada')
  await assert.rejects(flow.run(), /docker API/)
  assert.equal(flow.state.attempt, 1)
  assert.equal(flow.state.failure, null)
  offline = false
  const resumed = open()
  await resumed.run()
  assert.equal(resumed.state.stage, 'ready')
  assert.equal(resumed.state.attempt, 1)
})
test('tampered scope stops workers', async (t) => {
  const { flow, root } = setup(t)
  flow.approve(await plan(flow), 'Ada')
  writeFileSync(join(root, 'scope.json'), '{}')
  await assert.rejects(flow.run(), /Scope changed/)
})
test('concurrent roles checkpoint successful work when another fails', async (t) => {
  const calls: string[] = []
  const { flow, open } = setup(t, {
    execute: async (role, input) => {
      calls.push(role)
      if (role === 'research' && calls.length === 3) throw Error('disconnected')
      return fixture(role, input)
    },
  })
  await assert.rejects(flow.run(), /disconnected/)
  await open().run()
  assert.deepEqual(calls, ['product', 'experience', 'research', 'research'])
})
test('bounded recovery stops repeated build failures', async (t) => {
  const { flow } = setup(t, {
    build: async () => {
      throw Error('test failed')
    },
  })
  flow.approve(await plan(flow), 'Ada')
  await flow.run()
  assert.equal(flow.state.stage, 'blocked')
  assert.equal(flow.state.attempt, 2)
})
test('output checks prevent traversal, scope violations, false passes and undeclared fields', () => {
  for (const path of [
    'web/../.env',
    '/web/app',
    'server/app.ts',
    'web/.git/config',
    'web/node_modules/x',
    'web/biome.json',
    'web/a\\b',
  ])
    assert.throws(() => check('web', { summary: 'ok', files: [{ path, content: 'raw' }] }))
  assert.throws(() => check('quality', { verdict: 'pass', evidence: 'none', issues: ['bad'] }))
  assert.throws(() => check('product', { report: 'ok', questions: [], extra: 'no' }))
})
for (const [provider, bin, body] of [
  ['codex', 'codex', (x: unknown) => x],
  ['claude', 'claude', (x: unknown) => ({ structured_output: x, is_error: false })],
  ['antigravity', 'agy', (x: unknown) => ({ status: 'SUCCESS', response: JSON.stringify(x) })],
  ['opencode', 'opencode', (x: unknown) => x],
] as const)
  test(provider + ' adapter builds a command and parses a sample response', () => {
    const value = {
      report: 'ok',
      questions: [],
      locale: {
        calendar: 'Gregorian',
        timezone: 'UTC',
        digits: 'Latin',
        pricing: 'none',
        contacts: 'none',
        visibility: 'private',
      },
    }
    const [name, args] = adapter(provider, 'product', 'example-model')
    assert.equal(name, bin)
    assert.ok(args.includes('example-model'))
    assert.deepEqual(check('product', decode(provider, JSON.stringify(body(value)))), value)
  })
test('editor handoff accepts structured answers and resumes without installed AI tools', async (t) => {
  const { root } = setup(t)
  const dir = join(root, 'manual')
  const flow = project(dir, { inspect: async (p) => p })
  flow.start(idea, 'handoff')
  await assert.rejects(flow.run(), /answer.json/)
  const jobs = join(dir, 'jobs')
  for (const job of readdirSync(jobs)) {
    const role = job.split('-')[0]
    assert.match(readFileSync(join(jobs, job, 'task.md'), 'utf8'), /schema/)
    writeFileSync(
      join(jobs, job, 'answer.json'),
      JSON.stringify(await fixture(role, { answers: [] })),
    )
  }
  await flow.run()
  assert.equal(flow.state.stage, 'questions')
})
test('AC-26 three structurally distinct concepts and bilingual sketches precede approval', async (t) => {
  const { root, flow } = setup(t)
  await plan(flow)
  assert.ok(flow.state.scope)
  const experience = flow.state.scope.experience
  const sheet = readFileSync(join(root, 'concepts.txt'), 'utf8')
  for (const concept of experience.concepts) {
    assert.ok(
      sheet.includes(concept.mobile) &&
        sheet.includes(concept.desktop) &&
        sheet.includes(concept.fa),
    )
  }
  assert.throws(() => check('experience', { ...experience, concepts: [] }), /three/)
  assert.throws(
    () =>
      check('experience', {
        ...experience,
        concepts: experience.concepts.map((c, i) => ({
          ...c,
          navigation: ['Red tabs', 'Blue tabs', 'Green tabs'][i],
        })),
      }),
    /Distinct/,
  )
  assert.throws(
    () =>
      check('experience', {
        ...experience,
        concepts: experience.concepts.map((c, i) =>
          i === 0 ? { ...c, mockup: '<div><script>alert(1)</script></div>' } : c,
        ),
      }),
    /Unsafe markup/,
  )
  assert.throws(() => check('visual', { comparison: 'Fine', findings: [] }), /findings/)
})
test('AC-27 visual defects enter bounded repair and cannot earn release evidence', async (t) => {
  const { root, flow } = setup(t, {
    execute: async (role, input) =>
      role === 'visual'
        ? {
            comparison: 'Tablet defect',
            findings: [
              {
                severity: 'blocking',
                location: 'fa 768',
                observation: 'Title hidden',
                fix: 'Wrap it',
              },
            ],
          }
        : fixture(role, input),
  })
  flow.approve(await plan(flow), 'Ada')
  await flow.run()
  assert.equal(flow.state.stage, 'blocked')
  assert.equal(flow.state.visualHistory?.length, 2)
  assert.match(flow.state.failure?.[0] ?? '', /Title hidden/)
  assert.ok(!readdirSync(root).includes('evidence.json'))
})
test('AC-27 missing or changed captures fail closed', (t) => {
  const { root } = setup(t)
  assert.throws(() => archive(root, [], 1, 0), /Missing visual evidence/)
  const path = join(root, 'changed.png')
  writeFileSync(path, 'modified')
  assert.throws(
    () => verifyCaptures(Array.from({ length: 36 }, () => ({ path, hash: 'old' }))),
    /Changed screenshot/,
  )
})

test('lead validation allows empty value for click prepare actions but rejects empty fill', async () => {
  const sample = (await fixture('lead', {})) as {
    journeys: { prepare: { action: string; selector: string; value: string }[] }[]
  }
  const withEmptyClick = structuredClone(sample)
  withEmptyClick.journeys[0].prepare = [{ action: 'click', selector: '#pick', value: '' }]
  check('lead', withEmptyClick)
  const withEmptyFill = structuredClone(sample)
  withEmptyFill.journeys[0].prepare = [{ action: 'fill', selector: '#name', value: '' }]
  assert.throws(() => check('lead', withEmptyFill), /Missing or invalid string/)
})
