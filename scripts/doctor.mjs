const web = process.env.KAPUR_WEB_PORT ?? '5173'
const api = process.env.KAPUR_API_PORT ?? '8000'
const direct = await fetch('http://127.0.0.1:' + api + '/api/health', {signal: AbortSignal.timeout(3000)}).then(r => r.json())
const proxied = await fetch('http://127.0.0.1:' + web + '/api/health', {signal: AbortSignal.timeout(3000)}).then(r => r.json())
const html = await fetch('http://127.0.0.1:' + web + '/', {signal: AbortSignal.timeout(3000)}).then(r => r.text())
if (direct.app !== 'kapur' || direct.status !== 'ok' || direct.instance !== proxied.instance || !html.includes('Kapur | Engineering Workbench')) throw new Error('Kapur web and API do not match.')
console.log(JSON.stringify({webPort: web, apiPort: api, ...direct}, null, 2))
