import { z } from 'zod'
z.config({ jitless: true })
export const version = 1
const text = z.string().trim().min(1)
const name = text.max(60)
const attributes = {
  priority: z.enum(['High', 'Medium', 'Low']),
  assignee: text,
  label: text.max(40),
}
const status = z.enum(['Open', 'In progress', 'In review', 'Done'])
const issue = z.strictObject({
  id: z.number().int().positive(),
  title: text,
  ...attributes,
  status,
  version: z.number().int().positive(),
  titleFa: text.optional(),
})
const empty = z.strictObject({})
const view = z.strictObject({ name, filter: text.max(100), kind: z.literal('status').optional() })
const identity = z.strictObject({ name })
const history = z.strictObject({
  id: z.number(),
  issue: z.number(),
  actor: text,
  note: text,
  at: z.number(),
  kind: z.string().nullable(),
  noteFa: text.optional(),
})
export function contract(path: string, method: string): [z.ZodType, z.ZodType] {
  switch (method + ' ' + path.split('?')[0].replace(/\/\d+(?=\/|$)/, '/:id')) {
    case 'POST session':
      return [identity, identity]
    case 'POST members':
      return [identity.extend({ add: z.boolean() }), z.array(text)]
    case 'GET views':
      return [empty, z.array(view)]
    case 'POST views':
      return [view, identity]
    case 'DELETE views':
      return [identity, empty]
    case 'GET issues':
      return [
        empty,
        z.strictObject({
          user: text,
          members: z.array(text),
          rows: z.array(issue.extend({ activity: z.number() })),
          enabled: z.boolean(),
          counts: z.record(z.string(), z.number()),
          sample: z.boolean(),
        }),
      ]
    case 'POST issues':
      return [z.strictObject({ ...attributes, title: text.max(150) }), issue]
    case 'GET issues/:id':
      return [empty, issue.extend({ history: z.array(history) })]
    case 'PATCH issues/:id':
      return [
        z
          .strictObject({ ...attributes, status, title: text.max(150) })
          .partial()
          .extend({ version: z.number().int().positive() }),
        issue,
      ]
    case 'POST issues/:id/comments':
      return [z.strictObject({ note: text.max(1000) }), empty]
    default:
      return [empty, empty]
  }
}

export type Issue = z.infer<typeof issue>
export type Board = {
  user: string
  members: string[]
  enabled: boolean
  sample: boolean
  counts: Record<string, number>
  rows: (Issue & { activity: number })[]
}
export type Detail = Issue & { history: z.infer<typeof history>[] }
export type View = z.infer<typeof view>
