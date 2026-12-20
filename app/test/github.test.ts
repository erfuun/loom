import test from 'node:test'
import assert from 'node:assert/strict'
import { GitHub, verdict } from '../github.ts'
test('AC-1 AC-13 AC-19 filter PRs, reject account changes and private repo substitution', async () => {
  const cfg = { name: 'team/test', login: 'ada', actor: 1, id: 22 }
  const repo = { private: true, id: 22, full_name: cfg.name, permissions: { pull: true } }
  const gh = new GitHub(cfg, async (path) =>
    path === 'user'
      ? { login: 'ada', id: 1 }
      : path.includes('?')
        ? [{ pull_request: {} }, { number: 4, title: 'Test', assignees: [], labels: [] }]
        : repo,
  )
  assert.equal((await gh.issues()).rows.length, 1)
  await assert.rejects(gh.authorize(true), /DENIED/)
  repo.private = false
  await assert.rejects(gh.issues(), /DENIED/)
  cfg.login = 'other'
  await assert.rejects(gh.issues(), /ACCOUNT_CHANGED/)
})
test('AC-8 AC-9 merge requires an independent current approval and green checks', () => {
  const page = <T>(nodes: T[]) => ({ nodes, pageInfo: { hasNextPage: false } })
  const approval = {
    author: { login: 'jo', __typename: 'User' },
    state: 'APPROVED',
    commit: { oid: 'abc' },
  }
  const pr = {
    headRefOid: 'abc',
    headRefName: 'topic',
    baseRefOid: 'base',
    state: 'OPEN',
    mergeStateStatus: 'CLEAN',
    author: { login: 'sam' },
    reviewThreads: page<{ isResolved: boolean }>([]),
    latestOpinionatedReviews: page([approval]),
    commits: page([{ commit: { authors: page([]), statusCheckRollup: { state: 'SUCCESS' } } }]),
  }
  const c = { author: 'ada', branch: 'topic', head: 'abc', base: 'base' }
  const ready = () => verdict(c, pr, ['jo']).ready
  assert.ok(ready())
  for (const v of ['DISMISSED', 'CHANGES_REQUESTED']) {
    approval.state = v
    assert.equal(ready(), false)
  }
  approval.state = 'APPROVED'
  c.author = 'jo'
  assert.equal(ready(), false)
  c.author = 'ada'
  pr.headRefOid = 'new'
  assert.equal(ready(), false)
  pr.headRefOid = 'abc'
  pr.reviewThreads.nodes.push({ isResolved: false })
  assert.equal(ready(), false)
})
