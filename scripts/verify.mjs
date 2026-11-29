import {spawn} from 'node:child_process'
import {mkdir, mkdtemp, realpath, rm} from 'node:fs/promises'
import {basename, dirname, join, resolve} from 'node:path'

const runtimeRoot = resolve('.kapur')
await mkdir(runtimeRoot, {recursive: true})
const ownedRoot = await realpath(runtimeRoot)
const scratch = await mkdtemp(join(ownedRoot, 'verify-'))
const runner = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)], {
  env: {...process.env, KAPUR_DATA_DIR: scratch},
  stdio: 'inherit',
})
try {
  process.exitCode = await new Promise((done, failed) => {
    runner.once('error', failed)
    runner.once('exit', code => done(code ?? 1))
  })
} finally {
  const actual = await realpath(scratch)
  if (actual !== scratch || dirname(actual) !== ownedRoot || !basename(actual).startsWith('verify-')) {
    throw new Error('Could not confirm ownership of verification data: ' + actual)
  }
  await rm(actual, {recursive: true, force: true, maxRetries: 3, retryDelay: 100})
}
