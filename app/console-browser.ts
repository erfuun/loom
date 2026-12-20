import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { existsSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { checkLanguage } from './browser.ts'
import { consoleServer } from './server.ts'
const root = mkdtempSync(join(tmpdir(), 'loom-browser-'))
const server = consoleServer(root).listen(0, '127.0.0.1')
await once(server, 'listening')
const executablePath =
  process.env.CHROMIUM ||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium'].find((p) =>
    existsSync(p),
  )
const browser = await chromium.launch({ executablePath })
mkdirSync('test-results', { recursive: true })
try {
  for (const width of [375, 768, 1440]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(6000)
    page.on('pageerror', (e) => console.log(e.message))
    await page.goto('http://127.0.0.1:' + (server.address() as import('node:net').AddressInfo).port)
    await page.getByRole('button', { name: /ذخیرهٔ فیلتر/ }).waitFor()
    await page.getByRole('searchbox').fill('۴۲')
    assert.equal(await page.locator('#queue button').count(), 1)
    await page.getByRole('searchbox').fill('')
    await page.getByRole('button', { name: /ذخیرهٔ فیلتر/ }).click()
    await page.locator('textarea[name=outcome]').waitFor()
    await checkLanguage(page, 'test-results', 'console', width)
    const draft = 'رفع خطای API در PR #42'
    await page.locator('textarea[name=outcome]').fill(draft)
    await page.getByText('پیش‌نویس در این زبانه ذخیره شد').waitFor()
    const writes: string[] = []
    page.on('request', (r) => {
      if (r.method() !== 'GET') writes.push(r.url())
    })
    await page.locator('.steps button').nth(2).press('Enter')
    await page.getByText('یک شاخهٔ کاری بسازید و آزمون‌ها را اجرا کنید.').waitFor()
    if (await page.locator('.hasReplay').count()) {
      await page.locator('.comparison td.bad').first().waitFor()
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: 'test-results/checks-fa-' + width + '.png' })
    }
    await page.locator('.steps button').first().click()
    await page.locator('#stage-evidence .event').first().waitFor()
    await page.locator('#stage-evidence button').click()
    assert.deepEqual(writes, [])
    await page.locator('header .switch').click()
    assert.equal(await page.locator('textarea[name=outcome]').inputValue(), draft)
    await page.getByRole('heading', { name: 'Scope review' }).waitFor()
    await page.reload()
    await page.locator('html[lang=en][dir=ltr]').waitFor()
    if (width === 375) await page.getByRole('button', { name: /Save my Needs/ }).click()
    assert.equal(await page.locator('textarea[name=outcome]').inputValue(), draft)
    assert.equal(
      await page.locator('textarea[name=exclusions]').inputValue(),
      'Sharing filters with other users.',
    )
    await page.screenshot({ path: 'test-results/console-' + width + '.png' })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    assert.deepEqual(
      audit.violations
        .filter((v) => ['critical', 'serious'].includes(v.impact ?? ''))
        .map((v) => [v.id, v.nodes.map((n) => n.target)]),
      [],
    )
    if (width === 1440) {
      const submit = page.getByRole('button', { name: 'Submit scope' })
      await submit.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('button', { name: 'Approve scope' }).click()
      await page.getByRole('button', { name: 'Create worktree' }).click()
      await page.getByRole('button', { name: 'Run checks' }).waitFor()
    }
    await ctx.close()
  }
  console.log('Console passed mobile, desktop, axe and scope to worktree')
} finally {
  await browser.close()
  await new Promise((resolve) => server.close(resolve))
  rmSync(root, { recursive: true, force: true })
}
