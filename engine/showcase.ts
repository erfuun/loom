import { project } from './flow.ts'
import { fixture, idea } from './fixture.ts'
import { resolve } from 'node:path'
import { warehouse } from './warehouse.ts'
const fulfillment = process.argv.includes('--warehouse')
const id = (fulfillment ? 'warehouse-' : 'lesson-') + Date.now()
const root = resolve('.loom', id)
console.log('Scripted lesson. No language models or real approvals. Run ID', id)
const flow = project(root, { execute: fulfillment ? warehouse : fixture, report: console.log })
flow.start(
  fulfillment ? 'Allocate synthetic orders, handle backorders and release to packing' : idea,
  'fixture',
)
await flow.run()
console.log(flow.state.pending)
flow.answer(
  fulfillment
    ? 'Require both inventory and packing station. Backorder unavailable items.'
    : 'Reject duplicate reservations.',
)
await flow.run()
flow.approve(
  (await import('./protocol.ts')).digest(flow.state.scope).slice(0, 12),
  'Scripted classroom example',
)
await flow.run()
if (!flow.state.release || flow.state.stage !== 'ready')
  throw Error(JSON.stringify(flow.state.failure))
console.log('Verified application', flow.state.release.dir, flow.state.release.health)
