import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn, execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {readFile, stat} from 'node:fs/promises'
import {createServer} from 'node:http'
import {setTimeout as delay} from 'node:timers/promises'

const exec = promisify(execFile)
const env = {...process.env, KAPUR_CONTROL_PORT:'5293', KAPUR_CONTROL_WEB_PORT:'5294', KAPUR_CONTROL_API_PORT:'8111'}
async function command(...args) {
  try {
    const {stdout} = await exec(process.execPath, ['scripts/control.mjs',...args], {env, timeout:60000, windowsHide:true})
    return JSON.parse(stdout)
  } catch (error) {
    const result = JSON.parse(error.stdout || error.stderr)
    assert.equal(error.code, 1)
    assert.equal(result.ok, false)
    return result
  }
}
async function success(...args) {
  const response = await command(...args)
  assert.equal(response.ok, true, `${args.join(' ')}: ${JSON.stringify(response)}`)
  return response.result
}
function launch() {
  const child = spawn(process.execPath, ['scripts/control.mjs','start'], {env, windowsHide:true, stdio:['ignore','pipe','pipe']})
  let output = ''
  const exited = new Promise(done => child.once('exit', code => done(code)))
  child.stderr.on('data', chunk => {output += chunk})
  const ready = new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('Startup timeout: '+output)), 40000)
    child.once('error', error => {clearTimeout(timer); fail(error)})
    child.once('exit', () => {clearTimeout(timer); fail(new Error('Exited before ready: '+output))})
    child.stdout.on('data', chunk => {
      output += chunk
      for (const line of output.split('\n')) {
        try {const result=JSON.parse(line); if(result.ready) {clearTimeout(timer); done(result)}} catch {}
      }
    })
  })
  return {child, ready, exited}
}
async function assertEvidence(files) {
  for (const path of Object.values(files)) {
    assert.equal(typeof path, 'string', JSON.stringify(path))
    assert.ok((await stat(path)).size > 0)
  }
  assert.equal((await readFile(files['trace.zip'])).subarray(0,2).toString(), 'PK')
  assert.equal((await readFile(files['screenshot.png'])).subarray(1,4).toString(), 'PNG')
}

test('CLI drives all three real workflows, preserves failure evidence, isolates state, and cleans up', {timeout:180000}, async t => {
  const session = launch()
  let health, evidence
  try {
    await session.ready
    assert.equal((await fetch('http://127.0.0.1:5293/command', {method:'POST',body:'[]'})).status, 401)
    assert.equal((await command('start')).ok, false, 'second start must not replace a live session')
    health = await success('doctor')
    t.diagnostic('Evidence: '+health.evidenceDir)
    assert.match(health.dataDir, /control-data-/)
    await success('viewport','390','844')
    const phone = await readFile((await success('screenshot','viewport')).path)
    assert.equal(phone.readUInt32BE(16),390)
    assert.equal(phone.readUInt32BE(20),844)
    await success('viewport','1440','900')
    const initial = await success('compare','baseline')
    assert.equal(initial.changed.length,3)
    assert.equal(initial.findings.filter(item => item.kind === 'stale').length,3)
    const handoff = await readFile((await success('review-handoff')).path,'utf8')
    assert.match(handoff,/synthetic/i)
    assert.ok(handoff.includes(initial.id ?? initial.runId), 'handoff identifies the comparison')
    assert.match(handoff,/3\.2/)
    assert.match(handoff,/3\.8/)
    assert.equal((await success('compare','partially_corrected')).findings.filter(item => item.kind === 'stale').length,1)
    const supported = await success('ask','Can the preparer alone complete the document review?')
    assert.equal(supported.status,'supported')
    assert.equal(supported.citations[0].documentId,'D3')
    const issueChecklist = await success('ask','What should I check before issuing a drainage report?')
    assert.equal(issueChecklist.status,'supported')
    assert.ok(issueChecklist.citations.some(citation => citation.documentId === 'D7'))
    assert.equal((await success('ask','What is the legally permitted discharge limit for this site?')).status,'unsupported')
    assert.equal((await command('reset','knowledge')).ok,true)
    assert.equal((await success('snapshot')).snapshot.includes('No passage supports this question as written.'),false)
    assert.equal((await success('automation','B')).approved,false)
    await success('automation-save','  CLI   runoff summary  ')
    const duplicate = await command('automation-save','CLI runoff summary')
    assert.equal(duplicate.ok,false)
    assert.match(duplicate.error,/already exists/)
    assert.ok((await success('automation-approve')).id)
    assert.equal((await success('automation-load','CLI runoff summary')).approved,false)
    await success('automation-select','B')
    const unapproved = await command('automation-run')
    assert.equal(unapproved.ok,false)
    assert.match(unapproved.error,/approve/)
    await assertEvidence(unapproved.files)
    assert.ok((await success('automation-approve')).id)
    const receipt = await success('automation-run')
    assert.equal(receipt.state,'Succeeded')
    assert.equal(receipt.output_rows,2)
    const download = (await success('download','link','Download summary CSV')).path
    assert.equal(await readFile(download,'utf8'),'basin_id,peak_outflow_cfs,storage_volume_ft3\nB-01,3.6,10800\nB-02,2.2,7500\n')
    assert.equal((await command('automation-run')).ok,false, 'approval is single use')
    evidence = (await success('evidence')).files
    await assertEvidence(evidence)
    const layout = JSON.parse(await readFile(evidence['diagnostics.json'],'utf8')).layout
    const afterCapture = JSON.parse(await readFile((await success('evidence')).files['diagnostics.json'],'utf8')).layout
    assert.equal(afterCapture.scrollY,layout.scrollY,'full-page capture must restore the current scroll position')
    assert.equal((await command('new-session')).ok,true)
    await command('open','automation')
    assert.ok(!(await success('snapshot')).snapshot.includes('table "Executed output"'))
    assert.deepEqual((await success('doctor')).fixtures,health.fixtures)
    const invalid = await command('open','https://example.com')
    assert.equal(invalid.ok,false)
  } finally {
    await command('stop')
    assert.equal(await session.exited,0)
  }
  await assertEvidence(evidence)
  await assert.rejects(stat(health.dataDir), {code:'ENOENT'})
  await assert.rejects(stat('.kapur/control-5293.json'), {code:'ENOENT'})
  for (const port of [5293,5294,8111]) {
    await assert.rejects(fetch(`http://127.0.0.1:${port}`, {signal:AbortSignal.timeout(1000)}))
  }
})

test('an occupied app port fails without killing the unrelated listener or leaving a control server', {timeout:45000}, async () => {
  const blocker = createServer((request,response) => response.end('unrelated service'))
  await new Promise(done => blocker.listen(8111,'127.0.0.1',done))
  try {
    const failure = await command('start')
    assert.equal(failure.ok,false)
    assert.match(failure.error,/App did not start/)
    assert.equal(await (await fetch('http://127.0.0.1:8111')).text(),'unrelated service')
    await delay(200)
    await assert.rejects(fetch('http://127.0.0.1:5293', {signal:AbortSignal.timeout(1000)}))
    await assert.rejects(fetch('http://127.0.0.1:5294', {signal:AbortSignal.timeout(1000)}))
  } finally {await new Promise(done => blocker.close(done))}
})
