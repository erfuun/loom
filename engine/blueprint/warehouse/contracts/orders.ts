import { z } from 'zod'
export const input = z.strictObject({ id: z.string().min(1).max(32) })
export const order = input.extend({
  available: z.boolean(),
  state: z.enum(['pending', 'allocated', 'queued', 'released']),
  inventory: z.enum(['pending', 'reserved']),
  station: z.enum(['pending', 'assigned']),
})
export const orders = z.array(order)
export type Order = z.infer<typeof order>
