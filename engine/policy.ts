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
export type Journey = z.infer<typeof scenario>
export function plan(input: unknown) {
  const tests = z.array(scenario).min(1).parse(input)
  if (new Set(tests.map((t) => t.id)).size !== tests.length || tests.some((t) => t.from === t.to))
    throw Error('Duplicate or vacuous journey')
  for (const test of tests) {
    const seen = new Set<string>(),
      keys = new Map<string, string>()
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
  return tests
}
export function matrix(tests: Journey[]) {
  return engines.flatMap((engine) =>
    languages.flatMap((lang) =>
      widths.flatMap((width) =>
        tests.map((test) => ({
          engine,
          lang,
          width,
          test,
          key: [engine, lang, width, test.id].join('-'),
        })),
      ),
    ),
  )
}
export function assertMatrix(tests: Journey[], results: Array<{ key: string; passed: boolean }>) {
  const expected = matrix(tests)
  if (
    results.length !== expected.length ||
    expected.some((c) => !results.some((r) => r.key === c.key && r.passed === true))
  )
    throw Error('Incomplete browser evidence')
}
function rules(test: Journey) {
  return [{ ...test, record: '$selected' }, ...test.effects]
}
export function reads(test: Journey) {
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
export function unchanged(test: Journey, a: Snapshot, b: Snapshot) {
  return reads(test).every((path) => {
    const key = rules(test).find((r) => r.read === path)?.key
    if (!key) throw Error('Missing read key')
    return isDeepStrictEqual(index(a[path], key), index(b[path], key))
  })
}
export function verifyEffects(test: Journey, before: Snapshot, selected: string, after?: Snapshot) {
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
