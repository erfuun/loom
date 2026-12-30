import { run } from 'node:test'
import { readFileSync } from 'node:fs'
const script = JSON.parse(readFileSync('package.json', 'utf8')).scripts.test
if (!/^node --test tests\/[\w./-]+\.ts$/.test(script)) throw Error('Invalid test command')
const missing = new Set<string>(readFileSync('loom-criteria.txt', 'utf8').trim().split(/\r?\n/))
const signal = AbortSignal.timeout(90000)
const results = run({ files: [script.slice(12)], signal })
let passed = 0
let failed = false
for await (const event of results) {
  if (event.type !== 'test:pass' && event.type !== 'test:fail') continue
  const { name, details, skip, todo } = event.data
  if (event.type === 'test:fail' || skip || todo) {
    failed = true
    console.error(name, details.error ?? 'Skipped or incomplete test')
  } else if (details.type === 'test') {
    passed++
    for (const id of name.match(/\bAC-[1-9]\d*\b/g) ?? []) missing.delete(id)
  }
}
signal.throwIfAborted()
if (!passed || failed || missing.size)
  throw Error('Missing or incomplete tests. Uncovered criteria ' + [...missing].join(', '))
