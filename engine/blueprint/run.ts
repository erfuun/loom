import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const script = JSON.parse(readFileSync('package.json', 'utf8')).scripts.test
if (!/^node --test tests\/[\w./-]+\.ts$/.test(script)) throw Error('Invalid test command')
const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', script.slice(12)], {
  timeout: 90000,
  encoding: 'utf8',
})
if (
  run.status !== 0 ||
  !/^# pass [1-9]\d*$/m.test(run.stdout) ||
  !['fail', 'skipped', 'todo', 'cancelled'].every((k) => run.stdout.includes('# ' + k + ' 0'))
) {
  console.error(run.stdout?.slice(-1500))
  throw Error('Missing or incomplete tests')
}
