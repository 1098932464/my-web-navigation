// 导航状态机：开始/退出/到达/回到导航、逐点更新（超速/偏移/接近/已走过/转向播报）、
// 重算、模拟导航。跨模块共享状态一律走 ctx。
import { store, toast } from '../store'
import { planRoute } from '../services/directions'
import { speak, cancelSpeech } from '../services/speech'
import { setWakeWant, releaseWake } from '../services/wakelock'
import { buildRoute, actionText } from '../utils/route'
import * as geo from '../utils/geo'
import { fmtDistance, fmtDuration, fmtEta } from '../utils/format'
import { MODES, NAVI_DEFAULTS, APPROACH_DISTANCES, SPEED, PARKING, MAP_HEADING_TAU } from '../config'
import { ctx } from './context'
import { displayCoord, mapTargetHeading, headingUpActive } from './coord'
import { selectRoute, fitOverview } from './planning'
import { resetParking, fetchParking } from './parking'
import { startWatch, stopWatch, applyFix } from './location'

export function startNavi() {
  const route = store.routes[store.selectedRoute]
  if (!route) return
  store.phase = 'navigating'
  resetNaviTracking(route)
  store.navi.follow = true
  ctx.userInteracting = false
  ctx.followProtectUntil = Date.now() + 400
  resetParking()
  if (ctx.overlays) ctx.overlays.clearPassed()
  setWakeWant(store.wakeLock.on)
  ctx.mapHeading = geo.tangentAtProgress(route.points, route.cum, 0) || 0
  ctx.lastMapHeadingTs = 0
  if (ctx.map) {
    const p = store.location ? displayCoord(store.location) : route.points[0]
    ctx.map.setCenter(p)
    ctx.map.setZoom(NAVI_DEFAULTS.followZoom)
    ctx.map.setHeading(mapTargetHeading())
  }
  ctx.overlays.drawRoutes(store.routes, store.selectedRoute, selectRoute, { onlySelected: true })
  speak(`开始导航，全程${fmtDistance(route.totalDistance)}，预计${fmtDuration(route.totalDuration)}`)
  if (store.navi.simulate) startSimulation()
}

export function stopNavi() {
  stopSimulation()
  cancelSpeech()
  releaseWake()
  store.parking.available = false
  store.parking.open = false
  if (ctx.overlays) ctx.overlays.clearPassed()
  store.phase = 'preview'
  store.navi.offRoute = false
  store.navi.rerouting = false
  ctx.offRouteCount = 0
  if (ctx.map) ctx.map.setHeading(0)
  ctx.overlays.drawRoutes(store.routes, store.selectedRoute, selectRoute)
  fitOverview()
}

export function finishArrival() {
  stopSimulation()
  cancelSpeech()
  releaseWake()
  store.parking.available = false
  store.parking.open = false
  if (ctx.overlays) ctx.overlays.clearPassed()
  store.phase = 'plan'
  store.routes = []
  store.navi.offRoute = false
  if (ctx.overlays) ctx.overlays.clearRoutes()
  if (ctx.map) {
    ctx.map.setHeading(0)
    if (store.destination) {
      ctx.map.setCenter(displayCoord(store.destination))
      ctx.map.setZoom(15)
    }
  }
}

export function backToNavi() {
  ctx.followProtectUntil = Date.now() + 400 // 保护期：防止同一次触摸的后续事件立刻再暂停
  store.navi.follow = true
  ctx.userInteracting = false
  if (ctx.map && ctx.lastFix) {
    const p = ctx.lastFix.mapCoord ? { lat: ctx.lastFix.lat, lng: ctx.lastFix.lng } : displayCoord(ctx.lastFix)
    ctx.map.setCenter(p)
    ctx.map.setZoom(NAVI_DEFAULTS.followZoom)
    ctx.map.setHeading(mapTargetHeading())
  }
}

export function resetNaviTracking(route) {
  ctx.offRouteCount = 0
  ctx.lastRerouteAt = 0
  ctx.navSegIndex = null
  ctx.announced = new Set()
  ctx.approachAnnounced = new Set()
  ctx.speedBad = 0
  ctx.speedGood = 0
  store.navi.speeding = false
  store.navi.approachLevel = 0
  store.navi.offRoute = false
  store.navi.offRouteDistance = 0
  store.navi.rerouting = false
  store.navi.rerouteError = ''
  store.navi.remainingDistance = route.totalDistance
  store.navi.remainingDuration = route.totalDuration
  store.navi.eta = fmtEta(route.totalDuration)
  store.navi.stepIndex = 0
  store.navi.maneuverDistance = route.steps.length ? route.cum[route.steps[0].endIndex] : 0
  store.navi.maneuverAction = route.steps.length ? route.steps[0].action || 'STRAIGHT' : 'ARRIVE'
  store.navi.maneuverInstruction = route.steps.length
    ? route.steps[0].instruction || actionText(route.steps[0].action)
    : '到达目的地'
}

export function updateNavigation(p, fix, centerP) {
  const route = store.routes[store.selectedRoute]
  if (!route) return
  store.navi.speed = fix.speed != null ? fix.speed : 0
  // 超速判定（防抖；真实逐路限速 JS SDK 未必提供，按可设阈值）
  const kmh = (fix.speed || 0) * 3.6
  if (kmh > store.settings.speedLimit) {
    ctx.speedBad++
    ctx.speedGood = 0
    if (ctx.speedBad >= SPEED.badTicks && !store.navi.speeding) {
      store.navi.speeding = true
      speak(`超速提醒，当前${Math.round(kmh)}公里每小时`, { priority: true })
      vibrate([200, 100, 200])
    }
  } else {
    ctx.speedGood++
    ctx.speedBad = 0
    if (ctx.speedGood >= SPEED.goodTicks) store.navi.speeding = false
  }
  const near = geo.nearestOnRoute(p, route.points, route.cum, ctx.navSegIndex)
  const threshold = store.settings.offRouteThreshold

  // 偏移判定（连续多次超阈值才触发，回到阈值 60% 以内解除）
  if (near.dist > threshold) {
    ctx.offRouteCount++
    store.navi.offRouteDistance = near.dist
    if (ctx.offRouteCount >= NAVI_DEFAULTS.offRouteFixes && !store.navi.offRoute) {
      enterOffRoute()
    }
  } else {
    ctx.offRouteCount = 0
    if (store.navi.offRoute && near.dist < threshold * 0.6) {
      store.navi.offRoute = false
      store.navi.rerouteError = ''
      toast('已回到路线上', 'success')
      speak('已回到路线上')
    }
  }

  if (!store.navi.offRoute) {
    const remaining = Math.max(0, route.totalDistance - near.progress)
    const frac = route.totalDistance > 0 ? remaining / route.totalDistance : 0
    store.navi.remainingDistance = remaining
    store.navi.remainingDuration = route.totalDuration * frac
    store.navi.eta = fmtEta(route.totalDuration * frac)
    // 驾车接近终点：推荐附近停车场
    if (store.mode === 'driving' && remaining <= PARKING.triggerDistance && !store.parking.dismissed) {
      store.parking.available = true
      if (!store.parking.fetched && !store.parking.loading) fetchParking()
    }
    // 已走过路段灰色覆盖（节流更新，不必每帧）
    const nowMs = Date.now()
    if (nowMs - ctx.lastPassedAt > 1500) {
      ctx.lastPassedAt = nowMs
      const head = geo.pointAtProgress(route.points, route.cum, near.progress)
      const slice = route.points.slice(0, near.index + 1)
      slice.push(head)
      if (ctx.overlays) ctx.overlays.setPassed(slice)
    }

    let si = route.steps.findIndex((s) => route.cum[s.endIndex] >= near.progress - 1e-6)
    if (si < 0) si = route.steps.length - 1
    store.navi.stepIndex = si
    const step = route.steps[si]
    const maneuverDist = Math.max(0, route.cum[step.endIndex] - near.progress)
    store.navi.maneuverDistance = maneuverDist
    // action/instruction 描述该步【终点】的转向：当前待执行转向即 steps[si]（修正 off-by-one）
    store.navi.maneuverAction = step.action || 'STRAIGHT'
    store.navi.maneuverInstruction = step.instruction || actionText(step.action)
    announceManeuver(si, maneuverDist, step)

    // 接近目的地分级提示
    const destPt = route.points[route.points.length - 1]
    const distToDest = geo.haversine(p, destPt)
    const level = distToDest <= APPROACH_DISTANCES[1] ? 2 : distToDest <= APPROACH_DISTANCES[0] ? 1 : 0
    if (level > store.navi.approachLevel) {
      store.navi.approachLevel = level
      if (!ctx.approachAnnounced.has(level)) {
        ctx.approachAnnounced.add(level)
        speak(`接近目的地，约${fmtDistance(APPROACH_DISTANCES[level - 1])}`)
        vibrate([100])
      }
    } else if (level < store.navi.approachLevel) {
      store.navi.approachLevel = level
    }
    if (distToDest <= NAVI_DEFAULTS.arriveDistance || remaining <= 15) {
      arrive()
      return
    }
  }

  // 车头朝上：地图旋转目标=唯一航向来源（吸附点路线切线），极轻时间平滑过弯；
  // 用户单指平移/双指捏合（暂停跟随）期间冻结旋转，避免与手势冲突
  if (store.navi.follow && !ctx.userInteracting) {
    const targetH = store.navi.heading
    const nowTs = fix.timestamp || Date.now()
    const dt = ctx.lastMapHeadingTs ? Math.max(0.05, Math.min(2, (nowTs - ctx.lastMapHeadingTs) / 1000)) : 1
    ctx.lastMapHeadingTs = nowTs
    const dh = ((targetH - ctx.mapHeading + 540) % 360) - 180
    const tau = Math.abs(dh) > 30 ? MAP_HEADING_TAU.turn : MAP_HEADING_TAU.straight
    const alpha = Math.min(1, Math.max(0.3, 1 - Math.exp(-dt / tau)))
    ctx.mapHeading = geo.lerpAngle(ctx.mapHeading, targetH, alpha)
    if (ctx.map) ctx.map.setHeading(mapTargetHeading())
  }
  // 运行时旋转能力检测：setHeading 后 getHeading 不收敛 => 浏览器不支持（如部分 iOS Safari），
  // 诚实降级朝北 + 车标指行进，避免"地图不转却车标朝上"的错位
  if (!ctx.rotateChecked && ctx.map && typeof ctx.map.getHeading === 'function') {
    ctx.rotateChecked = true
    setTimeout(() => {
      if (!ctx.map || !headingUpActive()) return
      const got = ctx.map.getHeading()
      if (Math.abs(((got - ctx.mapHeading + 540) % 360) - 180) > 5) {
        ctx.rotateSupported = false
        ctx.map.setHeading(0)
        toast('当前浏览器不支持地图旋转，已朝北显示、车标指行进方向', 'info', 5000)
      }
    }, 900)
  }

  // 跟随模式
  if (store.navi.follow && ctx.map && !ctx.userInteracting) {
    ctx.map.setCenter(centerP || p)
    // 跟随激活时自动维持导航近景级别（高速略放宽）；手动拖拽/捏合暂停跟随时不抢 zoom
    const targetZoom = store.navi.speed > 25 ? NAVI_DEFAULTS.followZoom - 1 : NAVI_DEFAULTS.followZoom
    if (Math.abs(ctx.map.getZoom() - targetZoom) > 0.5) ctx.map.setZoom(targetZoom)
  }
}

function announceManeuver(si, dist, step) {
  if (!step) return
  for (const d of NAVI_DEFAULTS.maneuverAnnounceDistances) {
    const key = `${si}:${d}`
    if (dist <= d && !ctx.announced.has(key)) {
      ctx.announced.add(key)
      speak(`前方${fmtDistance(dist)}，${actionText(step.action)}`)
      break
    }
  }
}

function enterOffRoute() {
  store.navi.offRoute = true
  toast('已偏离路线，正在重新规划', 'error', 4000)
  speak('您已偏离路线，正在重新规划', { priority: true })
  if (navigator.vibrate) navigator.vibrate([200, 100, 200])
  reroute()
}

export async function reroute(force = false) {
  if (store.navi.rerouting || store.phase !== 'navigating') return
  const now = Date.now()
  if (!force && now - ctx.lastRerouteAt < NAVI_DEFAULTS.rerouteCooldown) return
  const origin = ctx.lastFix
  if (!origin || !store.destination) return
  ctx.lastRerouteAt = now
  store.navi.rerouting = true
  store.navi.rerouteError = ''
  try {
    const result = await planRoute({
      origin: origin.mapCoord ? { lat: origin.lat, lng: origin.lng } : displayCoord(origin),
      destination: displayCoord(store.destination),
      mode: store.mode,
      alternatives: false
    })
    store.routes = result.routes.map((r, i) => buildRoute(r, i))
    store.selectedRoute = 0
    const route = store.routes[0]
    resetNaviTracking(route)
    ctx.overlays.drawRoutes(store.routes, 0, selectRoute, { onlySelected: true })
    if (ctx.overlays) ctx.overlays.clearPassed()
    ctx.lastPassedAt = 0
    toast('已重新规划路线', 'success')
    speak('已重新规划路线')
    if (store.navi.simulate) {
      // 模拟模式下从新路线起点继续
      stopSimulation()
      ctx.simProgress = 0
      startSimulation()
    }
  } catch (e) {
    store.navi.rerouteError = e.message
    toast(`重新规划失败：${e.message}`, 'error', 4000)
  } finally {
    store.navi.rerouting = false
  }
}

function arrive() {
  store.phase = 'arrived'
  stopSimulation()
  store.navi.offRoute = false
  store.navi.follow = true
  speak('已到达目的地，导航结束', { priority: true })
  toast('已到达目的地', 'success', 4000)
  vibrate([200, 100, 200])
  releaseWake()
  if (ctx.map && store.destination) {
    ctx.map.setCenter(displayCoord(store.destination))
    ctx.map.setZoom(16)
    ctx.map.setHeading(0)
  }
}

function vibrate(pattern) {
  if (store.settings.vibrate && navigator.vibrate) navigator.vibrate(pattern)
}

// ---- 模拟导航（桌面调试 / 演示用）----
export function toggleSimulate() {
  store.navi.simulate = !store.navi.simulate
  if (store.navi.simulate) {
    toast('模拟导航已开启：沿路线自动移动', 'info', 3500)
    if (store.phase === 'navigating') startSimulation()
  } else {
    store.navi.simOffset = false
    stopSimulation()
    toast('模拟导航已关闭，恢复真实定位')
    startWatch()
  }
}

export function toggleSimOffset() {
  store.navi.simOffset = !store.navi.simOffset
  toast(store.navi.simOffset ? '已模拟偏离路线 120 米' : '已回到模拟路线上', store.navi.simOffset ? 'error' : 'success')
}

function startSimulation() {
  stopSimulation()
  const route = store.routes[store.selectedRoute]
  if (!route) return
  stopWatch() // 模拟期间暂停真实 watch，避免互相覆盖
  const mode = MODES.find((m) => m.key === store.mode) || MODES[0]
  const speed = mode.simSpeed
  const stepMs = 500
  if (ctx.lastFix && !ctx.lastFix.simulated) {
    const near = geo.nearestOnRoute(displayCoord(ctx.lastFix), route.points, route.cum, ctx.navSegIndex)
    ctx.simProgress = near.progress
  }
  ctx.simTimer = setInterval(() => {
    ctx.simProgress = Math.min(route.totalDistance, ctx.simProgress + (speed * stepMs) / 1000)
    const p = geo.pointAtProgress(route.points, route.cum, ctx.simProgress)
    const p2 = geo.pointAtProgress(route.points, route.cum, Math.min(route.totalDistance, ctx.simProgress + 3))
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
    if (store.navi.simOffset) {
      const off = geo.offsetPoint(p, (hd + 90) % 360, 120)
      fix = { ...fix, lat: off.lat, lng: off.lng }
    }
    applyFix(fix)
    if (ctx.simProgress >= route.totalDistance) stopSimulation()
  }, stepMs)
}

export function stopSimulation() {
  if (ctx.simTimer != null) {
    clearInterval(ctx.simTimer)
    ctx.simTimer = null
  }
}
