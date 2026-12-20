import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { browse } from '../engine/browser.ts'

async function withFixtureServer(
  flicker: boolean,
  run: (url: string) => Promise<void>,
): Promise<void> {
  let state = 'ready'
  const server = createServer((req, res) => {
    const path = new URL(req.url || '/', 'http://127.0.0.1').pathname
    if (path === '/api/items' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify([{ id: 'A1', status: state }]))
      return
    }
    if (path === '/api/items' && req.method === 'POST') {
      state = 'done'
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ id: 'A1', status: state }))
      return
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(`<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="robots" content="noindex" />
  <title>Screenshot Stability Fixture</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #fff; color: #111; }
    main { padding: 16.3px; }
    button { border: 1px solid #999; border-radius: 6px; background: #eee; color: #111; padding: 8px 12px; }
    button:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }
    #flicker { width: 40px; height: 20px; background: #111; }
  </style>
</head>
<body>
  <main>
    <h1>Fixture</h1>
    <button type="button" data-loom-language>English</button>
    <button type="button" id="pick" data-loom-key="A1">Select A1</button>
    <button type="button" id="submit" data-loom-key="A1">Save</button>
    <p id="error" hidden>Temporary failure</p>
    <p id="outcome" hidden></p>
    ${flicker ? '<div id="flicker"></div>' : ''}
  </main>
  <script>
    const html = document.documentElement;
    const apply = (l) => { html.lang = l; html.dir = l === 'en' ? 'ltr' : 'rtl'; };
    apply(localStorage.getItem('lang') || 'fa');
    document.querySelector('[data-loom-language]').addEventListener('click', () => {
      const next = html.lang === 'en' ? 'fa' : 'en';
      localStorage.setItem('lang', next);
      apply(next);
    });
    const out = document.querySelector('#outcome');
    const err = document.querySelector('#error');
    document.querySelector('#submit').addEventListener('click', async () => {
      err.hidden = true;
      const r = await fetch('/api/items', { method: 'POST' });
      if (!r.ok) { err.hidden = false; return; }
      out.textContent = 'Saved A1';
      out.hidden = false;
    });
    ${
      flicker
        ? 'let tick = 0; setInterval(() => { document.querySelector("#flicker").style.background = ++tick % 2 ? "#e11d48" : "#111"; }, 10);'
        : ''
    }
  </script>
</body>
</html>`)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as AddressInfo).port
  try {
    await run(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

const task = {
  id: 'AC-1',
  actor: 'Tester',
  initial: 'Item A1 is ready.',
  read: '/api/items',
  write: '/api/items',
  method: 'POST',
  key: 'id',
  field: 'status',
  from: 'ready',
  to: 'done',
  submit: '#submit',
  outcome: '#outcome',
  fa: 'ذخیره شد',
  en: 'Saved',
  error: '#error',
  effects: [],
  prepare: [{ selector: '#pick', action: 'click', value: 'A1' }],
  subsequent: [],
  routes: [],
}

test('browse keeps stable Chromium touch captures passing and still rejects flickering renders', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'loom-browser-'))
  try {
    await withFixtureServer(false, async (url) => {
      const result = await browse(url, dir, task, 375, 'en', 'private', 'chromium', '')
      assert.equal(result.passed, true)
    })
    await withFixtureServer(true, async (url) => {
      await assert.rejects(
        () => browse(url, dir, task, 375, 'en', 'private', 'chromium', ''),
        /Unstable rendering/,
      )
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
