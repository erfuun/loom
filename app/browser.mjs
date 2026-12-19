import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { once } from 'node:events'
import { tracker } from './reference/server.mjs'
import assert from 'node:assert/strict'
export async function browserTest(url, output, feature = true) {
  const executablePath =
    process.env.CHROMIUM ||
    ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium'].find((p) =>
      existsSync(p),
    )
  const browser = await chromium.launch({ executablePath })
  const violations = []
  try {
    for (const width of [375, 1440]) {
      const ctx = await browser.newContext({
        viewport: { width, height: 900 },
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      })
      await ctx.route('**/*', (route) =>
        new URL(route.request().url()).origin === url ? route.continue() : route.abort(),
      )
      const page = await ctx.newPage()
      page.setDefaultTimeout(6000)
      await page.goto(url)
      await page.getByRole('button', { name: 'Edit issue' }).waitFor()
      await page.getByRole('searchbox').fill('In review')
      await page.getByRole('heading', { name: 'Verify keyboard navigation' }).waitFor()
      if (feature) {
        await page.getByText('Save view', { exact: true }).click()
        await page.getByLabel('Name', { exact: true }).fill('Review ' + width)
        await page.keyboard.press('Enter')
        await page.getByRole('button', { name: 'Review ' + width, exact: true }).waitFor()
        const response = page.waitForResponse(
          (r) => r.url() === url + '/api/views' && r.request().method() === 'GET',
        )
        await page.locator('#user').selectOption('Jo')
        assert.deepEqual(await (await response).json(), [])
        await page
          .getByRole('button', { name: 'Review ' + width, exact: true })
          .waitFor({ state: 'hidden' })
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const audit = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
      violations.push(
        ...audit.violations
          .filter((v) => ['critical', 'serious'].includes(v.impact))
          .map((v) => v.id),
      )
      if (output) {
        mkdirSync(output, { recursive: true })
        await page.screenshot({ path: output + '/tracker-' + width + '.png', fullPage: true })
      }
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
  return violations
}
if (import.meta.main) {
  const s = tracker(':memory:').listen(0, '127.0.0.1')
  await once(s, 'listening')
  try {
    assert.deepEqual(await browserTest('http://127.0.0.1:' + s.address().port, 'test-results'), [])
    console.log('Tracker passed at 375 and 1440 px')
  } finally {
    s.close()
  }
}
