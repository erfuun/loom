import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { tracker } from '../app/reference/tracker.ts'
import { planSyncItems, syncProjectToThread } from '../scripts/sync-thread.ts'

test('planSyncItems maps Loom stage, criteria, and repair rounds to Thread items', () => {
  const items = planSyncItems(
    'geardesk',
    {
      stage: 'building',
      provider: 'antigravity',
      round: 3,
      attempt: 1,
      reviews: { quality: { verdict: 'pass' }, audit: { verdict: 'pass' } },
      scope: {
        lead: {
          criteria: [
            { id: 'AC-1', scenario: 'Atomic checkout decrements stock' },
            { id: 'AC-2', scenario: 'Return restores stock and masks phone' },
          ],
        },
      },
    },
    [
      {
        type: 'repair-needed',
        reason: ['Fix rollback guard', 'Add strict PUBLIC_ORIGIN'],
      },
    ],
    '1504680243-1',
  )

  assert.equal(items.length, 4)
  assert.equal(items[0].label, 'Loom')
  assert.equal(items[0].status, 'In progress')
  assert.match(items[0].note ?? '', /1504680243-1/)
  assert.equal(items[1].title, '[geardesk] AC-1: Atomic checkout decrements stock')
  assert.equal(items[1].status, 'In progress')
  assert.equal(items[2].title, '[geardesk] AC-2: Return restores stock and masks phone')
  assert.equal(items[3].label, 'Audit')
  assert.equal(items[3].status, 'Done')
})

test('syncProjectToThread creates, updates idempotently, and moves items to Done when ready', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'loom-thread-sync-'))
  const server = tracker(':memory:')
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as AddressInfo).port
  const trackerUrl = `http://127.0.0.1:${port}`

  t.after(() => {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })

  writeFileSync(
    join(dir, 'state.json'),
    JSON.stringify({
      stage: 'review',
      provider: 'antigravity',
      round: 1,
      attempt: 0,
      scope: { lead: { criteria: [{ id: 'AC-1', scenario: 'Check out camera' }] } },
    }),
  )
  writeFileSync(
    join(dir, 'events.jsonl'),
    JSON.stringify({ type: 'stage', stage: 'review' }) + '\n',
  )

  const first = await syncProjectToThread({ projectDir: dir, projectId: 'geardesk', trackerUrl })
  assert.equal(first.created, 2)
  assert.equal(first.updated, 0)

  const second = await syncProjectToThread({ projectDir: dir, projectId: 'geardesk', trackerUrl })
  assert.equal(second.created, 0)
  assert.equal(second.updated, 0)
  assert.equal(second.unchanged, 2)

  writeFileSync(
    join(dir, 'state.json'),
    JSON.stringify({
      stage: 'ready',
      provider: 'antigravity',
      round: 1,
      attempt: 0,
      scope: { lead: { criteria: [{ id: 'AC-1', scenario: 'Check out camera' }] } },
    }),
  )

  const third = await syncProjectToThread({ projectDir: dir, projectId: 'geardesk', trackerUrl })
  assert.equal(third.created, 0)
  assert.equal(third.updated, 2)
})
