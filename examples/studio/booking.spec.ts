import {test,expect} from '@playwright/test'
test('two visitors compete for the same hour',async ({page,context})=>{
  const mobile=await context.newPage()
  await mobile.setViewportSize({width:360,height:760})
  for(const tab of [page,mobile]){
    await tab.goto('/')
    await tab.getByRole('button',{name:'09:00'}).click()
    expect(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  }
  await page.getByRole('button',{name:/Reserve session/}).click()
  await expect(page.getByRole('status')).toContainText('Reserved for')
  await mobile.getByRole('button',{name:/Reserve session/}).click()
  await expect(mobile.getByRole('status')).toContainText('Choose another')
  await expect(mobile.getByRole('button',{name:/09:00/})).toBeDisabled()
})
