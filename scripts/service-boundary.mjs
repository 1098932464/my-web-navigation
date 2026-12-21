// 一次性 service 边界重构：domain 改实例作用域（svc 首参），toast/speak 改事件，移除全局 store/ctx
import { readFileSync, writeFileSync } from 'node:fs'
const D = 'E:/workspace-ai/petal-map/packages/service/src/'
const files = ['domain/location.js', 'domain/navigation.js', 'domain/map.js', 'domain/planning.js', 'domain/parking.js', 'domain/signal.js', 'domain/settings.js', 'domain/search.js', 'domain/coord.js', 'services/wakelock.js']
const NAMES = ['refreshLocation', 'startWatch', 'stopWatch', 'applyFix', 'acceptFix', 'snapInfo', 'updateNavigation', 'startNavi', 'stopNavi', 'finishArrival', 'backToNavi', 'backToPlan', 'arrive', 'reroute', 'startSimulation', 'stopSimulation', 'toggleSimulate', 'toggleSimOffset', 'initMap', 'retryInit', 'rebuildMap', 'setMapSource', 'dispose', 'bindMapEvents', 'plan', 'maybePlan', 'selectRoute', 'fitOverview', 'setDestination', 'clearDestination', 'setMode', 'swapEndpoints', 'setManualOrigin', 'clearOrigin', 'setCurrentAs', 'originDisplay', 'applyManualOrigin', 'applyManualDest', 'parseLatLng', 'openSearch', 'closeSearch', 'setSearchTarget', 'doSearch', 'pickSearchResult', 'resetParking', 'fetchParking', 'dismissParking', 'closeParking', 'pickParking', 'evaluateSignal', 'startSignalTimer', 'clearSignalTimer', 'resetSignal', 'setSignalThreshold', 'toggleVoice', 'toggleFilter', 'setKalmanSigma', 'toggleSnap', 'toggleWakeLock', 'setSpeedLimit', 'toggleVibrate', 'setOffRouteThreshold', 'toggleGcj02', 'toggleAutoCoord', 'refreshCoordOverlays', 'displayCoord', 'fromMapCoord', 'isHeadingUp', 'headingUpActive', 'mapTargetHeading', 'carScreenRot', 'coordEnabled', 'initWakeLock', 'setWakeWant', 'releaseWake']

function transform(c) {
  // 移除全局 store/ctx/speech import
  c = c.replace(/import \{[^}]*\} from '\.\.\/store'\n/g, '')
  c = c.replace(/import \{[^}]*\} from '\.\.\/store\.js'\n/g, '')
  c = c.replace(/import \{ ctx \} from '\.\/context'\n/g, '')
  c = c.replace(/import \{[^}]*\} from '\.\.\/services\/speech'\n/g, '')
  c = c.replace(/import \{[^}]*\} from '\.\/speech'\n/g, '')
  // toast(t('key', {params}), 'type', dur) -> emit
  c = c.replace(/toast\(t\('([^']+)'(?:,\s*(\{[^}]*\}))?\)(?:,\s*'([^']+)')?(?:,\s*(\d+))?\)/g, (m, key, params, type, dur) => {
    const parts = [`key: '${key}'`]
    if (params) parts.push(`params: ${params}`)
    if (type) parts.push(`type: '${type}'`)
    if (dur) parts.push(`duration: ${dur}`)
    return `svc.emit('toast', { ${parts.join(', ')} })`
  })
  // speak(t('key', {params}), { priority: true }) -> emit
  c = c.replace(/speak\(t\('([^']+)'(?:,\s*(\{[^}]*\}))?\)(?:,\s*\{ priority: true \})?\)/g, (m, key, params, pri) => {
    const parts = [`key: '${key}'`]
    if (params) parts.push(`params: ${params}`)
    if (pri) parts.push('priority: true')
    return `svc.emit('speak', { ${parts.join(', ')} })`
  })
  // 剩余 toast(expr, ...) / speak(expr, ...) -> emit message
  c = c.replace(/toast\(([^;]*?)\)(?=\s*\n)/g, (m, args) => `svc.emit('toast', { message: ${args.split(',')[0].trim()} })`)
  c = c.replace(/speak\(([^;]*?)\)(?=\s*\n)/g, (m, args) => `svc.emit('speak', { message: ${args.split(',')[0].trim()} })`)
  c = c.replace(/cancelSpeech\(\)/g, "svc.emit('cancel-speech')")
  c = c.replace(/setVoiceEnabled\(([^)]*)\)/g, "svc.emit('voice-enabled', $1)")
  // 全局引用改实例
  c = c.replace(/\bstore\./g, 'svc.state.')
  c = c.replace(/\bctx\./g, 'svc.ctx.')
  // 函数定义与调用注入 svc 首参
  c = c.replace(/\bfunction (\w+)\(/g, 'function $1(svc, ')
  for (const n of NAMES) {
    c = c.replace(new RegExp(`(?<![.\\w])${n}\\((?!svc)`, 'g'), `${n}(svc, `)
  }
  return c
}
for (const f of files) {
  const p = D + f
  writeFileSync(p, transform(readFileSync(p, 'utf8')))
}
console.log('service boundary transformed')
