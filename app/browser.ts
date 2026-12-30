import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { once } from 'node:events'
import { tracker } from './reference/server.ts'
import assert from 'node:assert/strict'
export async function checkLanguage(
  page: import('playwright').Page,
  output: string,
  app: string,
  width: number,
) {
  await page.locator('html[lang=fa][dir=rtl]').waitFor()
  assert.match((await page.locator('meta[name=robots]').getAttribute('content')) ?? '', /noindex/)
  assert.ok(
    await page.evaluate(async () => {
      await document.fonts.ready
      return (
        (await document.fonts.load('16px Vazirmatn', 'فارسی')).length > 0 &&
        document.documentElement.scrollWidth <= innerWidth
      )
    }),
  )
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  assert.deepEqual(
    audit.violations
      .filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))
      .map((v) => [v.id, v.nodes[0].target]),
    [],
  )
  if (output) {
    mkdirSync(output, { recursive: true })
    await page.screenshot({ path: output + '/' + app + '-fa-' + width + '.png', fullPage: true })
  }
}
export async function browserTest(url: string, output: string, feature = true) {
  const executablePath =
    process.env.CHROMIUM ||
    ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium'].find((p) =>
      existsSync(p),
    )
  const browser = await chromium.launch({ executablePath })
  const violations = []
  try {
    for (const width of [375, 768, 1440]) {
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
      await page.getByRole('button', { name: 'ویرایش درخواست' }).waitFor()
      await checkLanguage(page, output, 'tracker', width)
      await page
        .locator('#filters')
        .getByRole('button', { name: /در حال بررسی/ })
        .click()
      await page.locator('#detail h2').getByText('بررسی پیمایش با صفحه‌کلید').waitFor()
      assert.equal(await page.locator('#list .row').count(), 1)
      if (feature) {
        await page.locator('#save').click()
        await page.locator('input[name=name]').fill('Status ' + width)
        assert.equal(await page.locator('select[name=filter]').inputValue(), 'In review')
        await page.locator('input[name=name]').press('Enter')
        await page.getByRole('button', { name: 'Status ' + width, exact: true }).waitFor()
      }
      await page.locator('#filters').getByRole('button', { name: /همه/ }).click()
      await page.locator('#list .row').nth(3).waitFor()
      await page.locator('#grid').click()
      await page.locator('.lane .row').first().waitFor()
      assert.equal(await page.locator('.lane').count(), 4)
      await page.locator('.lane .row').first().press('Enter')
      await page.locator('#drawer[open] #detail h2').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('.row.active:focus').waitFor()
      await page.locator('#lines').click()
      await page.locator('#add').click()
      const draft = 'رفع خطای API در PR #42'
      await page.locator('input[name=title]').fill(draft)
      await page.locator('dialog .switch').click()
      assert.equal(await page.locator('input[name=title]').inputValue(), draft)
      await page.locator('#close').click()
      await page.reload()
      await page.locator('html[lang=en][dir=ltr]').waitFor()
      await page.getByRole('button', { name: 'Edit issue' }).waitFor()
      if (feature) {
        await page.getByRole('button', { name: 'Status ' + width, exact: true }).click()
        await page
          .locator('#filters [aria-pressed=true]')
          .filter({ hasText: 'In review' })
          .waitFor()
        assert.equal(await page.getByRole('searchbox').inputValue(), '')
        await page.locator('#filters button').first().click()
        await page.locator('#list .row').nth(3).waitFor()
      }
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
          .filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))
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
    assert.deepEqual(
      await browserTest(
        'http://127.0.0.1:' + (s.address() as import('node:net').AddressInfo).port,
        'test-results',
      ),
      [],
    )
    console.log('Tracker passed at 375, 768 and 1440 px')
  } finally {
    s.close()
  }
}
