import test from 'node:test'
import assert from 'node:assert/strict'
import { tracker } from './server.mjs'
import { enabled } from './views.mjs'
import { once } from 'node:events'
test('AC-14 only the owner can read saved views, concurrent edits cannot overwrite', async (t) => {
  const s = tracker(':memory:').listen(0, '127.0.0.1')
  await once(s, 'listening')
  t.after(() => s.close())
  const origin = 'http://127.0.0.1:' + s.address().port
  const { csrf } = await (await fetch(origin + '/api/token')).json()
  let cookie = ''
  async function call(path, body, method = body ? 'POST' : 'GET') {
    const r = await fetch(origin + '/api/' + path, {
      method,
      headers: { origin, 'x-csrf-token': csrf, cookie },
      body: JSON.stringify(body),
    })
    if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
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
  }
  await call('session', { name: 'Jo' })
  assert.equal((await call('issues/1', { version: 2 }, 'PATCH')).status, 403)
  if (enabled) assert.deepEqual(await (await call('views')).json(), [])
})
