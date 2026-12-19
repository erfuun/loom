import { createInterface } from 'node:readline/promises'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { digest } from './protocol.mjs'
const io = createInterface({ input: process.stdin, output: process.stdout })
const ask = async (q) => (await io.question(q + ' ')).trim()
try {
  const id = await ask(
    'Project ID (lowercase letters, digits and hyphens, starting with a letter)?',
  )
  if (!/^[a-z][a-z0-9-]{0,47}$/.test(id)) throw Error('Invalid project ID')
  const invoke = (cmd, ...args) => {
    const result = spawnSync(process.execPath, ['engine/cli.mjs', cmd, id, ...args], {
      stdio: 'inherit',
    })
    if (result.status !== 0) throw Error('Paused. Run npm start with this ID to resume.')
  }
  const path = '.loom/' + id + '/state.json'
  if (!existsSync(path)) {
    const provider = await ask(
      'Which provider should handle the work? codex / claude / antigravity / opencode / handoff',
    )
    const idea = await ask(
      'What do you want to build, who is it for, and what do they need to accomplish?',
    )
    invoke('new', provider, idea)
  } else invoke('status')
  while (true) {
    const state = JSON.parse(readFileSync(path, 'utf8'))
    if (['discovery', 'approved', 'building'].includes(state.stage)) {
      if (
        (await ask(
          'Type run to continue. Configured providers may use paid credits. Enter pauses.',
        )) !== 'run'
      )
        break
      invoke('run')
    } else if (['questions', 'review', 'blocked'].includes(state.stage)) {
      const code = state.stage === 'review' && digest(state.scope).slice(0, 12)
      const answer = await ask(
        code
          ? 'Type approve ' + code + ' or describe changes. Enter pauses.'
          : 'Answer the questions or revise scope. Enter pauses.',
      )
      if (!answer) break
      if (code && answer === 'approve ' + code)
        invoke('approve', code, await ask('Your name or team alias?'))
      else invoke('answer', answer)
    } else {
      if (state.stage === 'ready')
        console.log(
          'Use npm run loom -- export ' + id + ' NEW_DIRECTORY to take the source with you.',
        )
      break
    }
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  io.close()
}
