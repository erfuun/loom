import type { Page } from 'playwright'

export async function checkIssueSelection(page: Page, overlapPoll: boolean) {
  // Hold the selection through a full background polling interval.
  if (overlapPoll) {
    await page.route(
      '**/api/issues?*',
      async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 4200))
        await route.continue()
      },
      { times: 1 },
    )
  }
  await page.locator('.row').nth(1).click()
  await page.waitForFunction(
    () => document.querySelector<HTMLInputElement>('[name=comment]')?.value === '',
  )
}
