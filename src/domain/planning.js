// 规划与起终点：路径规划 / 选路 / 总览视野、设终点 / 清终点 / 模式 / 手动起点 / 交换起终点、
// 自动规划，以及手动经纬度输入解析（原 PlanPanel 内逻辑下沉）。
import { store, toast } from '../store'
import { planRoute } from '../services/directions'
import { cancelSpeech } from '../services/speech'
import { buildRoute } from '../utils/route'
import { ctx } from './context'
import { displayCoord } from './coord'
import { resetParking } from './parking'
import { stopSimulation } from './navigation'

export function setDestination(latlng, name = '') {
  store.destination = { lat: latlng.lat, lng: latlng.lng }
  store.destinationName = name
  resetParking()
  if (ctx.overlays) {
    ctx.overlays.setEndpoints(originDisplay(), displayCoord(store.destination))
  }
  maybePlan()
}

export function clearDestination() {
  store.destination = null
  store.destinationName = ''
  if (ctx.overlays) ctx.overlays.setEndpoints(null, null)
}

export function setMode(mode) {
  if (store.mode === mode) return
  store.mode = mode
  if (store.destination && (store.location || store.manualOrigin) && store.phase !== 'navigating') {
    plan()
  }
}

export function setManualOrigin(latlng, name = '') {
  store.manualOrigin = latlng ? { lat: latlng.lat, lng: latlng.lng } : null
  store.originName = latlng ? name : ''
  if (ctx.overlays && store.destination) {
    ctx.overlays.setEndpoints(originDisplay(), displayCoord(store.destination))
  }
  maybePlan()
}

export function clearOrigin() {
  setManualOrigin(null)
}

export function swapEndpoints() {
  const o = originFix()
  const oName = store.manualOrigin ? store.originName : '当前位置'
  const d = store.destination
  const dName = store.destinationName
  store.manualOrigin = d ? { lat: d.lat, lng: d.lng } : null
  store.originName = d ? dName || '' : ''
  store.destination = o ? { lat: o.lat, lng: o.lng } : null
  store.destinationName = o ? oName || '' : ''
  resetParking()
  if (ctx.overlays) {
    ctx.overlays.setEndpoints(originDisplay(), store.destination ? displayCoord(store.destination) : null)
  }
  maybePlan()
  toast('已交换起终点')
}

function originFix() {
  return store.manualOrigin || store.location
}
export function originDisplay() {
  const o = originFix()
  return o ? displayCoord(o) : null
}

// 起终点齐备即自动规划（plan/preview 阶段），减少点击
function maybePlan() {
  if (originFix() && store.destination && (store.phase === 'plan' || store.phase === 'preview')) plan()
}

export async function plan() {
  if (store.planning) return
  if (!store.destination) {
    toast('请先选择终点（点击地图或手动输入）', 'error')
    return
  }
  const origin = originFix()
  if (!origin) {
    toast('尚未获取到当前位置，请先定位', 'error')
    return
  }
  store.planning = true
  store.planError = ''
  try {
    const result = await planRoute({
      origin: displayCoord(origin),
      destination: displayCoord(store.destination),
      mode: store.mode,
      alternatives: true
    })
    store.routes = result.routes.map((r, i) => buildRoute(r, i))
    store.selectedRoute = 0
    store.phase = 'preview'
    ctx.overlays.setEndpoints(originDisplay(), displayCoord(store.destination))
    ctx.overlays.drawRoutes(store.routes, 0, selectRoute)
    fitOverview()
    toast(`已规划 ${store.routes.length} 条路线`, 'success')
  } catch (e) {
    store.planError = e.message
    toast(e.message, 'error', 4000)
  } finally {
    store.planning = false
  }
}

export function selectRoute(i) {
  if (store.phase === 'navigating') return
  if (i < 0 || i >= store.routes.length) return
  store.selectedRoute = i
  ctx.overlays.drawRoutes(store.routes, i, selectRoute)
}

export function fitOverview() {
  const route = store.routes[store.selectedRoute]
  if (!route || !ctx.map) return
  try {
    if (typeof ctx.map.setFitView === 'function') {
      ctx.map.setFitView(route.points, { padding: [150, 40, 260, 40], maxZoom: 16 })
      return
    }
  } catch {
    /* 回退 fitBounds */
  }
  try {
    ctx.map.fitBounds(route.bounds)
    ctx.map.zoomOut()
  } catch {
    /* noop */
  }
}

export function backToPlan() {
  stopSimulation()
  cancelSpeech()
  if (ctx.overlays) ctx.overlays.clearPassed()
  store.phase = 'plan'
  store.navi.offRoute = false
  if (ctx.map) ctx.map.setHeading(0)
}

// 手动经纬度输入解析与校验（原 PlanPanel 内逻辑下沉，保持提示与行为不变）
function parseLatLng(latStr, lngStr) {
  const lat = parseFloat(latStr)
  const lng = parseFloat(lngStr)
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    toast('请输入有效的经纬度（纬度 -90~90，经度 -180~180）', 'error')
    return null
  }
  return { lat, lng }
}
export function applyManualOrigin(latStr, lngStr) {
  const p = parseLatLng(latStr, lngStr)
  if (p) setManualOrigin(p, '手动起点')
}
export function applyManualDest(latStr, lngStr) {
  const p = parseLatLng(latStr, lngStr)
  if (p) setDestination(p, '手动终点')
}
