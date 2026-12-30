import { chromium } from 'playwright'
import { join, resolve } from 'node:path'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { once } from 'node:events'
import { createServer } from 'node:net'
import assert from 'node:assert/strict'
import { consoleServer } from '../app/controller.ts'
import { fixture, idea } from '../engine/fixture.ts'
import { command } from '../engine/worker.ts'
import { project } from '../engine/flow.ts'
const out = resolve('test-results/dashboard')
mkdirSync(out, { recursive: true })
const root = mkdtempSync(join(out, 'run-'))
const dir = join(root, 'projects', 'studio')
const state = () => project(dir).state
const server = consoleServer(root).listen(0, '127.0.0.1')
await once(server, 'listening')
const address = server.address()
assert.ok(address && typeof address === 'object')
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 920 } })
const errors: string[] = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('dialog', (d) => d.accept())
page.setDefaultTimeout(20000)
const at = (s: string) => page.locator(s)
const click = async (s: string) => {
  await at(s).click()
}
const idle = async () => {
  await at('[data-running="false"]').waitFor({ timeout: 900000 })
  assert.equal(await at('[data-running]').getAttribute('data-error'), '')
}
async function submit(s: string) {
  const sent = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().includes('/api/ai/'),
  )
  await click(s)
  const response = await sent
  assert.ok(response.ok(), await response.text())
  const version = (await response.json()).version
  await page.waitForFunction(
    (v) => document.querySelector('[data-version]')?.getAttribute('data-version') === v,
    version,
  )
  await idle()
}
async function until(stage: string) {
  for (let i = 0; i < 15; i++) {
    await idle()
    if (state().stage === stage) return
    for (const key of state().waiting ?? []) {
      const role = key.split('-')[0]
      if (role === 'visual') {
        assert.equal(state().release, null)
        assert.ok(state().visualProof?.captures.length)
        await at('#aiCapture').selectOption({ index: 1 })
        await page.waitForFunction(
          () => document.querySelector<HTMLImageElement>('#aiProjects img')?.naturalWidth,
        )
      }
      await click('[data-task="' + key + '"]')
      const answer = await fixture(role, state())
      await at('#aiHandoff textarea[name=answer]').fill(JSON.stringify(answer))
      await submit('#aiHandoff button')
    }
    console.log('Dashboard run', state().stage, state().round, state().attempt)
    await submit('#aiRun')
  }
  throw Error('Did not reach ' + stage)
}
const containers = new Set<string>()
try {
  await page.goto('http://127.0.0.1:' + address.port + '/#projects')
  await at('#aiCreate input').fill('studio')
  await at('#aiCreate textarea').fill(idea)
  await click('#aiCreate button')
  await at('#aiRun').waitFor()
  await until('questions')
  for (const answer of ['Reject duplicate bookings', 'Keep confirmations visible']) {
    await at('#aiAnswer textarea').fill(answer)
    await submit('#aiAnswer button')
    await until('review')
    await at('#aiScope summary').click()
    await page.screenshot({ path: join(root, 'review-' + state().round + '.png') })
  }
  await at('#aiApprove input').fill('Synthetic owner')
  await submit('#aiApprove button')
  await page.reload()
  await until('ready')
  assert.equal(state().attempt, 1)
  assert.equal(state().release?.browser.length, 18)
  assert.match(state().visualHistory?.at(-1)?.visual.comparison ?? '', /Scripted example only/)
  await at('#aiCapture').selectOption({ index: 1 })
  await page.waitForFunction(
    () => document.querySelector<HTMLImageElement>('#aiProjects img')?.naturalWidth,
  )
  await page.screenshot({ path: join(root, 'release.png'), fullPage: true })
  await submit('#aiExport')
  assert.ok(existsSync(join(await at('#aiExported').innerText(), 'package-lock.json')))
  const listener = createServer().listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const loc = listener.address()
  assert.ok(loc && typeof loc === 'object')
  await new Promise<void>((r) => listener.close(() => r()))
  const origin = 'http://127.0.0.1:' + loc.port
  const reservations = async () => (await fetch(origin + '/api/reservations')).json()
  let slot = ''
  for (let i = 0; i < 2; i++) {
    await at('#aiDeploy input').fill(String(loc.port))
    await submit('#aiDeploy button')
    const current = state().releases.at(-1)
    assert.ok(current?.running)
    containers.add(current.container)
    assert.ok((await fetch(origin + '/health')).ok)
    assert.deepEqual(await reservations(), [])
    if (i === 0) {
      slot = (await (await fetch(origin + '/api/slots')).json())[0].slot
      const result = await fetch(origin + '/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot }),
      })
      assert.equal(result.status, 201)
    }
  }
  await at('#aiRollback input[name=operator]').fill('rehearsal')
  await at('#aiRollback input[name=reason]').fill('Recovery drill')
  await submit('#aiRollback button')
  assert.equal(state().releases.length, 1)
  assert.deepEqual(await reservations(), [{ slot, state: 'booked' }])
  assert.match(readFileSync(join(dir, 'events.jsonl'), 'utf8'), /Recovery drill/)
  await submit('#aiStop')
  assert.equal(state().releases[0].running, false)
  assert.deepEqual(errors, [])
  writeFileSync(
    join(out, 'latest.json'),
    JSON.stringify({
      root,
      rounds: state().round,
      repairs: state().attempt,
      release: state().release?.image,
      rollback: true,
      restoredReservation: true,
    }),
  )
  console.log('Unified dashboard passed', root)
} catch (e) {
  await page.screenshot({ path: join(root, 'failure.png') })
  console.error(
    'Dashboard failed',
    root,
    errors,
    await at('#aiProjects')
      .innerText()
      .catch(() => '')
      .then((s) => s.slice(0, 360)),
  )
  throw e
} finally {
  for (const id of containers) await command('docker', ['rm', '-fv', id])
  await browser.close()
  server.close()
}
