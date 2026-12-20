import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
export const engines = ['chromium', 'firefox', 'webkit'] as const
export const widths = [375, 768, 1440] as const
export const languages = ['fa', 'en'] as const
const text = z.string().trim().min(1)
const endpoint = text.regex(/^\/api\/[\w/-]+$/)
const effect = z.strictObject({
  read: endpoint,
  key: text,
  record: text,
  field: text,
  from: text,
  to: text,
})
const scenario = z.strictObject({
  id: text.regex(/^AC-[1-9]\d*$/),
  actor: text,
  initial: text,
  read: endpoint,
  write: endpoint,
  method: z.enum(['POST', 'PATCH', 'PUT', 'DELETE']),
  key: text,
  field: text,
  from: text,
  to: text,
  submit: text,
  outcome: text,
  fa: text,
  en: text,
  error: text,
  effects: z.array(effect).default([]),
  prepare: z.array(
    z.strictObject({ selector: text, action: z.enum(['click', 'fill']), value: z.string() }),
  ),
})
const next = scenario
  .omit({ id: true, actor: true, initial: true })
  .extend({ selection: z.enum(['same', 'choose']) })

const branch = z.strictObject({
  name: text.regex(/^[a-z][a-z0-9-]{0,31}$/),
  field: text,
  equals: text,
  prepare: scenario.shape.prepare,
  parallel: z.array(next).max(2),
  finish: z.array(next).min(1),
})
const journey = scenario.extend({
  subsequent: z.array(next).default([]),
  routes: z.array(branch).max(12).default([]),
})
export function variants(task: Journey) {
  if (!task.routes.length) return [{ suffix: '', task, route: undefined, parallel: [] }]
  return task.routes.flatMap((route) =>
    (route.parallel.length ? [0, 1] : [0]).map((first) => {
      const parallel = first ? [...route.parallel].reverse() : route.parallel
      return {
        suffix: '-' + route.name + '-' + first,
        route,
        parallel,
        task: {
          ...task,
          prepare: [...route.prepare, ...task.prepare],
          subsequent: [...parallel, ...route.finish],
        },
      }
    }),
  )
}
export function decide(task: Journey, snapshot: Snapshot, selected: string) {
  const row = index(snapshot[task.read], task.key).get(selected)
  const field = task.routes[0].field
  const value = row && Object.hasOwn(row, field) ? row[field] : undefined
  const route = task.routes.find((r) => r.equals === String(value))
  if (!route || !['string', 'number', 'boolean'].includes(typeof value))
    throw Error('Uncovered decision')
  return route.name
}
export function observed(task: Journey) {
  return variants(task).flatMap((v) => stages(v.task))
}

export type Journey = z.infer<typeof journey>
export type Step = z.infer<typeof scenario>
export function stages(test: Journey) {
  return [
    test,
    ...test.subsequent.map((step) => ({
      ...step,
      id: test.id,
      actor: test.actor,
      initial: test.initial,
    })),
  ]
}
export function plan(input: unknown) {
  const tests = z.array(journey).min(1).parse(input)
  if (new Set(tests.map((t) => t.id)).size !== tests.length || tests.some((t) => t.from === t.to))
    throw Error('Duplicate or vacuous journey')
  for (const task of tests) {
    const keys = new Map<string, string>()

    const routes = task.routes
    if (
      routes.length &&
      (task.subsequent.length ||
        routes.length < 2 ||
        new Set(routes.map((r) => r.name)).size !== routes.length ||
        new Set(routes.map((r) => r.equals)).size !== routes.length ||
        routes.some((r) => r.field !== routes[0].field))
    )
      throw Error('Ambiguous or incomplete routes')
    for (const { parallel } of routes) {
      if (!parallel.length) continue
      const [a, b] = parallel
      if (
        !b ||
        parallel.some((t) => t.selection !== 'same' || t.prepare.length) ||
        a.write === b.write ||
        a.submit === b.submit ||
        a.error === b.error ||
        a.outcome === b.outcome ||
        rules(a).some((x) =>
          rules(b).some(
            (y) =>
              x.read === y.read &&
              (x.field === y.field || [x.from, x.to, y.from, y.to].includes('$absent')),
          ),
        )
      )
        throw Error('Conflicting parallel paths')
    }
    for (const test of observed(task)) {
      const seen = new Set<string>()
      for (const rule of rules(test)) {
        const k = JSON.stringify([rule.read, rule.record, rule.field])
        if (
          seen.has(k) ||
          (rule.record === '$new' && rule.from !== '$absent') ||
          rule.from === rule.to ||
          rule.field === rule.key ||
          (keys.has(rule.read) && keys.get(rule.read) !== rule.key)
        )
          throw Error('Conflicting or empty effect')
        seen.add(k)
        keys.set(rule.read, rule.key)
      }
    }
  }
  return tests
}
export function verifyStage(
  task: Journey,
  i: number,
  selected: string,
  prior: string | undefined,
  before: Snapshot,
  after: Snapshot,
) {
  const all = stages(task),
    step = all[i]
  if (!step || (i > 0 && task.subsequent[i - 1].selection === 'same' && selected !== prior))
    throw Error('Selection changed between submits')
  const id = verifyEffects(step, before, selected, after)
  for (const other of observed(task))
    for (const r of rules(other)) {
      if (
        !reads(step).includes(r.read) &&
        !isDeepStrictEqual(index(before[r.read], r.key), index(after[r.read], r.key))
      )
        throw Error('Unexpected cross-step change')
    }
  return id
}
export function matrix(tests: Journey[]) {
  return engines.flatMap((engine) =>
    languages.flatMap((lang) =>
      widths.flatMap((width) =>
        tests.flatMap((test) =>
          variants(test).map(({ suffix }) => ({
            suffix,
            engine,
            lang,
            width,
            test,
            key: [engine, lang, width, test.id].join('-') + suffix,
          })),
        ),
      ),
    ),
  )
}
export function assertMatrix(
  tests: Journey[],
  results: Array<{
    key: string
    passed: boolean
    decision?: string
    joined?: boolean
    overlap?: string[]
    persisted?: boolean
    submissions?: Array<{ attempts: number; step: number; write?: string; selected?: string }>
  }>,
) {
  const expected = matrix(tests)
  if (
    results.length !== expected.length ||
    expected.some(
      (c) =>
        !results.some(
          (r) =>
            r.key === c.key &&
            r.passed === true &&
            (c.suffix
              ? validRoute(c.test, c.suffix, r)
              : !c.test.subsequent.length ||
                (r.submissions?.length === stages(c.test).length &&
                  r.submissions.every((s, i) => s.step === i + 1 && s.attempts === 2))),
        ),
    )
  )
    throw Error('Incomplete browser evidence')
}
function rules(test: Step | z.infer<typeof next>) {
  return [{ ...test, record: '$selected' }, ...test.effects]
}
export function reads(test: Step) {
  return [...new Set(rules(test).map((r) => r.read))]
}
type Snapshot = Record<string, unknown>
function index(value: unknown, key: string) {
  const rows = new Map<string, Record<string, unknown>>()
  for (const row of z.array(z.record(z.string(), z.unknown())).parse(value)) {
    const id = row[key]
    if (
      !(typeof id === 'number' || typeof id === 'string') ||
      !String(id).trim() ||
      rows.has(String(id))
    )
      throw Error('Missing or duplicate record key')
    rows.set(String(id), row)
  }
  return rows
}
export function unchanged(test: Step, a: Snapshot, b: Snapshot) {
  return reads(test).every((path) => {
    const key = rules(test).find((r) => r.read === path)?.key
    if (!key) throw Error('Missing read key')
    return isDeepStrictEqual(index(a[path], key), index(b[path], key))
  })
}
export function verifyEffects(test: Step, before: Snapshot, selected: string, after?: Snapshot) {
  if (!selected.trim()) throw Error('Missing selection')
  for (const path of reads(test)) {
    const effects = rules(test).filter((r) => r.read === path)
    const key = effects[0].key
    const a = index(before[path], key),
      b = after ? index(after[path], key) : undefined
    const checked = new Set<string>()
    const assigned = effects.filter((r) => r.record === '$new')
    let created: string | undefined
    if (assigned.length) {
      if (!assigned.some((r) => r.to === '$selected'))
        throw Error('New record must link to selection')
      if (b) {
        const ids = [...b.keys()].filter((id) => !a.has(id))
        if (ids.length !== 1) throw Error('Expected one assigned record')
        created = ids[0]
      }
    }
    const resolve = (record: string) =>
      record === '$selected' ? selected : record === '$new' ? created : record

    for (const rule of effects) {
      const id = resolve(rule.record)
      if (id === undefined) continue
      const old = a.get(id),
        next = b?.get(id)
      const matches = (row: typeof old, v: string) =>
        v === '$absent'
          ? !row
          : row &&
            Object.hasOwn(row, rule.field) &&
            ['string', 'boolean', 'number'].includes(typeof row[rule.field]) &&
            String(row[rule.field]) === (v === '$selected' ? selected : v)
      if (!matches(old, rule.from) || (b && !matches(next, rule.to)))
        throw Error('Unexpected transition at ' + path + ' ' + rule.field)
      const target = JSON.stringify([id, rule.field])
      if (
        checked.has(target) ||
        (old && next && isDeepStrictEqual(old[rule.field], next[rule.field]))
      )
        throw Error('Duplicate or vacuous effect')
      checked.add(target)
    }
    if (!b) continue
    for (const id of new Set([...a.keys(), ...b.keys()])) {
      const old = a.get(id),
        next = b.get(id)
      if (!old || !next) {
        if (!effects.some((r) => resolve(r.record) === id))
          throw Error('Unexpected create or delete')
        continue
      }
      for (const field of new Set([...Object.keys(old), ...Object.keys(next)]))
        if (
          !isDeepStrictEqual(old[field], next[field]) &&
          !checked.has(JSON.stringify([id, field]))
        )
          throw Error('Unexpected side effect at ' + path + ' ' + field)
    }
  }
  return selected
}
export function verifyTransition(test: Journey, before: unknown, after: unknown) {
  const a = index(before, test.key),
    b = index(after, test.key)
  const changed = [...new Set([...a.keys(), ...b.keys()])].filter(
    (id) => !isDeepStrictEqual(a.get(id), b.get(id)),
  )
  if (changed.length !== 1) throw Error('Expected one changed record')
  return verifyEffects(test, { [test.read]: before }, changed[0], { [test.read]: after })
}
export const required = [
  'react',
  'react-dom',
  '@mantine/core',
  '@mantine/form',
  '@mantine/hooks',
  'hono',
  '@hono/node-server',
  'zod',
  'typescript',
  '@types/node',
  '@types/react',
  '@types/react-dom',
  'vite',
]

function validRoute(task: Journey, suffix: string, r: Parameters<typeof assertMatrix>[1][number]) {
  const v = variants(task).find((x) => x.suffix === suffix)
  if (
    !v ||
    r.decision !== v.route?.name ||
    !r.persisted ||
    r.joined !== !!v.parallel.length ||
    !isDeepStrictEqual(
      r.overlap,
      v.parallel.map((p) => p.write),
    )
  )
    return false
  const steps = stages(v.task)
  const rows = r.submissions
  return (
    rows?.length === steps.length &&
    rows.every(
      (row, i) =>
        row.step === i + 1 &&
        row.write === steps[i].write &&
        row.selected &&
        (!i ||
          v.task.subsequent[i - 1].selection === 'choose' ||
          row.selected === rows[i - 1].selected) &&
        row.attempts === (i === 1 && v.parallel.length ? 1 : 2),
    )
  )
}
