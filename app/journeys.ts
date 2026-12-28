import { chromium, firefox, webkit, type Page, type Browser } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { tracker } from './reference/server.ts'
import { consoleServer } from './server.ts'
import { engines, languages, widths } from '../engine/policy.ts'
const output = 'test-results/ux'
const products = ['thread', 'loom'] as const
const expected = engines.flatMap((engine) =>
  languages.flatMap((lang) =>
    widths.flatMap((width) => products.map((product) => ({ engine, lang, width, product }))),
  ),
)
type Cell = (typeof expected)[number]
const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex')
const capturing = new WeakSet<Page>()
async function capture(page: Page, path: string) {
  await page.evaluate(async () => {
    await document.fonts.ready
    if (document.documentElement.scrollWidth > innerWidth) throw Error('Horizontal overflow')
  })
  const findings = (
    await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  ).violations
  assert.deepEqual(
    findings
      .filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))
      .map((v) => [v.id, v.nodes[0].target]),
    [],
  )
  capturing.add(page)
  try {
    return hash(await page.screenshot({ path, caret: 'initial', fullPage: true }))
  } finally {
    capturing.delete(page)
  }
}
async function journey(browser: Browser, cell: Cell, external?: string) {
  const { engine, lang, width, product } = cell
  const key = [product, engine, lang, width].join('-')
  const dir = mkdtempSync(join(tmpdir(), 'loom-ux-'))
  const thread = product === 'thread'
  const server = external
    ? null
    : (thread ? tracker(join(dir, 'thread.sqlite')) : consoleServer(dir)).listen(0, '127.0.0.1')
  const ctx = await browser.newContext({
    viewport: { width, height: 880 },
    hasTouch: width === 375,
    reducedMotion: width === 768 ? 'no-preference' : 'reduce',
    serviceWorkers: 'block',
  })
  try {
    if (server && !server.listening) await once(server, 'listening')
    const address = server?.address()
    const origin =
      external ?? 'http://127.0.0.1:' + (address && typeof address === 'object' ? address.port : 0)
    const prefix = join(output, key)
    await ctx.tracing.start({ screenshots: true, snapshots: true })
    const page = await ctx.newPage()
    page.setDefaultTimeout(12000)
    const errors: string[] = []
    const write = thread ? '/api/issues/4/comments' : '/api/changes/0-42/scope'
    let attempts = 0
    page.on('pageerror', (e) => errors.push(e.name))
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url() !== origin + write) errors.push(String(r.status()))
    })
    page.on('console', (m) => {
      // WebKit reports Playwright's temporary screenshot stylesheet under a strict CSP.
      if (
        engine === 'webkit' &&
        capturing.has(page) &&
        m.text().startsWith('Refused to apply a stylesheet') &&
        m.location().lineNumber === 0
      )
        return
      if (m.type() === 'error' && !/503|load resource/i.test(m.text())) errors.push(m.type())
    })
    await ctx.route('**/*', async (route) => {
      const req = route.request()
      if (new URL(req.url()).origin !== origin) {
        errors.push('External request')
        return route.abort()
      }
      if (req.url() === origin + write && req.method() !== 'GET' && ++attempts === 1) {
        await new Promise((resolve) => setTimeout(resolve, 550))
        return route.fulfill({ status: 503, json: { code: 'BUSY' } })
      }
      return route.continue()
    })
    await page.addInitScript((l) => localStorage.setItem('language', l), lang)
    await page.goto(origin)
    const field = page.locator(thread ? 'input[name=comment]' : 'textarea[name=outcome]')
    async function open() {
      if (!thread) {
        await page.locator('#queue button').first().waitFor()
        if (width === 375) await page.locator('#queue button.selected').click()
      }
      await field.waitFor()
    }
    await open()
    assert.equal(await page.locator('html').getAttribute('dir'), lang === 'fa' ? 'rtl' : 'ltr')
    const before = await capture(page, prefix + '-start.png')
    const draft = 'بررسی فرم ورود · API #42 ' + key
    await field.fill(draft)
    if (thread) {
      await page.locator('.row').nth(1).click()
      await page.waitForFunction(
        () => document.querySelector<HTMLInputElement>('[name=comment]')?.value === '',
      )
      await field.fill('Second issue')
      await page.locator('.row').first().click()
      await page.waitForFunction(
        (d) => document.querySelector<HTMLInputElement>('[name=comment]')?.value === d,
        draft,
      )
    }
    const button = page.locator(
      thread ? '#detail button[type=submit]' : '.scopeCard button[type=submit]',
    )
    await button.evaluate((node) => {
      const form = node.closest('form')
      if (!form) throw Error('Missing form')
      form.addEventListener(
        'submit',
        () => {
          const start = performance.now()
          const watcher = new MutationObserver(() => {
            if (form.ariaBusy === 'true' && node.matches(':disabled')) {
              form.dataset.pendingMs = String(performance.now() - start)
              watcher.disconnect()
            }
          })
          watcher.observe(form, { subtree: true, attributes: true })
        },
        { once: true, capture: true },
      )
    })
    if (width === 375) await button.tap()
    else await button.press('Enter')
    await page
      .locator(thread ? '#message:not(:empty)' : '.scopeCard [role=alert]:not(:empty)')
      .waitFor()
    const pendingMs = await button.evaluate((node) =>
      Number(node.closest('form')?.dataset.pendingMs),
    )
    assert.ok(
      pendingMs >= 0 && pendingMs <= 200,
      'Pending feedback missed 200ms budget: ' + pendingMs,
    )
    assert.equal(await field.inputValue(), draft)
    await button.press('Enter')
    const saved = page.locator(thread ? '#detail bdi' : '.scopeCard p').filter({ hasText: draft })
    await saved.waitFor()
    assert.equal(attempts, 2)
    await page.reload()
    if (!thread && width === 375) await page.locator('#queue button.selected').click()
    await saved.waitFor()
    assert.equal(await saved.count(), 1)
    const after = await capture(page, prefix + '-finish.png')
    if (thread) {
      if (!external && key === 'thread-chromium-en-1440') {
        const { csrf } = await (await ctx.request.get(origin + '/api/token')).json()
        const removed = await ctx.request.post(origin + '/api/members', {
          headers: { Origin: origin, 'x-csrf-token': csrf },
          data: { name: 'Sam', add: false },
        })
        assert.ok(removed.ok())
        await page.locator('#grid').focus()
        await page
          .locator('#user option:disabled')
          .filter({ hasText: 'Sam' })
          .waitFor({ state: 'attached' })
      }
      await field.fill('private')
      await page.locator('#user').selectOption('Jo')
      await page.waitForFunction(
        () => document.querySelector<HTMLInputElement>('[name=comment]')?.value === '',
      )
      assert.equal(await page.locator('#views button').count(), 0)
    } else {
      const approve = page.getByRole('button', {
        name: lang === 'fa' ? 'تأیید محدوده' : 'Approve scope',
        exact: true,
      })
      await approve.press('Enter')
      await page.locator('.steps button.current').nth(0).waitFor()
      await page
        .getByRole('button', { name: lang === 'fa' ? 'ایجاد شاخهٔ کاری' : 'Create worktree' })
        .waitFor()
    }
    let projectCapture: string | undefined
    if (!thread && !external) {
      await page.locator('#projectsLink').click()
      const projectId = key === 'loom-chromium-en-1440' ? 'issue' : 'editor-demo'
      await page.locator('#aiCreate input').fill(projectId)
      await page
        .locator('#aiCreate textarea')
        .fill(lang === 'fa' ? 'مدیریت کتابخانه' : 'Library management')
      await page.locator('#aiCreate button').click()
      await page.locator('#aiLink').selectOption('0-42')
      await page.locator('#aiProjects a[href="#issue/0-42"]').waitFor()
      await page.locator('#aiRun').click()
      await page.locator('[data-task^="product-"]:enabled').click()
      await page.locator('#aiHandoff textarea[name=answer]').waitFor()
      assert.equal(await page.locator('[data-task]').count(), 3)
      projectCapture = await capture(page, prefix + '-project.png')
      await page.reload()
      await page.locator('[data-task^="research-"]').waitFor()
      await page.locator('#aiProjects a[href="#issue/0-42"]').click()
      await page.locator('.linkedAI').click()
      await page.locator('.aiCard[href="#projects/' + projectId + '"]').waitFor()
      if (projectId === 'issue') {
        await page.locator('.aiCard[href="#projects/issue"]').click()
        await page.locator('#aiRun').waitFor()
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true })
          document.dispatchEvent(new Event('visibilitychange'))
        })
        const refreshed = page.waitForResponse((r) => r.url() === origin + '/api/ai/issue', {
          timeout: 2000,
        })
        await page.evaluate(() => {
          Reflect.deleteProperty(document, 'hidden')
          document.dispatchEvent(new Event('visibilitychange'))
        })
        assert.ok((await refreshed).ok())
      }
    }
    assert.deepEqual(errors, [])
    console.log('Passed', key)
    return { ...cell, before, after, projectCapture, pendingMs, version: browser.version() }
  } catch (e) {
    await ctx.tracing.stop({ path: join(output, key + '-failure.zip') }).catch(() => {})
    throw Error(key + ' ' + String(e))
  } finally {
    await ctx.close()
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
    rmSync(dir, { recursive: true, force: true })
  }
}
if (import.meta.main) {
  mkdirSync(output, { recursive: true })
  const report = join(output, 'evidence.json')
  rmSync(report, { force: true })
  const results = await Promise.all(
    engines.map(async (engine) => {
      const browser = await { chromium, firefox, webkit }[engine].launch()
      try {
        const rows = []
        for (const cell of expected.filter((c) => c.engine === engine))
          rows.push(await journey(browser, cell))
        return rows
      } finally {
        await browser.close()
      }
    }),
  )
  assert.equal(results.flat().length, expected.length)
  writeFileSync(
    report,
    JSON.stringify(
      {
        build: products.map((product) =>
          hash(
            readFileSync(
              product === 'thread' ? 'reference/dist/web/client.js' : 'dist/web/client.js',
            ),
          ),
        ),
        results: results.flat(),
      },
      null,
      2,
    ),
  )
}
