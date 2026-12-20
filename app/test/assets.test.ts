import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { serve } from '../reference/http.ts'

test('both interfaces serve the shared icons and artwork with strict MIME types', async (t) => {
  for (const path of ['../public/', '../reference/public/']) {
    const server = serve(new URL(path, import.meta.url), () => {}).listen(0, '127.0.0.1')
    t.after(() => server.close())
    await once(server, 'listening')
    for (const [asset, type] of [
      ['ui.js', 'text/javascript'],
      ['tile.svg', 'image/svg+xml'],
    ]) {
      const res = await fetch(
        'http://127.0.0.1:' +
          (server.address() as import('node:net').AddressInfo).port +
          '/' +
          asset,
      )
      assert.equal(res.status, 200)
      assert.equal(res.headers.get('content-type')?.split(';')[0], type)
      assert.ok((await res.text()).length)
    }
  }
})
