import test from 'node:test'
import assert from 'node:assert/strict'
import { workflowProgress } from '../workflow-status.ts'

test('orders workflow roles in pipeline order and derives done, running, failed, interrupted, and pending states', () => {
  const routes = [
    { role: 'repair', provider: 'antigravity', model: '' },
    { role: 'audit', provider: 'antigravity', model: '' },
    { role: 'web', provider: 'antigravity', model: '' },
    { role: 'product', provider: 'antigravity', model: '' },
    { role: 'lead', provider: 'antigravity', model: '' },
  ]
  const events = [
    { at: '2026-12-20T18:10:00Z', type: 'start', role: 'product', provider: 'antigravity' },
    { at: '2026-12-20T18:11:00Z', type: 'finish', role: 'product' },
    { at: '2026-12-20T18:12:00Z', type: 'start', role: 'lead', provider: 'handoff' },
    { at: '2026-12-20T18:13:00Z', type: 'finish', role: 'lead' },
    { at: '2026-12-20T18:14:00Z', type: 'start', role: 'web', provider: 'antigravity' },
    { at: '2026-12-20T18:15:00Z', type: 'start', role: 'repair', provider: 'antigravity' },
    { at: '2026-12-20T18:16:00Z', type: 'failed', role: 'repair' },
  ]

  const running = workflowProgress(routes, events, true)
  assert.deepEqual(
    running.map((r) => [r.role, r.state, r.provider]),
    [
      ['product', 'done', 'antigravity'],
      ['lead', 'done', 'handoff'],
      ['web', 'running', 'antigravity'],
      ['audit', 'pending', 'antigravity'],
      ['repair', 'failed', 'antigravity'],
    ],
  )

  assert.ok(
    workflowProgress(
      routes,
      [...events, { type: 'stage', stage: 'discovery', at: 'now' }],
      false,
    ).every((r) => r.state === 'pending'),
  )
  const stopped = workflowProgress(routes, events, false)
  assert.equal(stopped.find((r) => r.role === 'web')?.state, 'interrupted')
})
