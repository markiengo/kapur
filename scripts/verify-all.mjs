import {spawn} from 'node:child_process'
import {mkdir, writeFile} from 'node:fs/promises'
import {createWriteStream} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const evidence = join(root, '.kapur', 'verification-evidence', new Date().toISOString().replace(/[:.]/g, '-')+'-'+randomUUID().slice(0,8))
await mkdir(evidence, {recursive:true})
const python = join(root, process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
const stages = [
  ['types', process.execPath, ['node_modules/typescript/bin/tsc','--noEmit']],
  ['build', process.execPath, ['node_modules/vite/bin/vite.js','build']],
  ['runtime', python, ['-m','unittest','verification.automation_runtime_test','-v']],
  ['control', process.execPath, ['--test','scripts/control.test.mjs']],
  ['workflows', process.execPath, ['scripts/verify.mjs','--output',join(evidence,'browser')]],
]
const report = {startedAt:new Date().toISOString(), evidence, stages:[], status:'running'}
const save = () => writeFile(join(evidence,'summary.json'), JSON.stringify(report,null,2))
console.log('Verification evidence: '+evidence)
await save()
for (const [name, executable, args] of stages) {
  console.log('\nRunning '+name)
  const logPath = join(evidence,name+'.log')
  const log = createWriteStream(logPath)
  const child = spawn(executable,args,{cwd:root,env:process.env,windowsHide:true,stdio:['ignore','pipe','pipe']})
  child.stdout.on('data', data => {process.stdout.write(data); log.write(data)})
  child.stderr.on('data', data => {process.stderr.write(data); log.write(data)})
  const result = await new Promise(done => {
    child.once('error', error => done({exitCode:1,error:error.message}))
    child.once('exit', (code,signal) => done({exitCode:code ?? 1,...(signal?{signal}:{})}))
  })
  await new Promise(done => log.end(done))
  report.stages.push({name,log:logPath,...result})
  await save()
  if (result.exitCode !== 0) {process.exitCode=1; break}
}
report.status = process.exitCode ? 'failed' : 'passed'
report.finishedAt = new Date().toISOString()
await save()
console.log(`\nVerification ${report.status}. Report: ${join(evidence,'summary.json')}`)
