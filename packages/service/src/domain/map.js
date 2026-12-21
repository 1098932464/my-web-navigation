// 地图生命周期与交互：初始化 / 重试 / 重建、手势与朝向事件绑定、底图切换、地图选点、销毁。
import { store, toast } from '../store'
import { loadHWMapSdk, createMap } from '../services/hwmap'
import { Overlays } from '../services/overlays'
import { initWakeLock, releaseWake } from '../services/wakelock'
import { cancelSpeech } from '../services/speech'
import { FALLBACK_CENTER } from '../config'
import { ctx } from './context'
import { displayCoord, fromMapCoord, isHeadingUp, headingUpActive, mapTargetHeading, carScreenRot } from './coord'
import { refreshLocation, startWatch, stopWatch } from './location'
import { setDestination, originDisplay, selectRoute } from './planning'
import { stopSimulation } from './navigation'

let vectorFallbackBound = false
let vectorFallbackDone = false

export async function initMap(div) {
  if (div) ctx.mapDiv = div
  if (!ctx.mapDiv) return
  try {
    store.sdkState = 'loading'
    store.sdkError = ''
    await loadHWMapSdk()
    initWakeLock()
    // 部分环境矢量 worker importScripts 失败（'/null'）致瓦片空白：建图前挂监听，检测到即降级栅格
    if (!vectorFallbackBound) {
      vectorFallbackBound = true
      window.addEventListener('error', (e) => {
        const msg = String((e && e.message) || '')
        if (!vectorFallbackDone && store.settings.mapSource === 'vector' && /importScripts|\/null/.test(msg)) {
          vectorFallbackDone = true
          store.settings.mapSource = 'raster'
          rebuildMap()
          toast('矢量底图在当前环境不可用，已自动切换栅格', 'info', 4000)
        }
      })
    }
    if (!ctx.map) {
      ctx.map = createMap(ctx.mapDiv, store.location ? displayCoord(store.location) : FALLBACK_CENTER, store.settings.mapSource)
      ctx.overlays = new Overlays(ctx.map)
      bindMapEvents()
    }
    store.mapReady = true
    store.sdkState = 'ready'
    refreshLocation(true)
    startWatch()
  } catch (err) {
    store.sdkState = 'error'
    store.sdkError = err && err.message ? err.message : String(err)
  }
}

export function retryInit() {
  initMap(ctx.mapDiv)
}

function bindMapEvents() {
  const pauseFollow = () => {
    if (store.phase === 'navigating' && Date.now() > ctx.followProtectUntil) store.navi.follow = false
  }
  // 单纯按下只标记交互（暂停回中/回正），不立即暂停跟随；真实拖拽才暂停
  ctx.map.on('pointerdown', () => {
    ctx.userInteracting = true
  })
  ctx.map.on('pointerdrag', () => {
    ctx.userInteracting = true
    pauseFollow()
  })
  const endInteract = () => {
    ctx.userInteracting = false
    settleHeading()
  }
  ctx.map.on('pointerup', endInteract)
  ctx.map.on('pointercancel', endInteract)
  // 捏合缩放（用户交互中）暂停跟随；程序化 setZoom 不暂停
  if (typeof ctx.map.onZoomChanged === 'function') {
    ctx.map.onZoomChanged(() => {
      if (ctx.userInteracting) pauseFollow()
    })
  }
  // 朝北锁定：导航期间无论是否手势都立即回正（严格朝北）；非导航手势期间暂不回正、松手回正
  if (typeof ctx.map.onHeadingChanged === 'function') {
    ctx.map.onHeadingChanged(() => {
      const h = ctx.map.getHeading()
      if (headingUpActive()) {
        // 车头朝上：旋转由航向自动控制，手动旋转偏离目标立即拉回（等效禁用手动旋转）
        const target = ctx.mapHeading
        if (Math.abs(((h - target + 540) % 360) - 180) > 1) ctx.map.setHeading(target)
        return
      }
      // 仅非导航阶段锁北；导航期车头朝上由上面的切线目标控制，绝不拉回 0
      if (h !== 0 && (store.phase === 'navigating' || !ctx.userInteracting)) ctx.map.setHeading(0)
    })
  }
  ctx.map.on('singleclick', (e) => {
    if (store.phase !== 'plan') return
    try {
      const ll = window.HWMapJsSDK.HWMapUtils.epsgToLatLng(e.coordinate)
      if (ll && isFinite(ll.lat) && isFinite(ll.lng)) {
        setDestination(fromMapCoord(ll), '地图选点')
      }
    } catch {
      toast('地图选点失败', 'error')
    }
  })
}

function settleHeading() {
  if (!ctx.map) return
  ctx.map.setHeading(mapTargetHeading())
}

// sourceType 仅建图时生效，切换矢量/栅格需重建地图并恢复覆盖物
function rebuildMap() {
  if (!ctx.mapDiv || !window.HWMapJsSDK) return
  const center = ctx.map ? ctx.map.getCenter() : FALLBACK_CENTER
  const zoom = ctx.map ? ctx.map.getZoom() : 12
  if (ctx.overlays) ctx.overlays.clearAll()
  if (ctx.map && typeof ctx.map.destroy === 'function') ctx.map.destroy()
  ctx.map = createMap(ctx.mapDiv, center, store.settings.mapSource)
  ctx.map.setZoom(zoom)
  ctx.overlays = new Overlays(ctx.map)
  bindMapEvents()
  if (ctx.lastFix) {
    const p = ctx.lastFix.mapCoord ? { lat: ctx.lastFix.lat, lng: ctx.lastFix.lng } : displayCoord(ctx.lastFix)
    ctx.overlays.setLocation(p, store.phase === 'navigating', carScreenRot(store.navi.heading))
  }
  if (store.destination) ctx.overlays.setEndpoints(originDisplay(), displayCoord(store.destination))
  if (store.routes.length) {
    ctx.overlays.drawRoutes(store.routes, store.selectedRoute, selectRoute, { onlySelected: store.phase === 'navigating' })
  }
  // 重建地图会丢失 heading：导航期恢复车头朝上切线航向，非导航朝北
  if (isHeadingUp()) ctx.map.setHeading(mapTargetHeading())
}

export function setMapSource(v) {
  if (store.settings.mapSource === v) return
  store.settings.mapSource = v
  rebuildMap()
  toast(v === 'vector' ? '已切换矢量底图' : '已切换栅格底图')
}

// ---- 生命周期 ----
export function dispose() {
  stopSimulation()
  stopWatch()
  cancelSpeech()
  releaseWake()
  if (ctx.overlays) ctx.overlays.clearAll()
  if (ctx.map && typeof ctx.map.destroy === 'function') ctx.map.destroy()
  ctx.map = null
  ctx.overlays = null
}
