import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { run } from './github.ts'
import { activate } from './runner.ts'
const [base, , feature] = JSON.parse(readFileSync('test-results/rehearsal/checks.json', 'utf8'))
for (const r of [base, feature])
  assert.ok(r.checks.length === 9 && r.checks.every((g: { ok: boolean }) => g.ok))
const key = 'test-' + randomUUID()
const port = 20000 + Math.floor(Math.random() * 19000)
const url = 'http://127.0.0.1:' + port
const ids = []
try {
  for (const r of [base, feature, base, feature]) {
    const id = await activate(key, r.image, port, ids.at(-1))
    ids.push(id)
    const headers: Record<string, string> = {
      origin: url,
      'x-csrf-token': (await (await fetch(url + '/api/token')).json()).csrf,
    }
    const send = (path: string, b?: unknown) =>
      fetch(url + '/api/' + path, { method: b ? 'POST' : 'GET', body: JSON.stringify(b), headers })
    headers.cookie =
      (await send('session', { name: 'Ada' })).headers.get('set-cookie')?.split(';')[0] ?? ''
    const issues = await (await send('issues')).json()
    assert.equal(issues.enabled, r === feature)
    if (ids.length === 2) {
      assert.ok((await send('issues/1/comments', { note: 'Keep after rollback' })).ok)
      assert.ok((await send('views', { name: 'Private', filter: 'In review' })).ok)
    }
    if (ids.length >= 3)
      assert.equal(
        (await (await send('issues/1')).json()).history.at(-1).note,
        'Keep after rollback',
      )
    if (ids.length === 4) assert.equal((await (await send('views')).json())[0].name, 'Private')
    console.log('Healthy', r.head.slice(0, 9), 'views', issues.enabled)
  }
} finally {
  for (const id of ids) await run('docker', ['rm', '-f', id])
  if (ids.length) await run('docker', ['volume', 'rm', 'loom-tracker-' + key])
}
