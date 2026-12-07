import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import {createWriteStream} from 'node:fs'
import {mkdir, mkdtemp, readFile, writeFile, rm, realpath} from 'node:fs/promises'
import {basename, dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium, expect} from '@playwright/test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.KAPUR_CONTROL_PORT ?? 5193)
const webPort = Number(process.env.KAPUR_CONTROL_WEB_PORT ?? 5194)
const apiPort = Number(process.env.KAPUR_CONTROL_API_PORT ?? 8011)
const connection = join(root, '.kapur', `control-${port}.json`)
const routes = {overview:'/', changes:'/changes', knowledge:'/knowledge', automation:'/automation'}
const help = `Kapur browser control. Run commands from the repository root.
  node scripts/control.mjs start [--headed]     Start an isolated app and persistent browser; stays in this terminal
  node scripts/control.mjs doctor               Check the owned app instance and fixture hashes
  node scripts/control.mjs open <demo>           overview | changes | knowledge | automation
  node scripts/control.mjs new-session           Fresh browser storage; retain server history and evidence
  node scripts/control.mjs reset <demo>          Use the demo's reset action
  node scripts/control.mjs compare [packet]      baseline | partially_corrected; return the real comparison response
  node scripts/control.mjs review-handoff        Download the current review handoff as Markdown
  node scripts/control.mjs ask "question"         Submit through the UI; return the real answer response
  node scripts/control.mjs automation [A|B]      Record the standard summary recipe, without approval
  node scripts/control.mjs automation-approve    Approve the currently displayed recipe and input
  node scripts/control.mjs automation-run        Execute an already approved recipe; return its receipt
  node scripts/control.mjs automation-save "name" Save the reviewed recipe in this browser
  node scripts/control.mjs automation-load "name" Load a saved recipe by name; requires fresh approval
  node scripts/control.mjs snapshot              Accessibility snapshot of the current page
  node scripts/control.mjs viewport <w> <h>      Set the browser viewport for responsive review
  node scripts/control.mjs screenshot [mode]     Save a PNG: page (default) or viewport
  node scripts/control.mjs evidence              Save PNG, snapshot, diagnostics, and a trace chunk
  node scripts/control.mjs logs                  Recent browser errors and failed requests
  node scripts/control.mjs click <role> "name"    Click one exact accessible name
  node scripts/control.mjs fill "label" "value"   Fill one labeled field
  node scripts/control.mjs select "label" value   Select an option by value
  node scripts/control.mjs press "Escape"         Press a keyboard key/chord
  node scripts/control.mjs download <role> name  Click and save a download
  node scripts/control.mjs wait-settle           Wait for API activity, fonts, and two paint frames
  node scripts/control.mjs stop                  Save final evidence; stop only owned processes
JSON output; failures exit nonzero. Evidence is retained under .kapur/control-evidence/.
Ports: KAPUR_CONTROL_PORT=5193, KAPUR_CONTROL_WEB_PORT=5194, KAPUR_CONTROL_API_PORT=8011.
Use the same KAPUR_CONTROL_PORT for every command in a session.`

async function json(url) {
  const response = await fetch(url, {signal:AbortSignal.timeout(3000)})
  if (!response.ok) throw new Error(`HTTP ${response.status} at ${url}`)
  return response.json()
}

async function start() {
  if ([port, webPort, apiPort].some(p => !Number.isInteger(p) || p < 1024 || p > 65535)
      || new Set([port, webPort, apiPort]).size !== 3) throw new Error('Choose three distinct ports between 1024 and 65535.')
  const token = randomUUID()
  let dispatch
  let queue = Promise.resolve()
  const server = createServer(async (request, response) => {
    if (request.headers.authorization !== `Bearer ${token}`) {
      response.writeHead(401).end(); return
    }
    if (request.method !== 'POST' || request.url !== '/command' || !dispatch) {
      response.writeHead(404).end(); return
    }
    try {
      let body = ''
      for await (const chunk of request) {
        body += chunk
        if (body.length > 16384) throw new Error('Command exceeds 16 KiB.')
      }
      const command = JSON.parse(body)
      if (!Array.isArray(command) || !command.every(value => typeof value === 'string')) throw new Error('Expected an array of strings.')
      const result = queue.then(() => dispatch(command))
      queue = result.catch(() => {})
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify(await result))
    } catch (error) {
      response.writeHead(400, {'Content-Type':'application/json'}).end(JSON.stringify({ok:false, error:error.message}))
    }
  })
  // Reserve control port before starting anything. A second start cannot replace a live session.
  await new Promise((done, fail) => {server.once('error', fail); server.listen(port, '127.0.0.1', done)})
  let browser, context, page, app, appExit, scratch, evidenceDir, logStream
  let closing = false
  let serial = 0
  const logs = []
  const pending = new Set()
  const baseURL = `http://127.0.0.1:${webPort}`
  const instance = randomUUID()
  const log = (kind, detail) => {logs.push({at:new Date().toISOString(), kind, detail}); if (logs.length > 100) logs.shift()}
  const artifact = name => join(evidenceDir, `${String(++serial).padStart(3,'0')}-${name}`)
  async function doctor() {
    const [direct, proxied] = await Promise.all([json(`http://127.0.0.1:${apiPort}/api/health`), json(baseURL+'/api/health')])
    if (direct.app !== 'kapur' || direct.status !== 'ok' || direct.instance !== instance || proxied.instance !== instance || resolve(direct.dataDir) !== scratch) {
      throw new Error('Health check does not identify this control session. Refusing to drive it.')
    }
    return {...direct, baseURL, evidenceDir}
  }
  async function settle() {
    await page.waitForLoadState('domcontentloaded')
    await expect.poll(() => pending.size, {timeout:10000}).toBe(0)
    await page.evaluate(async () => {await document.fonts.ready; await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))})
    await expect.poll(() => pending.size, {timeout:10000}).toBe(0)
  }
  async function screenshot(path, mode = 'page') {
    if (!['page','viewport'].includes(mode)) throw new Error('Screenshot mode must be page or viewport.')
    if (mode === 'viewport') return page.screenshot({path, timeout:5000})
    const scroll = await page.evaluate(() => ({x:scrollX,y:scrollY}))
    try {
      await page.evaluate(() => window.scrollTo({top:0,left:0,behavior:'instant'}))
      await page.screenshot({path, fullPage:true, timeout:5000})
    } finally {
      await page.evaluate(({x,y}) => window.scrollTo({top:y,left:x,behavior:'instant'}), scroll)
    }
  }
  async function capture() {
    const files = {}
    if (!page || page.isClosed()) return files
    for (const [name, save] of [
      ['viewport.png', path => screenshot(path, 'viewport')],
      ['screenshot.png', path => screenshot(path)],
      ['snapshot.yml', async path => writeFile(path, await page.locator('body').ariaSnapshot({timeout:5000}))],
      ['diagnostics.json', async path => writeFile(path, JSON.stringify({url:page.url(), viewport:page.viewportSize(), layout:await page.evaluate(() => ({scrollX,scrollY,documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth})), logs}, null, 2))],
      ['trace.zip', async path => {await context.tracing.stopChunk({path}); await context.tracing.startChunk()}],
    ]) {
      const path = artifact(name)
      try {await save(path); files[name] = path} catch (error) {files[name] = {error:error.message}}
    }
    return files
  }
  async function newSession() {
    if (context) {await capture(); await context.close()}
    pending.clear()
    context = await browser.newContext({viewport:{width:1440,height:900}, acceptDownloads:true})
    context.setDefaultTimeout(10000)
    await context.tracing.start({screenshots:true, snapshots:true, sources:true})
    await context.tracing.startChunk()
    page = await context.newPage()
    page.on('console', message => {if (['error','warning'].includes(message.type())) log(message.type(), message.text())})
    page.on('pageerror', error => log('pageerror', error.message))
    page.on('request', request => {if (new URL(request.url()).pathname.startsWith('/api/')) pending.add(request)})
    page.on('requestfinished', request => pending.delete(request))
    page.on('requestfailed', request => {pending.delete(request); log('requestfailed', {url:request.url(), error:request.failure()?.errorText})})
    page.on('response', response => {if (response.status() >= 400) log('http', {url:response.url(), status:response.status()})})
    await page.goto(baseURL)
    await settle()
  }
  async function open(demo) {
    if (!(demo in routes)) throw new Error('Unknown demo. Use overview, changes, knowledge, or automation.')
    await page.goto(baseURL+routes[demo]); await settle()
  }
  async function reset(demo) {
    if (!['changes','knowledge','automation'].includes(demo)) throw new Error('Reset needs changes, knowledge, or automation.')
    await open(demo)
    const button = page.getByRole('button', {name:/^Reset demo(?: and erase run history)?$/})
    if (await button.count()) {
      await button.click()
      if (demo==='automation') await page.getByRole('region',{name:'Confirm reset'}).getByRole('button',{name:'Reset and clear run history'}).click()
    }
    await settle()
  }
  async function actionResponse(path, action) {
    const [response] = await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname === path && response.request().method() === 'POST'),
      action(),
    ])
    const data = await response.json()
    if (!response.ok()) throw new Error(`HTTP ${response.status()}: ${JSON.stringify(data)}`)
    await settle()
    return data
  }
  const button = name => page.getByRole('button', {name, exact:true})
  async function downloadFrom(role, name) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole(role, {name, exact:true}).click()])
    const path = artifact(basename(download.suggestedFilename()).replace(/[^a-zA-Z0-9._-]/g, '_'))
    await download.saveAs(path)
    return {path}
  }
  async function execute([command, ...args]) {
    const [first, second] = args
    if (command === 'doctor') return doctor()
    if (command === 'logs') return logs
    if (command === 'stop') {
      const files = await capture()
      setTimeout(() => void cleanup(), 100)
      return {files, evidenceDir}
    }
    await doctor()
    switch (command) {
      case 'open': await open(first); break
      case 'new-session': await newSession(); break
      case 'reset': await reset(first); break
      case 'snapshot': return {url:page.url(), snapshot:await page.locator('body').ariaSnapshot()}
      case 'viewport': {
        const width = Number(first), height = Number(second)
        if (![width,height].every(Number.isInteger) || width < 320 || width > 3840 || height < 240 || height > 2160) throw new Error('Viewport needs width 320–3840 and height 240–2160, in integer pixels.')
        await page.setViewportSize({width,height}); break
      }
      case 'screenshot': {const path = artifact('screenshot.png'); await screenshot(path, first); return {path}}
      case 'evidence': return {files:await capture()}
      case 'wait-settle': await settle(); break
      case 'click': await page.getByRole(first, {name:second, exact:true}).click(); break
      case 'fill': await page.getByLabel(first, {exact:true}).fill(second); break
      case 'select':
        if (first === 'Input export') {
          if (!['A','B'].includes(second)) throw new Error('Use export A or B.')
          await page.getByRole('combobox', {name:first, exact:true}).click()
          await page.getByRole('option',{name:`Export ${second} · prepared input`,exact:true}).click()
        } else await page.getByRole('combobox', {name:first, exact:true}).selectOption(second)
        break
      case 'press': await page.keyboard.press(first); break
      case 'download': return downloadFrom(first, second)
      case 'review-handoff': return downloadFrom('button', 'Download pass-on (Markdown)')
      case 'compare': {
        const packet = first ?? 'baseline'
        if (!['baseline','partially_corrected'].includes(packet)) throw new Error('Use baseline or partially_corrected.')
        await open('changes')
        await page.getByRole('combobox',{name:'Example'}).click()
        return actionResponse('/api/changes/runs', () => page.getByRole('option',{name:packet==='baseline'?'Original report — 0 of 3 fixed':'Partly fixed report — 2 of 3 fixed'}).click())
      }
      case 'ask':
        if (!first?.trim()) throw new Error('Supply a question as one quoted argument.')
        await open('knowledge')
        await page.getByRole('textbox', {name:'Question', exact:true}).fill(first)
        return actionResponse('/api/knowledge/answer', () => button('Find answer').click())
      case 'automation': {
        const sample = first ?? 'A'
        if (!['A','B'].includes(sample)) throw new Error('Use export A or B.')
        await reset('automation')
        await button('Record table steps').click()
        await button('Add filter').click()
        await page.getByRole('combobox', {name:'Filter column', exact:true}).click()
        await page.getByRole('option',{name:'Storm event',exact:true}).click()
        await button('Add filter').click()
        await button('Keep selected columns').click()
        await button('Sort Basin ascending').click()
        await button('Finish recording — review').click()
        await page.getByRole('combobox',{name:'Input export',exact:true}).click()
        await page.getByRole('option',{name:`Export ${sample} · prepared input`,exact:true}).click()
        await expect(button('Approve this run')).toBeDisabled()
        await expect(button('Run automation')).toBeDisabled()
        await settle()
        return {input:sample, approved:false, python:await page.getByLabel('Generated Python', {exact:true}).innerText()}
      }
      case 'automation-approve':
        await page.getByRole('textbox', {name:'Approver name or initials'}).fill('Demo operator · reviewer')
        await expect(button('Approve this run')).toBeEnabled()
        await button('Approve this run').click()
        return actionResponse('/api/automation/approve', () => page.getByRole('region',{name:'Confirm run approval'}).getByRole('button',{name:'Confirm approval'}).click())
      case 'automation-save': {
        const name = first?.trim().replace(/\s+/g, ' ')
        if (!name || name.length > 80) throw new Error('Supply a recipe name of 1–80 characters as one quoted argument.')
        await page.getByRole('textbox', {name:'Recipe name', exact:true}).fill(name)
        await settle()
        if (await button('Update saved recipe').count()) throw new Error('A recipe with this name already exists. Choose a new name, or use the explicit Update saved recipe action.')
        await button('Save recipe to library').click()
        await expect(page.getByRole('region', {name:'Recipe library', exact:true}).getByRole('status')).toHaveText(`Saved “${name}” in this browser.`)
        break
      }
      case 'automation-load':
        if (!first?.trim()) throw new Error('Supply a saved recipe name as one quoted argument.')
        await open('automation')
        await page.getByRole('combobox', {name:'Saved recipe', exact:true}).click()
        await page.getByRole('option',{name:first,exact:true}).click()
        await button('Load recipe').click()
        await expect(button('Approve this run')).toBeDisabled()
        await expect(button('Run automation')).toBeDisabled()
        return {name:first, approved:false, python:await page.getByLabel('Generated Python', {exact:true}).innerText()}
      case 'automation-run': {
        if (!(await button('Run automation').isEnabled())) throw new Error('Review and approve the current recipe before running it.')
        const receipt = await actionResponse('/api/automation/run', () => button('Run automation').click())
        if (receipt.state !== 'Succeeded') throw new Error(`Automation failed: ${JSON.stringify(receipt)}`)
        return receipt
      }
      default: throw new Error('Unknown command. Run node scripts/control.mjs help.')
    }
    await settle()
    return {url:page.url()}
  }
  async function cleanup() {
    if (closing) return
    closing = true
    server.close()
    if (context) {await capture().catch(() => {}); await context.close().catch(() => {})}
    if (browser) await browser.close().catch(() => {})
    if (app && app.exitCode === null) app.kill()
    if (appExit) await appExit
    if (logStream) await new Promise(done => logStream.end(done))
    const current = await readFile(connection, 'utf8').then(JSON.parse).catch(() => null)
    if (current?.token === token) await rm(connection)
    if (scratch) {
      const actual = await realpath(scratch)
      const ownedRoot = await realpath(join(root, '.kapur'))
      if (dirname(actual) !== ownedRoot || !basename(actual).startsWith('control-data-')) throw new Error('Cannot confirm ownership of scratch data.')
      await rm(actual, {recursive:true, force:true, maxRetries:3, retryDelay:100})
    }
  }
  process.once('SIGINT', () => void cleanup())
  process.once('SIGTERM', () => void cleanup())
  try {
    await mkdir(join(root, '.kapur'), {recursive:true})
    scratch = await realpath(await mkdtemp(join(root, '.kapur', 'control-data-')))
    evidenceDir = join(root, '.kapur', 'control-evidence', instance)
    await mkdir(evidenceDir, {recursive:true})
    logStream = createWriteStream(join(evidenceDir, 'server.log'))
    // Keep both services and their descendants owned by this session.
    const {launchProcess} = await import('./control-process.mjs')
    ;({app, exited:appExit} = await launchProcess({root, scratch, instance, webPort, apiPort, logStream}))
    const deadline = Date.now()+30000
    while (true) {
      try {await doctor(); break} catch (error) {
        if (Date.now() >= deadline || app.exitCode !== null) throw new Error(`App did not start: ${error.message}. See ${join(evidenceDir,'server.log')}`)
        await delay(200)
      }
    }
    browser = await chromium.launch({headless:!process.argv.includes('--headed')})
    await newSession()
    dispatch = async command => {
      if (closing) throw new Error('Session is stopping.')
      try {return {ok:true, result:await execute(command)}} catch (error) {
        return {ok:false, error:error.message, files:await capture()}
      }
    }
    await writeFile(connection, JSON.stringify({port, token}), {mode:0o600})
    console.log(JSON.stringify({ok:true, ready:true, baseURL, evidenceDir, controlPort:port}))
  } catch (error) {
    await cleanup()
    throw error
  }
}

async function main() {
  const args = process.argv.slice(2)
  if (!args.length || ['help','--help','-h'].includes(args[0])) {console.log(help); return}
  if (args[0] === 'start') {await start(); return}
  const descriptor = await readFile(connection, 'utf8').then(JSON.parse).catch(() => {throw new Error('No control session. Run node scripts/control.mjs start in another terminal.')})
  const response = await fetch(`http://127.0.0.1:${port}/command`, {
    method:'POST', headers:{authorization:`Bearer ${descriptor.token}`, 'Content-Type':'application/json'},
    body:JSON.stringify(args), signal:AbortSignal.timeout(60000),
  })
  const result = await response.json()
  console.log(JSON.stringify(result, null, 2))
  if (!response.ok || !result.ok) process.exitCode = 1
}
main().catch(error => {console.error(JSON.stringify({ok:false, error:error.message})); process.exitCode = 1})
