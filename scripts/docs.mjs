// 从 service 源码 JSDoc 生成 packages/service/API.md（可重复运行保持同步）
// 运行：pnpm docs （需先 pnpm build:service 以读取 lib 导出/配置/错误码）
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const S = 'E:/workspace-ai/petal-map/packages/service/src/'
const L = pathToFileURL('E:/workspace-ai/petal-map/packages/service/lib/').href
const OUT = 'E:/workspace-ai/petal-map/packages/service/API.md'

const SUB = {
  '.': 'index.js',
  './createService': 'createService.js',
  './errors': 'errors.js',
  './i18n': 'i18n.js',
  './config': 'config.js',
  './utils': 'utils/index.js',
  './map': 'domain/map.js',
  './navigation': 'domain/navigation.js',
  './location': 'domain/location.js',
  './search': 'domain/search.js',
  './planning': 'domain/planning.js',
  './signal': 'domain/signal.js',
  './settings': 'domain/settings.js',
  './parking': 'domain/parking.js',
  './directions': 'services/directions.js',
  './search-service': 'services/search.js',
  './hwmap': 'services/hwmap.js',
  './geolocation': 'services/geolocation.js',
  './wakelock': 'services/wakelock.js',
  './overlays': 'services/overlays.js',
  './services': 'services/index.js'
}
const BARREL = new Set(['.', './utils', './services', './errors'])

function parseSource(file) {
  const c = readFileSync(S + file, 'utf8')
  const items = []
  const re = /(?:\/\*\*([\s\S]*?)\*\/\s*)?export (async )?(function|class|const|let) (\w+)([^\n]*)/g
  let m
  while ((m = re.exec(c))) {
    const [, doc, asy, kind, name, rest] = m
    const sig = `export ${asy || ''}${kind} ${name}${rest.replace(/\s*\{?\s*$/, '')}`
    items.push({ name, sig, doc: doc || '' })
  }
  return items
}
function renderDoc(doc) {
  if (!doc) return ''
  const lines = doc.split('\n').map((l) => l.replace(/^\s*\* ?/, '').trim()).filter(Boolean)
  const out = []
  for (const l of lines) {
    if (l.startsWith('@param')) out.push('- ' + l.replace('@param', '**param**'))
    else if (l.startsWith('@returns')) out.push('- ' + l.replace('@returns', '**returns**'))
    else if (l.startsWith('@throws')) out.push('- ' + l.replace('@throws', '**throws**'))
    else out.push(l)
  }
  return out.join('\n')
}

const { DEFAULT_CONFIG } = await import(L + 'config.js')
const { ERROR_CODES, PetalNavError } = await import(L + 'infra.js')
const MSG = {
  SDK_LOAD_FAILED: 'map.sdkLoadFail', SDK_TIMEOUT: 'map.sdkTimeout', SDK_NOT_READY: 'map.sdkNotReady',
  GEO_DENIED: 'loc.denied', GEO_UNAVAILABLE: 'loc.unavailable', GEO_TIMEOUT: 'loc.timeout', GEO_UNSUPPORTED: 'loc.unsupported', GEO_FAILED: 'loc.fail',
  PLAN_FAILED: 'dir.fail', PLAN_TIMEOUT: 'dir.timeout', SEARCH_FAILED: 'search.fail', SEARCH_TIMEOUT: 'search.timeout',
  NETWORK: 'net.offline', OFF_ROUTE: 'svc.offRouteReroute', BAD_COORD: 'plan.badCoord', NO_ROUTE_DATA: 'plan.noCoords',
  ABORTED: 'common.cancelled', CONFIG_INVALID: 'config.badType'
}
const CONFIG_DESC = {
  apiKey: '花瓣 key；空则回退 window.__HW_MAP_KEY__/占位（key 不入库）',
  locale: 'UI/TTS/Intl 语言',
  state: '调用方持有的状态对象（web 传 vue reactive store）',
  thresholds: 'offRoute 米 / signal 米 / speedLimit km/h',
  timeouts: 'sdk/plan/search 毫秒',
  snap: '吸附 maxDist/vertexWindow/segEps',
  position: '定位门限 maxAccuracy/maxDriftSpeed',
  headingTau: '过弯平滑常数 turn/straight'
}

let md = `# petal-map-service API\n\n纯 JS 花瓣地图/导航逻辑（零 vue、零 toast、零全局状态）。实例化 \`createService(config)\`；提示/语音以事件输出；失败抛 \`PetalNavError\`。\n架构见 [ARCHITECTURE.md](../../ARCHITECTURE.md)。本文由 \`pnpm docs\` 从源码 JSDoc 生成。\n\n> 约定：domain 函数首参 \`svc\` 为 createService 实例；坐标 \`{lat,lng}\`；内部统一 WGS-84，进出地图经 coord 纠偏。\n\n`

md += `## createService(config)\n\n| 键 | 默认 | 说明 |\n|---|---|---|\n`
for (const [k, v] of Object.entries(DEFAULT_CONFIG)) {
  md += `| ${k} | ${JSON.stringify(v)} | ${CONFIG_DESC[k] || ''} |\n`
}
md += `\n配置经类型校验并 \`Object.freeze\`；类型错误抛 \`CONFIG_INVALID\`。\n\n`

md += `## 事件（svc.on）\n\n| 事件 | payload | 说明 |\n|---|---|---|\n`
md += `| notify | {key,params?,message?,type?,duration?} | 提示（web 映射 toast，key 经 i18n） |\n`
md += `| announce | {key,params?,message?,priority?} | 语音播报（web 映射 TTS） |\n`
md += `| cancel-announce | — | 打断当前播报 |\n`
md += `| voice-change | boolean | 语音开关变更 |\n\n`

md += `## 错误码（PetalNavError）\n\n\`{code,messageKey,params,retryable,cause}\`；retryable 者经 withRetry 指数退避自动重试。\n\n| code | messageKey | retryable |\n|---|---|---|\n`
for (const code of Object.keys(ERROR_CODES)) {
  md += `| ${code} | ${MSG[code] || ''} | ${new PetalNavError(code, 'x').retryable ? '是' : '否'} |\n`
}
md += `\n## 取消与销毁\n\n\`\`\`js\nconst ac = new AbortController()\nplanRoute(req, { signal: ac.signal })   // 中止抛 ABORTED\nac.abort()\nsvc.dispose()                            // 逆序释放 watch/timer/监听/覆盖物/地图\n\`\`\`\n\n## i18n\n\n\`\`\`js\nsetLocale('en-US'); addLocale('ja-JP', { 'plan.plan': 'ルート' }); t('plan.plan')\n\`\`\`\n\n## 纯 JS 使用示例\n\n\`\`\`js\nimport { createService, loadHWMapSdk, planRoute } from 'petal-map-service'\nwindow.__HW_MAP_KEY__ = '你的key'\nconst state = { /* 调用方持有 */ }\nconst svc = createService({ state, locale: 'zh-CN' })\nsvc.on('notify', (p) => console.log(p.key, p.params))\nsvc.on('announce', (p) => console.log('speak', p.key))\nawait loadHWMapSdk(svc.config)\nsvc.setManualOrigin({ lat: 31.82, lng: 117.22 }, '起点')\nsvc.setDestination({ lat: 31.86, lng: 117.28 }, '终点')\nawait svc.plan()\nsvc.startNavi()\n// ... 导航中 state 被更新、事件被发出\nsvc.stopNavi()\nsvc.dispose()\n\`\`\`\n\n`

md += `## 子路径导出\n\n`
for (const [sub, file] of Object.entries(SUB)) {
  md += `### \`${sub}\`\n\n`
  if (BARREL.has(sub)) {
    const mod = await import(L + file)
    md += Object.keys(mod).map((k) => `- \`${k}\``).join('\n') + '\n\n'
    continue
  }
  for (const it of parseSource(file)) {
    md += '```js\n' + it.sig + '\n```\n'
    const d = renderDoc(it.doc)
    if (d) md += d + '\n'
    md += '\n'
  }
}
writeFileSync(OUT, md)
console.log('API.md generated:', OUT)
