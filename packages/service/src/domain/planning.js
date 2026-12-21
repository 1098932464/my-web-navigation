import { t } from '../i18n.js'
import { withRetry } from '../infra.js'
// 规划与起终点：路径规划 / 选路 / 总览视野、设终点 / 清终点 / 模式 / 手动起点 / 交换起终点、
// 自动规划，以及手动经纬度输入解析（原 PlanPanel 内逻辑下沉）。
import { planRoute } from '../services/directions'
import { buildRoute } from '../utils/route'
import { displayCoord } from './coord'
import { resetParking } from './parking'
import { stopSimulation } from './navigation'

export function setDestination(svc, latlng, name = '') {
  svc.state.destination = { lat: latlng.lat, lng: latlng.lng }
  svc.state.destinationName = name
  resetParking(svc, )
  if (svc.ctx.overlays) {
    svc.ctx.overlays.setEndpoints(originDisplay(svc, ), displayCoord(svc, svc.state.destination))
  }
  maybePlan(svc, )
}

export function clearDestination(svc, ) {
  svc.state.destination = null
  svc.state.destinationName = ''
  if (svc.ctx.overlays) svc.ctx.overlays.setEndpoints(null, null)
}

export function setMode(svc, mode) {
  if (svc.state.mode === mode) return
  svc.state.mode = mode
  if (svc.state.destination && (svc.state.location || svc.state.manualOrigin) && svc.state.phase !== 'navigating') {
    plan(svc, )
  }
}

export function setManualOrigin(svc, latlng, name = '') {
  svc.state.manualOrigin = latlng ? { lat: latlng.lat, lng: latlng.lng } : null
  svc.state.originName = latlng ? name : ''
  if (svc.ctx.overlays && svc.state.destination) {
    svc.ctx.overlays.setEndpoints(originDisplay(svc, ), displayCoord(svc, svc.state.destination))
  }
  maybePlan(svc, )
}

export function clearOrigin(svc, ) {
  setManualOrigin(svc, null)
}

export function swapEndpoints(svc, ) {
  const o = originFix(svc, )
  const oName = svc.state.manualOrigin ? svc.state.originName : t('loc.current')
  const d = svc.state.destination
  const dName = svc.state.destinationName
  svc.state.manualOrigin = d ? { lat: d.lat, lng: d.lng } : null
  svc.state.originName = d ? dName || '' : ''
  svc.state.destination = o ? { lat: o.lat, lng: o.lng } : null
  svc.state.destinationName = o ? oName || '' : ''
  resetParking(svc, )
  if (svc.ctx.overlays) {
    svc.ctx.overlays.setEndpoints(originDisplay(svc, ), svc.state.destination ? displayCoord(svc, svc.state.destination) : null)
  }
  maybePlan(svc, )
  svc.emit('notify', { key: 'plan.swapped' })
}

function originFix(svc, ) {
  return svc.state.manualOrigin || svc.state.location
}
export function originDisplay(svc, ) {
  const o = originFix(svc, )
  return o ? displayCoord(svc, o) : null
}

// 起终点齐备即自动规划（plan/preview 阶段），减少点击
function maybePlan(svc, ) {
  if (originFix(svc, ) && svc.state.destination && (svc.state.phase === 'plan' || svc.state.phase === 'preview')) plan(svc, )
}

export async function plan(svc, ) {
  if (svc.state.planning) return
  if (!svc.state.destination) {
    svc.emit('notify', { key: 'plan.needDest', type: 'error' })
    return
  }
  const origin = originFix(svc, )
  if (!origin) {
    svc.emit('notify', { key: 'plan.needLoc', type: 'error' })
    return
  }
  svc.state.planning = true
  svc.state.planError = ''
  const seq = ++svc.ctx.planSeq // 竞态守卫：latest-wins
  try {
    svc.assertOnline()
    const result = await withRetry(() => planRoute({
      origin: displayCoord(svc, origin),
      destination: displayCoord(svc, svc.state.destination),
      mode: svc.state.mode,
      alternatives: true
    }))
    if (seq !== svc.ctx.planSeq) return // 旧响应不覆盖新结果
    svc.state.routes = result.routes.map((r, i) => buildRoute(r, i))
    svc.state.selectedRoute = 0
    svc.state.phase = 'preview'
    svc.ctx.overlays.setEndpoints(originDisplay(svc, ), displayCoord(svc, svc.state.destination))
    svc.ctx.overlays.drawRoutes(svc.state.routes, 0, (i) => selectRoute(svc, i))
    fitOverview(svc, )
    svc.emit('notify', { key: 'plan.planned', params: { n: svc.state.routes.length }, type: 'success' })
  } catch (e) {
    if (seq !== svc.ctx.planSeq) return
    svc.state.planError = e.messageKey || e.message
    svc.emit('notify', { key: e.messageKey, params: e.params, type: 'error', duration: 4000 })
  } finally {
    if (seq === svc.ctx.planSeq) svc.state.planning = false
  }
}

export function selectRoute(svc, i) {
  if (svc.state.phase === 'navigating') return
  if (i < 0 || i >= svc.state.routes.length) return
  svc.state.selectedRoute = i
  svc.ctx.overlays.drawRoutes(svc.state.routes, i, (i) => selectRoute(svc, i))
}

export function fitOverview(svc, ) {
  const route = svc.state.routes[svc.state.selectedRoute]
  if (!route || !svc.ctx.map) return
  try {
    if (typeof svc.ctx.map.setFitView === 'function') {
      svc.ctx.map.setFitView(route.points, { padding: [150, 40, 260, 40], maxZoom: 16 })
      return
    }
  } catch {
    /* 回退 fitBounds */
  }
  try {
    svc.ctx.map.fitBounds(route.bounds)
    svc.ctx.map.zoomOut()
  } catch {
    /* noop */
  }
}

export function backToPlan(svc, ) {
  stopSimulation(svc, )
  svc.emit('cancel-announce')
  if (svc.ctx.overlays) svc.ctx.overlays.clearPassed()
  svc.state.phase = 'plan'
  svc.state.navi.offRoute = false
  if (svc.ctx.map) svc.ctx.map.setHeading(0)
}

// 手动经纬度输入解析与校验（原 PlanPanel 内逻辑下沉，保持提示与行为不变）
function parseLatLng(svc, latStr, lngStr) {
  const lat = parseFloat(latStr)
  const lng = parseFloat(lngStr)
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    svc.emit('notify', { key: 'plan.badCoord', type: 'error' })
    return null
  }
  return { lat, lng }
}
export function applyManualOrigin(svc, latStr, lngStr) {
  const p = parseLatLng(svc, latStr, lngStr)
  if (p) setManualOrigin(svc, p, t('plan.manualOrigin'))
}
export function applyManualDest(svc, latStr, lngStr) {
  const p = parseLatLng(svc, latStr, lngStr)
  if (p) setDestination(svc, p, t('plan.manualDest'))
}
