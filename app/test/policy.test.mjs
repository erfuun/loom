import { featureGate } from '../policy.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('AC-5 feature changes need tests and documentation, docs-only work is independent', () => {
  assert.equal(featureGate(['app/server.mjs']).length, 2)
  assert.deepEqual(
    featureGate(['app/server.mjs', 'app/test/issue.mjs', 'docs/how-to/release.md']),
    [],
  )
  assert.deepEqual(featureGate(['README.md']), [])
})
