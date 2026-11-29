import {test,expect} from '@playwright/test'
import {mkdir,mkdtemp,realpath,rm,writeFile} from 'node:fs/promises'
import {basename,dirname,join,resolve} from 'node:path'

test('saving verification HTML does not reload an active demo',async ({page}) => {
  const connected=page.waitForEvent('console',{predicate:message=>message.text().includes('[vite] connected.')})
  await page.goto('/knowledge')
  await connected
  const question=page.getByRole('textbox',{name:'Question',exact:true})
  await question.fill('Keep this unsent question while another agent captures evidence')
  const origin=await page.evaluate(()=>performance.timeOrigin)
  for (const folder of ['.kapur','test-results','playwright-report']) {
    const root=resolve(folder)
    await mkdir(root,{recursive:true})
    const ownedRoot=await realpath(root)
    const directory=await mkdtemp(join(ownedRoot,'watch-probe-'))
    try {
      const unexpectedNavigation=page.waitForEvent('framenavigated',{
        predicate:frame=>frame===page.mainFrame(),timeout:1200,
      }).then(()=>true).catch(error=>{
        if (error.name==='TimeoutError') return false
        throw error
      })
      await writeFile(join(directory,'trace.html'),'<html><body>Verification artifact</body></html>')
      expect(await unexpectedNavigation,folder+' must not trigger HMR navigation').toBe(false)
      expect(await page.evaluate(()=>performance.timeOrigin)).toBe(origin)
      await expect(question).toHaveValue('Keep this unsent question while another agent captures evidence')
    } finally {
      const actual=await realpath(directory)
      if (dirname(actual)!==ownedRoot || !basename(actual).startsWith('watch-probe-')) throw new Error('Cannot confirm test directory ownership.')
      await rm(actual,{recursive:true,force:true})
    }
  }
})
