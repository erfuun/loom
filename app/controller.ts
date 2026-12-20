import { dashboard } from '../engine/dashboard.ts'
import type { project } from '../engine/flow.ts'
import { buildWorkerMockupHtml, MOCKUP_CSP } from './mockup.ts'
import { z } from 'zod'
import { serve } from './reference/http.ts'
import { Workspace } from './workspace.ts'
import { ensure } from './store.ts'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'

import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
// Recorded checks are illustrative only. Keep them separate from live workspace events.
function rehearsal() {
  const file = new URL('../test-results/rehearsal/checks.json', import.meta.url)
  try {
    const runs = z
      .array(
        z.object({
          head: z.string().regex(/^[a-f0-9]{40}$/),
          checks: z.array(
            z.object({
              name: z.string(),
              ok: z.boolean(),
              reason: z.string().optional(),
              ms: z.number(),
            }),
          ),
        }),
      )
      .length(3)
      .parse(JSON.parse(readFileSync(file, 'utf8')))
    if (
      runs.length !== 3 ||
      !runs.every((run) => /^[a-f0-9]{40}$/.test(run.head) && Array.isArray(run.checks))
    )
      return []
    return runs.map(({ head, checks }) => ({
      head,
      checks: checks.map(({ name, ok, reason, ms }) => ({ name, ok, reason, ms })),
    }))
  } catch {
    return []
  }
}
export function consoleServer(
  root: string,
  config?: ConstructorParameters<typeof Workspace>[1],
  engine?: { base: string; hooks?: Parameters<typeof project>[1] },
) {
  mkdirSync(root, { recursive: true })
  const lock = resolve(root, 'console.lock')
  if (existsSync(lock)) {
    const pid = Number(readFileSync(lock))
    try {
      process.kill(pid, 0)
      ensure(false, 'WORKSPACE_BUSY', 409)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ESRCH') throw e
      rmSync(lock)
    }
  }
  writeFileSync(lock, String(process.pid), { flag: 'wx' })
  const release = () => {
    if (existsSync(lock) && readFileSync(lock, 'utf8') === String(process.pid)) rmSync(lock)
  }
  process.once('exit', release)
  const w = new Workspace(root, config)
  const projects = dashboard(
    engine?.base ??
      (resolve(root) === resolve(import.meta.dirname, '../.loom/workspace')
        ? resolve(root, '..')
        : resolve(root, 'projects')),
    () => w.list(),
    engine?.hooks,
  )
  const timer = setInterval(() => w.store.purge(), 86400000)
  timer.unref()
  const session = randomUUID()
  const server = serve(
    new URL('./public/', import.meta.url),
    async ({ method, p, query, headers, body, res }) => {
      const get = method === 'GET',
        post = method === 'POST'
      if (get && p === '/api/session') {
        res.setHeader('Set-Cookie', 'loom=' + session + '; HttpOnly; SameSite=Strict; Path=/')
        return {
          trackerPort: Number(process.env.TRACKER_PORT || 14311),
          name: w.repo?.name,
          login: w.repo?.login,
          writes: w.repo?.writes === true,
        }
      }
      ensure(headers.cookie?.split('; ').includes('loom=' + session), 'SESSION_REQUIRED', 401)
      if (get && p === '/api/ai') return projects.list()
      const ai = p.match(/^\/api\/ai\/([a-z][a-z0-9-]{0,47})(?:\/([a-z]+))?$/)
      if (ai) {
        const [, id, action] = ai
        if (get && !action) return projects.detail(id)
        if (get && action === 'task') return { text: projects.task(id, query.get('key') ?? '') }
        if (get && action === 'capture') return projects.image(id, query.get('key') ?? '')
        if (get && action === 'mockup') {
          const conceptName = query.get('concept') ?? ''
          const lang = query.get('lang') === 'fa' ? 'fa' : 'en'
          const concept = projects
            .detail(id)
            .scope?.experience?.concepts?.find((c) => c.name === conceptName)
          const mockup = concept?.mockup?.trim()
          ensure(mockup, 'NOT_FOUND', 404)
          return new Response(buildWorkerMockupHtml(mockup, lang), {
            status: 200,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store',
              'X-Content-Type-Options': 'nosniff',
              'X-Robots-Tag': 'noindex, nofollow',
              'Content-Security-Policy': MOCKUP_CSP,
            },
          })
        }
        if (post && action === 'create') return projects.create(id, body)
        if (post && action) return projects.act(id, action, body)
      }
      if (get && p === '/api/repos')
        return [
          { id: 0, name: 'Local rehearsal' },
          ...(w.repo ? [{ id: w.repo.id, name: w.repo.name }] : []),
        ]
      if (get && p === '/api/changes') return w.list()
      if (get && p === '/api/releases') return w.releases(Number(query.get('repo') || 0))
      const repo = p.match(/^\/api\/repos\/(\d+)\/(issues|import)$/)
      if (repo) {
        ensure(Number(repo[1]) === w.repo?.id, 'DENIED', 403)
        const page = Number(query.get('cursor') || 1)
        if (!w.gh || !w.repo) throw Error('Missing repository')
        const result = await w.gh.issues(page)
        if (get && repo[2] === 'issues') return result
        if (post && repo[2] === 'import') {
          const issue = result.rows.find((x: { number: number }) => x.number === body.number)
          ensure(issue, 'UNKNOWN_ISSUE', 404)
          res.statusCode = 201
          return w.store.intake(issue, w.repo.login)
        }
      }
      const job = p.match(/^\/api\/jobs\/([\w-]+)$/)
      if (get && job) {
        const data = w.job(job[1])
        ensure(data, 'NOT_FOUND', 404)
        return data
      }
      const change = p.match(/^\/api\/changes\/(\d+-\d+)(?:\/(\w+))?$/)
      if (change) {
        const [, id, action] = change
        if (get && !action) {
          const change = await w.detail(id)
          if (id === '0-42') return { ...change, rehearsal: rehearsal() }
          return change
        }
        if (get && action === 'events') {
          w.get(id)
          return w.store.events(id)
        }
        if (post && action === 'preview')
          return w.preview(id, z.string().parse(body.action), body.payload)
        if ((method === 'PUT' && action === 'scope') || (post && action && action !== 'scope')) {
          const result = z
            .looseObject({
              status: z.enum(['working', 'interrupted', 'done', 'error']),
              key: z.string(),
            })
            .parse(
              await w.submit(
                id,
                Number(headers['if-match']),
                action,
                body,
                typeof headers['idempotency-key'] === 'string' ? headers['idempotency-key'] : '',
                typeof headers['x-confirmation'] === 'string' ? headers['x-confirmation'] : '',
              ),
            )
          if (result.status === 'error') {
            const failure = z.object({ code: z.string(), status: z.number() }).parse(result.result)
            ensure(false, failure.code, failure.status)
          }
          res.statusCode = result.status === 'working' ? 202 : 200
          return result
        }
      }
      const del = p.match(/^\/api\/projects\/(\d+)$/)
      if (del && method === 'DELETE') {
        const id = Number(del[1])
        ensure(id && w.repo?.id === id, 'DENIED', 403)
        if (!w.gh || !w.repo) throw Error('Missing repository')
        await w.gh.authorize()
        ensure(w.repo.actor === w.repo.owner, 'DENIED', 403)
        const changes = w.list().filter((c) => c.repo === id)
        ensure(
          changes.length && body.confirm === w.repo.name && body.count === changes.length,
          'CONFIRM_REQUIRED',
          403,
        )
        ensure(
          !w.db
            .prepare(
              "SELECT 1 FROM ops JOIN changes ON changes.id=ops.id WHERE repo=? AND status='working'",
            )
            .get(id),
          'BUSY',
          409,
        )
        w.store.transaction(() => {
          w.db.prepare('DELETE FROM releases WHERE repo=?').run(id)
          w.db.prepare('DELETE FROM changes WHERE repo=?').run(id)
        })
        return { removed: changes.length }
      }
      ensure(false, 'NOT_FOUND', 404)
    },
  )
  server.on('close', () => {
    clearInterval(timer)
    w.store.close()
    process.off('exit', release)
    release()
  })
  return server
}
