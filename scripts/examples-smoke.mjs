// 逐示例独立引入 smoke：http 服务 + headless 断言 __ready 且无未捕获错误
import puppeteer from 'puppeteer-core'
import { startServer } from './serve-examples.mjs'
import { resolveChrome, repoRoot } from './env.mjs'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

const server = await startServer(0)
const port = server.address().port
const browser = await puppeteer.launch({ executablePath: resolveChrome(), headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader'] })
const names = readdirSync(join(repoRoot, 'examples')).filter((f) => f.endsWith('.html') && f !== 'index.html').map((f) => f.replace('.html', ''))
const MAP_SET = new Set(['map-render', 'route-planning', 'navigation', 'geolocation', 'search', 'location', 'overlays', 'planning', 'parking', 'search-domain', 'map', 'full-app', 'basic'])
const FEATURE_SET = new Set(['route-planning', 'search', 'navigation', 'overlays', 'planning'])
const ACTION = { 'route-planning': '#go', search: '#go', navigation: '#start', planning: '#plan', geolocation: '#once', location: '#once', parking: '#fetch', 'search-domain': '#go' }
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
  let extra = ''
  let mapOk = true
  if (ready && MAP_SET.has(n)) {
    if (ACTION[n]) { const el = await p.$(ACTION[n]); if (el) await el.click() }
    await new Promise((r) => setTimeout(r, 3500))
    const st = await p.evaluate(() => ({ canvas: document.querySelectorAll('canvas').length, feature: !!window.__feature }))
    mapOk = st.canvas > 0 && (!FEATURE_SET.has(n) || st.feature)
    extra = ' canvas=' + st.canvas + ' feature=' + st.feature
    await p.screenshot({ path: `E:/workspace-ai/petal-map/.ex-${n}.png` })
  }
  const okAll = okRun && mapOk
  okAll ? pass++ : fail++
  console.log((okAll ? 'PASS ' : 'FAIL ') + n + extra + (errs.length ? ' | ' + errs.join(';') : ''))
  await p.close()
}
await browser.close()
server.close()
console.log(`\nexamples: ${pass}/${names.length} 通过`)
process.exit(fail ? 1 : 0)
