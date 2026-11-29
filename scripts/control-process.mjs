import {spawn} from 'node:child_process'
import {join} from 'node:path'

export async function launchProcess({root, scratch, instance, webPort, apiPort, logStream}) {
  const env = {...process.env, KAPUR_DATA_DIR:scratch, KAPUR_INSTANCE:instance, KAPUR_API_PORT:String(apiPort)}
  const python = join(root, process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
  const children = []
  let stopping = false
  let exitCode = null
  const stops = []
  const stop = () => {
    if (stopping) return
    stopping = true
    for (const child of children) {
      if (!child.pid || child.exitCode !== null || child.signalCode !== null) continue
      if (process.platform === 'win32') {
        const killer = spawn('taskkill', ['/PID',String(child.pid),'/T','/F'], {windowsHide:true, stdio:'ignore'})
        stops.push(new Promise(done => {killer.once('exit', done); killer.once('error', done)}))
      } else {
        try {process.kill(-child.pid, 'SIGTERM')} catch (error) {if (error.code !== 'ESRCH') throw error}
      }
    }
  }
  const completions = [
    [python, ['-m','uvicorn','api.main:app','--host','127.0.0.1','--port',String(apiPort)]],
    [process.execPath, [join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--strictPort','--port',String(webPort)]],
  ].map(([command,args]) => {
    const child = spawn(command,args,{cwd:root, env, windowsHide:true, detached:process.platform !== 'win32', stdio:['ignore','pipe','pipe']})
    children.push(child)
    child.stdout.pipe(logStream,{end:false})
    child.stderr.pipe(logStream,{end:false})
    return new Promise(done => {
      child.once('error', error => {logStream.write(error.message+'\n'); exitCode = 1; stop(); done()})
      child.once('exit', code => {exitCode = code ?? 1; stop(); done()})
    })
  })
  return {app:{get exitCode(){return exitCode}, kill:stop}, exited:Promise.all(completions).then(() => Promise.all(stops))}
}
