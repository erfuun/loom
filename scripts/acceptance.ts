import { readdirSync, statSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
async function verify(...args: string[]) {
  const npm = process.env.npm_execpath
  if (!npm) throw Error('Run via npm run verify')
  const child = spawn(process.execPath, [npm, 'run', ...args], {
    stdio: 'inherit',
    windowsHide: true,
    timeout: 1800000,
  })
  const [code] = await once(child, 'exit')
  if (code !== 0) throw Error('Failed ' + args.join(' '))
}
function expire(root: string) {
  if (!existsSync(root)) return
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isFile() || !/-failure\.zip$/.test(entry.name)) continue
    const path = join(root, entry.name)
    if (Date.now() - statSync(path).mtimeMs > 30 * 86400000) rmSync(path)
  }
}
expire('app/test-results/ux')
if (existsSync('.loom'))
  for (const item of readdirSync('.loom', { withFileTypes: true }))
    if (item.isDirectory() && existsSync(join('.loom', item.name, 'state.json')))
      expire(join('.loom', item.name))
const results = await Promise.allSettled([
  verify('rehearsal'),
  verify('e2e', '--prefix', 'app'),
  verify('showcase'),
  verify('warehouse'),
  verify('warehouse:mutations'),
])
for (const result of results) if (result.status === 'rejected') throw result.reason
// The dashboard drives a second generated app through its entire browser matrix.
// Reserve the browser and Docker capacity for it after the other suites finish.
await verify('dashboard:test')
