import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { tracker } from './reference/server.ts'
import assert from 'node:assert/strict'
const executablePath =
  process.env.CHROMIUM ||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium'].find(existsSync)
const browser = await chromium.launch({ executablePath })
try {
  for (const width of [375, 768, 1440]) {
    const server = tracker(':memory:', true).listen(0, '127.0.0.1')
    await once(server, 'listening')
    const url = 'http://127.0.0.1:' + (server.address() as import('node:net').AddressInfo).port
    const context = await browser.newContext({
      viewport: { width, height: 940 },
      reducedMotion: 'reduce',
    })
    try {
      const page = await context.newPage()
      page.setDefaultTimeout(6500)
      await page.goto(url)
      await page.locator('.lane .row').nth(35).waitFor()
      assert.ok(
        await page
          .locator('.preview')
          .first()
          .evaluate((el) => el.getBoundingClientRect().height >= 70),
      )
      for (const lang of ['fa', 'en']) {
        if (lang === 'en') await page.locator('header .switch').click()
        await page.locator('html[lang=' + lang + ']').waitFor()
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.screenshot({ path: 'test-results/board-' + lang + '-' + width + '.png' })
        const audit = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
        assert.deepEqual(
          audit.violations
            .filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))
            .map((v) => [v.id, v.nodes[0].target]),
          [],
        )
      }
      const card = page.locator('.lane .row').first()
      assert.equal((await card.ariaSnapshot()).split('\n')[0].match(/\bJo\b/g)?.length, 1)
      const title = await card.locator('strong').innerText()
      await card.press('Enter')
      await page.getByRole('button', { name: 'Edit issue' }).click()
      await page.locator('[name=status]').selectOption('In review')
      await page.locator('#dialog button[type=submit]').click()
      await page.locator('#drawer .state.Inreview').waitFor()
      await page.getByRole('button', { name: 'Back to board' }).click()
      await page.locator('.tone2 .row:focus').waitFor()
      assert.equal(await page.locator('.row:focus strong').innerText(), title)
      await page.locator('#lines').click()
      await page.locator('#detail h2').getByText(title).waitFor()
      if (width === 1440) {
        // Two independent sessions race on the same card. A stale editor cannot overwrite the winner.
        const other = await browser.newPage({ viewport: { width, height: 940 } })
        try {
          await other.goto(url)
          await other.locator('.lane .row').nth(35).waitFor()
          await other.locator('header .switch').click()
          await other.locator('.row').filter({ hasText: title }).click()
          await other.getByRole('button', { name: 'Edit issue' }).click()
          await page.getByRole('button', { name: 'Edit issue' }).click()
          await page.locator('[name=status]').selectOption('Done')
          await page.locator('#dialog button[type=submit]').click()
          await page.locator('#detail .state.Done').waitFor()
          await other.locator('#dialog button[type=submit]').click()
          await other.getByText('Another edit was saved. Refresh to retry.').waitFor()
          await other.locator('#close').click()
          await other.locator('#drawer .state.Done').waitFor()
        } finally {
          await other.close()
        }
      }
      await page.locator('#q').fill('شب‌گردی')
      await page.getByRole('heading', { name: 'Add a night route to the Tehran guide' }).waitFor()
      await page.locator('#q').fill('nonexistent-zzz')
      await page.getByText('No matching issues.').waitFor()
      console.log('Sample passed', width)
    } finally {
      await context.close()
      server.close()
    }
  }
} finally {
  await browser.close()
}
