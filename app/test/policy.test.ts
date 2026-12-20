import { featureGate } from '../policy.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
test('AC-5 feature changes need tests and documentation, docs-only work is independent', () => {
  assert.equal(featureGate(['app/server.ts']).length, 2)
  assert.deepEqual(
    featureGate(['app/server.ts', 'app/test/issue.ts', 'docs/how-to/release.md']),
    [],
  )
  assert.deepEqual(featureGate(['README.md']), [])
})
