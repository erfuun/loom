import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const script = fileURLToPath(new URL('../scripts/loom.ts', import.meta.url))
test('scope review blocks incomplete documents, stale IDs and changed requirements', (t) => {
  const cwd = mkdtempSync('./test-')
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = (...args: string[]) =>
    execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', stdio: 'pipe' })
  assert.throws(() => run('review'), /Still needed/)
  mkdirSync(cwd + '/design')
  const write = (file: string, value: string) => writeFileSync(cwd + '/design/' + file, value)
  write(
    'brief.json',
    JSON.stringify(
      Object.fromEntries(
        'goal audience journey policy data constraints design excluded'
          .split(' ')
          .map((k) => [k, k]),
      ),
    ),
  )
  write('decisions.md', 'TBD')
  write('stack.md', 'https://nodejs.org/')
  write('spec.md', 'AC-1')
  write('plan.md', 'test AC-1')
  assert.throws(() => run('review'), /Resolve/)
  write('decisions.md', 'Free reservations')
  assert.throws(() => run('review'), /Missing locale/)
  const brief = JSON.parse(readFileSync(cwd + '/design/brief.json', 'utf8'))
  brief.locale = {
    calendar: 'Jalali',
    timezone: 'Asia/Tehran',
    digits: 'Persian',
    pricing: 'toman',
    contacts: 'none',
    visibility: 'private',
  }
  write('brief.json', JSON.stringify(brief))
  assert.throws(() => run('review'), /pricing/)
  brief.locale.pricing = 'none'
  write('brief.json', JSON.stringify(brief))
  const id = run('review').trim().split(' ').at(-1)
  assert.ok(id)
  assert.throws(() => run('gate'), /missing/)
  assert.throws(() => run('approve', 'invalid', 'Owner'), /REVIEW_ID/)
  run('approve', id, 'Owner')
  assert.match(run('gate'), /matches/)
  write('decisions.md', 'Paid reservations')
  assert.throws(() => run('gate'), /outdated/)
  assert.throws(() => run('approve', id, 'Owner'), /REVIEW_ID/)
})
