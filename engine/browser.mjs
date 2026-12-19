import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
export async function browse(url, root, steps, width) {
  const executablePath =
    process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  const browser = await chromium.launch({ executablePath })
  try {
    const context = await browser.newContext({
      viewport: { width, height: 820 },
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
    const capture = async (label) => {
      const path = join(root, width + '-' + label + '.png')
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
    for (const step of steps) {
      const target = page.locator(step.selector)
      if (step.action === 'click') await target.click()
      else if (step.action === 'fill') await target.fill(step.value)
      else if (step.action === 'text' && step.value) {
        await target.filter({ hasText: step.value }).waitFor({ state: 'visible' })
      } else throw Error('Unsupported journey action')
    }
    const after = await capture('finish')
    if (errors.length) throw Error(errors.join('\n').slice(0, 800))
    return { width, before, after, steps: steps.length }
  } finally {
    await browser.close()
  }
}
