import { test } from 'node:test'
import assert from 'node:assert/strict'
import { architecture } from '../engine/architecture.ts'
import {
  verifyEffects,
  required,
  matrix,
  assertMatrix,
  verifyTransition,
  plan,
} from '../engine/policy.ts'
import { fixture } from '../engine/fixture.mjs'
test('AC-31 the controller rejects cross-layer imports, cycles, escapes and unchecked source', () => {
  const files = {
    'package.json': JSON.stringify({
      dependencies: Object.fromEntries(required.map((name) => [name, '1'])),
    }),
    'web/ui.tsx': "import '@mantine/core'",
    'server/main.ts': "import 'hono'",
    'contracts/data.ts': "import 'zod'",
  }
  architecture(files)
  for (const [path, code] of [
    ['web/extra.ts', "import '../server/main.ts'"],
    ['server/extra.ts', "export * from './extra.ts'"],
    ['web/extra.ts', '// @ts-nocheck'],
    ['web/foo.js', ''],
    ['tests/missing.ts', 'test.skip("x",()=>{})'],
  ])
    assert.throws(() => architecture({ ...files, [path]: code }))
})
test('AC-34/40 dropped, duplicated, stale and incomplete results fail', async () => {
  const tests = plan(
    ((await fixture('lead', {})).journeys ?? []).map((j: object) => ({ ...j, effects: [] })),
  )
  const rows = matrix(tests).map(({ key }) => ({ key, passed: true }))
  assert.equal(rows.length, 18)
  assertMatrix(tests, rows)
  assert.throws(() => assertMatrix(tests, [...rows.slice(1), rows[1]]))
  assert.throws(() => assertMatrix(tests, [...rows.slice(1), { ...rows[0], passed: false }]))
  const a = { slot: 'a', available: true },
    b = { slot: 'a', available: false }
  assert.equal(verifyTransition(tests[0], [a], [b]), 'a')
  for (const bad of [[a], [b, b], [{ ...b, slot: 'b' }]])
    assert.throws(() => verifyTransition(tests[0], [a], bad))
})

test('linked creates, deletes, updates and unrelated records are checked by key', async () => {
  const [test] = plan((await fixture('lead', {})).journeys)
  test.effects.push({
    read: test.read,
    key: 'slot',
    record: 'b',
    field: 'available',
    from: 'false',
    to: '$absent',
  })
  const before = {
    '/api/slots': [
      { slot: 'b', available: false },
      { slot: 'a', available: true },
    ],
    '/api/reservations': [],
  }
  const after = {
    '/api/slots': [{ slot: 'a', available: false }],
    '/api/reservations': [{ slot: 'a', state: 'booked' }],
  }
  verifyEffects(test, before, 'a', after)
  for (const bad of [
    before,
    { ...after, '/api/reservations': [] },
    { ...after, '/api/reservations': [{ slot: 'b', state: 'booked' }] },
    { ...after, '/api/slots': [{ slot: 'a', available: false, extra: true }] },
  ])
    assert.throws(() => verifyEffects(test, before, 'a', bad))
})

test('database assigned identifiers must link the inserted row to the selected parent', async () => {
  const [test] = plan((await fixture('lead', {})).journeys)
  test.effects = [
    {
      read: '/api/receipts',
      key: 'id',
      record: '$new',
      field: 'slot',
      from: '$absent',
      to: '$selected',
    },
  ]
  const before = { '/api/slots': [{ slot: 'a', available: true }], '/api/receipts': [] }
  const after = {
    '/api/slots': [{ slot: 'a', available: false }],
    '/api/receipts': [{ id: 23, slot: 'a' }],
  }
  verifyEffects(test, before, 'a')
  verifyEffects(test, before, 'a', after)
  for (const rows of [
    [],
    [{ id: 24, slot: 'b' }],
    [
      { id: 1, slot: 'a' },
      { id: 2, slot: 'a' },
    ],
  ])
    assert.throws(() => verifyEffects(test, before, 'a', { ...after, '/api/receipts': rows }))
})
