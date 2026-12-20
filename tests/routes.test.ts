import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fulfillment } from '../engine/warehouse.ts'
import { plan, matrix, decide, variants, assertMatrix, stages } from '../engine/policy.ts'

test('route conditions are exhaustive for the selected value, disjoint and acyclic', () => {
  const [task] = plan([fulfillment])
  const snapshot = (available: unknown) => ({
    '/api/orders': [
      { id: 'A', available },
      { id: 'B', available: false },
    ],
  })
  assert.equal(decide(task, snapshot(true), 'A'), 'stock')
  assert.equal(decide(task, snapshot(true), 'B'), 'shortage')
  assert.throws(() => decide(task, snapshot('unknown'), 'A'))
  assert.throws(() => decide(task, snapshot(true), 'C'))
  const [a, b] = task.routes
  for (const routes of [
    [a],
    [a, { ...b, equals: a.equals }],
    [a, { ...b, name: a.name }],
    [a, { ...b, field: 'missing' }],
    [a, { ...b, goto: 'stock' }],
    [a, { ...b, finish: [] }],
    [{ ...a, parallel: [a.parallel[0]] }, b],
    [{ ...a, parallel: [a.parallel[0], { ...a.parallel[1], field: a.parallel[0].field }] }, b],
  ]) {
    assert.throws(() => plan([{ ...task, routes }]))
  }
})
test('release requires both completion orders, backorders and independent path evidence', () => {
  const tests = plan([fulfillment])
  const cases = matrix(tests)
  assert.equal(cases.length, 54)
  const results = cases.map(({ test, key, suffix }) => {
    const v = variants(test).find((x) => x.suffix === suffix)
    assert.ok(v?.route)
    return {
      key,
      passed: true,
      decision: v.route.name,
      overlap: v.parallel.map((t) => t.write),
      joined: !!v.parallel.length,
      persisted: true,
      submissions: stages(v.task).map((t, i) => ({
        step: i + 1,
        write: t.write,
        attempts: i === 1 && v.parallel.length ? 1 : 2,
        selected: 'A',
      })),
    }
  })
  assertMatrix(tests, results)
  assert.throws(() => assertMatrix(tests, results.slice(1)))
  for (const change of [
    { decision: 'shortage' },
    { persisted: false },
    { joined: false },
    { overlap: [] },
    { submissions: results[1].submissions },
    { submissions: results[0].submissions.map((s) => ({ ...s, attempts: 2 })) },
  ]) {
    assert.throws(() => assertMatrix(tests, [{ ...results[0], ...change }, ...results.slice(1)]))
  }
})
