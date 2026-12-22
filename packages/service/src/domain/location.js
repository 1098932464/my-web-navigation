import { t } from '../i18n.js'
// 定位：刷新 / 持续 watch、定位点门限剔除、卡尔曼位置平滑、导航吸附。
// 航向唯一来源 = 当前吸附进度处路线切线（tangentSmooth 含顶点插值过弯平滑），
// 配合段滞回（进度不提前跳段）；不做 GPS/点间/陀螺等多源融合。
import * as geoSvc from '../services/geolocation.js'
import * as geo from '../utils/geo.js'
import { SNAP, POSITION } from '../config.js'
import { displayCoord, carScreenRot } from './coord.js'
import { evaluateSignal, startSignalTimer, clearSignalTimer, resetSignal } from './signal.js'
import { updateNavigation } from './navigation.js'

/**
 * 单次定位并居中；失败发 notify 错误。
 * @param {ServiceInstance} svc
 * @param {boolean} [center=true]
 * @returns {Promise<void>}
 */
export async function refreshLocation(svc, center = true) {
  if (!svc.state.geoSupported) {
    svc.state.locationError = 'loc.unsupported'
    return
  }
  svc.state.locating = true
  svc.state.locationError = ''
  try {
    const fix = await geoSvc.getCurrentPosition()
    applyFix(svc, fix)
    if (center && svc.ctx.map) { 
  if (svc.ctx.map) svc.ctx.map.setCenter(displayCoord(svc, fix)) 
  if (svc.ctx.map) svc.ctx.map.setZoom(15)
      svc.ctx.centeredOnLocation = true
    }
    svc.emit('notify', { key: 'loc.success', type: 'success' })
  } catch (e) {
    svc.state.locationError = e.messageKey || e.message
    svc.emit('notify', { key: e.messageKey, params: e.params, type: 'error', duration: 4000 })
  } finally {
    svc.state.locating = false
  }
}

/**
 * 持续 watchPosition；fix 经门限/卡尔曼/吸附后更新状态。
 * @param {ServiceInstance} svc
 */
export function startWatch(svc, ) {
  if (svc.ctx.watchId != null || !svc.state.geoSupported) return
  svc.ctx.watchId = geoSvc.startWatch(
    (fix) => applyFix(svc, fix),
    (err, code) => {
      svc.state.locationError = err.messageKey || err.message
      svc.state.signal.error = err.messageKey || err.message
      svc.state.signal.errorCode = code || 0
      evaluateSignal(svc, )
    }
  )
  svc.state.watching = svc.ctx.watchId != null
  if (svc.state.watching) {
    svc.ctx.lastRealFixAt = Date.now()
    startSignalTimer(svc, )
    svc.ctx.kalman.reset()
    svc.ctx.prevRaw = null
  }
}

/**
 * 停止 watch 与信号计时。
 * @param {ServiceInstance} svc
 */
export function stopWatch(svc, ) {
  geoSvc.stopWatch(svc.ctx.watchId)
  svc.ctx.watchId = null
  svc.state.watching = false
  clearSignalTimer(svc, )
  resetSignal(svc, )
}

/**
 * 接收定位点：门限剔除→平滑→吸附→航向→导航更新。
 * @param {ServiceInstance} svc
 * @param {Object} fix {lat,lng,accuracy,speed,heading,timestamp,simulated?}
 */
export function applyFix(svc, fix) {
  svc.ctx.lastFix = fix
  svc.state.location = fix
  svc.state.locationError = ''
  if (!fix.simulated) {
    svc.ctx.lastRealFixAt = Date.now()
    svc.state.signal.accuracy = fix.accuracy
    svc.state.signal.error = ''
    svc.state.signal.errorCode = 0
    evaluateSignal(svc, )
    if (acceptFix(svc, fix)) {
      const sm = svc.state.settings.filterOn
        ? svc.ctx.kalman.filter(fix.lat, fix.lng, fix.accuracy, fix.timestamp)
        : { lat: fix.lat, lng: fix.lng }
      const p = displayCoord(svc, sm)
      const info = snapInfo(svc, p)
      const heading = info.heading != null ? info.heading : 0
      svc.state.navi.heading = heading
      // icon.rotation 屏幕相对：车头朝上取 0（地图已转 heading），朝北取 heading
  if (svc.ctx.overlays) svc.ctx.overlays.setLocation(info.point, svc.state.phase === 'navigating', carScreenRot(svc, heading))
      if (svc.state.phase === 'navigating') {
        updateNavigation(svc, p, fix, info.point)
      } else if (!svc.ctx.centeredOnLocation && svc.ctx.map && svc.state.phase === 'plan') { 
  if (svc.ctx.map) svc.ctx.map.setCenter(info.point) 
  if (svc.ctx.map) svc.ctx.map.setZoom(15)
        svc.ctx.centeredOnLocation = true
      }
    }
    return
  }
  // 模拟定位：直接使用（已在路线上）
  const p = { lat: fix.lat, lng: fix.lng }
  const info = snapInfo(svc, p)
  const heading = info.heading != null ? info.heading : 0
  svc.state.navi.heading = heading
  if (svc.ctx.overlays) svc.ctx.overlays.setLocation(p, svc.state.phase === 'navigating', carScreenRot(svc, heading))
  if (svc.state.phase === 'navigating') {
    updateNavigation(svc, p, fix, p)
  } else if (!svc.ctx.centeredOnLocation && svc.ctx.map && svc.state.phase === 'plan') { 
  if (svc.ctx.map) svc.ctx.map.setCenter(p) 
  if (svc.ctx.map) svc.ctx.map.setZoom(15)
    svc.ctx.centeredOnLocation = true
  }
}

// 精度门限 + 隐含速度剔除（位置质量，非航向）
function acceptFix(svc, fix) {
  if (fix.accuracy != null && fix.accuracy > POSITION.maxAccuracy) return false
  if (svc.ctx.prevRaw) {
    const dt = (fix.timestamp - svc.ctx.prevRaw.timestamp) / 1000
    const d = geo.haversine(svc.ctx.prevRaw, fix)
    if (dt > 0 && d / dt > POSITION.maxDriftSpeed) return false
  }
  svc.ctx.prevRaw = fix
  return true
}

// 导航吸附 + 唯一航向来源：段滞回（仅当进度越过路口顶点才切段，防抄近道提前跳段）
// + 顶点窗口切线插值（过弯平滑）。返回 { point, heading }。
/**
 * 导航吸附+唯一航向来源（段滞回+顶点插值切线）。
 * @param {ServiceInstance} svc
 * @param {LatLng} p
 * @returns {{point:LatLng, heading:number|null}}
 */
export function snapInfo(svc, p) {
  const idle = { point: p, heading: null }
  if (svc.state.phase !== 'navigating' || !svc.state.settings.snapOn) return idle
  const route = svc.state.routes[svc.state.selectedRoute]
  if (!route) return idle
  const near = geo.nearestOnRoute(p, route.points, route.cum, svc.ctx.navSegIndex)
  let seg = svc.ctx.navSegIndex == null ? near.index : svc.ctx.navSegIndex
  if (near.index > seg) {
    while (seg < route.points.length - 2 && near.progress >= route.cum[seg + 1] - SNAP.segEps) seg++
  }
  svc.ctx.navSegIndex = seg
  const sp = Math.min(near.progress, route.cum[seg + 1])
  const point = near.dist <= SNAP.maxDist ? geo.pointAtProgress(route.points, route.cum, sp) : p
  const heading = geo.tangentSmooth(route.points, route.cum, sp, SNAP.vertexWindow)
  return { point, heading }
}
