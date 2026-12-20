import { stripTypeScriptTypes } from 'node:module'
import { Hono } from 'hono'
import { createAdaptorServer, type HttpBindings } from '@hono/node-server'
import type { IncomingHttpHeaders } from 'node:http'
type Route = {
  p: string
  query: URLSearchParams
  method: string
  body: Record<string, unknown>
  headers: IncomingHttpHeaders
  res: { statusCode: number; setHeader: (key: string, value: string) => void }
}
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
export function requireThat(ok: unknown, status: number, code: string): asserts ok {
  if (!ok) throw Object.assign(Error(code), { status })
}
export function serve(root: URL, api: (route: Route) => unknown) {
  const csrf = randomUUID()
  const app = new Hono<{ Bindings: HttpBindings }>()
  app.all('*', async (c) => {
    const req = c.env.incoming
    const headers = new Headers()
    const res = { statusCode: 200, setHeader: (k: string, v: string) => headers.set(k, v) }
    const send = (status: number, body: unknown, type = 'application/json') => {
      for (const [k, v] of Object.entries({
        'Content-Type': type,
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
      }))
        headers.set(k, v)
      return new Response(
        type === 'application/json'
          ? JSON.stringify(body)
          : typeof body === 'string'
            ? body
            : new Uint8Array(body as Buffer),
        { status, headers },
      )
    }
    try {
      const host = req.headers.host || ''
      requireThat(
        ['127.0.0.1', 'localhost'].some((h) => host === h + ':' + req.socket.localPort) ||
          (process.env.CONTAINER === '1' && /^127\.0\.0\.1:\d+$/.test(host)),
        403,
        'INVALID_HOST',
      )
      const u = new URL(c.req.url, 'http://' + host)
      const p = u.pathname
      if (req.method === 'GET') {
        if (p === '/health' || p === '/ready') return send(200, { ready: true })
        if (p === '/api/token') return send(200, { csrf })
        const shared: Record<string, string> = {
          '/tehran.svg': 'image/svg+xml',
          '/tile.svg': 'image/svg+xml',
          '/ui.js': 'text/javascript; charset=utf-8',
          '/locale.js': 'text/javascript; charset=utf-8',
          '/vazirmatn-arabic-wght-normal.woff2': 'font/woff2',
          '/LICENSE': 'text/plain',
          '/locale.css': 'text/css',
        }
        if (p === '/ui.js' || p === '/locale.js')
          return send(
            200,
            stripTypeScriptTypes(
              readFileSync(new URL('./public' + p.slice(0, -3) + '.ts', import.meta.url), 'utf8'),
            ),
            shared[p],
          )
        if (Object.hasOwn(shared, p))
          return send(200, readFileSync(new URL('./public' + p, import.meta.url)), shared[p])
        const types: Record<string, string> = {
          '/': 'text/html; charset=utf-8',
          '/client.js': 'text/javascript',
          '/style.css': 'text/css',
        }
        if (Object.hasOwn(types, p))
          return send(
            200,
            readFileSync(
              new URL(
                p === '/'
                  ? 'index.html'
                  : p === '/client.js'
                    ? '../dist/web/client.js'
                    : p.slice(1),
                root,
              ),
            ),
            types[p],
          )
      } else {
        requireThat(
          req.headers.origin === 'http://' + host && req.headers['x-csrf-token'] === csrf,
          403,
          'INVALID_ORIGIN',
        )
      }
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        requireThat(
          raw.length <= (/^\/api\/ai\/[a-z0-9-]+\/handoff$/.test(p) ? 4000000 : 65536),
          413,
          'BODY_TOO_LARGE',
        )
      }
      let body: Record<string, unknown> = {}
      try {
        if (raw) body = JSON.parse(raw)
      } catch {
        requireThat(false, 400, 'MALFORMED_JSON')
      }
      requireThat(body && typeof body === 'object' && !Array.isArray(body), 400, 'INVALID_BODY')
      const result = await api({
        p,
        query: u.searchParams,
        method: c.req.method,
        body,
        headers: req.headers,
        res,
      })
      if (result instanceof Response) return result
      return send(
        res.statusCode,
        result,
        Buffer.isBuffer(result) ? 'image/png' : 'application/json',
      )
    } catch (e) {
      const known = e instanceof Error && 'status' in e && typeof e.status === 'number'
      const status = known ? Number(e.status) : 500
      return send(status, {
        code: known ? e.message : 'INTERNAL_ERROR',
        retryable: status === 503 || status === 429,
      })
    }
  })
  return createAdaptorServer({ fetch: app.fetch })
}
