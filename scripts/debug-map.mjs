import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
const errs = []
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
page.on('pageerror', (e) => errs.push('PAGEERR ' + e))
page.on('response', (r) => { if (r.status() >= 400) errs.push('HTTP' + r.status() + ' ' + r.url()) })
page.on('requestfailed', (r) => errs.push('REQFAIL ' + r.url() + ' ' + (r.failure() || {}).errorText))
await page.goto(process.env.DEBUG_URL || 'http://localhost:5173/', { waitUntil: 'networkidle2', timeout: 60000 })
await new Promise((r) => setTimeout(r, 6000))
const info = await page.evaluate(() => ({
  key: window.__HW_MAP_KEY__ || null,
  ready: !!window.__HW_KEY_READY__,
  sdk: !!window.HWMapJsSDK,
  sdkState: window.__petalDebug ? window.__petalDebug.store.sdkState : 'no-debug',
  sdkError: window.__petalDebug ? window.__petalDebug.store.sdkError : '',
  mapChildren: document.querySelector('.map-canvas') ? document.querySelector('.map-canvas').children.length : -1,
  canvas: document.querySelectorAll('canvas').length
}))
console.log(JSON.stringify(info, null, 1))
console.log('ERRORS:', errs.slice(0, 10))
await browser.close()
