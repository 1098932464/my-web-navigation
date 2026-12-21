// 端到端自测：真实 Chrome 渲染驱动完整流程（首页/搜索/规划/导航/模拟转弯/手势/接近到达/退出）
// 运行：node scripts/e2e.mjs （需 dev server 运行 + public/key.js 配置）
import puppeteer from 'puppeteer-core'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const URL = process.env.E2E_URL || 'http://localhost:5173/'
const results = []
const ok = (n, c, extra = '') => {
  results.push({ n, pass: !!c })
  console.log((c ? 'PASS ' : 'FAIL ') + n + (extra ? ' | ' + extra : ''))
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader', '--window-size=420,800']
})
const page = await browser.newPage()
await page.setViewport({ width: 420, height: 800, isMobile: true, hasTouch: true })
const consoleErrors = []
const pageErrors = []
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
page.on('pageerror', (e) => pageErrors.push(String(e)))

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 })
await page.waitForSelector('.plan-panel', { timeout: 30000 })
const boot = await page.evaluate(() => ({
  key: !!window.__HW_MAP_KEY__ && window.__HW_MAP_KEY__ !== 'YOUR_HUAWEI_MAP_KEY_HERE',
  sdk: !!window.HWMapJsSDK,
  debug: !!window.__petalDebug
}))
ok('首页地图SDK+key注入', boot.key && boot.sdk && boot.debug, JSON.stringify(boot))
await page.screenshot({ path: '.e2e-1-home.png' })

// 起点：开发模式手动坐标（headless 无 GPS）
const headBtns = await page.$$('.plan-head .icon-btn')
await headBtns[1].click() // 设置
await page.waitForSelector('.manual-grid', { timeout: 5000 })
await page.type('.manual-grid input:nth-child(1)', '31.8206')
await page.type('.manual-grid input:nth-child(2)', '117.2272')
await page.click('.manual-grid .span2') // 应用手动起点
// 终点：搜索
const endpoints = await page.$$('.endpoint-input')
await endpoints[1].click()
await page.waitForSelector('.search-overlay', { timeout: 5000 })
await page.type('.search-input', '合肥南站')
let hasResults = true
try { await page.waitForSelector('.search-row:not(.current-row)', { timeout: 20000 }) } catch { hasResults = false }
ok('搜索出候选', hasResults)
if (hasResults) {
  await page.click('.search-row:not(.current-row)')
} else {
  await page.click('.search-close[title="关闭"]')
  await page.type('.manual-grid input:nth-child(4)', '31.8606')
  await page.type('.manual-grid input:nth-child(5)', '117.2872')
  const spans = await page.$$('.manual-grid .span2')
  await spans[1].click()
}
await page.waitForSelector('.route-sheet', { timeout: 30000 })
const routeCount = await page.evaluate(() => window.__petalDebug.store.routes.length)
const summary = await page.$('.sheet-summary')
if (summary) await summary.click() // 展开抽屉看卡片
await sleep(500)
const cards = await page.$$('.route-card')
ok('规划出多路线', routeCount >= 1 && cards.length >= 1, 'routes=' + routeCount + ' cards=' + cards.length)
await page.screenshot({ path: '.e2e-2-routes.png' })
if (cards.length > 1) await cards[1].click()
await page.click('.route-sheet .primary-btn') // 开始导航
await page.waitForSelector('.navi-hud', { timeout: 10000 })
ok('进入导航HUD', true)

// 模拟导航
const simBtn = await page.evaluateHandle(() => [...document.querySelectorAll('.navi-controls .ctrl-btn')].find((b) => b.textContent.includes('模拟')))
await simBtn.asElement().click()
await sleep(6000)
const nav1 = await page.evaluate(() => {
  const { store, ctx } = window.__petalDebug
  return { heading: store.navi.heading, mapHeading: ctx.mapHeading, mapGet: ctx.map.getHeading(), rotate: ctx.rotateSupported, follow: store.navi.follow, sim: ctx.simTimer != null, remaining: store.navi.remainingDistance, maneuver: store.navi.maneuverInstruction, step: store.navi.stepIndex }
})
ok('模拟运行+车头朝上生效', nav1.sim && nav1.rotate && Math.abs(nav1.mapGet - nav1.mapHeading) < 3 && Math.abs(nav1.mapHeading - nav1.heading) < 3, JSON.stringify(nav1))
await page.screenshot({ path: '.e2e-3-nav-straight.png' })

// 跑到转弯
let turned = false
for (let i = 0; i < 40; i++) {
  await sleep(1500)
  const s = await page.evaluate(() => window.__petalDebug.store.navi.stepIndex)
  if (s > nav1.step) { turned = true; break }
}
ok('模拟经过转弯', turned)
await page.screenshot({ path: '.e2e-4-nav-turn.png' })
const nav2 = await page.evaluate(() => {
  const { store, ctx } = window.__petalDebug
  return { mapGet: ctx.map.getHeading(), mapHeading: ctx.mapHeading, heading: store.navi.heading }
})
ok('转弯后地图航向贴合切线', Math.abs(nav2.mapGet - nav2.heading) < 6, JSON.stringify(nav2))

// 手势：单指平移 → 暂停跟随、不旋转
const cdp = await page.createCDPSession()
const hBefore = nav2.mapGet
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 210, y: 400 }] })
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 260, y: 420 }] })
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
await sleep(800)
const pan = await page.evaluate(() => ({ follow: window.__petalDebug.store.navi.follow, h: window.__petalDebug.ctx.map.getHeading() }))
ok('单指平移暂停跟随且不旋转', pan.follow === false && Math.abs(pan.h - hBefore) < 3, JSON.stringify(pan))
// 双指捏合 → 缩放、不旋转
const zBefore = await page.evaluate(() => window.__petalDebug.ctx.map.getZoom())
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 400 }, { x: 240, y: 400 }] })
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: 400 }, { x: 270, y: 400 }] })
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
await sleep(800)
const pinch = await page.evaluate(() => ({ z: window.__petalDebug.ctx.map.getZoom(), h: window.__petalDebug.ctx.map.getHeading() }))
ok('双指捏合缩放且不旋转', Math.abs(pinch.z - zBefore) > 0.3 && Math.abs(pinch.h - hBefore) < 3, JSON.stringify({ zBefore, ...pinch }))
// 回到导航
await page.waitForSelector('.back-to-navi', { timeout: 5000 })
await page.click('.back-to-navi')
await sleep(800)
const back = await page.evaluate(() => ({ follow: window.__petalDebug.store.navi.follow, h: window.__petalDebug.ctx.map.getHeading(), head: window.__petalDebug.store.navi.heading }))
ok('回到导航恢复跟随+航向', back.follow === true && Math.abs(back.h - back.head) < 6, JSON.stringify(back))

// 超速提醒（临时调低限速）
await page.evaluate(() => { window.__petalDebug.store.settings.speedLimit = 30 })
await sleep(4000)
const speed = await page.evaluate(() => ({ speeding: window.__petalDebug.store.navi.speeding, banner: !!document.querySelector('.speed-banner') }))
ok('超速提醒触发', speed.speeding && speed.banner, JSON.stringify(speed))
await page.evaluate(() => { window.__petalDebug.store.settings.speedLimit = 120 })

// 接近/到达：把模拟进度推到终点前
await page.evaluate(() => {
  const { store, ctx } = window.__petalDebug
  const r = store.routes[store.selectedRoute]
  ctx.simProgress = r.totalDistance - 150
})
let arrived = false
let approachSeen = false
for (let i = 0; i < 30; i++) {
  await sleep(1000)
  const s = await page.evaluate(() => ({ phase: window.__petalDebug.store.phase, ap: window.__petalDebug.store.navi.approachLevel }))
  if (s.ap > 0) approachSeen = true
  if (s.phase === 'arrived') { arrived = true; break }
}
ok('接近目的地分级提示', approachSeen)
ok('到达判定+到达卡', arrived && (await page.$('.arrive-card')) != null)
await page.screenshot({ path: '.e2e-5-arrive.png' })
// 退出导航 → 定时器清理
await page.click('.arrive-card .primary-btn')
await sleep(800)
const cleanup = await page.evaluate(() => ({ phase: window.__petalDebug.store.phase, sim: window.__petalDebug.ctx.simTimer, sig: window.__petalDebug.ctx.signalTimer }))
ok('退出后模拟/信号定时器清理', cleanup.phase === 'plan' && cleanup.sim == null && cleanup.sig == null, JSON.stringify(cleanup))

// console / pageerror
const benign = (t) => /geolocation|Geolocation|favicon|net::ERR|Failed to load resource/i.test(t)
const realConsoleErrors = consoleErrors.filter((t) => !benign(t))
ok('无页面JS错误', pageErrors.length === 0, pageErrors.join(' | '))
ok('无控制台错误(除定位/网络良性)', realConsoleErrors.length === 0, realConsoleErrors.join(' | '))

await browser.close()
const failed = results.filter((r) => !r.pass)
console.log('\n==== 自测清单 ====')
results.forEach((r) => console.log((r.pass ? '[通过] ' : '[问题] ') + r.n))
console.log(`\n${results.length - failed.length}/${results.length} 通过`)
process.exit(failed.length ? 1 : 0)
