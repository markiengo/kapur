import {test, expect, type Page, type Locator} from '@playwright/test'

async function tabTo(page:Page, target:Locator) {
  await expect(target).toBeVisible()
  await expect(target).toBeEnabled()
  for (let step=0; step<80; step++) {
    if (await target.evaluate(element => element === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  await expect(target, 'Primary control must be reachable with Tab').toBeFocused()
}

async function activate(page:Page, name:string) {
  await tabTo(page,page.getByRole('button',{name,exact:true}))
  await page.keyboard.press('Enter')
}

test('revision review and source inspection work with the keyboard',async ({page},info) => {
  await page.goto('/changes')
  await activate(page,'Compare revisions')
  const totals=page.getByLabel('Comparison totals')
  await expect(totals).toContainText('3 changed')
  await expect(totals).toBeFocused()
  const source=page.getByRole('region',{name:'Finding details'}).getByRole('button',{name:'Open Written report source',exact:true})
  await tabTo(page,source)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog',{name:'Source preview'})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(source).toBeFocused()
  await activate(page,'Flag for follow-up')
  await expect(page.getByRole('region',{name:'Finding details'})).toContainText('Flagged for follow-up')
  await tabTo(page,page.getByRole('button',{name:'Download pass-on (Markdown)',exact:true}))
  const handoff=page.waitForEvent('download')
  await page.keyboard.press('Enter')
  await (await handoff).saveAs(info.outputPath('keyboard-handoff.md'))
  await page.screenshot({path:info.outputPath('keyboard-review.png')})
})

test('project guidance supports keyboard questions, citations, and source dismissal',async ({page},info) => {
  await page.goto('/knowledge')
  await tabTo(page,page.getByRole('textbox',{name:'Question',exact:true}))
  await page.keyboard.type('Can the preparer alone complete the document review?')
  await activate(page,'Find answer')
  const citation=page.getByRole('button',{name:'Open citation 1: Review completion',exact:true})
  await tabTo(page,citation)
  await page.keyboard.press('Enter')
  const inspector=page.getByRole('complementary',{name:'Source inspector'})
  await expect(inspector.locator('mark')).toHaveText('Document review completion requires an independent reviewer.')
  await page.screenshot({path:info.outputPath('keyboard-citation.png')})
  await page.keyboard.press('Escape')
  await expect(inspector).toHaveCount(0)
  await expect(citation).toBeFocused()
})

test('automation can be recorded and approved with the keyboard',async ({page},info) => {
  await page.goto('/automation')
  for (const name of ['Start recording','Use sample calculation','Check report','Summary table','Update from calculation','Check procedure','Package handoff','End recording','Save task','Run','Continue to approval']) {
    await activate(page,name)
  }
  await tabTo(page,page.getByRole('textbox',{name:'Your name or initials'}))
  await page.keyboard.type('Keyboard reviewer')
  await activate(page,'Approve this run')
  await activate(page,'Confirm approval and run')
  await expect(page.getByRole('table',{name:'Executed output'}).locator('tbody tr')).toHaveText(['B-013.810500','B-022.47200'])
  await tabTo(page,page.getByRole('link',{name:'Download summary CSV',exact:true}))
  const saved=page.waitForEvent('download')
  await page.keyboard.press('Enter')
  await (await saved).saveAs(info.outputPath('keyboard-summary.csv'))
  await page.screenshot({path:info.outputPath('keyboard-automation.png')})
})
