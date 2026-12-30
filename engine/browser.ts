import {
  plan,
  variants,
  observed,
  decide,
  stages,
  verifyStage,
  verifyEffects,
  reads,
  unchanged,
} from './policy.ts'
import { chromium, firefox, webkit } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { validateCatalog } from './locale-policy.ts'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
export async function browse(
  url: string,
  root: string,
  steps: unknown,
  width: number,
  lang = 'fa',
  visibility = 'private',
  engine: string = 'chromium',
  suffix = '',
) {
  const executablePath =
    process.env.CHROMIUM ||
    ['/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) =>
      existsSync(p),
    )
  if (engine !== 'chromium' && engine !== 'firefox' && engine !== 'webkit')
    throw Error('Unknown engine')
  if (lang !== 'fa' && lang !== 'en') throw Error('Unknown language')
  const original = plan([steps])[0]
  const variant = variants(original).find((v) => v.suffix === suffix)
  if (!variant) throw Error('Missing journey variant')
  const { task, route: branch, parallel } = variant
  const tracked = observed(original)
  const browser = await { chromium, firefox, webkit }[engine].launch({
    executablePath: engine === 'chromium' ? executablePath : undefined,
  })
  const all = stages(task)
  let test = all[0]
  const key = [engine, lang, width, test.id].join('-') + suffix
  const trace = join(root, key + '-failure.zip')
  let ctx: import('playwright').BrowserContext | undefined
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
    const errors: string[] = []
    let accepting = false
    let active: typeof all = []
    let decision: string | undefined
    const overlap: string[] = []
    let joined = false
    page.on('request', (req) => {
      if (['GET', 'HEAD', 'OPTIONS'].includes(req.method())) return
      if (
        !accepting ||
        !active.some((t) => t.method === req.method() && url + t.write === req.url())
      )
        errors.push('Unexpected write during ' + test.id)
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(6000)
    page.on('requestfailed', (r) => {
      if (!r.failure()?.errorText.match(/ABORTED|cancelled/i))
        errors.push('Network failure ' + new URL(r.url()).pathname)
    })
    page.on('response', (r) => {
      if (r.status() >= 400 && !active.some((t) => new URL(r.url()).pathname === t.write))
        errors.push('HTTP ' + r.status())
    })
    await page.goto(url)
    const languages = page.locator('[data-loom-language]:visible')
    await languages.first().waitFor()
    if (lang === 'en') await languages.first().click()
    const direction = lang === 'fa' ? 'rtl' : 'ltr'
    await page.locator('html[lang="' + lang + '"][dir="' + direction + '"]').waitFor()
    if (lang === 'en') await page.reload()
    const capture = async (label: string) => {
      await page.locator('html[lang="' + lang + '"][dir="' + direction + '"]').waitFor()
      await languages.first().waitFor()
      const meta = await page.evaluate(async () => {
        await document.fonts.ready
        return {
          title: document.title,
          fonts: [...document.fonts].some(
            (f) => f.status === 'loaded' && f.family.includes('Vazirmatn'),
          ),
          robots: document.querySelector<HTMLMetaElement>('meta[name=robots]')?.content || '',
          description: document.querySelector<HTMLMetaElement>('meta[name=description]')?.content,
          canonical: document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href,
          links: ['fa', 'en'].map(
            (v) =>
              document.querySelector<HTMLLinkElement>('link[rel=alternate][hreflang="' + v + '"]')
                ?.href,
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
      // Use a single persistent caret-hiding style and one warm-up capture so Chromium
      // does not flip sub-pixel corner AA or leave a touch tap-highlight overlay across shots.
      const options = { fullPage: true, animations: 'disabled', caret: 'initial' } as const
      const caretStyle = await page.addStyleTag({
        content: '*, *::before, *::after { caret-color: transparent !important; }',
      })
      let first: Buffer
      try {
        await page.screenshot(options)
        first = await page.screenshot({ ...options, path })
        // Vary the sampling interval so a periodic change is less likely to alias both captures.
        for (const delay of [0, 37]) {
          if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
          if (!first.equals(await page.screenshot(options)))
            throw Error('Unstable rendering ' + key + ' ' + label)
        }
      } finally {
        await caretStyle.evaluate((el) => el.parentNode?.removeChild(el))
      }
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
        throw Error('Horizontal overflow at ' + width)
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      const severe = result.violations.filter((v) =>
        ['critical', 'serious'].includes(v.impact ?? ''),
      )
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
    const read = async () =>
      Object.fromEntries(
        await Promise.all(
          [...new Set(tracked.flatMap(reads))].map(async (path) => {
            const response = await page.request.get(url + path, { maxRedirects: 0 })
            if (!response.ok()) throw Error('Journey read failed')
            return [path, await response.json()] as const
          }),
        ),
      )
    const same = (a: Record<string, unknown>, b: Record<string, unknown>) =>
      tracked.every((t) => unchanged(t, a, b))
    let stored = await read()
    const submissions = []
    let previous: string | undefined
    for (const [i, phase] of all.entries()) {
      if (i === 2 && parallel.length) continue
      test = phase
      active = [test]
      const initial = await read()
      if (!same(stored, initial)) throw Error('State drift before submit ' + (i + 1))
      const label = all.length > 1 ? 'step-' + (i + 1) + '-' : ''

      const before = await capture(label + 'start')
      if (i === 1 && parallel.length) {
        if (!previous) throw Error('Missing parallel selection')
        const gate = page.locator(all[3].submit)
        const blocked = async () => {
          if ((await gate.isVisible()) && (await gate.isEnabled())) throw Error('Early join')
        }
        await blocked()
        const attempts = [0, 0]
        const duplicate = deferred<void>()
        const checked = async (wait: Promise<void>) => {
          const result = await Promise.race([
            wait.then(() => true),
            duplicate.promise.then(() => false),
          ])
          if (!result) throw Error('Duplicate parallel write')
        }
        const pending = parallel.map(() => deferred<import('playwright').Route>())
        const outcomes = parallel.map((t) => page.locator(t.outcome).filter({ hasText: t[lang] }))
        for (const [j, t] of parallel.entries()) {
          if (
            (await page.locator(t.submit).getAttribute('data-loom-key')) !== previous ||
            (await outcomes[j].isVisible())
          )
            throw Error('Invalid parallel controls')
          verifyEffects(all[j + 1], initial, previous)
          await page.route(url + t.write, async (route) => {
            if (route.request().method() !== t.method) return route.abort()
            if (++attempts[j] === 1) {
              pending[j].resolve(route)
              return
            }
            if (j === 1 && attempts[j] === 2) return route.continue()
            duplicate.resolve()
            errors.push('Duplicate parallel write')
            return route.abort()
          })
        }
        active = parallel.map((t) => ({
          ...t,
          id: task.id,
          actor: task.actor,
          initial: task.initial,
        }))
        accepting = true
        // Hold both requests until the browser has issued the pair.
        for (const t of parallel) await page.locator(t.submit).click()
        const [winner, loser] = await barrier(pending.map((p) => p.promise))
        overlap.push(...parallel.map((t) => t.write))
        await blocked()
        await winner.continue()
        await checked(outcomes[0].waitFor())
        await blocked()
        const partial = await read()
        verifyStage(task, 1, previous, previous, initial, partial)
        await loser.fulfill({ status: 503, json: { error: 'Temporary failure' } })
        await page.locator(parallel[1].error).waitFor()
        await blocked()
        if (
          attempts.some((n) => n !== 1) ||
          (await outcomes[1].isVisible()) ||
          !same(partial, await read())
        )
          throw Error('Unsafe partial failure')
        const middle = await capture('step-1-parallel-partial')
        if ((await page.locator(parallel[1].submit).getAttribute('data-loom-key')) !== previous)
          throw Error('Retry changed selection')
        await page.locator(parallel[1].submit).focus()
        await page.keyboard.press('Enter')
        await checked(outcomes[1].waitFor())
        stored = await read()
        verifyStage(task, 2, previous, previous, partial, stored)
        await gate.waitFor()
        if (!(await gate.isEnabled())) throw Error('Join did not open')
        joined = true
        const after = await capture('step-3-finish')
        accepting = false
        for (const [j, t] of parallel.entries()) {
          await page.unroute(url + t.write)
          if (attempts[j] !== j + 1 || !(await outcomes[j].innerText()).includes(previous))
            throw Error('Invalid path result')
          submissions.push({
            step: j + 2,
            attempts: attempts[j],
            selected: previous,
            method: t.method,
            write: t.write,
            before: j ? middle : before,
            after: j ? after : middle,
          })
        }
        continue
      }
      if (i === 0) {
        await page.keyboard.press('Tab')
        if (
          !(await page.evaluate(() => {
            const active = document.activeElement
            if (!active || active === document.body || !active.matches(':focus-visible'))
              return false
            const rect = active.getBoundingClientRect()
            return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight
          }))
        )
          throw Error('No visible keyboard focus at ' + width)
        if (
          await page.evaluate(() =>
            document
              .getAnimations()
              .some(
                (a) =>
                  a.playState === 'running' && Number(a.effect?.getComputedTiming().endTime) > 500,
              ),
          )
        )
          throw Error('Long animation with reduced motion at ' + width)
      }
      let chosen: string | null | undefined
      for (const step of test.prepare) {
        const target = page.locator(step.selector)
        chosen = (await target.getAttribute('data-loom-key')) ?? chosen
        if (step.action === 'fill') await target.fill(step.value)
        else if (width === 375) await target.tap()
        else await target.click()
      }
      const submit = page.locator(test.submit)
      chosen ??= await submit.getAttribute('data-loom-key')
      if (!chosen) throw Error('Missing selection')
      if (i && task.subsequent[i - 1].selection === 'same' && chosen !== previous)
        throw Error('Selection changed before submit')
      verifyEffects(test, initial, chosen)
      if (!same(initial, await read())) throw Error('Preparation changed data')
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
      accepting = true
      await submit.click()
      await page.locator(test.error).waitFor()
      if (Number(attempts) !== 1) throw Error('Expected one failed submission')
      if ((await outcome.isVisible()) || !same(initial, await read()))
        throw Error('Failed write changed data')
      await submit.focus()
      await page.keyboard.press('Enter')
      await outcome.waitFor()
      stored = await read()
      if (i === 0 && branch) {
        decision = decide(original, stored, chosen)
        if (decision !== branch.name) throw Error('Unexpected decision')
        const allowed = new Set([...branch.parallel, ...branch.finish].map((t) => t.submit))
        for (const other of original.routes) {
          for (const step of [...other.parallel, ...other.finish]) {
            if (allowed.has(step.submit)) continue
            const control = page.locator(step.submit)
            if ((await control.isVisible()) && (await control.isEnabled()))
              throw Error('Inactive branch is actionable')
          }
        }
      }
      const id = verifyStage(task, i, chosen, previous, initial, stored)
      if (chosen !== id || attempts !== 2 || !(await outcome.innerText()).includes(id))
        throw Error('Wrong item or duplicate submission')
      const after = await capture(label + 'finish')
      accepting = false
      await page.unroute(endpoint)
      if (attempts !== 2 || !same(stored, await read())) throw Error('Unexpected late write')
      submissions.push({
        step: i + 1,
        attempts,
        selected: id,
        method: test.method,
        write: test.write,
        before,
        after,
      })
      previous = id
    }
    await page.reload()
    await languages.first().waitFor()
    if (!same(stored, await read())) throw Error('Lost update after reload')
    if (errors.length) throw Error(errors.join('\n').slice(0, 800))
    return {
      key,
      engine,
      version: browser.version(),
      lang,
      width,
      before: submissions[0].before,
      after: submissions[submissions.length - 1].after,
      submissions,
      decision,
      overlap,
      joined,
      persisted: true,
      passed: true,
      id: test.id,
    }
  } catch (e) {
    await ctx?.tracing.stop({ path: trace }).catch(() => {})
    throw Error(key + ' ' + String(e))
  } finally {
    await browser.close()
  }
}
if (import.meta.main) {
  const [url, width, lang, visibility, engine, id, suffix] = process.argv.slice(2)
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
      suffix,
    ),
  )
}

export async function barrier<T>(requests: Promise<T>[], timeout = 6000) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      Promise.all(requests),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('Missing concurrent request')), timeout)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((accept) => {
    resolve = accept
  })
  return { promise, resolve }
}
