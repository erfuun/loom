import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import test from 'node:test'
import assert from 'node:assert/strict'
import { tracker } from './server.ts'
import { enabled } from './views.ts'
import { once } from 'node:events'
test('AC-14 only the owner can read saved views, concurrent edits cannot overwrite', async (t) => {
  const s = tracker(':memory:').listen(0, '127.0.0.1')
  await once(s, 'listening')
  t.after(() => s.close())
  const origin = 'http://127.0.0.1:' + (s.address() as import('node:net').AddressInfo).port
  const { csrf } = await (await fetch(origin + '/api/token')).json()
  let cookie = ''
  async function call(path: string, body?: unknown, method = body ? 'POST' : 'GET') {
    const r = await fetch(origin + '/api/' + path, {
      method,
      headers: { origin, 'x-csrf-token': csrf, cookie },
      body: JSON.stringify(body),
    })
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie')?.split(';')[0] ?? ''
    return r
  }
  assert.equal((await call('issues')).status, 401)
  await call('session', { name: 'Ada' })
  const original = 'مي‌روم كالا ۱۲٣ · API #42'
  const created = await (
    await call('issues', { title: original, assignee: 'Ada', label: 'Feature', priority: 'Low' })
  ).json()
  const results = await (await call('issues?q=' + encodeURIComponent('می روم کالا 123'))).json()
  assert.equal(results.rows[0].id, created.id)
  assert.equal(results.rows[0].title, original)
  const b = { version: 1, status: 'Done' }
  const writes = await Promise.all([call('issues/1', b, 'PATCH'), call('issues/1', b, 'PATCH')])
  assert.deepEqual(writes.map((r) => r.status).sort(), [200, 409])
  if (enabled) {
    const view = { name: 'Needs review', filter: 'In review' }
    assert.equal((await call('views', view)).status, 200)
    assert.equal((await call('views', view)).status, 409)
    assert.deepEqual(await (await call('views')).json(), [view])
    const statusView = { name: 'Only done', kind: 'status', filter: 'Done' }
    assert.equal((await call('views', statusView)).status, 200)
    assert.deepEqual(await (await call('views')).json(), [view, statusView])
    assert.equal((await call('views', { name: statusView.name }, 'DELETE')).status, 200)
    const search = { name: statusView.name, filter: 'Done' }
    assert.equal((await call('views', search)).status, 200)
    assert.deepEqual(await (await call('views')).json(), [view, search])
  }
  await call('session', { name: 'Jo' })
  assert.equal((await call('issues/1', { version: 2 }, 'PATCH')).status, 403)
  if (enabled) assert.deepEqual(await (await call('views')).json(), [])
})
test('AC-32 failed history insert rolls back and a replay after restart is idempotent', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'thread-'))
  const file = join(root, 'tracker.sqlite')
  let server: ReturnType<typeof tracker>
  async function connect() {
    server = tracker(file).listen(0, '127.0.0.1')
    await once(server, 'listening')
    const origin = 'http://127.0.0.1:' + (server.address() as import('node:net').AddressInfo).port
    const headers: Record<string, string> = {
      origin,
      'x-csrf-token': (await (await fetch(origin + '/api/token')).json()).csrf,
    }
    const post = (path: string, data: unknown) =>
      fetch(origin + '/api/' + path, { method: 'POST', headers, body: JSON.stringify(data) })
    headers.cookie =
      (await post('session', { name: 'Ada' })).headers.get('set-cookie')?.split(';')[0] ?? ''
    headers['idempotency-key'] = 'retry-1'
    return (data: unknown) => post('issues', data)
  }
  const stop = () => new Promise((resolve) => server.close(resolve))
  t.after(async () => {
    if (server?.listening) await stop()
    rmSync(root, { recursive: true, force: true })
  })
  let save = await connect()
  const db = new DatabaseSync(file)
  try {
    const body = { title: 'Retry', label: 'Task', assignee: 'Sam', priority: 'Medium' }
    assert.equal((await save({ ...body, actor: 'Jo' })).status, 422)
    db.exec(
      "CREATE TRIGGER fail BEFORE INSERT ON history BEGIN SELECT RAISE(ABORT,'broken history'); END",
    )
    assert.equal((await save(body)).status, 500)
    assert.equal(db.prepare('SELECT COUNT(*) n FROM issues').get()?.n, 4)
    db.exec('DROP TRIGGER fail')
    const saved = await (await save(body)).json()
    assert.equal(saved.id, 5)
    await stop()
    save = await connect()
    assert.deepEqual(await (await save(body)).json(), saved)
    assert.equal((await save({ ...body, title: 'Other' })).status, 409)
    assert.deepEqual(
      db
        .prepare('SELECT issue,actor FROM history')
        .all()
        .map((row) => ({ ...row })),
      [{ issue: 5, actor: 'Ada' }],
    )
    assert.equal(db.prepare('SELECT COUNT(*) n FROM issues').get()?.n, 5)
  } finally {
    db.close()
  }
})
