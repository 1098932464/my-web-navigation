import { t } from '../i18n.js'
// 导航状态机：开始/退出/到达/回到导航、逐点更新（超速/偏移/接近/已走过/转向播报）、
// 重算、模拟导航。跨模块共享状态一律走 ctx。
import { planRoute } from '../services/directions.js'
import { setWakeWant, releaseWake } from '../services/wakelock.js'
import { buildRoute, actionText } from '../utils/route.js'
import * as geo from '../utils/geo.js'
import { fmtDistance, fmtDuration, fmtEta } from '../utils/format.js'
import { MODES, NAVI_DEFAULTS, APPROACH_DISTANCES, SPEED, PARKING, MAP_HEADING_TAU } from '../config.js'
import { displayCoord, mapTargetHeading, headingUpActive } from './coord.js'
import { selectRoute, fitOverview } from './planning.js'
import { resetParking, fetchParking } from './parking.js'
import { startWatch, stopWatch, applyFix } from './location.js'

/**
 * 进入导航（车头朝上/跟随/常亮/播报）。
 * @param {ServiceInstance} svc
 */
export function startNavi(svc, ) {
  const route = svc.state.routes[svc.state.selectedRoute]
  if (!route) return
  svc.state.phase = 'navigating'
  resetNaviTracking(svc, route)
  svc.state.navi.follow = true
  svc.ctx.userInteracting = false
  svc.ctx.followProtectUntil = Date.now() + 400
  resetParking(svc, )
  if (svc.ctx.overlays) svc.ctx.overlays.clearPassed()
  setWakeWant(svc, svc.state.wakeLock.on)
  svc.ctx.mapHeading = geo.tangentAtProgress(route.points, route.cum, 0) || 0
  svc.ctx.lastMapHeadingTs = 0
  if (svc.ctx.map) {
    const p = svc.state.location ? displayCoord(svc, svc.state.location) : route.points[0] 
  if (svc.ctx.map) svc.ctx.map.setCenter(p) 
  if (svc.ctx.map) svc.ctx.map.setZoom(NAVI_DEFAULTS.followZoom) 
  if (svc.ctx.map) svc.ctx.map.setHeading(mapTargetHeading(svc, ))
  } 
  if (svc.ctx.overlays) svc.ctx.overlays.drawRoutes(svc.state.routes, svc.state.selectedRoute, (i) => selectRoute(svc, i), { onlySelected: true })
  svc.emit('announce', { key: 'svc.startSpeak', params: { dist: fmtDistance(route.totalDistance), dur: fmtDuration(route.totalDuration) }, priority: true })
  if (svc.state.navi.simulate) startSimulation(svc, )
}

/**
 * 退出导航回 plan，释放模拟/常亮。
 * @param {ServiceInstance} svc
 */
export function stopNavi(svc, ) {
  stopSimulation(svc, )
  svc.emit('cancel-announce')
  releaseWake(svc, )
  svc.state.parking.available = false
  svc.state.parking.open = false
  if (svc.ctx.overlays) svc.ctx.overlays.clearPassed()
  svc.state.phase = 'preview'
  svc.state.navi.offRoute = false
  svc.state.navi.rerouting = false
  svc.ctx.offRouteCount = 0
  if (svc.ctx.map) svc.ctx.map.setHeading(0) 
  if (svc.ctx.overlays) svc.ctx.overlays.drawRoutes(svc.state.routes, svc.state.selectedRoute, (i) => selectRoute(svc, i))
  fitOverview(svc, )
}

/**
 * 到达收尾（停止模拟/语音/常亮）。
 * @param {ServiceInstance} svc
 */
export function finishArrival(svc, ) {
  stopSimulation(svc, )
  svc.emit('cancel-announce')
  releaseWake(svc, )
  svc.state.parking.available = false
  svc.state.parking.open = false
  if (svc.ctx.overlays) svc.ctx.overlays.clearPassed()
  svc.state.phase = 'plan'
  svc.state.routes = []
  svc.state.navi.offRoute = false
  if (svc.ctx.overlays) svc.ctx.overlays.clearRoutes()
  if (svc.ctx.map) { 
  if (svc.ctx.map) svc.ctx.map.setHeading(0)
    if (svc.state.destination) { 
  if (svc.ctx.map) svc.ctx.map.setCenter(displayCoord(svc, svc.state.destination)) 
  if (svc.ctx.map) svc.ctx.map.setZoom(15)
    }
  }
}

/**
 * 手势后恢复跟随+航向。
 * @param {ServiceInstance} svc
 */
export function backToNavi(svc, ) {
  svc.ctx.followProtectUntil = Date.now() + 400 // 保护期：防止同一次触摸的后续事件立刻再暂停
  svc.state.navi.follow = true
  svc.ctx.userInteracting = false
  if (svc.ctx.map && svc.ctx.lastFix) {
    const p = svc.ctx.lastFix.mapCoord ? { lat: svc.ctx.lastFix.lat, lng: svc.ctx.lastFix.lng } : displayCoord(svc, svc.ctx.lastFix) 
  if (svc.ctx.map) svc.ctx.map.setCenter(p) 
  if (svc.ctx.map) svc.ctx.map.setZoom(NAVI_DEFAULTS.followZoom) 
  if (svc.ctx.map) svc.ctx.map.setHeading(mapTargetHeading(svc, ))
  }
}

/**
 * 重置导航跟踪状态（段/播报/超速计数）。
 * @param {ServiceInstance} svc
 * @param {Object} route
 */
export function resetNaviTracking(svc, route) {
  svc.ctx.offRouteCount = 0
  svc.ctx.lastRerouteAt = 0
  svc.ctx.navSegIndex = null
  svc.ctx.announced = new Set()
  svc.ctx.approachAnnounced = new Set()
  svc.ctx.speedBad = 0
  svc.ctx.speedGood = 0
  svc.state.navi.speeding = false
  svc.state.navi.approachLevel = 0
  svc.state.navi.offRoute = false
  svc.state.navi.offRouteDistance = 0
  svc.state.navi.rerouting = false
  svc.state.navi.rerouteError = ''
  svc.state.navi.remainingDistance = route.totalDistance
  svc.state.navi.remainingDuration = route.totalDuration
  svc.state.navi.eta = fmtEta(route.totalDuration)
  svc.state.navi.stepIndex = 0
  svc.state.navi.maneuverDistance = route.steps.length ? route.cum[route.steps[0].endIndex] : 0
  svc.state.navi.maneuverAction = route.steps.length ? route.steps[0].action || 'STRAIGHT' : 'ARRIVE'
  svc.state.navi.maneuverInstruction = route.steps.length
    ? route.steps[0].instruction || actionText(route.steps[0].action)
    : t('nav.arrive')
}

/**
 * 逐点更新：剩余/ETA/转向/超速/偏移/接近/已走过/航向。
 * @param {ServiceInstance} svc
 * @param {LatLng} p 平滑点
 * @param {Object} fix
 * @param {LatLng} centerP 吸附点
 */
export function updateNavigation(svc, p, fix, centerP) {
  const route = svc.state.routes[svc.state.selectedRoute]
  if (!route) return
  svc.state.navi.speed = fix.speed != null ? fix.speed : 0
  // 超速判定（防抖；真实逐路限速 JS SDK 未必提供，按可设阈值）
  const kmh = (fix.speed || 0) * 3.6
  if (kmh > svc.state.settings.speedLimit) {
    svc.ctx.speedBad++
    svc.ctx.speedGood = 0
    if (svc.ctx.speedBad >= SPEED.badTicks && !svc.state.navi.speeding) {
      svc.state.navi.speeding = true
      svc.emit('announce', { key: 'svc.speedSpeak', params: { kmh: Math.round(kmh) }, priority: true })
      vibrate(svc, [200, 100, 200])
    }
  } else {
    svc.ctx.speedGood++
    svc.ctx.speedBad = 0
    if (svc.ctx.speedGood >= SPEED.goodTicks) svc.state.navi.speeding = false
  }
  const near = geo.nearestOnRoute(p, route.points, route.cum, svc.ctx.navSegIndex)
  const threshold = svc.state.settings.offRouteThreshold

  // 偏移判定（连续多次超阈值才触发，回到阈值 60% 以内解除）
  if (near.dist > threshold) {
    svc.ctx.offRouteCount++
    svc.state.navi.offRouteDistance = near.dist
    if (svc.ctx.offRouteCount >= NAVI_DEFAULTS.offRouteFixes && !svc.state.navi.offRoute) {
      enterOffRoute(svc, )
    }
  } else {
    svc.ctx.offRouteCount = 0
    if (svc.state.navi.offRoute && near.dist < threshold * 0.6) {
      svc.state.navi.offRoute = false
      svc.state.navi.rerouteError = ''
      svc.emit('notify', { key: 'svc.backOnRoute', type: 'success' })
      svc.emit('announce', { key: 'svc.backOnRoute', priority: true })
    }
  }

  if (!svc.state.navi.offRoute) {
    const remaining = Math.max(0, route.totalDistance - near.progress)
    const frac = route.totalDistance > 0 ? remaining / route.totalDistance : 0
    svc.state.navi.remainingDistance = remaining
    svc.state.navi.remainingDuration = route.totalDuration * frac
    svc.state.navi.eta = fmtEta(route.totalDuration * frac)
    // 驾车接近终点：推荐附近停车场
    if (svc.state.mode === 'driving' && remaining <= PARKING.triggerDistance && !svc.state.parking.dismissed) {
      svc.state.parking.available = true
      if (!svc.state.parking.fetched && !svc.state.parking.loading) fetchParking(svc, )
    }
    // 已走过路段灰色覆盖（节流更新，不必每帧）
    const nowMs = Date.now()
    if (nowMs - svc.ctx.lastPassedAt > 1500) {
      svc.ctx.lastPassedAt = nowMs
      const head = geo.pointAtProgress(route.points, route.cum, near.progress)
      const slice = route.points.slice(0, near.index + 1)
      slice.push(head)
  if (svc.ctx.overlays) svc.ctx.overlays.setPassed(slice)
    }

    let si = route.steps.findIndex((s) => route.cum[s.endIndex] >= near.progress - 1e-6)
    if (si < 0) si = route.steps.length - 1
    svc.state.navi.stepIndex = si
    const step = route.steps[si]
    const maneuverDist = Math.max(0, route.cum[step.endIndex] - near.progress)
    svc.state.navi.maneuverDistance = maneuverDist
    // action/instruction 描述该步【终点】的转向：当前待执行转向即 steps[si]（修正 off-by-one）
    svc.state.navi.maneuverAction = step.action || 'STRAIGHT'
    svc.state.navi.maneuverInstruction = step.instruction || actionText(step.action)
    announceManeuver(svc, si, maneuverDist, step)

    // 接近目的地分级提示
    const destPt = route.points[route.points.length - 1]
    const distToDest = geo.haversine(p, destPt)
    const level = distToDest <= APPROACH_DISTANCES[1] ? 2 : distToDest <= APPROACH_DISTANCES[0] ? 1 : 0
    if (level > svc.state.navi.approachLevel) {
      svc.state.navi.approachLevel = level
      if (!svc.ctx.approachAnnounced.has(level)) {
        svc.ctx.approachAnnounced.add(level)
        svc.emit('announce', { key: 'svc.approachSpeak', params: { dist: fmtDistance(APPROACH_DISTANCES[level - 1]) }, priority: true })
        vibrate(svc, [100])
      }
    } else if (level < svc.state.navi.approachLevel) {
      svc.state.navi.approachLevel = level
    }
    if (distToDest <= NAVI_DEFAULTS.arriveDistance || remaining <= 15) {
      arrive(svc, )
      return
    }
  }

  // 车头朝上：地图旋转目标=唯一航向来源（吸附点路线切线），极轻时间平滑过弯；
  // 用户单指平移/双指捏合（暂停跟随）期间冻结旋转，避免与手势冲突
  if (svc.state.navi.follow && !svc.ctx.userInteracting) {
    const targetH = svc.state.navi.heading
    const nowTs = fix.timestamp || Date.now()
    const dt = svc.ctx.lastMapHeadingTs ? Math.max(0.05, Math.min(2, (nowTs - svc.ctx.lastMapHeadingTs) / 1000)) : 1
    svc.ctx.lastMapHeadingTs = nowTs
    const dh = ((targetH - svc.ctx.mapHeading + 540) % 360) - 180
    const tau = Math.abs(dh) > 30 ? MAP_HEADING_TAU.turn : MAP_HEADING_TAU.straight
    const alpha = Math.min(1, Math.max(0.3, 1 - Math.exp(-dt / tau)))
    svc.ctx.mapHeading = geo.lerpAngle(svc.ctx.mapHeading, targetH, alpha)
  if (svc.ctx.map) svc.ctx.map.setHeading(mapTargetHeading(svc, ))
  }
  // 运行时旋转能力检测：setHeading 后 getHeading 不收敛 => 浏览器不支持（如部分 iOS Safari），
  // 诚实降级朝北 + 车标指行进，避免"地图不转却车标朝上"的错位
  if (!svc.ctx.rotateChecked && svc.ctx.map && typeof svc.ctx.map.getHeading === 'function') {
    svc.ctx.rotateChecked = true
    setTimeout(() => {
      if (!svc.ctx.map || !headingUpActive(svc, )) return
      const got = svc.ctx.map.getHeading()
      if (Math.abs(((got - svc.ctx.mapHeading + 540) % 360) - 180) > 5) {
        svc.ctx.rotateSupported = false 
  if (svc.ctx.map) svc.ctx.map.setHeading(0)
        svc.emit('notify', { key: 'svc.rotateUnsupported', type: 'info', duration: 5000 })
      }
    }, 900)
  }

  // 跟随模式
  if (svc.state.navi.follow && svc.ctx.map && !svc.ctx.userInteracting) { 
  if (svc.ctx.map) svc.ctx.map.setCenter(centerP || p)
    // 跟随激活时自动维持导航近景级别（高速略放宽）；手动拖拽/捏合暂停跟随时不抢 zoom
    const targetZoom = svc.state.navi.speed > 25 ? NAVI_DEFAULTS.followZoom - 1 : NAVI_DEFAULTS.followZoom
    if (Math.abs(svc.ctx.map.getZoom() - targetZoom) > 0.5) svc.ctx.map.setZoom(targetZoom)
  }
}

function announceManeuver(svc, si, dist, step) {
  if (!step) return
  for (const d of NAVI_DEFAULTS.maneuverAnnounceDistances) {
    const key = `${si}:${d}`
    if (dist <= d && !svc.ctx.announced.has(key)) {
      svc.ctx.announced.add(key)
      svc.emit('announce', { key: 'svc.turnSpeak', params: { dist: fmtDistance(dist), action: actionText(step.action) }, priority: true })
      break
    }
  }
}

function enterOffRoute(svc, ) {
  svc.state.navi.offRoute = true
  svc.emit('notify', { key: 'svc.offRouteReroute', type: 'error', duration: 4000 })
  svc.emit('announce', { key: 'svc.offRouteSpeak', priority: true })
  if (navigator.vibrate) navigator.vibrate([200, 100, 200])
  reroute(svc, )
}

/**
 * 偏移重算（冷却/防抖）；成功发 notify+announce。
 * @param {ServiceInstance} svc
 * @param {boolean} [force=false]
 * @returns {Promise<void>}
 */
export async function reroute(svc, force = false) {
  if (svc.state.navi.rerouting || svc.state.phase !== 'navigating') return
  const now = Date.now()
  if (!force && now - svc.ctx.lastRerouteAt < NAVI_DEFAULTS.rerouteCooldown) return
  const origin = svc.ctx.lastFix
  if (!origin || !svc.state.destination) return
  svc.ctx.lastRerouteAt = now
  svc.state.navi.rerouting = true
  svc.state.navi.rerouteError = ''
  try {
    const result = await planRoute({
      origin: origin.mapCoord ? { lat: origin.lat, lng: origin.lng } : displayCoord(svc, origin),
      destination: displayCoord(svc, svc.state.destination),
      mode: svc.state.mode,
      alternatives: false
    })
    svc.state.routes = result.routes.map((r, i) => buildRoute(r, i))
    svc.state.selectedRoute = 0
    const route = svc.state.routes[0]
    resetNaviTracking(svc, route) 
  if (svc.ctx.overlays) svc.ctx.overlays.drawRoutes(svc.state.routes, 0, (i) => selectRoute(svc, i), { onlySelected: true })
  if (svc.ctx.overlays) svc.ctx.overlays.clearPassed()
    svc.ctx.lastPassedAt = 0
    svc.emit('notify', { key: 'svc.rerouted', type: 'success' })
    svc.emit('announce', { key: 'svc.rerouted', priority: true })
    if (svc.state.navi.simulate) {
      // 模拟模式下从新路线起点继续
      stopSimulation(svc, )
      svc.ctx.simProgress = 0
      startSimulation(svc, )
    }
  } catch (e) {
    svc.state.navi.rerouteError = e.message
    svc.emit('notify', { key: 'svc.rerouteFail', params: { msg: e.message }, type: 'error', duration: 4000 })
  } finally {
    svc.state.navi.rerouting = false
  }
}

function arrive(svc, ) {
  svc.state.phase = 'arrived'
  stopSimulation(svc, )
  svc.state.navi.offRoute = false
  svc.state.navi.follow = true
  svc.emit('announce', { key: 'svc.arriveSpeak', priority: true })
  svc.emit('notify', { key: 'svc.arrived', type: 'success', duration: 4000 })
  vibrate(svc, [200, 100, 200])
  releaseWake(svc, )
  if (svc.ctx.map && svc.state.destination) { 
  if (svc.ctx.map) svc.ctx.map.setCenter(displayCoord(svc, svc.state.destination)) 
  if (svc.ctx.map) svc.ctx.map.setZoom(16) 
  if (svc.ctx.map) svc.ctx.map.setHeading(0)
  }
}

function vibrate(svc, pattern) {
  if (svc.state.settings.vibrate && navigator.vibrate) navigator.vibrate(pattern)
}

// ---- 模拟导航（桌面调试 / 演示用）----
/**
 * 开关模拟导航（沿路线自动移动）。
 * @param {ServiceInstance} svc
 */
export function toggleSimulate(svc, ) {
  svc.state.navi.simulate = !svc.state.navi.simulate
  if (svc.state.navi.simulate) {
    svc.emit('notify', { key: 'svc.simOn', type: 'info', duration: 3500 })
    if (svc.state.phase === 'navigating') startSimulation(svc, )
  } else {
    svc.state.navi.simOffset = false
    stopSimulation(svc, )
    svc.emit('notify', { key: 'svc.simOff' })
    startWatch(svc, )
  }
}

/**
 * 模拟偏离 120m 演示偏移重算。
 * @param {ServiceInstance} svc
 */
export function toggleSimOffset(svc, ) {
  svc.state.navi.simOffset = !svc.state.navi.simOffset
  svc.emit('notify', { key: svc.state.navi.simOffset ? 'svc.simOffsetOn' : 'svc.simOffsetOff' })
}

function startSimulation(svc, ) {
  stopSimulation(svc, )
  const route = svc.state.routes[svc.state.selectedRoute]
  if (!route) return
  stopWatch(svc, ) // 模拟期间暂停真实 watch，避免互相覆盖
  const mode = MODES.find((m) => m.key === svc.state.mode) || MODES[0]
  const speed = mode.simSpeed
  const stepMs = 500
  if (svc.ctx.lastFix && !svc.ctx.lastFix.simulated) {
    const near = geo.nearestOnRoute(displayCoord(svc, svc.ctx.lastFix), route.points, route.cum, svc.ctx.navSegIndex)
    svc.ctx.simProgress = near.progress
  }
  svc.ctx.simTimer = setInterval(() => {
    svc.ctx.simProgress = Math.min(route.totalDistance, svc.ctx.simProgress + (speed * stepMs) / 1000)
    const p = geo.pointAtProgress(route.points, route.cum, svc.ctx.simProgress)
    const p2 = geo.pointAtProgress(route.points, route.cum, Math.min(route.totalDistance, svc.ctx.simProgress + 3))
    const hd = geo.bearing(p, p2)
    let fix = {
      lat: p.lat,
      lng: p.lng,
      heading: hd,
      speed,
      accuracy: 5,
      timestamp: Date.now(),
      mapCoord: true,
      simulated: true
    }
    if (svc.state.navi.simOffset) {
      const off = geo.offsetPoint(p, (hd + 90) % 360, 120)
      fix = { ...fix, lat: off.lat, lng: off.lng }
    }
    applyFix(svc, fix)
    if (svc.ctx.simProgress >= route.totalDistance) stopSimulation(svc, )
  }, stepMs)
}

/**
 * 停止模拟 timer。
 * @param {ServiceInstance} svc
 */
export function stopSimulation(svc, ) {
  if (svc.ctx.simTimer != null) {
    clearInterval(svc.ctx.simTimer)
    svc.ctx.simTimer = null
  }
}
