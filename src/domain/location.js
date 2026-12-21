// 定位：刷新 / 持续 watch、定位点门限剔除、卡尔曼位置平滑、导航吸附。
// 航向唯一来源 = 当前吸附进度处路线切线（tangentSmooth 含顶点插值过弯平滑），
// 配合段滞回（进度不提前跳段）；不做 GPS/点间/陀螺等多源融合。
import { store, toast } from '../store'
import * as geoSvc from '../services/geolocation'
import * as geo from '../utils/geo'
import { SNAP, POSITION } from '../config'
import { ctx } from './context'
import { displayCoord, carScreenRot } from './coord'
import { evaluateSignal, startSignalTimer, clearSignalTimer, resetSignal } from './signal'
import { updateNavigation } from './navigation'

export async function refreshLocation(center = true) {
  if (!store.geoSupported) {
    store.locationError = '当前浏览器不支持 H5 地理定位'
    return
  }
  store.locating = true
  store.locationError = ''
  try {
    const fix = await geoSvc.getCurrentPosition()
    applyFix(fix)
    if (center && ctx.map) {
      ctx.map.setCenter(displayCoord(fix))
      ctx.map.setZoom(15)
      ctx.centeredOnLocation = true
    }
    toast('定位成功', 'success')
  } catch (e) {
    store.locationError = e.message
    toast(e.message, 'error', 4000)
  } finally {
    store.locating = false
  }
}

export function startWatch() {
  if (ctx.watchId != null || !store.geoSupported) return
  ctx.watchId = geoSvc.startWatch(
    (fix) => applyFix(fix),
    (msg, code) => {
      store.locationError = msg
      store.signal.error = msg
      store.signal.errorCode = code || 0
      evaluateSignal()
    }
  )
  store.watching = ctx.watchId != null
  if (store.watching) {
    ctx.lastRealFixAt = Date.now()
    startSignalTimer()
    ctx.kalman.reset()
    ctx.prevRaw = null
  }
}

export function stopWatch() {
  geoSvc.stopWatch(ctx.watchId)
  ctx.watchId = null
  store.watching = false
  clearSignalTimer()
  resetSignal()
}

export function applyFix(fix) {
  ctx.lastFix = fix
  store.location = fix
  store.locationError = ''
  if (!fix.simulated) {
    ctx.lastRealFixAt = Date.now()
    store.signal.accuracy = fix.accuracy
    store.signal.error = ''
    store.signal.errorCode = 0
    evaluateSignal()
    if (acceptFix(fix)) {
      const sm = store.settings.filterOn
        ? ctx.kalman.filter(fix.lat, fix.lng, fix.accuracy, fix.timestamp)
        : { lat: fix.lat, lng: fix.lng }
      const p = displayCoord(sm)
      const info = snapInfo(p)
      const heading = info.heading != null ? info.heading : 0
      store.navi.heading = heading
      // icon.rotation 屏幕相对：车头朝上取 0（地图已转 heading），朝北取 heading
      if (ctx.overlays) ctx.overlays.setLocation(info.point, store.phase === 'navigating', carScreenRot(heading))
      if (store.phase === 'navigating') {
        updateNavigation(p, fix, info.point)
      } else if (!ctx.centeredOnLocation && ctx.map && store.phase === 'plan') {
        ctx.map.setCenter(info.point)
        ctx.map.setZoom(15)
        ctx.centeredOnLocation = true
      }
    }
    return
  }
  // 模拟定位：直接使用（已在路线上）
  const p = { lat: fix.lat, lng: fix.lng }
  const info = snapInfo(p)
  const heading = info.heading != null ? info.heading : 0
  store.navi.heading = heading
  if (ctx.overlays) ctx.overlays.setLocation(p, store.phase === 'navigating', carScreenRot(heading))
  if (store.phase === 'navigating') {
    updateNavigation(p, fix, p)
  } else if (!ctx.centeredOnLocation && ctx.map && store.phase === 'plan') {
    ctx.map.setCenter(p)
    ctx.map.setZoom(15)
    ctx.centeredOnLocation = true
  }
}

// 精度门限 + 隐含速度剔除（位置质量，非航向）
function acceptFix(fix) {
  if (fix.accuracy != null && fix.accuracy > POSITION.maxAccuracy) return false
  if (ctx.prevRaw) {
    const dt = (fix.timestamp - ctx.prevRaw.timestamp) / 1000
    const d = geo.haversine(ctx.prevRaw, fix)
    if (dt > 0 && d / dt > POSITION.maxDriftSpeed) return false
  }
  ctx.prevRaw = fix
  return true
}

// 导航吸附 + 唯一航向来源：段滞回（仅当进度越过路口顶点才切段，防抄近道提前跳段）
// + 顶点窗口切线插值（过弯平滑）。返回 { point, heading }。
export function snapInfo(p) {
  const idle = { point: p, heading: null }
  if (store.phase !== 'navigating' || !store.settings.snapOn) return idle
  const route = store.routes[store.selectedRoute]
  if (!route) return idle
  const near = geo.nearestOnRoute(p, route.points, route.cum, ctx.navSegIndex)
  let seg = ctx.navSegIndex == null ? near.index : ctx.navSegIndex
  if (near.index > seg) {
    while (seg < route.points.length - 2 && near.progress >= route.cum[seg + 1] - SNAP.segEps) seg++
  }
  ctx.navSegIndex = seg
  const sp = Math.min(near.progress, route.cum[seg + 1])
  const point = near.dist <= SNAP.maxDist ? geo.pointAtProgress(route.points, route.cum, sp) : p
  const heading = geo.tangentSmooth(route.points, route.cum, sp, SNAP.vertexWindow)
  return { point, heading }
}
