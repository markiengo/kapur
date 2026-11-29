import {test,expect} from '@playwright/test'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'

const names = ['baseline','revised','report','corrected']
async function fingerprints(){
  return Promise.all(names.map(async name=>createHash('sha256').update(await readFile('fixtures/changes/'+name+'.json')).digest('hex')))
}

test('compares, cites, reviews, downloads and recomputes without changing source files',async({page},info)=>{
  const startedWith = await fingerprints()
  await page.goto('/changes')
  const inputs=page.getByRole('region',{name:'Example inputs'})
  await expect(inputs.getByRole('button',{name:/Baseline v1/})).toBeVisible()
  await expect(inputs.getByRole('button',{name:/Revised v2/})).toBeVisible()
  await expect(inputs.getByRole('button',{name:/Baseline v1/})).toContainText('Synthetic')
  await page.screenshot({path:info.outputPath('changes-initial.png'),fullPage:true})
  await inputs.getByRole('button',{name:/Narrative report/}).click()
  const source=page.getByRole('dialog',{name:'Source preview'})
  await expect(source).toContainText('2.4 cfs')
  await source.getByRole('button',{name:'Close source'}).click()
  await page.getByRole('button',{name:'Compare revisions'}).click()
  const totals=page.getByLabel('Comparison totals')
  await expect(totals).toContainText('3Changed model values')
  await expect(totals).toContainText('2Stale passages')
  await expect(totals).toContainText('1Unable to check')
  await expect(page.getByRole('img',{name:'Findings reviewed: 0 of 3',exact:true})).toBeVisible()
  const details=page.getByRole('region',{name:'Finding details'})
  await expect(details).toContainText('3.2 cfs')
  await expect(details).toContainText('3.8 cfs')
  for (const [name,expected] of [['Baseline v1','3.2 cfs'],['Revised v2','3.8 cfs'],['Narrative report','3.2 cfs']]){
    const link=details.getByRole('button',{name:'Open '+name+' source'})
    await link.click()
    await expect(source.locator('.cp-highlight')).toContainText(expected)
    await expect(source).toContainText('Synthetic · SYN-001')
    if(name==='Narrative report') await page.screenshot({path:info.outputPath('changes-source.png'),fullPage:true})
    await page.keyboard.press('Escape')
    await expect(link).toBeFocused()
  }
  await details.getByRole('button',{name:'Dismiss',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('Enter a reason')
  await expect(details.getByLabel('Dismissal reason')).toBeFocused()
  await details.getByRole('button',{name:'Flag for follow-up'}).click()
  await expect(details).toContainText('Flagged for follow-up')
  await expect(page.getByRole('img',{name:'Findings reviewed: 1 of 3',exact:true})).toBeVisible()
  await page.reload()
  await expect(details).toContainText('Flagged for follow-up')
  await page.getByRole('combobox',{name:'Finding type',exact:true}).selectOption('unchecked')
  await expect(details).toContainText('B-02')
  await expect(details).toContainText('missing from one or both model revisions')
  await page.getByRole('combobox',{name:'Review state',exact:true}).selectOption('dismissed')
  await expect(details).toContainText('No findings match these filters')
  await expect(details.getByRole('button',{name:'Flag for follow-up'})).toHaveCount(0)
  await page.getByRole('combobox',{name:'Finding type',exact:true}).selectOption('')
  await page.getByRole('combobox',{name:'Review state',exact:true}).selectOption('unreviewed')
  await expect(details).toContainText('Peak water level')
  await details.getByLabel('Dismissal reason').fill('Recorded in the separate follow-up register for this synthetic example.')
  await details.getByRole('button',{name:'Dismiss',exact:true}).click()
  await expect(details).toContainText('B-02')
  await details.getByRole('button',{name:'Flag for follow-up'}).click()
  await expect(details.getByRole('button',{name:'Flag for follow-up'})).toHaveCount(0)
  await expect(page.getByText('Review decisions complete',{exact:true})).toBeVisible()
  await expect(page.getByText('1 reference still cannot be checked. Open the finding to see which evidence is missing or incompatible.',{exact:true})).toBeVisible()
  await page.getByRole('combobox',{name:'Review state',exact:true}).selectOption('')
  await page.getByText('Report reference coverage',{exact:true}).click()
  const coverage=page.getByRole('region',{name:'Report reference coverage table'})
  await expect(coverage.getByRole('row').filter({hasText:'Storage volume'})).toContainText('Current')
  await expect(coverage.getByRole('row').filter({hasText:'Storage volume'})).toContainText('12000 ft³')
  await coverage.getByRole('button',{name:'Inspect paragraph-3 Narrative report: 13500 ft³'}).click()
  await expect(source.locator('.cp-highlight')).toContainText('13500 ft³')
  await page.keyboard.press('Escape')
  await page.screenshot({path:info.outputPath('changes-coverage.png'),fullPage:true})
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Download evidence'}).click()
  const exportPath=info.outputPath('changes-evidence.json')
  await (await download).saveAs(exportPath)
  const evidence=JSON.parse(await readFile(exportPath,'utf8'))
  expect(evidence.synthetic).toBe(true)
  expect(evidence.history[0]).toMatchObject({runId:evidence.id,findingId:'paragraph-1',from:'unreviewed',to:'follow-up',inputFingerprints:{baseline:startedWith[0],revised:startedWith[1],report:startedWith[2]}})
  expect(evidence.history).toHaveLength(3)
  expect(evidence.history[1]).toMatchObject({findingId:'paragraph-2',to:'dismissed',reason:'Recorded in the separate follow-up register for this synthetic example.'})
  expect(evidence.references.map((entry:{kind:string})=>entry.kind)).toEqual(['stale','stale','current','current','unchecked'])
  expect(evidence.findings.every((finding:{state:string})=>finding.state!=='unreviewed')).toBe(true)
  await page.reload()
  await expect(page.getByText('Review decisions complete',{exact:true})).toBeVisible()
  await page.screenshot({path:info.outputPath('changes-review.png'),fullPage:true})
  await page.getByLabel('Example',{exact:true}).selectOption('corrected')
  await page.getByRole('button',{name:'Compare revisions'}).click()
  await expect(totals).toContainText('3Changed model values')
  await expect(totals).toContainText('1Stale passages')
  await expect(totals).toContainText('1Unable to check')
  await expect(details).toContainText('Unreviewed')
  expect(await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))).not.toBe(evidence.id)
  await expect(page.getByText('No review decisions yet.',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Reset demo'}).click()
  await expect(page.getByLabel('Example',{exact:true})).toHaveValue('baseline')
  await expect(totals).toHaveCount(0)
  expect(await fingerprints()).toEqual(startedWith)
  expect((await readFile(exportPath,'utf8')).length).toBeGreaterThan(100)
})

test('failed comparisons and example loading hide old results and offer a working retry',async({page},info)=>{
  await page.route('**/api/changes/inputs/baseline',route=>route.fulfill({status:503,json:{detail:'The prepared baseline document is unavailable. Retry loading the example.'}}))
  await page.goto('/changes')
  await expect(page.getByRole('alert')).toContainText('prepared baseline document is unavailable')
  await expect(page.getByRole('button',{name:'Compare revisions'})).toBeDisabled()
  await page.unroute('**/api/changes/inputs/baseline')
  await page.getByRole('button',{name:'Retry request'}).click()
  await page.getByRole('button',{name:'Compare revisions'}).click()
  await expect(page.getByLabel('Comparison totals')).toBeVisible()
  await page.route('**/api/changes/runs',route=>route.fulfill({status:503,json:{detail:'The prepared revised document is unavailable. Retry loading the example.'}}))
  await page.getByRole('button',{name:'Compare revisions'}).click()
  await expect(page.getByRole('alert')).toContainText('prepared revised document is unavailable')
  await expect(page.getByLabel('Comparison totals')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Download evidence'})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Download review handoff'})).toHaveCount(0)
  expect(await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))).toBeNull()
  await page.screenshot({path:info.outputPath('changes-comparison-error.png'),fullPage:true})
  await page.unroute('**/api/changes/runs')
  await page.getByRole('button',{name:'Retry request'}).click()
  await expect(page.getByLabel('Comparison totals')).toContainText('2Stale passages')
  await page.route('**/api/changes/inputs/corrected',route=>route.fulfill({status:503,json:{detail:'The prepared report document is unavailable. Retry loading the example.'}}))
  await page.getByLabel('Example',{exact:true}).selectOption('corrected')
  await expect(page.getByRole('alert')).toContainText('prepared report document is unavailable')
  await expect(page.getByLabel('Comparison totals')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Compare revisions'})).toBeDisabled()
  await page.unroute('**/api/changes/inputs/corrected')
  await page.getByRole('button',{name:'Retry request'}).click()
  await expect(page.getByLabel('Example',{exact:true})).toHaveValue('corrected')
  await page.getByRole('button',{name:'Compare revisions'}).click()
  await expect(page.getByLabel('Comparison totals')).toContainText('1Stale passages')
})

test('review handoff groups real decisions, preserves notes and coverage limits, and resets cleanly',async({page,request},info)=>{
  const originalInputs=await fingerprints()
  await page.goto('/changes')
  await page.getByRole('button',{name:'Compare revisions'}).click()
  const handoff=page.getByRole('region',{name:'Review handoff',exact:true})
  const details=page.getByRole('region',{name:'Finding details'})
  const saveHandoff=async(name:string)=>{
    const pending=page.waitForEvent('download')
    await page.getByRole('button',{name:'Download review handoff',exact:true}).click()
    const download=await pending
    expect(download.suggestedFilename()).toMatch(/^SYN-001_synthetic_review_handoff_[a-f0-9]+\.md$/)
    const destination=info.outputPath(name+'.md')
    await download.saveAs(destination)
    return await readFile(destination,'utf8')
  }
  await expect(handoff).toContainText('0 of 3 decisions recorded · 2 of 5 references match revised values')
  const initial=await saveHandoff('handoff-awaiting')
  expect(initial).toContain('## Awaiting review (3)')
  expect(initial).toContain('## Flagged for follow-up (0)')
  expect(initial).toContain('## Dismissed (0)')
  expect(initial).toContain('No review decisions recorded.')
  const handoffSource=handoff.getByRole('button',{name:'Report R1 · paragraph-5',exact:true})
  await handoffSource.click()
  await expect(page.getByRole('dialog',{name:'Source preview'}).locator('.cp-highlight')).toContainText('2.4 cfs')
  await page.keyboard.press('Escape')
  await expect(handoffSource).toBeFocused()
  const note='Ask the report author to confirm 3.8 cfs.\nTrack the update in review item 17.'
  await details.getByLabel('Dismissal reason').fill(note)
  await details.getByRole('button',{name:'Flag for follow-up'}).click()
  await expect(details.locator('.cp-saved-note')).toContainText(note)
  await page.getByRole('region',{name:'Awaiting review handoff'}).getByRole('button',{name:'Review paragraph-2',exact:true}).click()
  await expect(details).toBeFocused()
  await expect(details).toContainText('Peak water level')
  await details.getByLabel('Dismissal reason').fill('Tracked in review item 18; no report edit made here.')
  await details.getByRole('button',{name:'Dismiss',exact:true}).click()
  const mixed=await saveHandoff('handoff-mixed')
  expect(mixed).toContain('## Awaiting review (1)')
  expect(mixed).toContain('## Flagged for follow-up (1)')
  expect(mixed).toContain('## Dismissed (1)')
  expect(mixed.split('## Awaiting review (1)')[1].split('## Flagged')[0]).toContain('paragraph-5 · Peak outflow · B-02 · 10-year')
  expect(mixed.split('## Flagged for follow-up (1)')[1].split('## Dismissed')[0]).toContain('paragraph-1 · Peak outflow · B-01 · 10-year')
  expect(mixed.split('## Dismissed (1)')[1].split('## Unresolved')[0]).toContain('paragraph-2 · Peak water level · B-01 · 100-year')
  expect(mixed).toContain('Baseline model output · v1 · row-1 · 3.2 cfs')
  expect(mixed).toContain('Revised model output · v2 · row-1 · 3.8 cfs')
  expect(mixed).toContain('Narrative report · R1 · paragraph-2 · 812.4 ft')
  expect(mixed).toContain('row-2 · 812.7 ft')
  expect(mixed).toContain('row-3 · 13500 ft³')
  expect(mixed).toContain('Reviewer note: Ask the report author to confirm 3.8 cfs.\n    Track the update in review item 17.')
  expect(mixed).toContain('Tracked in review item 18; no report edit made here.')
  const runId=await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))
  const recorded=await (await request.get('/api/changes/runs/'+runId)).json()
  expect(recorded.history).toHaveLength(2)
  expect(recorded.history[0]).toMatchObject({findingId:'paragraph-1',from:'unreviewed',to:'follow-up',reason:note})
  expect(mixed).toContain('Comparison: '+recorded.id)
  expect(mixed).toContain('Created: '+recorded.createdAt)
  for(const entry of recorded.history)expect(mixed).toContain(entry.timestamp)
  for(const hash of originalInputs.slice(0,3))expect(mixed).toContain('SHA-256 '+hash)
  await page.reload()
  expect(await saveHandoff('handoff-after-reload')).toBe(mixed)
  await page.getByRole('region',{name:'Awaiting review handoff'}).getByRole('button',{name:'Review paragraph-5',exact:true}).click()
  await details.getByLabel('Dismissal reason').fill('Missing B-02 sources requested separately.')
  await details.getByRole('button',{name:'Dismiss',exact:true}).click()
  await expect(page.getByText('Review decisions complete',{exact:true})).toBeVisible()
  await expect(handoff).toContainText('3 of 3 decisions recorded')
  await expect(handoff).toContainText('1 reference remains unable to check.')
  const completed=await saveHandoff('handoff-reviewed')
  expect(completed).toContain('## Dismissed (2)')
  expect(completed).toContain('Unable to check: 1 of 5')
  expect(completed).toContain('This fact is missing from one or both model revisions.')
  expect(completed).toContain('Report value 2.4 cfs. This remains unable to check regardless of its review decision.')
  expect(completed).toContain('Source unavailable for this reference')
  expect(completed).toContain('Review decisions do not correct source documents or establish engineering approval or readiness to issue.')
  expect(completed).toContain('This is not a check of the whole report.')
  await page.screenshot({path:info.outputPath('changes-handoff.png'),fullPage:true})
  await page.getByRole('button',{name:'Reset demo'}).click()
  await expect(handoff).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Download review handoff'})).toHaveCount(0)
  expect(await readFile(info.outputPath('handoff-reviewed.md'),'utf8')).toBe(completed)
  await page.getByRole('button',{name:'Compare revisions'}).click()
  const fresh=await saveHandoff('handoff-new-comparison')
  expect(fresh).toContain('## Awaiting review (3)')
  expect(fresh).not.toContain('Comparison: '+recorded.id)
  expect(fresh).not.toContain('review item 17')
  expect(fresh).toContain('No review decisions recorded.')
  expect(await fingerprints()).toEqual(originalInputs)
})

test('restore and review failures preserve saved decisions and support recovery',async({page,request},info)=>{
  await page.goto('/changes')
  await page.getByRole('button',{name:'Compare revisions'}).click()
  const details=page.getByRole('region',{name:'Finding details'})
  await details.getByRole('button',{name:'Flag for follow-up'}).click()
  await expect(details).toContainText('Flagged for follow-up')
  const runId=await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))
  const invalid=await request.post('/api/changes/runs/'+runId+'/findings/paragraph-1/decision',{data:{state:'dismissed',reason:'   '}})
  expect(invalid.status()).toBe(422)
  const overlongNote=await request.post('/api/changes/runs/'+runId+'/findings/paragraph-1/decision',{data:{state:'follow-up',reason:'x'.repeat(501)}})
  expect(overlongNote.status()).toBe(422)
  await page.route('**/api/changes/runs/'+runId,route=>route.fulfill({status:503,json:{detail:'The local comparison store is unavailable.'}}))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('comparison store is unavailable')
  expect(await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))).toBe(runId)
  await expect(page.getByLabel('Comparison totals')).toHaveCount(0)
  await page.unroute('**/api/changes/runs/'+runId)
  await page.getByRole('button',{name:'Retry request'}).click()
  await expect(details).toContainText('Flagged for follow-up')
  await details.getByLabel('Dismissal reason').fill('Confirmed this synthetic item is tracked elsewhere.')
  await page.route('**/decision',route=>route.fulfill({status:503,json:{detail:'This review decision could not be saved.'}}))
  await details.getByRole('button',{name:'Dismiss',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('could not be saved')
  await expect(details).toContainText('Flagged for follow-up')
  await expect(details.getByLabel('Dismissal reason')).toHaveValue('Confirmed this synthetic item is tracked elsewhere.')
  await page.screenshot({path:info.outputPath('changes-decision-error.png'),fullPage:true})
  await page.unroute('**/decision')
  await page.getByRole('button',{name:'Retry request'}).click()
  await expect(details.getByText('Dismissed',{exact:true})).toBeVisible()
  const saved=await (await request.get('/api/changes/runs/'+runId)).json()
  expect(saved.history).toHaveLength(2)
  expect(saved.history[1]).toMatchObject({from:'follow-up',to:'dismissed',reason:'Confirmed this synthetic item is tracked elsewhere.'})
  await page.reload()
  await expect(details.getByText('Dismissed',{exact:true})).toBeVisible()
  await page.evaluate(()=>localStorage.setItem('kapur.changes.run','missing-run'))
  await page.reload()
  await expect(page.getByRole('status')).toContainText('saved comparison is no longer available')
  await expect(page.getByRole('button',{name:'Compare revisions'})).toBeEnabled()
  expect(await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))).toBeNull()
})

test('comparison screens and source dialogs fit desktop, tablet, and phone viewports',async({page},info)=>{
  for(const [width,height] of [[1280,800],[768,1024],[390,844]]){
    await page.setViewportSize({width,height})
    await page.goto('/changes')
    await page.getByRole('button',{name:'Reset demo'}).click()
    await expect(page.getByRole('button',{name:'Compare revisions'})).toBeEnabled()
    await page.screenshot({path:info.outputPath('changes-initial-'+width+'.png'),fullPage:true})
    await page.getByRole('button',{name:'Compare revisions'}).click()
    await expect(page.getByLabel('Comparison totals')).toBeVisible()
    await page.getByText('Report reference coverage',{exact:true}).click()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
    await page.screenshot({path:info.outputPath('changes-results-'+width+'.png'),fullPage:true})
    await page.getByRole('region',{name:'Finding details'}).getByRole('button',{name:'Open Narrative report source'}).click()
    const source=page.getByRole('dialog',{name:'Source preview'})
    const box=await source.boundingBox()
    expect(box).not.toBeNull()
    if(box){expect(box.x).toBeGreaterThanOrEqual(0);expect(box.y).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);expect(box.y+box.height).toBeLessThanOrEqual(height)}
    await page.screenshot({path:info.outputPath('changes-source-'+width+'.png')})
    await page.keyboard.press('Escape')
  }
})

test('classifies fixture changes, mismatches, duplicates, invalid values, and incompatible units',()=>{
  const executable=process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python'
  const result=execFileSync(existsSync(executable)?executable:'python',['-c',`
from api.changes import compare_inputs, read_packet, fetch_run
from copy import deepcopy
import json
import sqlite3
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from fastapi import HTTPException

initial = read_packet("baseline")
result = compare_inputs(initial)
assert [entry["kind"] for entry in result["findings"]] == ["stale", "stale", "unchecked"]
assert [entry["before"]["anchor"] for entry in result["changed"]] == ["row-1","row-2","row-3"]
assert [entry["kind"] for entry in result["references"]] == ["stale", "stale", "current", "current", "unchecked"]
corrected = compare_inputs(read_packet("corrected"))
assert len(corrected["changed"]) == 3
assert [entry["kind"] for entry in corrected["findings"]] == ["stale", "unchecked"]
for replacement, kind, reason in [
    ({"value": "3.7"}, "different", "neither"),
    ({"value": "bad"}, "unchecked", "invalid numeric"),
    ({"unit": "m3/s"}, "unchecked", "incompatible"),
]:
    packet = deepcopy(initial)
    packet["report"]["rows"][0].update(replacement)
    actual = compare_inputs(packet)["findings"][0]
    assert actual["kind"] == kind and reason in actual["reason"]
packet = deepcopy(initial)
packet["revised"]["rows"].append(packet["revised"]["rows"][0])
assert "More than one" in compare_inputs(packet)["findings"][0]["reason"]
packet = deepcopy(initial)
packet["report"]["rows"][0]["value"] = "3.80"
assert len(compare_inputs(packet)["findings"]) == 2
for role in ["baseline", "revised"]:
    for invalid in ["bad", "NaN", "Infinity", None]:
        packet = deepcopy(initial)
        packet[role]["rows"][0]["value"] = invalid
        actual = compare_inputs(packet)["findings"][0]
        assert actual["kind"] == "unchecked" and "invalid numeric" in actual["reason"]
    packet = deepcopy(initial)
    packet[role]["rows"].append(deepcopy(packet[role]["rows"][0]))
    assert "More than one" in compare_inputs(packet)["findings"][0]["reason"]
    packet = deepcopy(initial)
    packet[role]["rows"][0]["unit"] = "m3/s"
    assert "incompatible" in compare_inputs(packet)["findings"][0]["reason"]
for field in ["project", "scenario", "basin", "event", "metric"]:
    packet = deepcopy(initial)
    packet["report"]["rows"][0].update({field: "Other", "value": "3.8"})
    assert "missing" in compare_inputs(packet)["findings"][0]["reason"]
packet = deepcopy(initial)
packet["revised"]["rows"][0]["value"] = "3.20"
result = compare_inputs(packet)
assert len(result["changed"]) == 2
assert result["references"][0]["kind"] == "current"
assert all(entry["before"]["anchor"] != "row-4" for entry in result["changed"])
with TemporaryDirectory() as directory, patch("api.changes.FIXTURES", Path(directory)):
    try:
        read_packet("baseline")
        raise AssertionError("Missing fixture must fail")
    except HTTPException as error:
        assert error.status_code == 503 and "baseline document is unavailable" in error.detail
legacy_documents = deepcopy(initial)
legacy_documents["report"]["rows"][0]["value"] = "3.80"
legacy = {"id": "legacy", "documents": legacy_documents, "findings": [{"id": "paragraph-2", "state": "dismissed"}], "history": [{"reason": "Retained review"}]}
with sqlite3.connect(":memory:") as connection:
    connection.execute("CREATE TABLE changes_runs (run_id TEXT PRIMARY KEY, record TEXT NOT NULL)")
    connection.execute("INSERT INTO changes_runs VALUES (?, ?)", ("legacy", json.dumps(legacy)))
    with patch("api.changes.read_packet", side_effect=AssertionError("Must use captured inputs")):
        restored = fetch_run(connection, "legacy")
    assert restored["references"][0]["kind"] == "current"
    assert restored["findings"] == legacy["findings"]
    assert restored["history"] == legacy["history"]
print("comparison mutation cases passed")
`],{encoding:'utf8'})
  expect(result.trim()).toBe('comparison mutation cases passed')
})
