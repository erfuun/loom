import test from 'node:test'
import assert from 'node:assert/strict'
import { Store } from '../store.mjs'
test('AC-3 scope can only be approved by its owner at the current digest', (t) => {
  const db = new Store(':memory:')
  t.after(() => db.close())
  const c = db.intake({ repo: 11, number: 42, title: 'Saved views' })
  const scoped = db.change(
    c.id,
    c.version,
    'scope',
    {
      outcome: 'Private filters',
      exclusions: 'Sharing',
      criteria: 'Only owner reads',
      docs: 'Guide',
      rollback: 'Previous image',
    },
    'dev',
  )
  assert.throws(
    () => db.change(c.id, scoped.version, 'approve', { digest: 'old' }, 'owner'),
    /STALE/,
  )
  assert.throws(
    () => db.change(c.id, scoped.version, 'approve', { digest: scoped.digest }, 'dev'),
    /DENIED/,
  )
  assert.equal(
    db.change(c.id, scoped.version, 'approve', { digest: scoped.digest }, 'owner').state,
    'approved',
  )
})
