import { assertMatrix, plan } from './policy.ts'
import { assess, archive, verifyCaptures, conceptSheet } from './visual.ts'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  appendFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { check, digest, lanes, prompt, schemas } from './protocol.ts'
import { worker, registry, clients } from './worker.ts'
import { formatSources, verify } from './delivery.ts'
type Files = Record<string, string>
type Finding = { severity: string; location: string; observation: string; fix: string }
type Verdict = { comparison: string; findings: Finding[] }
type Captures = ReturnType<typeof archive>
type Attempt = {
  accepted: boolean
  design: string
  round: number
  attempt: number
  visual: Verdict
  captures: Captures
  source: string
}
type LiveProof = Awaited<ReturnType<typeof verify>>
type Proof = Pick<LiveProof, 'image'> & Partial<LiveProof>
type DocumentOutput = { files: { path: string; content: string }[] }
type RoleOutput = {
  product: Scope['product'] & { questions: unknown[] }
  research: Scope['research'] & { questions: unknown[] }
  experience: Scope['experience'] & { questions: unknown[] }
  lead: Scope['lead'] & { questions: unknown[] }
  audit: { issues: string[] }
  quality: { issues: string[] }
  visual: Verdict
}
type Output<R extends string> = R extends keyof RoleOutput ? RoleOutput[R] : DocumentOutput
type Scope = import('./delivery.ts').DeliveryScope & {
  experience: Parameters<typeof conceptSheet>[0]
}
type State = {
  stage: string
  waiting?: string[]
  answers: unknown[]
  calls: number
  release?: LiveProof & { source: string }
  releases: { container: string; release: string; running: boolean; port: number }[]
  idea?: string
  pending?: unknown[]
  provider: string
  round: number
  attempt: number
  scope?: Scope | null
  approval?: { digest: string } | null
  files?: Files | null
  visualProof?: { proof: Proof; captures: Captures; source: string } | null
  visualHistory?: Attempt[]
  failure?: string[] | null
  reviews?: unknown
}
type EventDetails = Record<string, unknown>
interface Hooks {
  execute?: typeof worker
  inspect?: typeof registry
  build?: (...args: Parameters<typeof verify>) => Promise<Proof>
  report?: (entry: EventDetails) => void
}
const parse = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
function write(path: string, data: unknown) {
  writeFileSync(path + '.tmp', JSON.stringify(data, null, 2) + '\n')
  renameSync(path + '.tmp', path)
}
export function project(
  root: string,
  { execute = worker, inspect = registry, build = verify, report = () => {} }: Hooks = {},
) {
  mkdirSync(root, { recursive: true })
  const path = join(root, 'state.json')
  const state: State = existsSync(path)
    ? parse(path)
    : { stage: 'empty', answers: [], calls: 0, releases: [], provider: '', round: 0, attempt: 0 }
  const save = () => write(path, state)
  function event(type: string, details = {}) {
    const e = { at: new Date().toISOString(), type, ...details }
    appendFileSync(join(root, 'events.jsonl'), JSON.stringify(e) + '\n')
    report(e)
  }
  function transition(stage: string, details = {}) {
    Object.assign(state, details, { stage })
    save()
    event('stage', { stage })
  }
  function expect(...stages: string[]) {
    if (!stages.includes(state.stage))
      throw Error('Current stage is ' + state.stage + '. Expected ' + stages.join(' or '))
  }
  function start(idea: string, provider: string) {
    expect('empty')
    if (
      !idea?.trim() ||
      (!Object.hasOwn(clients, provider) && !['handoff', 'fixture'].includes(provider))
    )
      throw Error('Specify a provider and a project idea.')
    transition('discovery', { idea, provider, round: 1 })
  }
  function answer(text: string) {
    expect('discovery', 'questions', 'review', 'approved', 'building', 'ready', 'blocked')
    if (!text?.trim()) throw Error('Provide a decision or revision')
    state.answers.push({
      questions: state.pending || [],
      answer: text,
      at: new Date().toISOString(),
    })
    transition('discovery', {
      waiting: [],
      round: state.round + 1,
      visualProof: null,
      reviews: undefined,
      approval: null,
      release: null,
      scope: null,
      pending: [],
      attempt: 0,
      files: null,
      failure: null,
    })
  }
  function approve(code: string, owner: string) {
    expect('review')
    if (!owner?.trim() || digest(state.scope).slice(0, 12) !== code)
      throw Error('Review ID or owner missing or stale')
    transition('approved', {
      approval: { owner, at: new Date().toISOString(), digest: digest(state.scope) },
      attempt: 0,
    })
  }
  async function job<R extends string>(role: R, input: unknown): Promise<Output<R>> {
    const route =
      state.provider === 'fixture'
        ? { provider: 'fixture' }
        : {
            provider:
              role === 'visual' || state.provider === 'handoff'
                ? 'handoff'
                : process.env['LOOM_PROVIDER_' + role.toUpperCase()] || state.provider,
            model: process.env['LOOM_MODEL_' + role.toUpperCase()] || process.env.LOOM_MODEL || '',
          }
    const key =
      role +
      '-' +
      digest([
        role === 'research' ? new Date().toISOString().slice(0, 10) : '',
        route,
        input,
        schemas[role as keyof typeof schemas],
        prompt(role, {}).replace(/\d{4}-\d\d-\d\d/, 'DATE'),
      ]).slice(0, 16)
    const dir = join(root, 'jobs', key)
    mkdirSync(dir, { recursive: true })
    const out = join(dir, 'result.json')
    if (existsSync(out)) {
      const cached = parse(out)
      if (cached.hash !== digest(cached.value)) throw Error('Modified job result ' + key)
      return check(role, cached.value) as Output<R>
    }
    writeFileSync(
      join(dir, 'task.md'),
      prompt(role, input) +
        '\n\nReturn only JSON matching this schema.\n' +
        JSON.stringify(schemas[role as keyof typeof schemas], null, 2),
    )
    const inbox = join(dir, 'answer.json')
    if (route.provider === 'handoff' && !existsSync(inbox)) {
      state.waiting = [...new Set([...(state.waiting ?? []), key])]
      save()
      throw Error('Complete ' + dir + '/task.md and save answer.json beside it.')
    }
    const limit = Number(process.env.LOOM_MAX_CALLS || 30)
    if (!Number.isSafeInteger(limit) || state.calls >= limit)
      throw Error('Model call budget reached. Inspect usage before raising LOOM_MAX_CALLS.')
    state.calls++
    save()
    event('start', { role, key, ...route })
    try {
      const value = check(
        role,
        route.provider === 'handoff'
          ? parse(inbox)
          : await execute(
              role,
              input,
              (type: string, d: EventDetails) => event(type, { role, ...d }),
              { ...route, model: route.model ?? '' },
            ),
      )
      write(out, { hash: digest(value), value })
      state.waiting = state.waiting?.filter((k) => k !== key)
      save()
      event('finish', { role, key })
      return value as Output<R>
    } catch (e) {
      event('failed', { role, key })
      throw e
    }
  }
  async function group<R extends string>(roles: R[], input: unknown) {
    const results = await Promise.allSettled(roles.map((role) => job(role, input)))
    const errors = results.filter((r) => r.status === 'rejected')
    if (errors.length) throw Error(errors.map((r) => r.reason.message).join('\n'))
    return Object.fromEntries(
      results.map((result, i) => {
        if (result.status === 'rejected') throw result.reason
        return [roles[i], result.value]
      }),
    ) as unknown as { [K in R]: Output<K> }
  }
  async function run() {
    expect('discovery', 'approved', 'building')
    state.waiting = []
    save()
    if (state.stage === 'discovery') {
      const brief = { idea: state.idea, answers: state.answers, round: state.round }
      const reports = await group(['product', 'experience', 'research'], brief)
      const pending = Object.values(reports).flatMap((r) => r.questions)
      if (pending.length) return transition('questions', { pending })
      const packages = await inspect(reports.research.packages)
      const lead = await job('lead', { brief, ...reports, packages })
      if (lead.questions.length) return transition('questions', { pending: lead.questions })
      const scope = { brief, ...reports, packages, lead, checkedAt: new Date().toISOString() }
      writeFileSync(join(root, 'concepts.txt'), conceptSheet(reports.experience))
      write(join(root, 'scope.json'), scope)
      return transition('review', { scope })
    }
    expect('approved', 'building')
    if (
      !state.scope ||
      !state.approval ||
      digest(state.scope) !== state.approval.digest ||
      digest(parse(join(root, 'scope.json'))) !== state.approval.digest
    )
      throw Error('Scope changed. Revise and review before building.')
    const scope = state.scope
    transition('building')
    if (!state.files) {
      const parts = await group(lanes, scope)
      const integration = await job('integrate', { scope, parts })
      state.files = Object.fromEntries(
        [...Object.values(parts), integration].flatMap((p) =>
          p.files.map((f: { path: string; content: string }) => [f.path, f.content]),
        ),
      )
      save()
    }
    while (true) {
      if (state.failure) {
        if (state.attempt >= 2) return transition('blocked')
        const patch = await job('repair', {
          scope,
          files: state.files,
          failure: state.failure,
          attempt: state.attempt + 1,
        })
        for (const f of patch.files) state.files[f.path] = f.content
        state.failure = null
        state.reviews = undefined
        state.attempt++
        save()
      }
      await formatSources(state.files)
      save()
      const reviews = await group(['quality', 'audit'], { scope, files: state.files })
      state.reviews = reviews
      const issues = Object.values(reviews).flatMap((r) => r.issues)
      if (issues.length) state.failure = issues
      else {
        event('verification', { attempt: state.attempt })
        try {
          if (!state.visualProof) {
            const proof = await build(root, state.files, scope)
            const captures =
              state.provider === 'fixture' && !proof.browser
                ? []
                : archive(root, proof.browser ?? [], state.round, state.attempt)
            state.visualProof = { proof, captures, source: digest(state.files) }
            save()
          }
        } catch (e) {
          if (!(e instanceof Error)) throw e
          if (
            /Docker unavailable|ENOENT|(?:cannot|failed to) connect to the docker|docker daemon is not running|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|ENOTFOUND/i.test(
              e.message,
            )
          )
            throw e
          state.failure = [e.message]
        }
        if (!state.failure) {
          if (!state.visualProof) throw Error('Missing proof')
          const { proof, captures, source } = state.visualProof
          if (source !== digest(state.files)) throw Error('Candidate changed during visual review')
          state.visualHistory ??= []
          const history = state.visualHistory
          const previous = history.at(-1)
          if (proof.browser || state.provider !== 'fixture') {
            verifyCaptures(captures)
            if (previous) verifyCaptures(previous.captures)
          }
          if (proof.browser) assertMatrix(plan(scope.lead.journeys), proof.browser)
          const baseline = history.findLast(
            (r) => r.accepted && r.design === digest(scope.experience),
          )
          const regression = proof.browser ? assess(captures, baseline?.captures) : undefined
          const visual: Verdict = await job('visual', {
            design: scope.experience,
            captures,
            baseline: baseline?.captures ?? 'No previous baseline',
            previousFindings: previous?.visual.findings ?? [],
            source,
            round: state.round,
            attempt: state.attempt,
            regression,
          })
          if (regression) {
            visual.comparison += '\n' + regression.comparison
            visual.findings.push(...regression.findings)
          }
          history.push({
            accepted: !visual.findings.some((f) => f.severity === 'blocking'),
            design: digest(scope.experience),
            round: state.round,
            attempt: state.attempt,
            visual,
            captures,
            source,
          })
          state.visualProof = null
          write(join(root, 'visual-history.json'), history)
          const blockers = visual.findings.filter((f) => f.severity === 'blocking')
          if (blockers.length)
            state.failure = blockers.map((f) => [f.location, f.observation, f.fix].join(' · '))
          else {
            const release = { ...proof, scope: state.approval.digest, source }
            write(join(root, 'evidence.json'), {
              release,
              reviews,
              visualHistory: history,
              approval: state.approval,
            })
            return transition('ready', { release })
          }
        }
      }
      save()
      event('repair-needed', { attempt: state.attempt, reason: state.failure })
    }
  }
  return { state, start, approve, answer, run, save, event, transition }
}
