import { plan, verifyTransition } from './policy.ts'
import { chromium, firefox, webkit } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { validateCatalog } from './locale-policy.mjs'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
export async function browse(
  url,
  root,
  steps,
  width,
  lang = 'fa',
  visibility = 'private',
  engine = 'chromium',
) {
  const executablePath =
    process.env.CHROMIUM ||
    ['/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) =>
      existsSync(p),
    )
  const browser = await { chromium, firefox, webkit }[engine].launch({
    executablePath: engine === 'chromium' ? executablePath : undefined,
  })
  const test = plan([steps])[0]
  const key = [engine, lang, width, test.id].join('-')
  const trace = join(root, key + '-failure.zip')
  let ctx
  try {
    const context = await browser.newContext({
      hasTouch: width === 375,
      viewport: { width, height: 820 },
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      acceptDownloads: false,
    })
    ctx = context
    await context.tracing.start({ screenshots: true, snapshots: true })
    await context.route('**/*', (route) =>
      new URL(route.request().url()).origin === url ? route.continue() : route.abort(),
    )
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(6000)
    page.on('requestfailed', (r) => {
      if (!r.failure()?.errorText.match(/ABORTED|cancelled/i))
        errors.push('Network failure ' + new URL(r.url()).pathname)
    })
    page.on('response', (r) => {
      if (r.status() >= 400 && new URL(r.url()).pathname !== test.write)
        errors.push('HTTP ' + r.status())
    })
    await page.goto(url)
    const languages = page.locator('[data-loom-language]:visible')
    await languages.first().waitFor()
    if (lang === 'en') await languages.first().click()
    const direction = lang === 'fa' ? 'rtl' : 'ltr'
    await page.locator('html[lang="' + lang + '"][dir="' + direction + '"]').waitFor()
    if (lang === 'en') await page.reload()
    const capture = async (label) => {
      await page.locator('html[lang="' + lang + '"][dir="' + direction + '"]').waitFor()
      await languages.first().waitFor()
      const meta = await page.evaluate(async () => {
        await document.fonts.ready
        return {
          title: document.title,
          fonts: [...document.fonts].some(
            (f) => f.status === 'loaded' && f.family.includes('Vazirmatn'),
          ),
          robots: document.querySelector('meta[name=robots]')?.content || '',
          description: document.querySelector('meta[name=description]')?.content,
          canonical: document.querySelector('link[rel=canonical]')?.href,
          links: ['fa', 'en'].map(
            (v) => document.querySelector('link[rel=alternate][hreflang="' + v + '"]')?.href,
          ),
        }
      })
      const script = lang === 'fa' ? /[\u0600-\u06ff]/ : /[A-Za-z]/
      if (!script.test(meta.title) || !script.test(await page.locator('body').innerText()))
        throw Error('Missing localized content or title for ' + lang)
      if (lang === 'fa' && !meta.fonts) throw Error('Load local Vazirmatn for Persian')
      const hidden = /\bnoindex\b/i.test(meta.robots)
      if (visibility === 'private' && !hidden) throw Error('Private screen needs noindex')
      if (visibility === 'public' && hidden)
        throw Error('Public screen unexpectedly excluded from indexing')
      if (
        !hidden &&
        (!meta.description ||
          !script.test(meta.description) ||
          !meta.canonical ||
          meta.links.some((x) => !x) ||
          meta.links[0] === meta.links[1])
      )
        throw Error('Missing localized description, canonical or alternate links')
      if (!hidden && !(await page.request.get(url + '/sitemap.xml', { maxRedirects: 0 })).ok())
        throw Error('Missing sitemap')
      const path = join(root, key + '-' + label + '.png')
      const options = { fullPage: true, animations: 'disabled', caret: 'hide' }
      const first = await page.screenshot({ ...options, path })
      if (!first.equals(await page.screenshot(options)))
        throw Error('Unstable rendering ' + key + ' ' + label)
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
        throw Error('Horizontal overflow at ' + width)
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      const severe = result.violations.filter((v) => ['critical', 'serious'].includes(v.impact))
      if (severe.length)
        throw Error(
          'Accessibility failed ' + JSON.stringify(severe.map((v) => [v.id, v.nodes[0].target])),
        )
      return { path, otherFindings: result.violations.map((v) => v.id) }
    }
    await page
      .locator(test.prepare[0]?.selector || test.submit)
      .first()
      .waitFor()
    const read = async () => {
      const response = await page.request.get(url + test.read, { maxRedirects: 0 })
      if (!response.ok()) throw Error('Journey read failed')
      return response.json()
    }
    const initial = await read()
    const before = await capture('start')
    await page.keyboard.press('Tab')
    if (
      !(await page.evaluate(() => {
        const active = document.activeElement
        if (!active || active === document.body || !active.matches(':focus-visible')) return false
        const rect = active.getBoundingClientRect()
        return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight
      }))
    )
      throw Error('No visible keyboard focus at ' + width)
    if (
      await page.evaluate(() =>
        document
          .getAnimations()
          .some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime > 500),
      )
    )
      throw Error('Long animation with reduced motion at ' + width)
    let chosen
    for (const step of test.prepare) {
      const target = page.locator(step.selector)
      chosen = (await target.getAttribute('data-loom-key')) ?? chosen
      if (step.action === 'fill') await target.fill(step.value)
      else if (width === 375) await target.tap()
      else await target.click()
    }
    const submit = page.locator(test.submit)
    chosen ??= await submit.getAttribute('data-loom-key')
    if (
      !chosen ||
      !initial.some(
        (row) => String(row[test.key]) === chosen && String(row[test.field]) === test.from,
      )
    )
      throw Error('Missing selected record or wrong precondition')
    const outcome = page.locator(test.outcome).filter({ hasText: test[lang] })
    if (await outcome.isVisible()) throw Error('Pre-existing success message')
    const endpoint = url + test.write
    let attempts = 0
    await page.route(endpoint, async (route) => {
      if (route.request().method() !== test.method) return route.continue()
      if (++attempts === 1)
        return route.fulfill({ status: 503, json: { error: 'Temporary failure' } })
      return route.continue()
    })
    await submit.click()
    await page.locator(test.error).waitFor()
    if ((await outcome.isVisible()) || JSON.stringify(await read()) !== JSON.stringify(initial))
      throw Error('Failed write changed data')
    await submit.focus()
    await page.keyboard.press('Enter')
    await outcome.waitFor()
    const stored = await read()
    const id = verifyTransition(test, initial, stored)
    if (chosen !== id || attempts !== 2 || !(await outcome.innerText()).includes(id))
      throw Error('Wrong item or duplicate submission')
    const after = await capture('finish')
    await page.reload()
    await languages.first().waitFor()
    if (JSON.stringify(stored) !== JSON.stringify(await read()))
      throw Error('Lost update after reload')
    if (errors.length) throw Error(errors.join('\n').slice(0, 800))
    return {
      key,
      engine,
      version: browser.version(),
      lang,
      width,
      before,
      after,
      passed: true,
      id: test.id,
    }
  } catch (e) {
    await ctx?.tracing.stop({ path: trace }).catch(() => {})
    throw Error(key + ' ' + e.message)
  } finally {
    await browser.close()
  }
}
if (import.meta.main) {
  const [url, width, lang, visibility, engine, id] = process.argv.slice(2)
  mkdirSync('locale-evidence', { recursive: true })
  validateCatalog(JSON.parse(readFileSync('web/messages.json', 'utf8')))
  const steps = JSON.parse(readFileSync('tests/journey.json', 'utf8'))
  console.log(
    await browse(
      url,
      'locale-evidence',
      plan(steps).find((s) => s.id === id),
      Number(width),
      lang,
      visibility,
      engine,
    ),
  )
}
