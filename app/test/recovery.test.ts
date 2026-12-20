import { Workspace } from '../workspace.ts'
import { consoleServer } from '../server.ts'
import { tracker } from '../reference/server.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
const dir = (t: import('node:test').TestContext) => {
  const root = mkdtempSync(join(tmpdir(), 'loom-tests-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}
const scope = {
  outcome: 'Personal views',
  criteria: 'Permission denied',
  rollback: 'Prior release',
  exclusions: 'Public data',
  docs: 'README',
}
test('AC-2 AC-12 AC-18 failed validation, stale writes, replay, interrupted work and log expiry', async (t) => {
  const root = dir(t)
  const w = new Workspace(root)
  const id = '0-42'
  assert.equal((await w.submit(id, 1, 'scope', {}, 'missing1'))?.status, 'error')
  const op = await w.submit(id, 1, 'scope', scope, 'scope-0001')
  assert.deepEqual(await w.submit(id, 1, 'scope', scope, 'scope-0001'), op)
  await assert.rejects(w.submit(id, 1, 'scope', {}, 'scope-0001'), /KEY_CONFLICT/)
  await assert.rejects(w.submit(id, 1, 'scope', scope, 'other-001'), /STALE_VERSION/)
  await assert.rejects(w.submit(id, 2, 'publish', {}, 'write-001'), /CONFIRM_REQUIRED/)
  w.store.record(id, 'fixture', 'check', {}, 'redacted')
  w.db.exec(
    "UPDATE logs SET at=1;INSERT INTO ops VALUES('interrupt','hash','0-42','working',NULL,1)",
  )
  w.store.close()
  const restored = new Workspace(root)
  restored.store.purge()
  assert.equal(restored.store.events(id)[0].body, null)
  assert.equal(restored.job('interrupt')?.status, 'interrupted')
  assert.equal(restored.get(id).version, 2)
  restored.store.close()
})
test('AC-19 cross-origin commands fail before changing data', async (t) => {
  const s = consoleServer(dir(t)).listen(0, '127.0.0.1')
  await once(s, 'listening')
  const origin = 'http://127.0.0.1:' + (s.address() as import('node:net').AddressInfo).port
  try {
    const r = await fetch(origin + '/api/changes/0-42/start', {
      method: 'POST',
      headers: { origin: 'https://example.com' },
    })
    assert.equal(r.status, 403)
    assert.equal((await fetch(origin + '/api/changes')).status, 401)
  } finally {
    await new Promise((resolve) => s.close(resolve))
  }
})
test('AC-17 first filtered page of 1000 persisted records', async (t) => {
  const path = join(dir(t), 'tracker.sqlite')
  const init = tracker(path).listen(0, '127.0.0.1')
  await once(init, 'listening')
  await new Promise((resolve) => init.close(resolve))
  const db = new DatabaseSync(path)
  db.exec('BEGIN')
  const add = db.prepare("INSERT INTO issues VALUES(NULL,?,'Open','High','Ada','Bug',1)")
  for (let i = 0; i < 996; i++) add.run('Team report ' + i)
  db.exec('COMMIT')
  db.close()
  const server = tracker(path).listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const origin = 'http://127.0.0.1:' + (server.address() as import('node:net').AddressInfo).port
    const { csrf } = await (await fetch(origin + '/api/token')).json()
    const r = await fetch(origin + '/api/session', {
      method: 'POST',
      headers: { origin, 'x-csrf-token': csrf },
      body: JSON.stringify({ name: 'Ada' }),
    })
    const cookie = r.headers.get('set-cookie')?.split(';')[0] ?? ''
    const times = []
    for (let i = 0; i < 51; i++) {
      const start = performance.now()
      const data = await (
        await fetch(origin + '/api/issues?q=report', { headers: { cookie } })
      ).json()
      assert.equal(data.rows.length, 100)
      assert.equal(data.counts.Open, 996)
      if (i) times.push(performance.now() - start)
    }
    const tail = await (
      await fetch(origin + '/api/issues?q=report&offset=900&status=Open', { headers: { cookie } })
    ).json()
    assert.equal(tail.rows.length, 96)
    assert.equal(tail.rows.at(-1).id, 5)
    const p95 = times.sort((a, b) => a - b)[47]
    console.log('p95 ms', p95.toFixed(2))
    assert.ok(p95 < 300)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
test('AC-30 sample requires fresh memory and excludes removed members', async (t) => {
  assert.throws(() => tracker(join(dir(t), 'workspace.db'), true), /isolated/)
  const s = tracker(':memory:', true).listen(0, '127.0.0.1')
  await once(s, 'listening')
  t.after(() => s.close())
  const origin = 'http://127.0.0.1:' + (s.address() as import('node:net').AddressInfo).port
  const { csrf } = await (await fetch(origin + '/api/token')).json()
  const headers: Record<string, string> = { origin, 'x-csrf-token': csrf }
  async function login(name: string) {
    const r = await fetch(origin + '/api/session', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name }),
    })
    return r.headers.get('set-cookie')?.split(';')[0] ?? ''
  }
  const ada = await login('Ada')
  const jo = await login('Jo')
  const page = await (await fetch(origin + '/api/issues', { headers: { cookie: ada } })).json()
  assert.equal(page.rows.length, 36)
  const first = page.rows[0]
  const detail = await (
    await fetch(origin + '/api/issues/' + first.id, { headers: { cookie: ada } })
  ).json()
  assert.ok(first.activity > 0)
  assert.equal(first.activity, detail.history.length)
  assert.equal(first.assignee, detail.assignee)
  assert.ok(page.rows.filter((x: { titleFa?: string }) => x.titleFa).length >= 30)
  const removed = await fetch(origin + '/api/members', {
    method: 'POST',
    headers: { ...headers, cookie: ada },
    body: JSON.stringify({ name: 'Jo', add: false }),
  })
  assert.equal(removed.status, 200)
  assert.equal((await fetch(origin + '/api/issues', { headers: { cookie: jo } })).status, 401)
})
