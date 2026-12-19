import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { validateCatalog } from './locale-policy.mjs'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
export async function browse(url, root, steps, width, lang = 'fa', visibility = 'private') {
  const executablePath =
    process.env.CHROMIUM ||
    ['/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) =>
      existsSync(p),
    )
  const browser = await chromium.launch({ executablePath })
  try {
    const context = await browser.newContext({
      viewport: { width, height: 820 },
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      acceptDownloads: false,
    })
    await context.route('**/*', (route) =>
      new URL(route.request().url()).origin === url ? route.continue() : route.abort(),
    )
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(6000)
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
      const path = join(root, lang + '-' + width + '-' + label + '.png')
      await page.screenshot({ path, fullPage: true })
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
    for (const step of steps) {
      const target = page.locator(step.selector)
      if (step.action === 'click') await target.click()
      else if (step.action === 'fill') await target.fill(step.value)
      else if (step.action === 'text' && step.value) {
        const expected = lang === 'fa' ? step.fa : step.value
        if (!expected) throw Error('Missing ' + lang + ' journey assertion')
        await target.filter({ hasText: expected }).waitFor({ state: 'visible' })
      } else throw Error('Unsupported journey action')
    }
    const after = await capture('finish')
    if (errors.length) throw Error(errors.join('\n').slice(0, 800))
    return { lang, width, before, after, steps: steps.length }
  } finally {
    await browser.close()
  }
}
if (import.meta.main) {
  const [url, width, lang, visibility] = process.argv.slice(2)
  mkdirSync('locale-evidence', { recursive: true })
  validateCatalog(JSON.parse(readFileSync('web/messages.json', 'utf8')))
  const steps = JSON.parse(readFileSync('tests/journey.json', 'utf8'))
  console.log(await browse(url, 'locale-evidence', steps, Number(width), lang, visibility))
}
