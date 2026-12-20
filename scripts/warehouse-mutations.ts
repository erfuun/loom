import { build } from 'vite'
import { serve } from '@hono/node-server'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { createApp } from '../engine/blueprint/warehouse/server/api.ts'
import { warehouse, fulfillment } from '../engine/warehouse.ts'
import { materialize } from '../engine/delivery.ts'
import { browse } from '../engine/browser.ts'

const web = await warehouse('web', {})
assert.ok('files' in web && web.files)
const source: Record<string, string> = Object.fromEntries(web.files.map((f) => [f.path, f.content]))
const original = source['web/main.tsx']
const gate = "row.inventory !== 'reserved' || row.station !== 'assigned'"
const mutations: [string, string, RegExp][] = [
  ['early join', original.replace(gate, 'false'), /Early join/],
  [
    'serialized requests',
    original.replace(
      "update('busy')",
      "if(action==='station' && row?.inventory!=='reserved')return;update('busy')",
    ),
    /Missing concurrent request/,
  ],
  [
    'wrong branch',
    original.replace('{row.available ? (', '{!row.available ? ('),
    /Inactive branch is actionable/,
  ],
  ['lost write', original, /Unexpected transition at .* inventory/],
  [
    'duplicate write',
    original.replace(
      "update('busy')",
      "if(action==='reserve')void fetch('/api/reserve',{method:'POST',body:JSON.stringify({id})}).catch(()=>{});update('busy')",
    ),
    /Unsafe partial failure|Duplicate parallel write/,
  ],
]
for (const [name, code, reason] of mutations) {
  if (name !== 'lost write') assert.notEqual(code, original)
  const dir = mkdtempSync(resolve('.loom-mutation-'))
  const { app, db } = createApp(':memory:')
  try {
    if (name === 'lost write')
      db.exec(
        'CREATE TRIGGER lose_reservation AFTER INSERT ON inventory BEGIN DELETE FROM inventory WHERE id=NEW.id; END',
      )
    materialize(dir, {
      ...source,
      'web/main.tsx': code,
      'contracts/orders.ts': readFileSync('engine/blueprint/warehouse/contracts/orders.ts'),
    })
    await build({ root: join(dir, 'web'), configFile: false, logLevel: 'error' })
    app.get('/', (c) => c.html(readFileSync(join(dir, 'web/dist/index.html'), 'utf8')))
    app.get('/vazirmatn.woff2', (c) =>
      c.body(readFileSync('app/reference/public/vazirmatn-arabic-wght-normal.woff2'), 200, {
        'Content-Type': 'font/woff2',
      }),
    )
    app.get('/assets/:file', (c) => {
      const file = c.req.param('file')
      if (!/^[\w.-]+\.(js|css)$/.test(file)) return c.notFound()
      return c.body(readFileSync(join(dir, 'web/dist/assets', file)), 200, {
        'Content-Type': file.endsWith('js') ? 'text/javascript' : 'text/css',
      })
    })
    const server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' })
    try {
      await once(server, 'listening')
      const address = server.address()
      assert.ok(address && typeof address === 'object')
      await assert.rejects(
        browse(
          'http://127.0.0.1:' + address.port,
          dir,
          fulfillment,
          768,
          'fa',
          'private',
          'chromium',
          '-stock-0',
        ),
        reason,
      )
      console.log('Rejected warehouse mutation', name)
    } finally {
      server.close()
    }
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
}
