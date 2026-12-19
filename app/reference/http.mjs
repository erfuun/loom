import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
export function requireThat(ok, status, code) {
  if (!ok) throw Object.assign(Error(code), { status })
}
export function serve(root, api) {
  const csrf = randomUUID()
  return createServer(async (req, res) => {
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, {
        'Content-Type': type,
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
      })
      res.end(type === 'application/json' ? JSON.stringify(body) : body)
    }
    try {
      const host = req.headers.host
      requireThat(
        ['127.0.0.1', 'localhost'].some((h) => host === h + ':' + req.socket.localPort) ||
          (process.env.CONTAINER === '1' && /^127\.0\.0\.1:\d+$/.test(host)),
        403,
        'INVALID_HOST',
      )
      const u = new URL(req.url, 'http://' + host)
      const p = u.pathname
      if (req.method === 'GET') {
        if (p === '/health' || p === '/ready') return send(200, { ready: true })
        if (p === '/api/token') return send(200, { csrf })
        const shared = {
          '/tehran.svg': 'image/svg+xml',
          '/tile.svg': 'image/svg+xml',
          '/ui.js': 'text/javascript; charset=utf-8',
          '/locale.js': 'text/javascript; charset=utf-8',
          '/vazirmatn-arabic-wght-normal.woff2': 'font/woff2',
          '/LICENSE': 'text/plain',
          '/locale.css': 'text/css',
        }
        if (Object.hasOwn(shared, p))
          return send(200, readFileSync(new URL('./public' + p, import.meta.url)), shared[p])
        const types = {
          '/': 'text/html; charset=utf-8',
          '/client.js': 'text/javascript',
          '/style.css': 'text/css',
        }
        if (types[p])
          return send(
            200,
            readFileSync(new URL(p === '/' ? 'index.html' : p.slice(1), root)),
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
        requireThat(raw.length <= 65536, 413, 'BODY_TOO_LARGE')
      }
      let body = {}
      try {
        if (raw) body = JSON.parse(raw)
      } catch {
        requireThat(false, 400, 'MALFORMED_JSON')
      }
      requireThat(body && typeof body === 'object' && !Array.isArray(body), 400, 'INVALID_BODY')
      const result = await api({
        p,
        query: u.searchParams,
        method: req.method,
        body,
        headers: req.headers,
        res,
      })
      send(res.statusCode, result)
    } catch (e) {
      const status = e.status || 500
      send(status, {
        code: e.status ? e.message : 'INTERNAL_ERROR',
        retryable: status === 503 || status === 429,
      })
    }
  })
}
