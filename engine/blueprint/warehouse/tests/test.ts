import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../server/api.ts'
import { orders } from '../contracts/orders.ts'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
test('AC-1 reject early joins and replay, preserve allocations across restart', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'warehouse-'))
  const path = join(dir, 'orders.db')
  let service = createApp(path)
  t.after(() => {
    service.db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const read = async () => orders.parse(await (await service.app.request('/api/orders')).json())
  const post = async (action: string, id = 'A') =>
    (await service.app.request('/api/' + action, { method: 'POST', body: JSON.stringify({ id }) }))
      .status
  const untouched = (await read())[2]
  assert.equal(await post('release'), 409)
  for (const id of ['A', 'B']) assert.equal(await post('allocate', id), 200)
  assert.equal(await post('backorder'), 409)
  for (const action of ['reserve', 'station', 'release']) assert.equal(await post(action, 'B'), 409)
  assert.equal(await post('backorder', 'B'), 200)
  assert.equal(await post('reserve'), 200)
  assert.equal(await post('release'), 409)
  assert.deepEqual((await Promise.all([post('station'), post('station')])).sort(), [200, 409])
  assert.equal(await post('release'), 200)
  assert.equal(await post('release'), 409)
  service.db.close()
  service = createApp(path)
  const rows = await read()
  assert.equal(rows[0].state, 'released')
  assert.equal(rows[1].state, 'queued')
  assert.deepEqual(rows[2], untouched)
})
