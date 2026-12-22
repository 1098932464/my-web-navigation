// 逐示例独立引入 smoke：http 服务 + headless 断言 __ready 且无未捕获错误
import puppeteer from 'puppeteer-core'
import { startServer } from './serve-examples.mjs'

const server = await startServer(0)
const port = server.address().port
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader'] })
const names = ['map-render', 'route-planning', 'geolocation', 'search', 'navigation', 'overlays', 'speech', 'wakelock', 'i18n', 'utils-geo', 'full-app']
let pass = 0, fail = 0
for (const n of names) {
  const p = await browser.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)))
  await p.setViewport({ width: 420, height: 800 })
  let ready = false
  try {
    await p.goto(`http://localhost:${port}/examples/${n}.html`, { waitUntil: 'networkidle2', timeout: 45000 })
    await p.waitForFunction('window.__ready === true', { timeout: 30000 })
    ready = true
  } catch { /* ready false */ }
  const okRun = ready && errs.length === 0
  okRun ? pass++ : fail++
  console.log((okRun ? 'PASS ' : 'FAIL ') + n + (errs.length ? ' | ' + errs.join(';') : ''))
  if (['map-render', 'overlays', 'full-app', 'navigation'].includes(n)) await p.screenshot({ path: `E:/workspace-ai/petal-map/.ex-${n}.png` })
  await p.close()
}
await browser.close()
server.close()
console.log(`\nexamples: ${pass}/${names.length} 通过`)
process.exit(fail ? 1 : 0)
