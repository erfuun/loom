import { verifyCaptures } from './visual.ts'
import { resolve, join } from 'node:path'
import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { project } from './flow.ts'
import { command, clients } from './worker.ts'
import { digest } from './protocol.ts'
import { smoke, assemble, materialize } from './delivery.ts'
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
 rollback ID     بازگشت به نسخهٔ قبلی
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
  rollback ID                       restore previous local container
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
  const lock = join(root, 'lock')
  if (action !== 'status') {
    if (existsSync(lock)) {
      const pid = Number(readFileSync(lock, 'utf8'))
      try {
        process.kill(pid, 0)
        throw Error('Project busy')
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ESRCH') throw e
      }
      rmSync(lock)
    }
    writeFileSync(lock, String(process.pid), { flag: 'wx' })
    process.on('exit', () => rmSync(lock, { force: true }))
  }
  const flow = project(root, {
    report: (e) => console.log(e.type, e.role || e.stage || '', e.provider || ''),
  })
  const s = flow.state
  const release = s.release && digest(s.release).slice(0, 12)
  const docker = (...args: string[]) => command('docker', args)
  if (
    ['export', 'deploy'].includes(action) &&
    s.stage === 'ready' &&
    s.scope?.experience?.concepts
  ) {
    const review = s.visualHistory?.at(-1)
    if (
      !s.release ||
      !review ||
      review.source !== s.release.source ||
      review.visual.findings.some((f) => f.severity === 'blocking')
    )
      throw Error('Missing current visual review')
    verifyCaptures(review.captures)
  }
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
    case 'export': {
      if (
        !s.release ||
        !s.files ||
        !s.scope ||
        s.stage !== 'ready' ||
        !args[0] ||
        digest(s.files) !== s.release.source
      )
        throw Error('A verified release and new directory are required')
      const lockfile = readFileSync(join(s.release.dir, 'package-lock.json'), 'utf8')
      if (digest(lockfile) !== s.release.lock) throw Error('Changed lockfile')
      const files = assemble(s.files, s.scope)
      for (const [name, content] of Object.entries(files))
        if (!readFileSync(join(s.release.dir, name)).equals(Buffer.from(content)))
          throw Error('Changed build. Verify again.')
      mkdirSync(args[0])
      materialize(args[0], { ...files, 'package-lock.json': lockfile })
      console.log('Exported to', resolve(args[0]))
      break
    }
    case 'deploy': {
      const port = Number(args[1])
      if (
        s.stage !== 'ready' ||
        !s.release ||
        !release ||
        args[0] !== release ||
        !Number.isInteger(port) ||
        port < 1024 ||
        port > 65535
      )
        throw Error('Use current release ID and port 1024–65535')
      const previous = s.releases.at(-1)
      if (previous?.running) await docker('stop', previous.container)
      let container: string | undefined
      try {
        container = await docker(
          'run',
          '-d',
          '-p',
          '127.0.0.1:' + port + ':3000',
          '-v',
          '/data',
          s.release.image,
        )
        await smoke(container)
      } catch (e) {
        if (container) await docker('stop', container)
        if (previous?.running) await docker('start', previous.container)
        throw e
      }
      if (previous) previous.running = false
      s.releases.push({ container, port, release, running: true })
      flow.save()
      flow.event('deployed', { release, port })
      break
    }
    case 'stop': {
      const current = s.releases.at(-1)
      if (!current?.running) throw Error('No running release')
      await docker('stop', current.container)
      current.running = false
      flow.save()
      break
    }
    case 'rollback': {
      const current = s.releases.at(-1),
        previous = s.releases.at(-2)
      if (!current || !previous) throw Error('No earlier local deployment')
      if (current.running) await docker('stop', current.container)
      try {
        await docker('start', previous.container)
        await smoke(previous.container)
      } catch (e) {
        await docker('stop', previous.container).catch(() => {})
        if (current.running) await docker('start', current.container)
        throw e
      }
      s.releases.pop()
      previous.running = true
      flow.save()
      flow.event('rollback', { release: previous.release })
      break
    }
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
