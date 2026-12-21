// 纯函数单测：geo/kalman/route/snap/errors/retry/多实例/i18n（跑构建产物 lib）
import { readFileSync } from 'node:fs'
const L = '../packages/service/lib/'
const geo = await import(L + 'utils/geo.js')
const { CVKalman } = await import(L + 'utils/kalman.js')
const { buildRoute, normalizeAction, actionText } = await import(L + 'utils/route.js')
const { createService, PetalNavError, ERROR_CODES, withRetry, setLocale, t, addLocale } = await import(L + 'index.js')

let pass = 0, fail = 0
const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log(c ? '  PASS ' : '  FAIL ', n, x) }
const near = (a, b, t) => Math.abs(a - b) <= t

// geo
const a = { lat: 31.8, lng: 117.2 }, b = { lat: 31.81, lng: 117.2 }
ok('haversine ~1112m', near(geo.haversine(a, b), 1112, 5), geo.haversine(a, b).toFixed(0))
ok('bearing north=0', near(geo.bearing(a, b), 0, 0.5))
ok('bearing east=90', near(geo.bearing(a, { lat: 31.8, lng: 117.21 }), 90, 0.5))
const pts = [a, b, { lat: 31.82, lng: 117.2 }]
const cum = [0, geo.haversine(a, b), geo.haversine(a, b) + geo.haversine(b, pts[2])]
const nr = geo.nearestOnRoute({ lat: 31.805, lng: 117.2001 }, pts, cum)
ok('nearest seg0', nr.index === 0)
ok('tangentSmooth vertex continuous', Math.abs(geo.tangentSmooth(pts, cum, cum[1] - 0.1) - geo.tangentSmooth(pts, cum, cum[1] + 0.1)) < 5)
// kalman 收敛
const k = new CVKalman()
let out
for (let i = 0; i < 30; i++) out = k.filter(31.8 + i * 0.0001, 117.2, 10, Date.now() + i * 1000)
ok('kalman tracks motion', near(out.lat, 31.8 + 29 * 0.0001, 0.0005), out.lat.toFixed(5))
// route
const raw = JSON.parse(readFileSync(new URL('../.docs/real-driving-route.json', import.meta.url), 'utf8'))
const r = buildRoute(raw.routes[0], 0)
ok('buildRoute points/cum', r.points.length > 10 && r.cum.length === r.points.length)
ok('normalizeAction turn-left', normalizeAction('turn-left') === 'TURN_LEFT')
ok('normalizeAction end', normalizeAction('end') === 'ARRIVE')
ok('actionText i18n zh', actionText('TURN_LEFT') === '左转')
let threw = null
try { buildRoute({ paths: [{ steps: [] }] }, 0) } catch (e) { threw = e }
ok('malformed route throws NO_ROUTE_DATA', threw && threw.code === ERROR_CODES.NO_ROUTE_DATA, threw && threw.code)
// snap via instance
const state = { phase: 'navigating', settings: { snapOn: true }, routes: [r], selectedRoute: 0, navi: {} }
const svc = createService({ state })
const info = svc.snapInfo(r.points[5])
ok('snap heading = tangent', info.heading != null && near(info.heading, geo.tangentSmooth(r.points, r.cum, r.cum[5]), 1))
// errors/retry
const e1 = new PetalNavError(ERROR_CODES.PLAN_TIMEOUT, 'dir.timeout')
ok('timeout retryable', e1.retryable === true)
const e2 = new PetalNavError(ERROR_CODES.PLAN_FAILED, 'dir.fail')
ok('plan_failed not retryable', e2.retryable === false)
let calls = 0
const res = await withRetry(async () => { calls++; if (calls < 3) throw e1; return 'ok' }, { retries: 2, base: 10 })
ok('withRetry retries then succeeds', res === 'ok' && calls === 3)
calls = 0
let caught = null
try { await withRetry(async () => { calls++; throw e2 }, { retries: 2, base: 10 }) } catch (e) { caught = e }
ok('non-retryable no retry', calls === 1 && caught === e2)
// abort
const ac = new AbortController()
const { linkAbort } = await import(L + 'infra.js')
let aborted = null
const cleanup = linkAbort(ac.signal, (e) => { aborted = e })
ac.abort()
ok('linkAbort rejects ABORTED', aborted && aborted.code === ERROR_CODES.ABORTED)
cleanup()
// multi-instance isolation
const s1 = createService({ state: { navi: { speed: 1 } } })
const s2 = createService({ state: { navi: { speed: 2 } } })
s1.ctx.simProgress = 100
ok('multi-instance ctx isolated', s2.ctx.simProgress === 0 && s1.state.navi.speed === 1 && s2.state.navi.speed === 2)
// i18n
setLocale('en-US')
ok('en actionText', actionText('TURN_LEFT') === 'Turn left')
addLocale('xx-XX', { 'act.TURN_LEFT': '自定义左转' })
setLocale('xx-XX')
ok('addLocale custom', actionText('TURN_LEFT') === '自定义左转')
ok('missing key fallback zh', t('plan.plan') === '规划路线')
setLocale('zh-CN')
console.log(`\nunit: ${pass} 通过, ${fail} 失败`)
process.exit(fail ? 1 : 0)
