import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
  lstatSync,
  statSync,
} from 'node:fs'
import { join, resolve, relative, sep } from 'node:path'
import { z } from 'zod'
import { project } from './flow.ts'
import { check, digest, schemas } from './protocol.ts'
import { acquire, busy, delivery } from './actions.ts'
import { clients } from './worker.ts'

const valid = /^[a-z][a-z0-9-]{0,47}$/
const taskKey = /^[a-z]+-[a-f0-9]{16}$/
const rootCapture =
  /^(?:chromium|firefox|webkit)-(?:fa|en)-(?:375|768|1440)-AC-\d+(?:-[a-z0-9-]+)?\.png$/
const text = z.string().trim().min(1)
function requireValue(ok: unknown, code = 'INVALID', status = 409): asserts ok {
  if (!ok) throw Object.assign(Error(code), { status })
}
function local(base: string, ...parts: string[]) {
  const path = resolve(base, ...parts)
  const rel = relative(base, path)
  requireValue(rel && !rel.startsWith('..') && resolve(base, rel) === path, 'INVALID_PATH', 403)
  let cur = base
  for (const part of rel.split(sep)) {
    cur = join(cur, part)
    requireValue(!lstatSync(cur, { throwIfNoEntry: false })?.isSymbolicLink(), 'INVALID_PATH', 403)
  }
  return path
}
const safe = (s: string, max = 500) =>
  s
    .replace(
      /(?:bearer\s+|(?:token|password|secret|api[_-]?key)\s*[:=]\s*)\S+|(?:gh[pousr]_|github_pat_|sk-)[\w-]+/gi,
      '[redacted]',
    )
    .slice(0, max)
type Meta = {
  revision?: number
  issue?: string
  error?: string
  errorStage?: string
  errorCalls?: number
  errorRound?: number
  operation?: string
  exported?: string
}
const meta = (dir: string): Meta => {
  const path = local(dir, 'dashboard.json')
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
}
function save(dir: string, value: Meta) {
  const tmp = local(dir, 'dashboard.tmp')
  writeFileSync(tmp, JSON.stringify(value))
  renameSync(tmp, local(dir, 'dashboard.json'))
}
export function routesFor(provider: string) {
  return Object.keys(schemas).map((role) => ({
    role,
    provider:
      provider === 'fixture' || provider === 'handoff'
        ? provider
        : role === 'visual'
          ? 'handoff'
          : process.env['LOOM_PROVIDER_' + role.toUpperCase()] || provider,
    model: process.env['LOOM_MODEL_' + role.toUpperCase()] || process.env.LOOM_MODEL || '',
  }))
}
function events(dir: string) {
  const path = local(dir, 'events.jsonl')
  if (!existsSync(path)) return []
  return readFileSync(path, 'utf8')
    .trim()
    .split('\n')
    .flatMap((line) => {
      try {
        const { at, type, role, stage, provider, attempt, reason, operator, release, port } =
          JSON.parse(line)
        const items = Array.isArray(reason)
          ? reason.map((entry) => safe(String(entry), 4000))
          : undefined
        return [
          {
            at: String(at),
            type: String(type),
            role: role as string | undefined,
            stage: stage as string | undefined,
            provider: provider as string | undefined,
            attempt: attempt as number | undefined,
            detail: safe(
              [operator, Array.isArray(reason) ? '' : reason, release, port]
                .filter(Boolean)
                .join(' · '),
            ),
            items,
          },
        ]
      } catch {
        return []
      }
    })
}
export function dashboard(
  base: string,
  issues: () => { id: string }[],
  hooks: Parameters<typeof project>[1] = {},
) {
  mkdirSync(base, { recursive: true })
  function directory(id: string) {
    requireValue(
      valid.test(id) && id !== 'workspace' && !/^(con|prn|aux|nul|com\d|lpt\d)$/.test(id),
      'INVALID_ID',
      400,
    )
    return local(base, id)
  }
  function open(id: string) {
    const dir = directory(id)
    requireValue(existsSync(local(dir, 'state.json')), 'NOT_FOUND', 404)
    for (const part of [
      'jobs',
      'builds',
      'visual',
      'scope.json',
      'state.json.tmp',
      'events.jsonl',
      'lock',
    ])
      local(dir, part)
    const flow = project(dir, hooks),
      s = flow.state,
      m = meta(dir),
      routes = routesFor(s.provider)
    const version = digest([id, s, m, routes])
    return { dir, flow, s, m, routes, version }
  }
  function summary(id: string, ctx = open(id)) {
    const { s, m, dir, version } = ctx
    const running = busy(dir)
    const staleError =
      (m.errorStage !== undefined && m.errorStage !== s.stage) ||
      (m.errorCalls !== undefined && m.errorCalls !== s.calls) ||
      (m.errorRound !== undefined && m.errorRound !== s.round)
    return {
      id,
      version,
      updated: statSync(local(dir, 'state.json')).mtimeMs,
      idea: s.idea,
      stage: s.stage,
      provider: s.provider,
      issue: m.issue,
      running,
      operation: m.operation,
      error: running ? '' : m.operation ? 'INTERRUPTED' : staleError ? '' : m.error,
      waiting: s.waiting ?? [],
      round: s.round,
      attempt: s.attempt,
      calls: s.calls,
    }
  }
  function list() {
    const projects = readdirSync(base, { withFileTypes: true }).flatMap((entry) => {
      if (!entry.isDirectory() || !valid.test(entry.name) || entry.name === 'workspace') return []
      try {
        return [summary(entry.name)]
      } catch {
        return []
      }
    })
    return {
      projects: projects.sort(
        (a, b) =>
          Number(a.provider === 'fixture') - Number(b.provider === 'fixture') ||
          b.updated - a.updated,
      ),
      providers: ['handoff', ...Object.keys(clients)],
      issues: issues().map(({ id }) => id),
    }
  }
  function currentCaptures(s: ReturnType<typeof project>['state']) {
    const review = s.visualHistory?.at(-1)
    return (
      s.visualProof?.captures ??
      (review?.round === s.round && review.attempt === s.attempt ? review.captures : undefined)
    )
  }
  function detail(id: string) {
    const ctx = open(id),
      { s, m, dir, routes } = ctx
    const log = events(dir)
    const lastReview = s.visualHistory?.at(-1)
    const currentRound = log.slice(log.findLastIndex((e) => e.stage === 'discovery'))
    const started = currentRound.findLast(
      (e) => e.type === 'verification' && e.attempt === s.attempt,
    )?.at
    const review = s.scope ? digest(s.scope).slice(0, 12) : ''
    const release = s.release ? digest(s.release).slice(0, 12) : ''
    return {
      ...summary(id, ctx),
      routes,
      review,
      release,
      scope: s.scope,
      pending: s.pending?.map((q) =>
        z
          .object({ question: text, impact: text, recommendation: text, options: z.array(text) })
          .parse(q),
      ),
      design:
        s.scope &&
        z
          .object({ spec: text, plan: text, contract: text, risks: text })
          .partial()
          .parse(s.scope.lead),
      answers: s.answers,
      approval: s.approval,
      exported: release && m.exported?.endsWith('export-' + release) ? m.exported : undefined,
      failure: s.failure?.map((item) => safe(item, 4000)),
      events: log,
      releases: s.releases.map(({ port, release, running }) => ({ port, release, running })),
      checks: s.release?.checks,
      health: s.release?.health,
      cases: s.release?.browser?.map(
        ({ key, decision, joined, overlap, persisted, submissions }) => ({
          key,
          decision,
          joined,
          overlap,
          persisted,
          steps: submissions?.map(({ step, attempts, write }) => ({ step, attempts, write })),
        }),
      ),
      visual:
        lastReview?.round === s.round && lastReview.attempt === s.attempt
          ? lastReview.visual
          : undefined,
      captures:
        currentCaptures(s)?.map((c) => c.key) ??
        readdirSync(dir)
          .filter(
            (name) =>
              rootCapture.test(name) &&
              ['building', 'blocked'].includes(s.stage) &&
              (started
                ? statSync(local(dir, name)).mtimeMs >= Date.parse(started)
                : s.round === 1 && !s.attempt),
          )
          .sort(),
      reviews:
        s.reviews && typeof s.reviews === 'object'
          ? Object.fromEntries(
              Object.entries(s.reviews as Record<string, Record<string, unknown>>).map(
                ([role, r]) => [
                  role,
                  {
                    verdict: typeof r?.verdict === 'string' ? r.verdict : '',
                    evidence: typeof r?.evidence === 'string' ? safe(r.evidence, 4000) : '',
                    issues: Array.isArray(r?.issues)
                      ? r.issues.map((item) => safe(String(item), 4000))
                      : [],
                  },
                ],
              ),
            )
          : undefined,
    }
  }
  function task(id: string, key: string) {
    const { dir, s } = open(id)
    requireValue(taskKey.test(key) && s.waiting?.includes(key), 'NOT_FOUND', 404)
    return readFileSync(local(dir, 'jobs', key, 'task.md'), 'utf8')
  }
  function image(id: string, key: string) {
    const { dir, s } = open(id)
    const c = currentCaptures(s)?.find((c) => c.key === key)
    if (c) {
      const bytes = readFileSync(local(local(dir, 'visual'), c.path))
      requireValue(digest(bytes.toString('base64')) === c.hash, 'CHANGED_CAPTURE')
      return bytes
    }
    requireValue(rootCapture.test(key) && detail(id).captures.includes(key), 'NOT_FOUND', 404)
    const path = local(dir, key)
    requireValue(existsSync(path), 'NOT_FOUND', 404)
    return readFileSync(path)
  }
  function create(id: string, body: Record<string, unknown>) {
    const dir = directory(id)
    const input = z.strictObject({ idea: text.max(8000), provider: text }).safeParse(body)
    requireValue(
      input.success &&
        (input.data.provider === 'handoff' || Object.hasOwn(clients, input.data.provider)),
      'INVALID',
      400,
    )
    requireValue(!existsSync(dir), 'EXISTS')
    mkdirSync(dir)
    const unlock = acquire(dir)
    try {
      project(dir, hooks).start(input.data.idea, input.data.provider)
    } finally {
      unlock()
    }
    return detail(id)
  }
  function act(id: string, action: string, body: Record<string, unknown>) {
    const dir = directory(id)
    requireValue(existsSync(local(dir, 'state.json')), 'NOT_FOUND', 404)
    requireValue(!busy(dir), 'BUSY')
    const unlock = acquire(dir)
    let asyncRun = false
    try {
      const { s, m, flow, version, routes } = open(id)
      requireValue(body.version === version, 'STALE')
      const value = (k: string) => {
        const v = text.safeParse(body[k])
        requireValue(v.success, 'INVALID', 400)
        return v.data
      }
      const next: Meta = {
        ...m,
        revision: (m.revision ?? 0) + 1,
        error: '',
        errorStage: undefined,
        errorCalls: undefined,
        errorRound: undefined,
        operation: '',
      }
      if (action === 'link') {
        const issue = body.issue
        requireValue(
          typeof issue === 'string' && (!issue || issues().some((i) => i.id === issue)),
          'UNKNOWN_ISSUE',
          404,
        )
        next.issue = issue
      } else if (action === 'answer' || action === 'approve' || action === 'handoff') {
        requireValue(s.provider !== 'fixture', 'EXAMPLE', 403)
        if (action === 'answer') flow.answer(value('answer'))
        else if (action === 'approve') {
          requireValue(
            s.stage === 'review' && value('review') === digest(s.scope).slice(0, 12),
            'STALE',
          )
          flow.approve(value('review'), value('owner'))
        } else {
          const key = value('key')
          task(id, key)
          let result: unknown
          try {
            result = check(key.split('-')[0], JSON.parse(value('answer')))
          } catch {
            requireValue(false, 'INVALID_ANSWER', 422)
          }
          writeFileSync(local(dir, 'jobs', key, 'answer.json'), JSON.stringify(result))
          s.waiting = s.waiting?.filter((k) => k !== key)
          flow.save()
        }
      } else {
        let work: () => Promise<unknown>
        if (action === 'run') {
          requireValue(
            s.provider !== 'fixture' && ['discovery', 'approved', 'building'].includes(s.stage),
            'INVALID_STAGE',
          )
          requireValue(
            routes.every((r) => r.provider === 'handoff') || body.consent === version,
            'PROVIDER_CONSENT',
            403,
          )
          work = () => flow.run()
        } else {
          requireValue(
            ['deploy', 'export', 'stop', 'rollback'].includes(action) && body.confirm === version,
            'CONFIRM_REQUIRED',
            403,
          )
          let args: string[] = []
          if (action === 'export') {
            requireValue(s.stage === 'ready', 'INVALID_STAGE')
            const name = 'export-' + digest(s.release).slice(0, 12)
            args = [local(dir, name)]
            next.exported = args[0]
          } else if (action === 'deploy') {
            requireValue(
              s.stage === 'ready' && s.release && body.release === digest(s.release).slice(0, 12),
              'STALE',
            )
            args = [value('release'), value('port')]
          } else if (action === 'rollback') args = [value('operator'), value('reason')]
          work = () => delivery(flow, action, args)
        }
        save(dir, { ...next, exported: m.exported, operation: action })
        asyncRun = true
        setImmediate(async () => {
          try {
            await work()
          } catch (e) {
            next.exported = m.exported
            if (
              !(
                action === 'run' &&
                s.waiting?.length &&
                e instanceof Error &&
                e.message.split('\n').every((line) => line.startsWith('Complete '))
              )
            ) {
              next.error = action.toUpperCase() + '_FAILED'
              next.errorStage = s.stage
              next.errorCalls = s.calls
              next.errorRound = s.round
            }
          } finally {
            try {
              save(dir, next)
            } finally {
              unlock()
            }
          }
        })
      }
      if (!asyncRun) save(dir, next)
    } finally {
      if (!asyncRun) unlock()
    }
    return detail(id)
  }
  return { list, detail, task, image, create, act }
}
export type ProjectDetail = ReturnType<ReturnType<typeof dashboard>['detail']>
export type ProjectList = ReturnType<ReturnType<typeof dashboard>['list']>
