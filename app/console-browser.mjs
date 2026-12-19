import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { existsSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { consoleServer } from './server.mjs'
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
  for (const width of [375, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } })
    const page = await ctx.newPage()
    page.setDefaultTimeout(6000)
    page.on('pageerror', (e) => console.log(e.message))
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.getByRole('button', { name: /Save my Needs/ }).click()
    await page.getByRole('heading', { name: 'Scope review' }).waitFor()
    await page.screenshot({ path: 'test-results/console-' + width + '.png' })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    assert.deepEqual(
      audit.violations
        .filter((v) => ['critical', 'serious'].includes(v.impact))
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
