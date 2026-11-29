import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {resolve} from 'node:path'

const web = process.env.KAPUR_WEB_PORT ?? '5173'
const api = process.env.KAPUR_API_PORT ?? '8000'
for (const port of [web, api]) {
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error('Kapur needs valid local port numbers.')
  }
}
if (Number(web) === Number(api)) throw new Error('Choose different ports for the web app and API.')
const interpreter = resolve(process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
const env = {...process.env, KAPUR_INSTANCE: randomUUID(), KAPUR_API_PORT: api}
const children = [
  spawn(existsSync(interpreter) ? interpreter : 'python', ['-m', 'uvicorn', 'api.main:app', '--host', '127.0.0.1', '--port', api], {stdio: 'inherit', env}),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', web], {stdio: 'inherit', env}),
]
let closing = false
function stop(code) {
  if (closing) return
  closing = true
  process.exitCode = code
  for (const child of children) if (child.exitCode === null) child.kill()
}
for (const child of children) {
  child.on('exit', code => stop(code || 1))
  child.on('error', error => { console.error(error.message); stop(1) })
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
