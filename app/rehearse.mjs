import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { seed, fixtureChange, checks, git } from './runner.mjs'
const root = mkdtempSync(join(tmpdir(), 'loom-rehearsal-'))
const output = 'test-results/rehearsal'
mkdirSync(output, { recursive: true })
try {
  await seed(root)
  const base = await git(root, 'rev-parse', 'HEAD')
  await git(root, 'switch', '-c', 'feature/views')
  const results = []
  for (const name of ['baseline', 'failed', 'repaired']) {
    if (name !== 'baseline') await fixtureChange(root, name === 'repaired')
    const result = await checks(root, base, join(output, name))
    results.push(result)
    writeFileSync(join(output, 'checks.json'), JSON.stringify(results, null, 2))
    const failures = result.checks.filter((g) => !g.ok).map((g) => g.name)
    console.log(name, result.head, failures, result.log)
    assert.deepEqual(failures, name === 'failed' ? ['tests', 'browser', 'accessibility'] : [])
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
