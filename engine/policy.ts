import { z } from 'zod'
export const engines = ['chromium', 'firefox', 'webkit'] as const
export const widths = [375, 768, 1440] as const
export const languages = ['fa', 'en'] as const
const text = z.string().trim().min(1)
const endpoint = text.regex(/^\/api\/[\w/-]+$/)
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
  prepare: z.array(
    z.strictObject({ selector: text, action: z.enum(['click', 'fill']), value: z.string() }),
  ),
})
export type Journey = z.infer<typeof scenario>
export function plan(input: unknown) {
  const tests = z.array(scenario).min(1).parse(input)
  if (new Set(tests.map((t) => t.id)).size !== tests.length || tests.some((t) => t.from === t.to))
    throw Error('Duplicate or vacuous journey')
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
export function verifyTransition(test: Journey, before: unknown, after: unknown) {
  const list = z.array(z.record(z.string(), z.unknown()))
  const a = list.parse(before),
    b = list.parse(after)
  for (const rows of [a, b]) {
    const ids = rows.map((row) => row[test.key])
    if (
      ids.some((id) => !['string', 'number'].includes(typeof id) || String(id).trim() === '') ||
      new Set(ids).size !== rows.length
    )
      throw Error('Missing or duplicate record key')
  }
  const changed = b.filter((v, i) => JSON.stringify(v) !== JSON.stringify(a[i]))
  if (a.length !== b.length || changed.length !== 1)
    throw Error('Expected exactly one changed record')
  const i = b.indexOf(changed[0])
  if (
    !Object.hasOwn(a[i], test.key) ||
    a[i][test.key] !== b[i][test.key] ||
    String(a[i][test.field]) !== test.from ||
    String(b[i][test.field]) !== test.to
  )
    throw Error('Wrong record or transition')
  return String(b[i][test.key])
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
