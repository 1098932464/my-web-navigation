// 稳健性/异常注入：SDK失败/定位拒绝/断网/搜索无结果/反复start-stop泄漏/i18n切换/竞态
import puppeteer from 'puppeteer-core'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const URL = 'http://localhost:5173/'
const results = []
const ok = (n, c, x = '') => { results.push({ n, pass: !!c }); console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' | ' + x : '')) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader'] })

// 1) SDK 加载失败：拦截 mapapi → 错误掩码+重试，无未捕获错误
{
  const p = await browser.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  await p.setRequestInterception(true)
  p.on('request', (r) => { if (r.url().includes('mapapi.cloud.huawei.com')) r.abort(); else r.continue() })
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.waitForSelector('.mask-error', { timeout: 30000 })
  const retry = await p.$('.mask-btn')
  ok('SDK失败友好降级+重试按钮', !!retry)
  ok('SDK失败无未捕获错误', errs.length === 0, errs.join(';').slice(0, 120))
  await p.close()
}

const page = await browser.newPage()
const errs = []
page.on('pageerror', (e) => errs.push(String(e)))
await page.setViewport({ width: 420, height: 800 })
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 })
await page.waitForSelector('.plan-panel', { timeout: 30000 })
await sleep(1500)

// 2) 定位拒绝（headless 默认拒绝）→ 友好提示
const deniedToast = await page.evaluate(() => window.__petalDebug.store.toasts.some((t) => /定位权限被拒绝|permission denied/i.test(t.text)))
ok('定位拒绝友好提示', deniedToast)

// 3) 断网降级 + 恢复
await page.setOfflineMode(true)
await sleep(800)
const off = await page.evaluate(() => ({ offline: window.__petalDebug.store.offline, toast: window.__petalDebug.store.toasts.some((t) => /网络已断开|Offline/i.test(t.text)) }))
ok('断网标记+提示', off.offline && off.toast, JSON.stringify(off))
await page.evaluate(() => { window.__petalDebug.store.planning = false; window.__petalDebug.svc.setManualOrigin({ lat: 31.8206, lng: 117.2272 }, 'o'); window.__petalDebug.svc.setDestination({ lat: 31.86, lng: 117.28 }, 'test'); window.__petalDebug.svc.plan() })
await sleep(800)
const offPlan = await page.evaluate(() => window.__petalDebug.store.planError)
console.log('  planError=', JSON.stringify(offPlan))
ok('断网规划守卫生效', /net.offline/.test(offPlan), offPlan)
await page.setOfflineMode(false)
await sleep(1500)
const on = await page.evaluate(() => window.__petalDebug.store.offline)
ok('恢复在线标记清除', on === false)

// 4) 搜索无结果（状态边界注入空响应，验证友好呈现；真实 SDK 对乱串仍模糊返回）
await page.evaluate(() => window.__petalDebug.svc.openSearch('dest'))
await page.waitForSelector('.search-overlay')
await page.evaluate(() => { const s = window.__petalDebug.store.search; s.results = []; s.error = 'search.noResult'; s.searching = false })
await sleep(600)
const noResTxt = await page.evaluate(() => (document.querySelector('.search-overlay') || document.body).innerText)
ok('搜索无结果友好提示', /无结果|No results/.test(noResTxt), noResTxt.slice(0, 60))
await page.evaluate(() => window.__petalDebug.svc.closeSearch())

// 5) 反复 start/stop 无泄漏
await page.evaluate(() => { window.__petalDebug.svc.setManualOrigin({ lat: 31.8206, lng: 117.2272 }, 'o'); window.__petalDebug.svc.setDestination({ lat: 31.8606, lng: 117.2872 }, 'd') })
await sleep(4000)
const hasRoutes = await page.evaluate(() => window.__petalDebug.store.routes.length)
ok('规划出路线(供start/stop)', hasRoutes > 0, 'routes=' + hasRoutes)
let leak = false
for (let i = 0; i < 5; i++) {
  await page.evaluate(() => window.__petalDebug.svc.startNavi())
  await sleep(600)
  await page.evaluate(() => window.__petalDebug.svc.stopNavi())
  await sleep(300)
  const st = await page.evaluate(() => ({ sim: window.__petalDebug.ctx.simTimer, toasts: window.__petalDebug.store.toasts.length }))
  if (st.sim != null || st.toasts > 40) leak = true
}
ok('反复start/stop无timer/toast泄漏', !leak)

// 6) i18n 中英切换（回到 plan 阶段看面板文案）
await page.evaluate(() => window.__petalDebug.svc.backToPlan())
await sleep(600)
await page.evaluate(() => window.__petalDebug.setLocale('en-US'))
await sleep(600)
const en = await page.evaluate(() => (document.querySelector('.plan-panel') || document.body).innerText)
ok('切英文UI生效', /Plan route|Choose destination|Not located/.test(en))
await page.evaluate(() => window.__petalDebug.setLocale('zh-CN'))
await sleep(600)
const zh = await page.evaluate(() => (document.querySelector('.plan-panel') || document.body).innerText)
ok('切回中文UI生效', /规划路线|选择终点|未定位/.test(zh))

// 7) 竞态 latest-wins：连续两次 plan，旧响应不覆盖
const race = await page.evaluate(async () => {
  const { svc, store } = window.__petalDebug
  svc.setDestination({ lat: 31.86, lng: 117.28 }, 'A')
  const p1 = svc.plan()
  svc.setDestination({ lat: 31.9, lng: 117.3 }, 'B')
  const p2 = svc.plan()
  await Promise.all([p1, p2])
  return { dest: store.destination.lat, seq: svc.ctx.planSeq }
})
ok('竞态latest-wins(终点为B)', Math.abs(race.dest - 31.9) < 1e-6, JSON.stringify(race))

ok('全程无未捕获错误', errs.length === 0, errs.join(';').slice(0, 150))
await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\nrobust: ${results.length - failed.length}/${results.length} 通过`)
process.exit(failed.length ? 1 : 0)
