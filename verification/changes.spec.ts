import {test,expect} from '@playwright/test'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'

const names = ['baseline','revised','report','corrected']
async function fingerprints(){return Promise.all(names.map(async name=>createHash('sha256').update(await readFile('fixtures/changes/'+name+'.json')).digest('hex')))}
const comparison = (page:any) => page.getByRole('region',{name:'Comparison totals'})
async function chooseExample(page:any,label:string){
  await page.getByRole('combobox',{name:'Example'}).click()
  await page.getByRole('option',{name:label}).click()
}
async function openCompared(page:any){
  await page.goto('/changes')
  await chooseExample(page,'Partly fixed report — 2 of 3 fixed')
}

test('shows the computed comparison immediately, inspects sources, switches examples, and downloads matching evidence',async({page},info)=>{
  const before=await fingerprints()
  await openCompared(page)
  const table=page.getByRole('region',{name:'Calculation and report comparison table'})
  await expect(table).toBeVisible()
  await expect(page.getByRole('region',{name:'Review pass-on — for the report author'})).toContainText('A recorded decision tracks a reviewer’s follow-up or dismissal for a finding. “Fixed” counts only report values that already match the revised calculation results; recording a decision does not fix a value.')
  await expect(comparison(page)).toContainText('3 changed')
  await expect(comparison(page)).toContainText('1 still old')
  await expect(comparison(page)).toContainText("1 can't check")
  await expect(comparison(page)).toContainText('3 of 5 match revised')
  await expect(table).toContainText('2 of 3 changed values fixed')
  await expect(table.getByRole('row')).toHaveCount(6)
  await expect(table.getByRole('row').filter({hasText:'paragraph-4'})).toContainText('No change')
  await expect(table.getByRole('row').filter({hasText:'paragraph-4'})).toContainText('1.10 cfs')
  await expect(table.getByRole('row').filter({hasText:'paragraph-5'})).toContainText("Can't check — no calculation row")
  await expect(table.getByRole('row').filter({hasText:'paragraph-2'})).toContainText('Still old — says 812.4 ft, revised is 812.7 ft')
  expect(await page.locator('select').count()).toBe(0)
  await page.screenshot({path:info.outputPath('changes-default.png'),fullPage:true})
  await table.getByRole('row').filter({hasText:'paragraph-2'}).getByRole('button',{name:'812.4 ft'}).last().click()
  const source=page.getByRole('dialog',{name:'Source preview'})
  await expect(source.locator('.cp-highlight')).toContainText('812.4 ft')
  await expect(source.locator('.cp-highlight')).toContainText('Still old')
  await page.keyboard.press('Escape')
  await page.getByRole('combobox',{name:'Example'}).focus()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('option',{name:'Original report — 0 of 3 fixed'})).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(table).toContainText('0 of 3 changed values fixed')
  await expect(comparison(page)).toContainText('3 still old')
  await expect(comparison(page)).toContainText('1 of 5 match revised')
  await expect(table.getByRole('row').filter({hasText:'paragraph-3'})).toContainText('12,000 ft³')
  await table.getByRole('row').filter({hasText:'paragraph-3'}).getByRole('button',{name:'12,000 ft³'}).last().click()
  await expect(source.locator('.cp-highlight')).toContainText('12,000 ft³')
  await page.keyboard.press('Escape')
  const jsonDownload=page.waitForEvent('download')
  await page.getByRole('button',{name:'Download pass-on (JSON)'}).click()
  const jsonPath=info.outputPath('original-evidence.json')
  await (await jsonDownload).saveAs(jsonPath)
  const original=JSON.parse(await readFile(jsonPath,'utf8'))
  expect(original.packet).toBe('baseline')
  expect(original.changed).toHaveLength(3)
  expect(original.references.map((r:{kind:string})=>r.kind)).toEqual(['stale','stale','stale','current','unchecked'])
  const mdDownload=page.waitForEvent('download')
  await page.getByRole('button',{name:'Download pass-on (Markdown)'}).click()
  const markdownPath=info.outputPath('original-pass-on.md')
  await (await mdDownload).saveAs(markdownPath)
  const markdown=await readFile(markdownPath,'utf8')
  expect(markdown).toContain('Changed calculation values: 3')
  expect(markdown).toContain('Stale passages: 3')
  expect(markdown).toContain('References matching revised values: 1 of 5')
  expect(markdown).toContain('12,000 ft³')
  await expect(page.getByRole('status')).toContainText('Pass-on downloaded — SYN-001')
  await chooseExample(page,'Partly fixed report — 2 of 3 fixed')
  await expect(table).toContainText('2 of 3 changed values fixed')
  const partialId=await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))
  const partial=await (await page.request.get('/api/changes/runs/'+partialId)).json()
  expect(partial.packet).toBe('partially_corrected')
  expect(partial.references.map((r:{kind:string})=>r.kind)).toEqual(['current','stale','current','current','unchecked'])
  expect(await fingerprints()).toEqual(before)
})
test('records decisions, preserves source limits and produces a reproducible pass-on',async({page},info)=>{
  await openCompared(page)
  const details=page.getByRole('region',{name:'Finding details'})
  const handoff=page.getByRole('region',{name:'Review pass-on — for the report author'})
  await expect(details).toContainText('The report still cites the baseline value.')
  await expect(details).toContainText('What to do')
  await details.getByLabel('Dismissal reason').fill('Ask the report author to confirm the update.')
  await details.getByRole('button',{name:'Flag for follow-up'}).click()
  await handoff.getByRole('button',{name:'Review paragraph-5'}).click()
  await details.getByRole('button',{name:'Dismiss',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('Enter a reason')
  await details.getByLabel('Dismissal reason').fill('Missing calculation row requested.')
  await details.getByRole('button',{name:'Dismiss',exact:true}).click()
  await expect(page.getByText('Review decisions complete',{exact:true})).toBeVisible()
  await expect(handoff).toContainText('1 reference remains unable to check')
  await chooseExample(page,'Original report — 0 of 3 fixed')
  await expect(handoff).toContainText('0 of 4 findings have a recorded review decision')
  await chooseExample(page,'Partly fixed report — 2 of 3 fixed')
  await expect(handoff).toContainText('0 of 2 findings have a recorded review decision')
  await page.getByRole('button',{name:'Recompute comparison'}).click()
  await expect(handoff).toContainText('0 of 2 findings have a recorded review decision')
  const download=async(name:string)=>{const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download pass-on (Markdown)'}).click();const file=info.outputPath(name+'.md');await (await pending).saveAs(file);return readFile(file,'utf8')}
  const first=await download('reviewed')
  expect(first).toContain('## Awaiting review (2)')
  expect(first).toContain('SHA-256')
  expect(first).toContain('Review decisions do not correct source documents')
  await page.reload()
  expect(await download('after-reload')).toBe(first)
  await expect(handoff).toContainText('0 of 2 findings have a recorded review decision')
  await details.getByRole('button',{name:'Flag for follow-up'}).click()
  await page.getByRole('button',{name:'Reset demo'}).click()
  const warning=page.getByRole('region',{name:'Confirm review reset'})
  await expect(warning).toContainText('Download the pass-on first')
  await page.screenshot({path:info.outputPath('review-reset-warning.png'),fullPage:true})
  await warning.getByRole('button',{name:'Reset and clear decisions'}).click()
  await page.getByRole('button',{name:'Compare revisions'}).click()
  await expect(handoff).toContainText('0 of 4 findings have a recorded review decision')
  const fresh=await download('reset')
  expect(fresh).not.toContain('Missing calculation row requested.')
})

test('handles failed recomputation and review requests without claiming success',async({page,request})=>{
  await openCompared(page)
  await expect(page.getByRole('region',{name:'Comparison totals'})).toBeVisible()
  const oldId=await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))
  expect(oldId).toBeTruthy()
  await page.route('**/api/changes/runs',route=>route.fulfill({status:503,json:{detail:'Prepared calculation results unavailable.'}}))
  await page.getByRole('button',{name:'Recompute comparison'}).click()
  await expect(page.getByRole('alert')).toContainText('Prepared calculation results unavailable.')
  expect(await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))).toBe(oldId)
  await page.unroute('**/api/changes/runs')
  await page.getByRole('button',{name:'Retry request'}).click()
  await expect(page.getByRole('status')).toContainText('Comparison complete.')
  const newId=await page.evaluate(()=>localStorage.getItem('kapur.changes.run'))
  expect(newId).not.toBe(oldId)
  const invalid=await request.post('/api/changes/runs/'+newId+'/findings/paragraph-2/decision',{data:{state:'dismissed',reason:'   '}})
  expect(invalid.status()).toBe(422)
  const details=page.getByRole('region',{name:'Finding details'})
  await details.getByLabel('Dismissal reason').fill('Tracked outside the demo.')
  await page.route('**/decision',route=>route.fulfill({status:503,json:{detail:'Decision could not be saved.'}}))
  await details.getByRole('button',{name:'Dismiss',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('Decision could not be saved.')
  await page.unroute('**/decision')
  await page.getByRole('button',{name:'Retry request'}).click()
  await expect(details).toContainText('Dismissed')
  await page.reload()
  await expect(details).toContainText('Dismissed')
})

test('comparator and source dialog fit desktop, tablet and phone',async({page},info)=>{
  for(const [width,height] of [[1440,900],[768,1024],[390,844]]){
    await page.setViewportSize({width,height})
  await openCompared(page)
    await expect(comparison(page)).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
    await page.screenshot({path:info.outputPath('comparison-'+width+'.png'),fullPage:true})
    await page.getByRole('region',{name:'Finding details'}).getByRole('button',{name:'Open Written report source'}).click()
    const dialog=await page.getByRole('dialog',{name:'Source preview'}).boundingBox()
    expect(dialog).not.toBeNull()
    if(dialog){expect(dialog.x).toBeGreaterThanOrEqual(0);expect(dialog.x+dialog.width).toBeLessThanOrEqual(width);expect(dialog.y).toBeGreaterThanOrEqual(0);expect(dialog.y+dialog.height).toBeLessThanOrEqual(height)}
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
assert [entry["kind"] for entry in result["findings"]] == ["stale", "stale", "stale", "unchecked"]
assert [entry["before"]["anchor"] for entry in result["changed"]] == ["row-1","row-2","row-3"]
assert [entry["kind"] for entry in result["references"]] == ["stale", "stale", "stale", "current", "unchecked"]
corrected = compare_inputs(read_packet("partially_corrected"))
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
assert len(compare_inputs(packet)["findings"]) == 3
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
