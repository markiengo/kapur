import { defineConfig } from '@playwright/test'
const port = process.env.KAPUR_WEB_PORT ?? '5183'
const baseURL = 'http://127.0.0.1:' + port
export default defineConfig({
  testDir: './verification', workers: 1,
  use: {baseURL, viewport: {width: 1440, height: 900}, trace: 'on', video: 'on', screenshot: 'only-on-failure'},
  webServer: {command: 'node scripts/dev.mjs', url: baseURL + '/api/health', env: {KAPUR_WEB_PORT: port, KAPUR_API_PORT: process.env.KAPUR_API_PORT ?? '8010', KAPUR_DATA_DIR: process.env.KAPUR_DATA_DIR ?? '.kapur/verification'}, reuseExistingServer: false},
})
