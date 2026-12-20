import { verifyCaptures } from './visual.ts'
import { join } from 'node:path'
import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { digest } from './protocol.ts'
import { smoke, assemble, materialize } from './delivery.ts'
import { command } from './worker.ts'
import type { project } from './flow.ts'
export function busy(root: string) {
  const path = join(root, 'lock')
  if (!existsSync(path)) return false
  try {
    const pid = Number(readFileSync(path, 'utf8'))
    if (!Number.isSafeInteger(pid) || pid < 1) return true
    process.kill(pid, 0)
    return true
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ESRCH') return false
    throw e
  }
}
export function acquire(root: string) {
  const lock = join(root, 'lock')
  if (existsSync(lock)) {
    if (busy(root)) throw Error('Project busy')
    rmSync(lock)
  }
  writeFileSync(lock, String(process.pid), { flag: 'wx' })
  const unlock = () => {
    process.off('exit', unlock)
    if (existsSync(lock) && readFileSync(lock, 'utf8') === String(process.pid)) rmSync(lock)
  }
  process.once('exit', unlock)
  return unlock
}
export async function delivery(flow: ReturnType<typeof project>, action: string, args: string[]) {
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
      !s.files ||
      !s.approval ||
      digest(s.scope) !== s.approval.digest ||
      digest(s.files) !== s.release.source ||
      !review ||
      !review.accepted ||
      review.source !== s.release.source ||
      review.visual.findings.some((f) => f.severity === 'blocking')
    )
      throw Error('Missing current visual review')
    verifyCaptures(review.captures)
  }
  switch (action) {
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
      flow.event('exported', { release })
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
      flow.event('stopped', { release: current.release })
      break
    }
    case 'rollback': {
      const [operator, ...words] = args
      const reason = words.join(' ').trim()
      if (!operator?.trim() || !reason) throw Error('Provide rollback operator and reason')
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
      flow.event('rollback', { release: previous.release, operator, reason })
      break
    }
    default:
      throw Error('Unknown delivery action')
  }
}
