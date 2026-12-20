import { z } from 'zod'
z.config({ jitless: true })
export const gate = z.looseObject({
  name: z.string(),
  ok: z.boolean(),
  reason: z.string().optional(),
})
export const run = z.object({ head: z.string(), checks: z.array(gate) })
const history = z.looseObject({
  action: z.string(),
  actor: z.string(),
  at: z.number(),
  detail: z.looseObject({ head: z.string().nullish(), checks: z.array(gate).optional() }),
  body: z.string().nullish(),
})
export const change = z.looseObject({
  id: z.string(),
  repo: z.number(),
  number: z.number(),
  version: z.number(),
  title: z.string(),
  state: z.string(),
  labels: z.array(z.string()),
  repairs: z.number(),
  digest: z.string().optional(),
  scope: z.record(z.string(), z.string()).optional(),
  head: z.string().nullish(),
  checks: z.array(gate),
  url: z.string().optional(),
  pr: z.looseObject({ url: z.string().optional() }).nullish(),
  path: z.string().optional(),
  diff: z.string().optional(),
  reviews: z.array(z.unknown()).optional(),
  approved: z.object({ actor: z.string(), digest: z.string() }).nullish(),
  branch: z.string().optional(),
  base: z.string().optional(),
  image: z.string().optional(),
})
export const detail = change.extend({
  events: z.array(history),
  rehearsal: z.array(run).optional(),
})
export type Change = z.infer<typeof change>
export type HistoryItem = z.infer<typeof history>
export type Run = z.infer<typeof run>
