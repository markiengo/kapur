import {expect,test,type Page,type TestInfo} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {createHash,randomUUID} from 'node:crypto'

const root = '/api/automation'
const recipe = {
  name:'10-year proposed runoff summary',
  steps:[
    {op:'filter',column:'scenario',value:'proposed'},
    {op:'filter',column:'storm_event',value:'10-year'},
    {op:'select',columns:['basin_id','peak_outflow_cfs','storage_volume_ft3']},
    {op:'sort',column:'basin_id'},
  ],
}
const prefix = 'basin_id,peak_outflow_cfs,storage_volume_ft3\n'
const sourcePaths=['fixtures/automation/export-A.csv','fixtures/automation/export-B.csv']
const hash=async (path:string)=>createHash('sha256').update(await readFile(path)).digest('hex')
async function openCompletedExample(page:Page) {
  await page.goto('/automation')
  await page.getByRole('button',{name:'Load recipe'}).click()
  await expect(page.getByRole('table',{name:'Transformed input preview'})).toBeVisible()
}
async function choose(page:Page,label:string,option:string|RegExp) {
  await page.getByRole('combobox',{name:label,exact:true}).click()
  await page.getByRole('option',{name:option,exact:typeof option==='string'}).click()
}
async function recordRecipe(page:Page) {
  await page.evaluate(()=>localStorage.setItem('kapur.automation.recipes',JSON.stringify({version:1,recipes:[]})))
  await page.reload()
  await page.getByRole('button',{name:'Record table steps'}).click()
  await page.getByRole('button',{name:'Add filter'}).click()
  await choose(page,'Filter column','Storm event')
  await page.getByRole('button',{name:'Add filter'}).click()
  await page.getByRole('button',{name:'Keep selected columns'}).click()
  await page.getByRole('button',{name:'Sort Basin ascending'}).click()
  await page.getByRole('button',{name:'Finish recording'}).click()
}
async function approveUI(page:Page) {
  const field=page.getByRole('textbox',{name:'Approver name or initials',exact:true})
  if (await field.count()) await field.fill('Demo operator · reviewer')
  await page.getByRole('button',{name:'Approve this run',exact:true}).click()
  const confirmation=page.getByRole('region',{name:'Confirm run approval'})
  await expect(confirmation).toContainText('Demo operator · reviewer')
  await confirmation.getByRole('button',{name:'Confirm approval'}).click()
}

async function resetUI(page:Page) {
  await page.getByRole('button',{name:'Reset demo and erase run history'}).click()
  const warning=page.getByRole('region',{name:'Confirm reset'})
  await expect(warning).toContainText('Runs in the current session will disappear')
  await warning.getByRole('button',{name:'Reset and clear run history'}).click()
}

async function download(page:Page, info:TestInfo, name:string, filename:string, role:'link'|'button'='link') {
  const event=page.waitForEvent('download')
  await page.getByRole(role,{name,exact:true}).last().click()
  const artifact=await event
  expect(artifact.suggestedFilename()).toContain('SYN-001_synthetic')
  await expect(page.getByRole('status').filter({hasText:'Downloaded: '+artifact.suggestedFilename()})).toBeVisible()
  await artifact.saveAs(info.outputPath(filename))
  return readFile(info.outputPath(filename),'utf8')
}

async function capture(page:Page, info:TestInfo, filename:string) {
  await page.evaluate(()=>window.scrollTo(0,0))
  await page.screenshot({path:info.outputPath(filename),fullPage:true})
}

test('starts with the correct summary and an enabled first filter action',async ({page})=>{
  await openCompletedExample(page)
  await expect(page.locator('.auto-steps li')).toContainText([
    '1Scenario is proposed','2Storm event is 10-year','3Keep Basin, Peak outflow, Storage volume','4Sort Basin ascending',
  ])
  await expect(page.getByRole('table',{name:'Transformed input preview'}).locator('tbody tr')).toHaveText(['B-013.810500','B-022.47200'])
  await expect(page.getByRole('combobox',{name:'Filter column'})).toContainText('Scenario')
  await expect(page.getByRole('combobox',{name:'Filter value'})).toContainText('proposed')
  const addFilter=page.getByRole('button',{name:'Add filter',exact:true})
  await expect(addFilter).toBeEnabled()
  await addFilter.click()
  await expect(page.getByRole('combobox',{name:'Filter column'})).toContainText('Scenario')
  await expect(page.getByRole('combobox',{name:'Filter value'})).toContainText('proposed')
  await expect(page.locator('.auto-steps li')).toContainText(['1Scenario is proposed'])
  await expect(page.getByRole('table',{name:'Transformed input preview'}).locator('tbody tr')).toHaveCount(4)
  await resetUI(page)
  await expect(page.locator('.auto-steps li')).toHaveCount(0)
  await expect(page.getByRole('table',{name:'Input rows'}).locator('tbody tr')).toHaveCount(6)
})

test('approval and reset require clickable in-page confirmation',async ({page},info)=>{
  const nativeDialogs:string[]=[]
  page.on('dialog',dialog=>{nativeDialogs.push(dialog.type());void dialog.dismiss()})
  await openCompletedExample(page)
  const approve=page.getByRole('button',{name:'Approve this run',exact:true})
  await expect(approve).toBeDisabled()
  await expect(page.getByText('Approval is disabled until you enter a name or initials.')).toBeVisible()
  await page.getByRole('textbox',{name:'Approver name or initials'}).fill('Demo operator · reviewer')
  await approve.click()
  const confirmation=page.getByRole('region',{name:'Confirm run approval'})
  await expect(confirmation).toContainText('Export A')
  await expect(page.getByRole('button',{name:'Run automation'})).toBeDisabled()
  await page.screenshot({path:info.outputPath('approval-confirmation.png'),fullPage:true})
  await confirmation.getByRole('button',{name:'Cancel approval'}).click()
  await expect(confirmation).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Run automation'})).toBeDisabled()
  await approveUI(page)
  await page.getByRole('button',{name:'Run automation'}).click()
  await expect(page.getByRole('table',{name:'Executed output'})).toBeVisible()
  await page.getByRole('button',{name:'Reset demo and erase run history'}).click()
  const warning=page.getByRole('region',{name:'Confirm reset'})
  await expect(warning).toContainText('Saved recipes and files you already downloaded stay available.')
  await expect(warning).toContainText('the approver name will be cleared')
  await page.screenshot({path:info.outputPath('reset-warning.png'),fullPage:true})
  await warning.getByRole('button',{name:'Cancel reset'}).click()
  await expect(page.getByRole('table',{name:'Executed output'})).toBeVisible()
  await expect(page.getByRole('textbox',{name:'Approver name or initials'})).toHaveValue('Demo operator · reviewer')
  await resetUI(page)
  await expect(page.getByRole('heading',{name:'Run output'})).toHaveCount(0)
  await expect(page.getByRole('textbox',{name:'Approver name or initials'})).toHaveCount(0)
  await expect(approve).toHaveCount(0)
  expect(nativeDialogs).toEqual([])
})

test('five fresh browser visits start at step 1 and a same-tab reload keeps Export B',async ({browser})=>{
  for (let visit=0;visit<5;visit++) {
    const fresh=await browser.newPage()
    await fresh.goto('/automation')
    await expect(fresh.locator('.auto-stages [aria-current=step]')).toContainText('Record steps')
    await expect(fresh.getByRole('table',{name:'Input rows'}).locator('tbody tr')).toHaveCount(6)
    await fresh.close()
  }
  const resumed=await browser.newPage()
  await resumed.goto('/automation')
  await resumed.getByRole('button',{name:'Load recipe'}).click()
  await choose(resumed,'Input export','Export B · prepared input')
  await resumed.reload()
  await expect(resumed.getByRole('combobox',{name:'Input export'})).toContainText('Export B')
  await expect(resumed.getByText('Export B is a second prepared input.',{exact:false})).toBeVisible()
  await resumed.close()
})

test('records steps, replays both exports, and retains the executed artifact', async ({page}, info)=>{
  const sourceHashes=await Promise.all(sourcePaths.map(hash))
  const expectedA=(await (await page.request.post(root+'/preview',{data:{export:'A',recipe}})).json()).fingerprints
  const expectedB=(await (await page.request.post(root+'/preview',{data:{export:'B',recipe}})).json()).fingerprints
  await openCompletedExample(page)
  await expect(page.getByRole('table',{name:'Transformed input preview'}).locator('tbody tr')).toHaveText(['B-013.810500','B-022.47200'])
  await expect(page.locator('.auto-steps li')).toHaveCount(4)
  await expect(page.getByText('Rows retained')).toBeVisible()
  await page.getByRole('button',{name:'View source rows'}).click()
  const inputRows = page.getByRole('table',{name:'Input rows'}).locator('tbody tr')
  await expect(inputRows).toHaveText(['B-02existing10-year3.06000','B-02proposed10-year2.47200','B-01existing10-year4.59000','B-01proposed10-year3.810500','B-02proposed100-year4.811000','B-01proposed100-year6.213500'])
  await capture(page,info,'automation-initial.png')
  await page.getByRole('button',{name:'Record table steps'}).click()
  await page.getByRole('button',{name:'Add filter'}).click()
  await choose(page,'Filter column','Storm event')
  await page.getByRole('button',{name:'Add filter'}).click()
  await page.getByRole('button',{name:'Keep selected columns'}).click()
  await page.getByRole('button',{name:'Sort Basin ascending'}).click()
  await expect(page.getByRole('table',{name:'Transformed input preview'}).locator('tbody tr')).toHaveText(['B-013.810500','B-022.47200'])
  await expect(page.locator('.auto-steps li')).toHaveCount(4)
  await capture(page,info,'automation-recording.png')
  await page.getByRole('button',{name:'Finish recording'}).click()
  const python = page.getByLabel('Generated Python')
  await expect(python).toContainText("'value': 'proposed'")
  await page.getByRole('button',{name:'JSON',exact:true}).click()
  await expect(page.getByLabel('JSON recipe')).toContainText('"version": 1')
  const savedRecipe=JSON.parse(await download(page,info,'Recipe','recipe.json','button'))
  expect(savedRecipe).toMatchObject({...recipe,version:1,provenance:'Synthetic demonstration'})
  const generatedPython=await download(page,info,'Python','summary.py','button')
  expect(generatedPython).toContain('Synthetic runoff summary')
  await page.getByRole('button',{name:'Python',exact:true}).first().click()
  await expect(page.getByRole('button',{name:'Run automation'})).toBeDisabled()
  await approveUI(page)
  await expect(page.locator('.auto-approval .auto-fingerprint')).toContainText('Fingerprint — recipe '+expectedA.recipe.slice(0,10)+' + input Export A '+expectedA.input.slice(0,10))
  await page.reload()
  await expect(page.getByRole('button',{name:'Run automation'})).toBeDisabled()
  await expect(page.getByLabel('Generated Python')).toHaveText(generatedPython)
  await approveUI(page)
  await capture(page,info,'automation-approved.png')
  await page.getByRole('button',{name:'Run automation'}).click()
  const executed = page.getByRole('table',{name:'Executed output'}).locator('tbody tr')
  await expect(executed).toHaveText(['B-013.810500','B-022.47200'])
  const firstReceiptDownload=page.waitForEvent('download')
  await page.getByRole('button',{name:'Run receipt'}).click()
  const firstReceiptArtifact=await firstReceiptDownload
  await firstReceiptArtifact.saveAs(info.outputPath('receipt-A.json'))
  const firstReceipt=JSON.parse(await readFile(info.outputPath('receipt-A.json'),'utf8'))
  expect(firstReceipt).toMatchObject({input:'Export A',approval:{by:'Demo operator · reviewer'},output_rows:2})
  const firstDownload = page.waitForEvent('download')
  await page.getByRole('link',{name:'Summary CSV'}).click()
  const firstArtifact=await firstDownload
  await expect(page.getByRole('status').filter({hasText:'Downloaded: '+firstArtifact.suggestedFilename()})).toBeVisible()
  await firstArtifact.saveAs(info.outputPath('export-A.csv'))
  expect(await readFile(info.outputPath('export-A.csv'),'utf8')).toBe(prefix+'B-01,3.8,10500\nB-02,2.4,7200\n')

  await approveUI(page)
  await expect(page.getByRole('button',{name:'Run automation'})).toBeEnabled()
  await choose(page,'Input export','Export B · prepared input')
  await expect(page.getByRole('button',{name:'Run automation'})).toBeDisabled()
  await expect(page.locator('.auto-approval .auto-fingerprint')).toContainText(expectedB.input.slice(0,10))
  await expect(page.locator('.auto-fingerprint-history')).toContainText(expectedA.input.slice(0,10))
  expect(expectedB.input).not.toBe(expectedA.input)
  await expect(page.getByText('Export B · Table preview',{exact:true})).toBeVisible()
  expect(JSON.parse(await download(page,info,'Recipe','replayed-recipe.json','button'))).toEqual(savedRecipe)
  await approveUI(page)
  await page.getByRole('button',{name:'Run automation'}).click()
  await expect(executed).toHaveText(['B-013.610800','B-022.27500'])
  await page.getByText('Execution log',{exact:true}).click()
  await expect(page.getByText('Wrote 2 summary rows.',{exact:true})).toBeVisible()
  await expect(page.locator('.auto-log')).toContainText('Approved by Demo operator · reviewer')
  await capture(page,info,'automation-replay.png')
  const secondDownload = page.waitForEvent('download')
  await page.getByRole('link',{name:'Summary CSV'}).click()
  const secondArtifact=await secondDownload
  await expect(page.getByRole('status').filter({hasText:'Downloaded: '+secondArtifact.suggestedFilename()})).toBeVisible()
  await secondArtifact.saveAs(info.outputPath('export-B.csv'))
  expect(await readFile(info.outputPath('export-B.csv'),'utf8')).toBe(prefix+'B-01,3.6,10800\nB-02,2.2,7500\n')
  const receiptDownload=page.waitForEvent('download')
  await page.getByRole('button',{name:'Run receipt'}).click()
  const receiptPath=info.outputPath('receipt-B.json')
  const receiptArtifact=await receiptDownload
  await expect(page.getByRole('status').filter({hasText:'Downloaded: '+receiptArtifact.suggestedFilename()})).toBeVisible()
  await receiptArtifact.saveAs(receiptPath)
  const receipt=JSON.parse(await readFile(receiptPath,'utf8'))
  expect(receipt).toMatchObject({input:'Export B',provenance:'Synthetic demonstration',
    output_rows:2,exit_code:0,artifacts:['SYN-001_synthetic_runoff_summary_export-B.csv'],
    fingerprints:{input:sourceHashes[1]}})
  expect(receipt.approval.id).toMatch(/^[\da-f-]{36}$/i)
  expect(receipt.started_at).toBeTruthy()
  expect(receipt.ended_at).toBeTruthy()
  expect(receipt.output_fingerprint).toBe(await hash(info.outputPath('export-B.csv')))
  expect(await download(page,info,'Executed Python','executed.py')).toBe(generatedPython)
  expect(JSON.parse(await download(page,info,'Executed recipe','executed-recipe.json'))).toEqual(savedRecipe)
  expect(await download(page,info,'Run input CSV','run-input.csv')).toBe(await readFile(sourcePaths[1],'utf8'))
  await page.reload()
  await expect(executed).toHaveText(['B-013.610800','B-022.27500'])
  await expect(page.getByRole('combobox',{name:'Input export'})).toContainText('Export B')
  await expect(page.getByRole('button',{name:'Run automation'})).toBeDisabled()
  await expect(page.getByLabel('Generated Python')).toHaveText(generatedPython)
  const runs=page.getByRole('combobox',{name:'Run',exact:true})
  await choose(page,'Run',/Export A · Succeeded/)
  await expect(executed).toHaveText(['B-013.810500','B-022.47200'])
  await page.reload()
  await expect(runs).toContainText('Export A · Succeeded')
  await expect(executed).toHaveText(['B-013.810500','B-022.47200'])
  expect(await download(page,info,'Summary CSV','historical-A.csv')).toBe(prefix+'B-01,3.8,10500\nB-02,2.4,7200\n')
  expect(await download(page,info,'Run input CSV','historical-input-A.csv')).toBe(await readFile(sourcePaths[0],'utf8'))
  await approveUI(page)
  await page.getByRole('button',{name:'Resume recording'}).click()
  await page.getByLabel('Recipe name',{exact:true}).fill('Edited runoff summary')
  await page.getByRole('button',{name:'Undo last step'}).click()
  await expect(page.getByRole('table',{name:'Transformed input preview'}).locator('tbody tr')).toHaveText(['B-022.27500','B-013.610800'])
  await page.getByRole('button',{name:'Finish recording'}).click()
  const changedRecipeShort=await page.locator('.auto-approval .auto-fingerprint code').first().innerText()
  expect(changedRecipeShort).not.toBe(expectedB.recipe.slice(0,10))
  await expect(page.locator('.auto-fingerprint-history')).toContainText(expectedB.recipe.slice(0,10))
  expect(JSON.parse(await download(page,info,'Executed recipe','historical-recipe.json'))).toEqual(savedRecipe)
  await expect(page.getByLabel('Generated Python')).not.toHaveText(generatedPython)
  await approveUI(page)
  await page.getByRole('button',{name:'Resume recording'}).click()
  await page.getByRole('button',{name:'Finish recording'}).click()
  await expect(page.getByRole('button',{name:'Run automation'})).toBeDisabled()
  await resetUI(page)
  await expect(inputRows).toHaveCount(6)
  await expect(page.getByRole('heading',{name:'Run output'})).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button',{name:'Record table steps'})).toBeVisible()
  await expect(page.getByRole('heading',{name:'Run output'})).toHaveCount(0)
  expect(await readFile(info.outputPath('export-B.csv'),'utf8')).toBe(prefix+'B-01,3.6,10800\nB-02,2.2,7500\n')
  expect(await Promise.all(sourcePaths.map(hash))).toEqual(sourceHashes)
})

test('rejects a stale run without displaying an earlier success and recovers',async ({page},info)=>{
  await page.goto('/automation')
  await recordRecipe(page)
  await approveUI(page)
  await page.getByRole('button',{name:'Run automation'}).click()
  await expect(page.getByRole('table',{name:'Executed output'})).toBeVisible()
  await approveUI(page)
  await page.route('**/api/automation/run',route=>route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({detail:'The input changed. Review and approve the current run.'})}))
  await page.getByRole('button',{name:'Run automation'}).click()
  await expect(page.getByRole('alert')).toContainText('Run did not complete.')
  await expect(page.getByRole('table',{name:'Executed output'})).toHaveCount(0)
  await expect(page.getByRole('link',{name:'Summary CSV'})).toHaveCount(0)
  await capture(page,info,'automation-rejected-run.png')
  await page.unroute('**/api/automation/run')
  await page.getByRole('button',{name:'Reload preview'}).click()
  await expect(page.getByRole('button',{name:'Run automation'})).toBeDisabled()
  await expect(page.getByRole('table',{name:'Executed output'})).toHaveCount(0)
  await approveUI(page)
  await page.getByRole('button',{name:'Run automation'}).click()
  await expect(page.getByRole('table',{name:'Executed output'})).toBeVisible()
})

test('saves two named recipes, restores their steps, and executes a loaded recipe on Export B',async ({page},info)=>{
  await page.goto('/automation')
  await recordRecipe(page)
  await page.getByRole('button',{name:'Save recipe to library',exact:true}).click()
  await expect(page.locator('.auto-library-notice')).toContainText('Saved “10-year proposed runoff summary” in this browser.')
  await approveUI(page)
  await page.getByRole('button',{name:'Load recipe',exact:true}).click()
  await expect(page.getByRole('button',{name:'Run automation',exact:true})).toBeDisabled()
  await expect(page.getByRole('list',{name:'Workflow stage'}).locator('[aria-current]')).toContainText('Review recipe')

  await page.getByRole('button',{name:'Resume recording',exact:true}).click()
  for (let index=0;index<3;index++) await page.getByRole('button',{name:'Undo last step',exact:true}).click()
  await choose(page,'Filter column','Storm event')
  await choose(page,'Filter value','100-year')
  await page.getByRole('button',{name:'Add filter',exact:true}).click()
  await page.getByRole('button',{name:'Keep selected columns',exact:true}).click()
  await page.getByRole('button',{name:'Sort Basin ascending',exact:true}).click()
  await page.getByLabel('Recipe name',{exact:true}).fill('100-year proposed runoff summary')
  await page.getByRole('button',{name:'Finish recording — review',exact:true}).click()
  await page.getByRole('button',{name:'Save recipe to library',exact:true}).click()
  await expect(page.locator('.auto-library-notice')).toContainText('Saved “100-year proposed runoff summary” in this browser.')
  await expect(page.getByLabel('Generated Python',{exact:true})).toContainText("'value': '100-year'")
  await approveUI(page)
  const stored = await page.evaluate(()=>JSON.parse(localStorage.getItem('kapur.automation.recipes')!))
  expect(stored.version).toBe(1)
  expect(stored.recipes).toHaveLength(2)
  for (const saved of stored.recipes) expect(Object.keys(saved).sort()).toEqual(['id','name','steps','updatedAt'])
  expect(await page.evaluate(()=>localStorage.getItem('kapur.automation.draft.v2'))).not.toContain('approval')
  await page.reload()
  await expect(page.getByLabel('Recipe name',{exact:true})).toHaveValue('100-year proposed runoff summary')
  await expect(page.getByRole('button',{name:'Run automation',exact:true})).toBeDisabled()
  const savedRecipes=page.getByRole('combobox',{name:'Saved recipe',exact:true})
  await choose(page,'Saved recipe','10-year proposed runoff summary')
  await expect(savedRecipes).toContainText('10-year proposed runoff summary')

  await page.getByRole('button',{name:'Load recipe',exact:true}).click()
  await expect(page.getByLabel('Generated Python',{exact:true})).toContainText("'value': '10-year'")
  await approveUI(page)
  await choose(page,'Saved recipe','100-year proposed runoff summary')
  await page.getByRole('button',{name:'Load recipe',exact:true}).click()
  await expect(page.getByRole('button',{name:'Run automation',exact:true})).toBeDisabled()
  await expect(page.getByRole('table',{name:'Transformed input preview'}).locator('tbody tr')).toHaveText(['B-016.213500','B-024.811000'])

  await choose(page,'Saved recipe','10-year proposed runoff summary')
  await page.getByRole('button',{name:'Load recipe',exact:true}).click()
  await choose(page,'Input export','Export B · prepared input')
  await approveUI(page)
  await page.getByRole('button',{name:'Run automation',exact:true}).click()
  await expect(page.getByRole('table',{name:'Executed output'}).locator('tbody tr')).toHaveText(['B-013.610800','B-022.27500'])
  expect(await download(page,info,'Summary CSV','library-replay-B.csv')).toBe(prefix+'B-01,3.6,10800\nB-02,2.2,7500\n')
  const receipt=JSON.parse(await download(page,info,'Run receipt','library-receipt-B.json','button'))
  expect(receipt).toMatchObject({input:'Export B',recipe:{...recipe,version:1},state:'Succeeded'})
  await capture(page,info,'automation-saved-recipes.png')
  await page.setViewportSize({width:390,height:844})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  await capture(page,info,'automation-saved-recipes-mobile.png')
  await resetUI(page)
  await expect(page.getByRole('button',{name:'Record table steps',exact:true})).toBeVisible()
  await savedRecipes.click()
  await expect(page.getByRole('option')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await page.reload()
  await savedRecipes.click()
  await expect(page.getByRole('option')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'Load recipe',exact:true}).click()
  await expect(page.getByRole('button',{name:'Run automation',exact:true})).toBeDisabled()
})

test('makes name collisions explicit and keeps the saved recipe unchanged until updated',async ({page})=>{
  await page.goto('/automation')
  await recordRecipe(page)
  await page.getByRole('button',{name:'Save recipe to library',exact:true}).click()
  await page.getByRole('button',{name:'Resume recording',exact:true}).click()
  await page.getByRole('button',{name:'Undo last step',exact:true}).click()
  await page.getByLabel('Recipe name',{exact:true}).fill('  10-YEAR   proposed runoff summary  ')
  await page.getByRole('button',{name:'Finish recording — review',exact:true}).click()
  await expect(page.getByRole('button',{name:'Save recipe to library',exact:true})).toHaveCount(0)
  await expect(page.getByText('Updates the saved recipe with this name. Use a new name to save a separate copy.',{exact:true})).toBeVisible()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('kapur.automation.recipes')!).recipes[0].steps.length)).toBe(4)
  await page.getByRole('button',{name:'Update saved recipe',exact:true}).click()
  await expect(page.locator('.auto-library-notice')).toContainText('Updated “10-YEAR proposed runoff summary” in this browser.')
  await page.reload()
  await expect(page.getByRole('combobox',{name:'Saved recipe',exact:true})).toContainText('10-YEAR proposed runoff summary')
  await page.getByRole('button',{name:'Load recipe',exact:true}).click()
  await expect(page.locator('.auto-steps li')).toHaveCount(3)
  await expect(page.getByRole('table',{name:'Transformed input preview'}).locator('tbody tr')).toHaveText(['B-022.47200','B-013.810500'])
})

test('recovers from malformed storage, keeps valid entries, and bounds the library',async ({page})=>{
  const valid={id:randomUUID(),name:recipe.name,steps:recipe.steps,updatedAt:new Date().toISOString()}
  await page.goto('/automation')
  const malformed=[
    '{broken json',
    JSON.stringify({version:99,recipes:[valid]}),
    'x'.repeat(65537),
    JSON.stringify({version:1,recipes:[{...valid,steps:[{op:'select',columns:['basin_id']},{op:'filter',column:'scenario',value:'proposed'}]}]}),
  ]
  for (const raw of malformed) {
    await page.evaluate(value=>localStorage.setItem('kapur.automation.recipes',value),raw)
    await page.reload()
    await expect(page.getByRole('region',{name:'Recipe library',exact:true}).getByRole('status')).toContainText('Some saved recipes could not be read.')
    await expect(page.getByRole('button',{name:'Record table steps',exact:true})).toBeVisible()
    await expect(page.getByRole('combobox',{name:'Saved recipe',exact:true})).toHaveCount(0)
  }
  await page.evaluate(value=>localStorage.setItem('kapur.automation.recipes',JSON.stringify({version:1,recipes:value})),[
    valid,
    {...valid,id:randomUUID(),name:'Unsafe operation',steps:[{op:'exec',code:'print(1)'}]},
    {...valid,id:randomUUID(),name:'Approval injection',approval:'never-restore'},
    {...valid,id:randomUUID(),name:'Duplicate columns',steps:[{op:'select',columns:['basin_id','basin_id']}]},
  ])
  await page.reload()
  await choose(page,'Saved recipe',recipe.name)
  await page.getByRole('button',{name:'Load recipe',exact:true}).click()
  await expect(page.getByRole('button',{name:'Approve this run',exact:true})).toBeDisabled()
  await page.getByRole('textbox',{name:'Approver name or initials',exact:true}).fill('Demo operator · reviewer')
  await expect(page.getByRole('button',{name:'Approve this run',exact:true})).toBeEnabled()
  await expect(page.getByRole('button',{name:'Run automation',exact:true})).toBeDisabled()

  const overLimit=Array.from({length:13},(_,index)=>({...valid,id:randomUUID(),name:'Summary '+(index+1)}))
  await page.evaluate(value=>localStorage.setItem('kapur.automation.recipes',JSON.stringify({version:1,recipes:value})),overLimit)
  await page.reload()
  await page.getByRole('combobox',{name:'Saved recipe',exact:true}).click()
  await expect(page.getByRole('option')).toHaveCount(12)
  await page.keyboard.press('Escape')
  await page.getByLabel('Recipe name',{exact:true}).fill('Thirteenth recipe')
  await expect(page.getByRole('button',{name:'Save recipe to library',exact:true})).toBeDisabled()
  await expect(page.getByText('Your library is full. Use an existing name to update that recipe.',{exact:true})).toBeVisible()
})

test('reports storage write failure without claiming the recipe was saved',async ({page})=>{
  await page.goto('/automation')
  await recordRecipe(page)
  await page.evaluate(()=>{
    const original=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value) {
      if (key==='kapur.automation.recipes') throw new DOMException('Storage full','QuotaExceededError')
      original.call(this,key,value)
    }
  })
  await page.getByRole('button',{name:'Save recipe to library',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('Your browser could not save this recipe.')
  await expect(page.getByLabel('Generated Python',{exact:true})).toBeVisible()
  await expect(page.getByRole('combobox',{name:'Saved recipe',exact:true})).toHaveCount(0)
})

test('shows invalid-input recovery, runner failure, and explicit zero-row output',async ({page},info)=>{
  await page.goto('/automation')
  await recordRecipe(page)
  await page.route('**/api/automation/preview',route=>route.fulfill({status:422,contentType:'application/json',body:JSON.stringify({detail:'Export A, row 2: peak_outflow_cfs must be a finite number.'})}))
  await page.getByRole('button',{name:'Resume recording'}).click()
  await page.getByLabel('Recipe name',{exact:true}).fill('Validate input')
  await expect(page.getByRole('alert')).toContainText('row 2: peak_outflow_cfs')
  await expect(page.getByRole('button',{name:'Finish recording'})).toBeDisabled()
  await expect(page.getByRole('button',{name:'Approve this run'})).toHaveCount(0)
  await capture(page,info,'automation-invalid-input.png')
  await page.unroute('**/api/automation/preview')
  await page.getByRole('button',{name:'Reload preview'}).click()
  await page.getByRole('button',{name:'Finish recording'}).click()
  await approveUI(page)
  await page.route('**/api/automation/run',async route=>{
    const body=route.request().postDataJSON()
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:randomUUID(),input:'Export A',recipe:{...body.recipe,version:1},fingerprints:body.fingerprints,state:'Failed',input_rows:6,output_rows:null,artifacts:[],started_at:new Date().toISOString(),ended_at:new Date().toISOString(),approval:{id:body.approval,at:new Date().toISOString(),by:'Demo operator · reviewer'},error:'Python returned a nonzero exit code.',stderr:'Simulated interpreter failure',exit_code:7})})
  })
  await page.getByRole('button',{name:'Run automation'}).click()
  await expect(page.getByRole('status').filter({hasText:'Failed'})).toBeVisible()
  await expect(page.getByRole('link',{name:'Summary CSV'})).toHaveCount(0)
  await page.getByText('Execution log',{exact:true}).click()
  await expect(page.getByText('Simulated interpreter failure',{exact:true})).toBeVisible()
  await capture(page,info,'automation-failed-run.png')
  await page.unroute('**/api/automation/run')
  await resetUI(page)
  await page.getByRole('button',{name:'Record table steps'}).click()
  await page.getByRole('button',{name:'Add filter'}).click()
  await choose(page,'Filter value','existing')
  await page.getByRole('button',{name:'Add filter'}).click()
  await page.getByRole('button',{name:'Keep selected columns'}).click()
  await page.getByRole('button',{name:'Finish recording'}).click()
  await approveUI(page)
  await page.getByRole('button',{name:'Run automation'}).click()
  await expect(page.getByText('No rows matched this recipe. The summary CSV contains only the column headers.')).toBeVisible()
  expect(await download(page,info,'Summary CSV','zero-row.csv')).toBe(prefix)
  await capture(page,info,'automation-zero-rows.png')
})

test('keeps core controls within the page at required desktop sizes',async ({page},info)=>{
  await page.goto('/automation')
  await recordRecipe(page)
  for (const viewport of [{width:1280,height:800},{width:1440,height:900},{width:390,height:844}]) {
    await page.setViewportSize(viewport)
    await expect(page.getByRole('button',{name:'Approve this run'})).toBeVisible()
    expect(await page.getByRole('button',{name:'Approve this run'}).evaluate(button=>button.scrollWidth<=button.clientWidth)).toBe(true)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
    await capture(page,info,'automation-layout-'+viewport.width+'.png')
  }
})

test('rejects unapproved, changed, duplicate, and unsupported execution requests',async ({request})=>{
  const session = randomUUID()
  const candidate = {export:'A',recipe}
  const preview = await request.post(root+'/preview',{data:candidate})
  expect(preview.ok()).toBe(true)
  const {fingerprints} = await preview.json()
  const authorization = {...candidate,session,approved_by:'API reviewer',fingerprints}
  expect((await request.post(root+'/run',{data:{...authorization,approval:randomUUID()}})).status()).toBe(409)
  const approve = await request.post(root+'/approve',{data:authorization})
  expect(approve.ok()).toBe(true)
  const approval = (await approve.json()).id
  const approved = {...authorization,approval}
  expect((await request.post(root+'/run',{data:{...approved,export:'B'}})).status()).toBe(409)
  expect((await request.post(root+'/run',{data:{...approved,code:'print("unexpected")'}})).status()).toBe(422)
  expect((await request.get(root+'/history/'+session)).ok()).toBe(true)
  expect(await (await request.get(root+'/history/'+session)).json()).toEqual([])
  const attempts = await Promise.all([
    request.post(root+'/run',{data:approved}),
    request.post(root+'/run',{data:approved}),
  ])
  expect(attempts.map(reply=>reply.status()).sort()).toEqual([200,409])
  expect(await (await request.get(root+'/history/'+session)).json()).toHaveLength(1)
  const invalid = await request.post(root+'/preview',{data:{...candidate,recipe:{name:'Invalid',steps:[{op:'unknown'}]}}})
  expect(invalid.status()).toBe(422)
})

test('a valid no-match recipe generates a header-only CSV',async ({request})=>{
  const candidate = {export:'A',recipe:{name:'No matching scenario',steps:[
    {op:'filter',column:'scenario',value:'proposed'},
    {op:'filter',column:'scenario',value:'existing'},
    {op:'select',columns:['basin_id','peak_outflow_cfs','storage_volume_ft3']},
  ]}}
  const session = randomUUID()
  const current = await request.post(root+'/preview',{data:candidate})
  expect(current.ok()).toBe(true)
  const {fingerprints}=await current.json()
  const authorization={...candidate,session,approved_by:'API reviewer',fingerprints}
  const grant=await request.post(root+'/approve',{data:authorization})
  expect(grant.ok()).toBe(true)
  const approved=await grant.json()
  const result=await request.post(root+'/run',{data:{...authorization,approval:approved.id}})
  expect(result.ok()).toBe(true)
  const receipt=await result.json()
  expect(receipt).toMatchObject({state:'Succeeded',output_rows:0,exit_code:0})
  const output = await request.get(root+'/history/'+session+'/'+receipt.id+'/output')
  expect(await output.text()).toBe(prefix)
})
