import { acquire, delivery } from './actions.ts'
import { resolve, join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { project } from './flow.ts'
import { command, clients } from './worker.ts'
import { digest } from './protocol.ts'

import { terminal } from './terminal.ts'
const { args: parsed, fa, say } = terminal()
const [action = 'help', id, ...args] = parsed
const providers = [...Object.keys(clients), 'handoff']
const help = fa
  ? `npm run loom -- COMMAND --lang fa|en
 doctor     بررسی ابزارها
 new ID PROVIDER "IDEA"     ایجاد پروژه
 run ID     ادامه
 status ID     نمایش وضعیت
 answer ID "ANSWER"     ثبت پاسخ
 approve ID REVIEW_ID "OWNER"     ثبت تأیید مالک
 export ID DIRECTORY     دریافت کد
 deploy ID RELEASE_ID PORT     اجرای محلی
 rollback ID OPERATOR REASON     بازگشت به نسخهٔ قبلی
 stop ID     توقف`
  : `npm run loom -- COMMAND
  doctor
  new ID PROVIDER "project idea"     ${providers.join(' | ')}
  run ID                            resume through the next decision
  status ID                         show questions, scope or evidence
  answer ID "answers or revision"   reopen discovery with new feedback
  approve ID REVIEW_ID "owner"      record approval of reviewed scope
  export ID DIRECTORY               copy verified source and CI
  deploy ID RELEASE_ID PORT         start on localhost only
  rollback ID OPERATOR REASON                       restore previous local container
  stop ID                           stop current local container`
async function main() {
  if (action === 'help') return console.log(help)
  if (action === 'doctor') {
    for (const bin of ['node', 'npm', 'docker', ...Object.values(clients)]) {
      try {
        console.log(bin, (await command(bin, ['--version'], { timeout: 10000 })).split('\n')[0])
      } catch {
        console.log(bin, 'not available')
      }
    }
    return
  }
  if (!/^[a-z][a-z0-9-]{0,47}$/.test(id || ''))
    throw Error('Use a lowercase project ID starting with a letter.')
  const root = resolve('.loom', id)
  mkdirSync(root, { recursive: true })
  if (action !== 'status') acquire(root)
  const flow = project(root, {
    report: (e) => console.log(e.type, e.role || e.stage || '', e.provider || ''),
  })
  const s = flow.state
  switch (action) {
    case 'new': {
      const [provider, ...words] = args
      if (!providers.includes(provider)) throw Error('Choose ' + providers.join(', '))
      let idea = words.join(' ')
      if (!idea) {
        const io = createInterface({ input: process.stdin, output: process.stdout })
        try {
          idea = await io.question(
            say('What do you want to build, for whom, and what should they do first?') + ' ',
          )
        } finally {
          io.close()
        }
      }
      flow.start(idea, provider)
      break
    }
    case 'run': {
      if (s.provider === 'fixture') throw Error('Use npm run showcase for a new scripted lesson')
      await flow.run()
      break
    }
    case 'answer':
      flow.answer(args.join(' '))
      break
    case 'approve':
      flow.approve(args[0], args.slice(1).join(' '))
      break
    case 'status':
      break
    case 'export':
    case 'deploy':
    case 'stop':
    case 'rollback':
      await delivery(flow, action, args)
      if (action === 'export') console.log('Exported to', resolve(args[0]))
      break
    default:
      throw Error(help)
  }
  console.log(
    id,
    s.stage,
    fa ? '| ابزار' : '| provider',
    s.provider,
    fa ? '| فراخوانی‌ها' : '| calls',
    s.calls,
  )
  if (s.stage === 'questions') console.log(JSON.stringify(s.pending, null, 2))
  if (s.stage === 'review')
    console.log(
      JSON.stringify(s.scope, null, 2),
      ...(s.scope?.experience?.concepts ? [join(root, 'concepts.txt')] : []),
      fa ? '\nشناسهٔ بررسی' : '\nReview ID',
      digest(s.scope).slice(0, 12),
    )
  if (s.stage === 'ready')
    console.log(
      fa ? 'شناسهٔ انتشار' : 'Release ID',
      digest(s.release).slice(0, 12),
      fa ? '\nشواهد' : '\nEvidence',
      join(root, 'evidence.json'),
    )
  if (s.stage === 'blocked') console.log(s.failure)
  if (s.releases.at(-1)?.running) console.log('http://127.0.0.1:' + s.releases.at(-1)?.port)
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
