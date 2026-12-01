import {test, expect} from '@playwright/test'
test('shell exposes the project API and three named workspaces', async ({page, request}, info) => {
  const reply = await request.get('/api/health')
  expect(reply.ok()).toBe(true)
  expect(await reply.json()).toMatchObject({app:'kapur',status:'ok'})
  await page.goto('/')
  const documentStarted = await page.evaluate(()=>performance.timeOrigin)
  await expect(page.getByRole('heading', {name:'Cedar Creek workbench'})).toBeVisible()
  await page.screenshot({path:info.outputPath('overview.png')})
  const workspace = page.getByRole('navigation',{name:'Workspace'})
  for (const name of ['Review revisions','Find project guidance','Automate a report']) {
    await workspace.getByRole('link',{name,exact:true}).click()
    await expect(workspace.getByRole('link',{name,exact:true})).toHaveAttribute('aria-current','page')
    await expect(page.getByRole('heading',{level:1})).toBeVisible()
  }
  expect(await page.evaluate(()=>performance.timeOrigin)).toBe(documentStarted)
  await page.goBack()
  await expect(workspace.getByRole('link',{name:'Find project guidance',exact:true})).toHaveAttribute('aria-current','page')
  await page.getByRole('button',{name:'How it works',exact:true}).click()
  await expect(page.getByRole('region',{name:'Workflow help'})).toBeVisible()
  await page.getByRole('button',{name:'Close help',exact:true}).click()
  await expect(page.getByRole('region',{name:'Workflow help'})).toHaveCount(0)
})

test('the workbench fits desktop, tablet, and phone sizes', async ({page}, info) => {
  for (const [width, height] of [[1280, 800], [1440, 900], [768,1024], [390,844]]) {
    await page.setViewportSize({width, height})
    for (const path of ['/', '/changes', '/knowledge', '/automation']) {
      await page.goto(path)
      await expect(page.getByRole('main')).toBeVisible()
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      if (path === '/') await page.screenshot({path:info.outputPath(`overview-${width}.png`)})
    }
  }
})

test('comparison respects reduced motion and moves focus to the results', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/changes')
  await page.getByRole('button',{name:'Recompute comparison',exact:true}).click()
  const results=page.getByLabel('Comparison totals')
  await expect(results).toBeFocused()
  await expect(results).toHaveCSS('animation-name','none')
  const rail=page.locator('.sidebar')
  const before=await rail.boundingBox()
  await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
  const after=await rail.boundingBox()
  expect(after?.y).toBe(before?.y)
  expect(after!.height).toBeGreaterThan(page.viewportSize()!.height*.7)
  expect(page.viewportSize()!.height-(after!.y+after!.height)).toBeLessThanOrEqual(32)
})
