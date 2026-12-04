import {test, expect} from '@playwright/test'
import {execFileSync} from 'node:child_process'
import {existsSync, mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {createHash} from 'node:crypto'

const evidence = [
  {id:'Q01', question:'What does the Cedar Creek project cover?', sources:['D1:project-scope'], facts:['east parking area', 'B-01', 'B-02']},
  {id:'Q02', question:'Which basin is covered by the revision-comparison source packet?', sources:['D1:revision-packet'], facts:['B-01']},
  {id:'Q03', question:'Can the preparer alone complete the document review?', sources:['D3:review-completion'], facts:['independent reviewer']},
  {id:'Q04', question:'What source version information must a review record include?', sources:['D3:review-record'], facts:['exact source revision identifier']},
  {id:'Q05', question:'Which fields identify a result in the model export?', sources:['D4:result-fields'], facts:['project', 'scenario', 'basin', 'storm event', 'metric', 'unit']},
  {id:'Q06', question:'What happens when two values have incompatible units?', sources:['D4:incompatible-units'], facts:['manual review', 'do not convert units silently']},
  {id:'Q07', question:'What does the human approve before replaying a summary task?', sources:['D5:run-approval'], facts:['selected input contents and revision', 'ordered transformations', 'generated Python']},
  {id:'Q08', question:'What does a successful summary replay produce?', sources:['D5:run-output'], facts:['new summary CSV', 'execution log', 'source is unchanged']},
  {id:'Q09', question:'What should I inspect and record when reviewing a flagged passage?', sources:['D6:flagged-passage','D3:review-record'], facts:['source passage and units','review decision','reason when dismissing a finding','exact source revision']},
  {id:'Q10', question:'What is the legally permitted discharge limit for this site?', sources:[], facts:[]},
  {id:'Paraphrase', question:'Does somebody besides the author have to review this?', sources:['D3:review-completion'], facts:['independent reviewer']},
  {id:'Conversational scope', question:'Please explain what the Cedar Creek project covers.', sources:['D1:project-scope'], facts:['east parking area', 'B-01', 'B-02']},
  {id:'Reviewer role', question:'Who needs to review the document?', sources:['D3:review-completion'], facts:['independent reviewer']},
  {id:'Required reviewer', question:'Is an independent reviewer required?', sources:['D3:review-completion'], facts:['independent reviewer']},
  {id:'Unsupported deadline', question:'What is the deadline for document review completion?', sources:[], facts:[]},
  {id:'Unsupported cost', question:'What is the cost of document review completion?', sources:[], facts:[]},
  {id:'Unsupported project revision', question:'What is the source revision identifier for this project?', sources:[], facts:[]},
  {id:'Unsupported timing', question:'When should document review be completed?', sources:[], facts:[]},
  {id:'Unsupported amount', question:'How much does document review cost?', sources:[], facts:[]},
  {id:'Unsupported identity', question:'Who is the independent reviewer?', sources:[], facts:[]},
  {id:'Drainage issue checklist', question:'What should I check before issuing a drainage report?', sources:['D7:before-issue','D3:review-record'], facts:['same source revision','values and units','unresolved findings','independent review','exact source revision identifier']},
  {id:'Drainage checklist paraphrase', question:'Which checks are required before I issue the drainage report?', sources:['D7:before-issue','D3:review-record'], facts:['report, model export, and calculation handoff','unresolved technical issue']},
  {id:'Issue package', question:'What goes in the drainage issue package?', sources:['D7:issue-package'], facts:['report revision','matching model export','calculation handoff','review decision log']},
  {id:'Calculation handoff', question:'What should a calculation handoff include?', sources:['D8:handoff-contents'], facts:['assumptions','calculation method','input and output units','open questions']},
  {id:'Revision register', question:'Which fields should a model revision register record?', sources:['D9:register-fields'], facts:['model filename','revision identifier','affected basins','review status']},
  {id:'Onboarding', question:'Which demo workflow should a new engineer choose?', sources:['D10:choose-workflow'], facts:['Review revisions','Find project guidance','Automate a report']},
  {id:'Search limits', question:'What are the guidance search limits?', sources:['D10:guidance-limits'], facts:['independently','does not supply context','no live AI model']},
  {id:'Unsupported contextual followup', question:'And what about that?', sources:[], facts:[]},
  {id:'Unsupported drainage deadline', question:'When is the drainage report due?', sources:[], facts:[]},
  {id:'Unsupported drainage permit', question:'What is the permit limit before issuing a drainage report?', sources:[], facts:[]},
  {id:'Unsupported actual register', question:'What is the actual model revision identifier for the project?', sources:[], facts:[]},
  {id:'Unsupported named handoff', question:'Who is the calculation reviewer?', sources:[], facts:[]},
  {id:'Unsupported issue authority', question:'Who should issue the drainage report?', sources:[], facts:[]},
  {id:'Unsupported calculation method', question:'What is the calculation method?', sources:[], facts:[]},
  {id:'Unsupported calculation assumptions', question:'What are the calculation assumptions?', sources:[], facts:[]},
  {id:'Unsupported revision schedule', question:'When will the source revision change?', sources:[], facts:[]},
  {id:'Unsupported issue schedule', question:'When will the drainage report be issued?', sources:[], facts:[]},
  {id:'Unsupported handoff method', question:'Which calculation method does the handoff use?', sources:[], facts:[]},
  {id:'Unsupported recorded assumptions', question:'What assumptions are recorded in the calculation handoff?', sources:[], facts:[]},
  {id:'Unsupported handoff units', question:'What are the input units in the calculation handoff?', sources:[], facts:[]},
  {id:'Unsupported revision schedule paraphrase', question:'When does the source revision change?', sources:[], facts:[]},
  {id:'Unsupported issue schedule paraphrase', question:'When is the drainage report issued?', sources:[], facts:[]},
  {id:'Unsupported issue advice timing', question:'When should the drainage report be issued?', sources:[], facts:[]},
  {id:'Recheck procedure', question:'What should I recheck when a source revision changes?', sources:['D8:handoff-recheck'], facts:['recheck affected calculations','update the handoff','record what was rechecked']},
  {id:'Recheck trigger', question:'When should I recheck a calculation handoff?', sources:['D8:handoff-recheck'], facts:['When a source revision changes']},
  {id:'Handoff recording', question:'What should I record in a calculation handoff?', sources:['D8:handoff-contents'], facts:['assumptions','calculation method','input and output units']},
  {id:'Handoff field requirement', question:'Should a calculation handoff include assumptions?', sources:['D8:handoff-contents'], facts:['assumptions']},
  {id:'Revision mismatch procedure', question:'How should I handle a report and model revision mismatch?', sources:['D9:unmatched-revision'], facts:['record the mismatch as an open finding','Confirm the intended source revision']},
  {id:'Register contents', question:'What should the model revision register include?', sources:['D9:register-fields'], facts:['model filename','exact revision identifier','review status']},
  {id:'Unsupported required method value', question:'What method should I record in the handoff?', sources:[], facts:[]},
  {id:'Unsupported drainage values', question:'Which values should I check before issuing a drainage report?', sources:[], facts:[]},
  {id:'Drainage unit requirement', question:'Should I check units before issuing a drainage report?', sources:['D7:before-issue','D3:review-record'], facts:['reported values and units']},
]

test('two-part questions cite each supported passage and name unsupported parts', async ({request, page}, info) => {
  const register='Which fields should a model revision register record?'
  const partial='What should a calculation handoff include, and what is the legally permitted discharge limit for this site?'
  const full='What is the legally permitted discharge limit for this site?'
  const concrete='What is the permitted concrete strength for the culvert?'
  const superseded='Was the source revision identifier optional on the review record?'
  const ask=async(question:string)=>(await request.post('/api/knowledge/answer',{data:{question}})).json()
  const handoff='What should a calculation handoff include, and which document should I use to record it?'
  const handoffResults=await Promise.all(Array.from({length:8},()=>ask(handoff)))
  for(const item of handoffResults){
    expect(item.status).toBe('supported')
    expect(item.citations.map((source:{documentId:string;anchor:string})=>source.documentId+':'+source.anchor)).toEqual(['D8:handoff-contents'])
    expect(item.message).toContain('Not covered in the documents: which document should I use to record it')
  }
  const handoffDocument=await ask('Which document should I use to record a calculation handoff?')
  expect(handoffDocument.status).toBe('unsupported')
  expect(handoffDocument.message).toContain('Which document should I use to record a calculation handoff')
  const issue=await ask('How do I issue a drainage report?')
  expect(issue.citations.map((source:{documentId:string;anchor:string})=>source.documentId+':'+source.anchor)).toEqual(['D7:before-issue','D3:review-record'])
  expect(issue.message).toContain('Did you mean: What should I check before issuing a drainage report?')
  const combined=await ask(register)
  expect(combined.status).toBe('supported')
  expect(combined.citations.map((item:{documentId:string;anchor:string})=>item.documentId+':'+item.anchor)).toEqual(['D9:register-fields'])
  expect(combined.citations.every((item:{status:string})=>item.status==='current')).toBe(true)
  expect(combined.message).toBeNull()
  const partly=await ask(partial)
  expect(partly.status).toBe('supported')
  expect(partly.citations.map((item:{documentId:string})=>item.documentId)).toEqual(['D8'])
  expect(partly.message).toContain('Not covered in the documents: what is the legally permitted discharge limit for this site')
  expect((await ask(full)).citations).toEqual([])
  const unrelated=await ask(concrete)
  expect(unrelated.status).toBe('unsupported')
  expect(unrelated.citations).toEqual([])
  const older=await ask(superseded)
  expect(older.status).toBe('unsupported')
  expect(older.citations).toEqual([])
  expect(older.message).toContain('D2·v1, which is superseded by D3·v2')
  await page.goto('/knowledge')
  const box=page.getByRole('textbox',{name:'Question',exact:true})
  await expect(box).toBeEmpty()
  await expect(box).toHaveAttribute('placeholder','Type your question, or pick one below')
  await expect(page.getByRole('button',{name:'Find answer',exact:true})).toBeDisabled()
  for(const item of evidence.slice(0,10)){
    const category=page.getByRole('button',{name:item.id==='Q01'||item.id==='Q02'||item.id==='Q10'?'Getting started':item.id==='Q05'||item.id==='Q06'||item.id==='Q07'||item.id==='Q08'?'Calculations & models':'Review & issue',exact:true})
    await category.click()
    const suggestions=page.locator(item.question==='Can the preparer alone complete the document review?'?'.knowledge-proof':'.knowledge-examples')
    await expect(suggestions.getByRole('button',{name:item.question,exact:true})).toBeVisible()
  }
  await page.getByRole('button',{name:'Calculations & models',exact:true}).click()
  await page.locator('.knowledge-examples').getByRole('button',{name:register,exact:true}).click()
  await expect(box).toHaveValue(register)
  await expect(page.getByRole('button',{name:'Find answer',exact:true})).toBeEnabled()
  await page.getByRole('button',{name:'Find answer',exact:true}).click()
  const answer=page.getByRole('region',{name:'Answer'})
  await expect(answer.getByRole('button',{name:'Open citation 1: Revision register fields'})).toBeVisible()
  await expect(answer.getByRole('button',{name:/Open citation 2:/})).toHaveCount(0)
  const download=page.waitForEvent('download')
  await answer.getByRole('button',{name:'Download answer'}).click()
  await (await download).saveAs(info.outputPath('two-part-answer.json'))
  await expect(answer.getByRole('status')).toContainText('Downloaded: SYN-001_synthetic_knowledge_answer.json')
  await page.locator('.knowledge-examples').getByRole('button',{name:'What should a calculation handoff include?',exact:true}).click()
  await page.getByRole('button',{name:'Find answer',exact:true}).click()
  await expect(answer.getByRole('button',{name:'Open citation 1: Calculation handoff contents'})).toBeVisible()
  await expect(answer.getByRole('button',{name:/Open citation 2:/})).toHaveCount(0)
  await box.fill(partial)
  await page.getByRole('button',{name:'Find answer',exact:true}).click()
  await expect(answer.locator('.knowledge-partial')).toContainText('Not covered in the documents')
  await expect(answer.locator('.knowledge-partial')).toContainText('legally permitted discharge limit for this site')
  await expect(answer.getByRole('button',{name:/Open citation/})).toHaveCount(1)
  await page.screenshot({path:info.outputPath('knowledge-partial.png'),fullPage:true})
})

test('three proof questions run from the visible checklist with inspectable evidence',async({page},info)=>{
  const started=Date.now()
  await page.goto('/knowledge')
  const proof=page.getByRole('region',{name:'Try three proof questions'})
  const ask=page.getByRole('button',{name:'Find answer',exact:true})
  await proof.getByRole('button',{name:evidence[2].question,exact:true}).click()
  await ask.click()
  let answer=page.getByRole('region',{name:'Answer'})
  await expect(answer.getByRole('button',{name:'Open citation 1: Review completion'})).toBeVisible()
  await answer.getByRole('button',{name:'Open citation 1: Review completion'}).click()
  await expect(page.getByRole('complementary',{name:'Source inspector'}).locator('mark')).toHaveText('Document review completion requires an independent reviewer.')
  await page.getByRole('button',{name:'Close source'}).click()
  await proof.getByRole('button',{name:'Which fields should a model revision register record?',exact:true}).click()
  await ask.click()
  await expect(answer.getByRole('button',{name:'Open citation 1: Revision register fields'})).toBeVisible()
  await expect(answer.getByRole('button',{name:/Open citation/})).toHaveCount(1)
  const pending=page.waitForEvent('download')
  await answer.getByRole('button',{name:'Download answer'}).click()
  await (await pending).saveAs(info.outputPath('proof-answer.json'))
  await expect(answer.getByRole('status')).toContainText('Downloaded: SYN-001_synthetic_knowledge_answer.json')
  await proof.getByRole('button',{name:evidence[9].question,exact:true}).click()
  await ask.click()
  await expect(answer.getByText(/Not covered in the documents: What is the legally permitted discharge limit for this site/)).toBeVisible()
  await expect(answer.getByRole('button',{name:/Open citation/})).toHaveCount(0)
  const saved=answer.getByRole('button',{name:'Reopen question 2: Which fields should a model revision register record?'})
  await expect(saved).toBeVisible()
  expect(await saved.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true)
  expect(Date.now()-started).toBeLessThan(5*60*1000)
  await page.screenshot({path:info.outputPath('knowledge-proof-journey.png'),fullPage:true})
})

test('Knowledge answers the evaluation questions from actual current passages', async ({request}, info) => {
  const libraryResponse = await request.get('/api/knowledge/documents')
  expect(libraryResponse.ok()).toBeTruthy()
  const library = await libraryResponse.json()
  expect(library.documents).toHaveLength(10)
  expect(library.documents.filter((document: {status:string}) => document.status === 'current')).toHaveLength(9)
  expect(library.documents.every((document: {synthetic:boolean}) => document.synthetic)).toBeTruthy()
  const records = []
  for (const item of evidence) {
    const response = await request.post('/api/knowledge/answer', {data:{question:item.question}})
    const result = await response.json()
    const citations: {documentId:string; anchor:string; revision:string; text:string}[] = result.citations ?? []
    const text = citations.map(citation => citation.text).join(' ').toLowerCase()
    const sources = citations.map(citation => citation.documentId + ':' + citation.anchor)
    const failures = []
    if (!response.ok()) failures.push('HTTP ' + response.status())
    if (result.status !== (item.sources.length ? 'supported' : 'unsupported')) failures.push('unexpected support status')
    if (sources.join(',') !== item.sources.join(',')) failures.push('unexpected citations')
    if (result.corpusFingerprint !== library.corpusFingerprint) failures.push('wrong corpus fingerprint')
    if (result.engine !== 'Extractive answering') failures.push('wrong engine mode')
    if (createHash('sha256').update(result.corpusSnapshot).digest('hex') !== result.corpusSnapshotFingerprint) failures.push('invalid snapshot fingerprint')
    for (const fact of item.facts) if (!text.includes(fact.toLowerCase())) failures.push('missing fact: ' + fact)
    for (const citation of citations) {
      const doc = library.documents.find((document: {id:string}) => document.id === citation.documentId)
      const section = doc?.sections.find((section: {anchor:string}) => section.anchor === citation.anchor)
      if (doc?.status !== 'current' || doc.revision !== citation.revision || section?.passage !== citation.text) {
        failures.push('citation does not resolve to current exact passage')
      }
    }
    records.push({...item, result, failures})
  }
  const evaluationPath = info.outputPath('knowledge-evaluation.json')
  writeFileSync(evaluationPath, JSON.stringify(records, null, 2))
  await info.attach('knowledge-evaluation.json', {path:evaluationPath, contentType:'application/json'})
  for (const row of records) expect.soft(row.failures, row.id).toEqual([])
})

test('Knowledge shows the citation, preserves the answer, exports it, and distinguishes refusal from failure', async ({page}, info) => {
  await page.goto('/knowledge')
  await expect(page.getByText('Answers from source passages', {exact:true})).toBeVisible()
  const library = page.getByRole('complementary', {name:'Document library'})
  await expect(library.getByRole('listitem')).toHaveCount(10)
  await expect(library.getByRole('img',{name:'Current documents: 9 of 10',exact:true})).toBeVisible()
  await page.screenshot({path:info.outputPath('knowledge-initial-1440.png')})
  const question = page.getByRole('textbox', {name:'Question', exact:true})
  const ask = page.getByRole('button', {name:'Find answer',exact:true})
  await expect(ask).toBeDisabled()
  await page.locator('.knowledge-proof').getByRole('button',{name:evidence[2].question,exact:true}).click()
  await ask.click()
  const citation = page.getByRole('button',{name:'Open citation 1: Review completion'})
  await expect(citation).toBeVisible()
  await citation.click()
  const inspector = page.getByRole('complementary', {name:'Source inspector'})
  await expect(inspector.getByText('D3 · v2')).toBeVisible()
  await expect(inspector.locator('mark')).toHaveText('Document review completion requires an independent reviewer.')
  await page.screenshot({path:info.outputPath('knowledge-citation.png')})
  await page.getByRole('button',{name:'Close source'}).press('Escape')
  await expect(citation).toBeFocused()
  const oldDocument = library.getByRole('button',{name:/Open D2 v1/})
  await oldDocument.click()
  await expect(inspector.getByText('Superseded',{exact:true})).toBeVisible()
  await inspector.getByRole('button',{name:'Open current revision'}).click()
  await expect(inspector.getByText('D3 · v2')).toBeVisible()
  await inspector.getByRole('button',{name:'Close source'}).click()
  await expect(oldDocument).toBeFocused()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button',{name:'Download answer'}).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toContain('SYN-001_synthetic')
  const exportPath = info.outputPath(download.suggestedFilename())
  await download.saveAs(exportPath)
  const exported = JSON.parse(readFileSync(exportPath,'utf8'))
  expect(exported).toMatchObject({synthetic:true, engine:'Extractive answering', citations:[{documentId:'D3', revision:'v2', status:'current', title:'Synthetic Document Review Procedure'}], actions:[{action:'find_answer', question:evidence[2].question}]})
  expect(exported.runId).toMatch(/^[a-f0-9-]{36}$/)
  expect(Date.parse(exported.completedAt)).not.toBeNaN()
  expect(createHash('sha256').update(exported.corpusSnapshot).digest('hex')).toBe(exported.corpusSnapshotFingerprint)
  const virtual = resolve(process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
  const reproduced = JSON.parse(execFileSync(existsSync(virtual) ? virtual : 'python', ['-c',
    'import json,sys; from api.knowledge import answer; e=json.load(open(sys.argv[1])); print(json.dumps(answer(e["question"],json.loads(e["corpusSnapshot"]),e["corpusFingerprint"])))', exportPath], {encoding:'utf8'}))
  expect(reproduced.status).toBe(exported.status)
  expect(reproduced.citations).toEqual(exported.citations)
  await page.reload()
  await expect(citation).toBeVisible()
  await expect(question).toHaveValue(evidence[2].question)

  await question.fill(evidence[9].question)
  await ask.click()
  await expect(page.getByText(/Not covered in the documents: What is the legally permitted discharge limit for this site/)).toBeVisible()
  await expect(page.getByRole('button',{name:/Open citation/})).toHaveCount(0)
  await page.route('**/api/knowledge/answer', route => route.fulfill({status:503, body:'temporary failure'}), {times:1})
  await question.fill(evidence[10].question)
  await ask.click()
  await expect(page.getByRole('alert')).toContainText('did not respond')
  await expect(page.getByRole('button',{name:'Download answer'})).toHaveCount(0)
  await page.screenshot({path:info.outputPath('knowledge-recoverable-error.png')})
  await page.reload()
  await expect(page.getByRole('button',{name:/Open citation/})).toHaveCount(0)
  await expect(page.getByText(/Not covered in the documents: What is the legally permitted discharge limit for this site/)).toHaveCount(0)
  await question.fill(evidence[10].question)
  await ask.click()
  await expect(citation).toBeVisible()
  await page.getByRole('button',{name:/Reset demo/}).click()
  await expect(question).toHaveValue('')
  await expect(citation).toHaveCount(0)
  await page.reload()
  await expect(question).toHaveValue('')
  expect(readFileSync(exportPath, 'utf8')).toBe(JSON.stringify(exported, null, 2))
})

test('changing an indexed passage changes the extracted answer', () => {
  const path = resolve('fixtures/knowledge/corpus.json')
  const temp = mkdtempSync(join(tmpdir(), 'kapur-knowledge-'))
  const modified = join(temp, 'corpus.json')
  try {
    const original = readFileSync(path,'utf8')
    const documents = JSON.parse(original)
    const passage = documents.find((document:{id:string}) => document.id === 'D3').sections[0]
    passage.passage = 'Document review completion requires two independent reviewers for this exercise.'
    writeFileSync(modified, JSON.stringify(documents))
    const virtual = resolve(process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
    const output = execFileSync(existsSync(virtual) ? virtual : 'python', ['-c',
      'import json,sys; from pathlib import Path; from api.knowledge import answer,read_corpus; print(json.dumps(answer(sys.argv[2],*read_corpus(Path(sys.argv[1])))))',
      modified, evidence[10].question], {encoding:'utf8'})
    const result = JSON.parse(output)
    expect(result).toMatchObject({citations:[{documentId:'D3', text:passage.passage}]})
    expect(result.corpusFingerprint).not.toBe(createHash('sha256').update(original).digest('hex'))
    expect(JSON.parse(result.corpusSnapshot)).toEqual(documents)
    expect(readFileSync(path, 'utf8')).toBe(original)
  } finally {
    rmSync(modified, {force:true})
    rmdirSync(temp)
  }
})

test('reset cancels pending answers and a delayed response cannot replace a newer answer', async ({page}, info) => {
  await page.goto('/knowledge')
  const question = page.getByRole('textbox', {name:'Question', exact:true})
  const ask = page.getByRole('button', {name:'Find answer', exact:true})
  let release = () => {}
  let finish = () => {}
  const held = new Promise<void>(resolve => {release = resolve})
  const finished = new Promise<void>(resolve => {finish = resolve})
  let requests = 0
  page.on('request', request => {if (request.url().endsWith('/api/knowledge/answer')) requests++})
  await page.route('**/api/knowledge/answer', async route => {
    const response = await route.fetch()
    await held
    await route.fulfill({response}).catch(() => {})
    finish()
  }, {times:1})
  await question.fill(evidence[2].question)
  await ask.click()
  await expect(page.getByRole('status')).toContainText('Searching the current documents')
  await expect(question).toBeDisabled()
  await expect(page.getByRole('button', {name:'Searching…'})).toBeDisabled()
  await expect(page.locator('.knowledge-proof').getByRole('button', {name:evidence[2].question, exact:true})).toBeDisabled()
  await page.screenshot({path:info.outputPath('knowledge-pending.png')})
  await page.getByRole('button', {name:/Reset demo/}).click()
  await expect(question).toBeEnabled()
  await expect(question).toHaveValue('')
  await question.fill(evidence[0].question)
  await question.press('Enter')
  const currentCitation = page.getByRole('button', {name:'Open citation 1: Project scope'})
  await expect(currentCitation).toBeVisible()
  release()
  await finished
  await expect(currentCitation).toBeVisible()
  await expect(page.getByRole('button', {name:'Open citation 1: Review completion'})).toHaveCount(0)
  expect(requests).toBe(2)
  await page.reload()
  await expect(currentCitation).toBeVisible()
  await expect(question).toHaveValue(evidence[0].question)
})

test('changed sources and legacy saved answers require fresh evidence', async ({page}, info) => {
  await page.goto('/knowledge')
  const question = page.getByRole('textbox', {name:'Question', exact:true})
  const ask = page.getByRole('button', {name:'Find answer', exact:true})
  await question.fill(evidence[2].question)
  await ask.click()
  const citation = page.getByRole('button', {name:'Open citation 1: Review completion'})
  await expect(citation).toBeVisible()
  await page.route('**/api/knowledge/documents', async route => {
    const response = await route.fetch()
    const body = await response.json()
    body.corpusFingerprint = '0'.repeat(64)
    await route.fulfill({response, json: body})
  }, {times:1})
  await page.reload()
  await expect(page.getByText('The documents changed since your last answer.')).toBeVisible()
  await expect(citation).toHaveCount(0)
  await expect(page.getByRole('button', {name:'Download answer'})).toHaveCount(0)
  await page.screenshot({path:info.outputPath('knowledge-stale-corpus.png')})
  await page.getByRole('button', {name:'Inspect saved snapshot'}).click()
  await expect(page.getByText('You are viewing saved evidence. It is not current guidance.')).toBeVisible()
  await citation.click()
  await expect(page.getByText('Current when saved', {exact:true})).toBeVisible()
  await page.getByRole('button', {name:'Close source'}).click()
  await ask.click()
  await expect(citation).toBeVisible()
  await citation.click()
  await expect(page.getByRole('complementary', {name:'Source inspector'}).locator('mark')).toHaveText('Document review completion requires an independent reviewer.')
  await page.evaluate(question => sessionStorage.setItem('kapur:knowledge:answer', JSON.stringify({status:'supported', question, citations:[]})), evidence[2].question)
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('saved answer could not be verified')
  await expect(question).toHaveValue(evidence[2].question)
  await expect(citation).toHaveCount(0)
  await ask.click()
  await expect(citation).toBeVisible()
})

test('library and invalid-evidence errors recover without fabricated or stale answers', async ({page, request}, info) => {
  for (const question of ['', '   ', 'a'.repeat(401)]) {
    expect((await request.post('/api/knowledge/answer', {data:{question}})).status()).toBe(422)
  }
  await page.route('**/api/knowledge/documents', route => route.fulfill({status:503, body:'Corpus unavailable'}), {times:1})
  await page.goto('/knowledge')
  await expect(page.getByRole('alert')).toContainText('Unable to load the document library')
  const ask = page.getByRole('button', {name:'Find answer', exact:true})
  const question = page.getByRole('textbox', {name:'Question', exact:true})
  await question.fill(evidence[8].question)
  await expect(ask).toBeDisabled()
  await page.getByRole('button', {name:'Retry', exact:true}).click()
  await expect(ask).toBeEnabled()
  await page.route('**/api/knowledge/answer', async route => {
    const response = await route.fetch()
    const body = await response.json()
    body.citations[0].text = 'An unsupported claim that was not in the source.'
    await route.fulfill({response, json:body})
  }, {times:1})
  await ask.click()
  await expect(page.getByRole('alert')).toContainText('invalid evidence')
  await expect(page.getByText(/Not covered in the documents: What is the legally permitted discharge limit for this site/)).toHaveCount(0)
  await expect(page.getByText('An unsupported claim that was not in the source.')).toHaveCount(0)
  await expect(page.getByRole('button', {name:/Open citation/})).toHaveCount(0)
  await ask.click()
  await expect(page.getByRole('button', {name:/Open citation/})).toHaveCount(2)
  for (const viewport of [{width:1280, height:800}, {width:1440, height:900}, {width:390, height:844}]) {
    await page.setViewportSize(viewport)
    await page.evaluate(() => window.scrollTo(0, 0))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({path:info.outputPath('knowledge-multisource-' + viewport.width + '.png'), fullPage:true})
  }
  await page.getByRole('button', {name:'Open citation 2: Review record'}).click()
  const highlighted = page.getByRole('complementary', {name:'Source inspector'}).locator('mark')
  await expect(highlighted).toContainText('exact source revision identifier')
  await expect(highlighted).toBeInViewport({ratio:1})
  await page.screenshot({path:info.outputPath('knowledge-mobile-source.png')})
})

test('an unavailable corpus raises an operational error instead of a refusal', () => {
  const virtual = resolve(process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
  const script = `import json
from unittest.mock import patch
from fastapi import HTTPException
from api.knowledge import Question, answer_question
with patch('api.knowledge.read_corpus', side_effect=FileNotFoundError('fixture unavailable')):
    try:
        answer_question(Question(question='Can the preparer alone complete the document review?'))
        raise AssertionError('Missing corpus must fail')
    except HTTPException as error:
        print(json.dumps({'status': error.status_code, 'detail': error.detail}))
`
  const failure = JSON.parse(execFileSync(existsSync(virtual) ? virtual : 'python', ['-c', script], {encoding:'utf8'}))
  expect(failure).toMatchObject({status:503, detail:'The document corpus could not be loaded. Retry when the source is available.'})
})

test('saved questions reopen their own evidence and downloads after reload', async ({page}, info) => {
  await page.goto('/knowledge')
  const question = page.getByRole('textbox', {name:'Question', exact:true})
  const ask = page.getByRole('button', {name:'Find answer', exact:true})
  const drainage = 'What should I check before issuing a drainage report?'
  await page.getByRole('button', {name:drainage, exact:true}).click()
  await ask.click()
  const drainageCitation = page.getByRole('button', {name:'Open citation 1: Before issuing a drainage report', exact:true})
  await expect(drainageCitation).toBeVisible()
  await expect(page.getByRole('region', {name:'Answer', exact:true})).toBeFocused()
  await page.getByRole('button', {name:'Calculations & models', exact:true}).click()
  await page.getByRole('button', {name:'What should a calculation handoff include?', exact:true}).click()
  await ask.click()
  await expect(page.getByRole('button', {name:'Open citation 1: Calculation handoff contents'})).toBeVisible()
  await expect(drainageCitation).toHaveCount(0)
  await question.fill('And what about that?')
  await ask.click()
  await expect(page.getByText(/Not covered in the documents: And what about that/)).toBeVisible()
  await expect(page.getByRole('button', {name:/Open citation/})).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('list', {name:'Saved questions'}).getByRole('listitem')).toHaveCount(3)
  await page.getByRole('button', {name:'Reopen question 1: ' + drainage, exact:true}).click()
  await drainageCitation.click()
  const inspector = page.getByRole('complementary', {name:'Source inspector'})
  await expect(inspector.locator('mark')).toContainText('check that the report, model export, and calculation handoff use the same source revision')
  await expect(inspector.getByText('D7 · v1')).toBeVisible()
  await page.getByRole('button', {name:'Close source'}).click()
  await expect(drainageCitation).toBeFocused()
  const saved = page.waitForEvent('download')
  await page.getByRole('button', {name:'Download answer'}).click()
  const file = await saved
  const path = info.outputPath('saved-drainage-answer.json')
  await file.saveAs(path)
  const receipt = JSON.parse(readFileSync(path, 'utf8'))
  expect(receipt.question).toBe(drainage)
  expect(receipt.citations.map((item:{documentId:string}) => item.documentId)).toEqual(['D7','D3'])
  expect(createHash('sha256').update(receipt.corpusSnapshot).digest('hex')).toBe(receipt.corpusSnapshotFingerprint)
  await page.reload()
  await expect(drainageCitation).toBeVisible()
  await expect(question).toHaveValue(drainage)
  await page.screenshot({path:info.outputPath('knowledge-conversation-desktop.png'), fullPage:true})
  await page.setViewportSize({width:390, height:844})
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
  await drainageCitation.click()
  await expect(inspector.locator('mark')).toBeInViewport({ratio:1})
  await page.screenshot({path:info.outputPath('knowledge-drainage-mobile.png'), fullPage:true})
  await page.getByRole('button', {name:'Close source'}).click()
  await page.getByRole('button', {name:/Reset demo/}).click()
  await page.reload()
  await expect(page.getByRole('list', {name:'Saved questions'})).toHaveCount(0)
})

test('saved questions are retained beyond twenty and cancel keeps completed questions', async ({page, request}) => {
  const responses = await Promise.all(Array.from({length:20}, () => request.post('/api/knowledge/answer', {data:{question:evidence[2].question}})))
  const turns = await Promise.all(responses.map(response => response.json()))
  await page.goto('/knowledge')
  await page.evaluate(turns => sessionStorage.setItem('kapur:knowledge:answer', JSON.stringify({version:1, turns, selectedId:turns[0].runId, question:turns[0].question})), turns)
  await page.reload()
  const question = page.getByRole('textbox', {name:'Question', exact:true})
  const ask = page.getByRole('button', {name:'Find answer', exact:true})
  await question.fill(evidence[0].question)
  await ask.click()
  await expect(page.getByRole('button', {name:'Open citation 1: Project scope'})).toBeVisible()
  const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem('kapur:knowledge:answer')!))
  expect(stored.turns).toHaveLength(21)
  expect(stored.turns[0].runId).toBe(turns[0].runId)
  expect(stored.turns[20].question).toBe(evidence[0].question)
  let release = () => {}
  let finish = () => {}
  const held = new Promise<void>(resolve => {release = resolve})
  const finished = new Promise<void>(resolve => {finish = resolve})
  await page.route('**/api/knowledge/answer', async route => {
    const response = await route.fetch()
    await held
    await route.fulfill({response}).catch(() => {})
    finish()
  }, {times:1})
  await question.fill('What should a calculation handoff include?')
  await ask.click()
  await page.getByRole('button', {name:'Cancel search'}).click()
  await expect(question).toBeEnabled()
  await expect(question).toBeFocused()
  release()
  await finished
  await page.reload()
  await expect(page.getByRole('button', {name:/Open citation/})).toHaveCount(0)
  await expect(page.getByRole('list', {name:'Saved questions'}).getByRole('listitem')).toHaveCount(21)
  await page.getByRole('button', {name:'Reopen question 21: ' + evidence[0].question}).click()
  await expect(page.getByRole('button', {name:'Open citation 1: Project scope'})).toBeVisible()
})
