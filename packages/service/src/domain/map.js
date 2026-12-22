import { t } from '../i18n.js'
// 地图生命周期与交互：初始化 / 重试 / 重建、手势与朝向事件绑定、底图切换、地图选点、销毁。
import { loadHWMapSdk, createMap } from '../services/hwmap.js'
import { Overlays } from '../services/overlays.js'
import { initWakeLock, releaseWake } from '../services/wakelock.js'
import { FALLBACK_CENTER } from '../config.js'
import { displayCoord, fromMapCoord, isHeadingUp, headingUpActive, mapTargetHeading, carScreenRot } from './coord.js'
import { refreshLocation, startWatch, stopWatch } from './location.js'
import { setDestination, originDisplay, selectRoute } from './planning.js'
import { stopSimulation } from './navigation.js'

let vectorFallbackBound = false
let vectorFallbackDone = false

/**
 * 加载 SDK 并建图/绑定手势/启动定位；失败置 sdkState=error。
 * @param {ServiceInstance} svc
 * @param {HTMLElement} div 容器
 * @returns {Promise<void>}
 */
export async function initMap(svc, div) {
  if (div) svc.ctx.mapDiv = div
  if (!svc.ctx.mapDiv) return
  try {
    svc.state.sdkState = 'loading'
    svc.state.sdkError = ''
    await loadHWMapSdk(svc.config)
    initWakeLock(svc, )
    // 部分环境矢量 worker importScripts 失败（'/null'）致瓦片空白：建图前挂监听，检测到即降级栅格
    if (!vectorFallbackBound) {
      vectorFallbackBound = true
      window.addEventListener('error', (e) => {
        const msg = String((e && e.message) || '')
        if (!vectorFallbackDone && svc.state.settings.mapSource === 'vector' && /importScripts|\/null/.test(msg)) {
          vectorFallbackDone = true
          svc.state.settings.mapSource = 'raster'
          rebuildMap(svc, )
          svc.emit('notify', { key: 'map.vectorFallback', type: 'info', duration: 4000 })
        }
      })
    }
    if (!svc.ctx.map) {
      svc.ctx.map = createMap(svc.ctx.mapDiv, svc.state.location ? displayCoord(svc, svc.state.location) : FALLBACK_CENTER, svc.state.settings.mapSource)
      svc.ctx.overlays = new Overlays(svc.ctx.map)
      bindMapEvents(svc, )
    }
    svc.state.mapReady = true
    svc.state.sdkState = 'ready'
    refreshLocation(svc, true)
    startWatch(svc, )
  } catch (err) {
    svc.state.sdkState = 'error'
    svc.state.sdkError = err && err.message ? err.message : String(err)
  }
}

/**
 * 重试初始化。
 * @param {ServiceInstance} svc
 */
export function retryInit(svc, ) {
  initMap(svc, svc.ctx.mapDiv)
}

function bindMapEvents(svc, ) {
  const pauseFollow = () => {
    if (svc.state.phase === 'navigating' && Date.now() > svc.ctx.followProtectUntil) svc.state.navi.follow = false
  }
  // 单纯按下只标记交互（暂停回中/回正），不立即暂停跟随；真实拖拽才暂停 
  if (svc.ctx.map) svc.ctx.map.on('pointerdown', () => {
    svc.ctx.userInteracting = true
  }) 
  if (svc.ctx.map) svc.ctx.map.on('pointerdrag', () => {
    svc.ctx.userInteracting = true
    pauseFollow()
  })
  const endInteract = () => {
    svc.ctx.userInteracting = false
    settleHeading(svc, )
  } 
  if (svc.ctx.map) svc.ctx.map.on('pointerup', endInteract) 
  if (svc.ctx.map) svc.ctx.map.on('pointercancel', endInteract)
  // 捏合缩放（用户交互中）暂停跟随；程序化 setZoom 不暂停
  if (typeof svc.ctx.map.onZoomChanged === 'function') { 
  if (svc.ctx.map) svc.ctx.map.onZoomChanged(() => {
      if (svc.ctx.userInteracting) pauseFollow()
    })
  }
  // 朝北锁定：导航期间无论是否手势都立即回正（严格朝北）；非导航手势期间暂不回正、松手回正
  if (typeof svc.ctx.map.onHeadingChanged === 'function') { 
  if (svc.ctx.map) svc.ctx.map.onHeadingChanged(() => {
      const h = svc.ctx.map.getHeading()
      if (headingUpActive(svc, )) {
        // 车头朝上：旋转由航向自动控制，手动旋转偏离目标立即拉回（等效禁用手动旋转）
        const target = svc.ctx.mapHeading
        if (Math.abs(((h - target + 540) % 360) - 180) > 1) svc.ctx.map.setHeading(target)
        return
      }
      // 仅非导航阶段锁北；导航期车头朝上由上面的切线目标控制，绝不拉回 0
      if (h !== 0 && (svc.state.phase === 'navigating' || !svc.ctx.userInteracting)) svc.ctx.map.setHeading(0)
    })
  } 
  if (svc.ctx.map) svc.ctx.map.on('singleclick', (e) => {
    if (svc.state.phase !== 'plan') return
    try {
      const ll = window.HWMapJsSDK.HWMapUtils.epsgToLatLng(e.coordinate)
      if (ll && isFinite(ll.lat) && isFinite(ll.lng)) {
        setDestination(svc, fromMapCoord(svc, ll), t('map.pickName'))
      }
    } catch {
      svc.emit('notify', { key: 'map.pickFail', type: 'error' })
    }
  })
}

function settleHeading(svc, ) {
  if (!svc.ctx.map) return 
  if (svc.ctx.map) svc.ctx.map.setHeading(mapTargetHeading(svc, ))
}

// sourceType 仅建图时生效，切换矢量/栅格需重建地图并恢复覆盖物
function rebuildMap(svc, ) {
  if (!svc.ctx.mapDiv || !window.HWMapJsSDK) return
  const center = svc.ctx.map ? svc.ctx.map.getCenter() : FALLBACK_CENTER
  const zoom = svc.ctx.map ? svc.ctx.map.getZoom() : 12
  if (svc.ctx.overlays) svc.ctx.overlays.clearAll()
  if (svc.ctx.map && typeof svc.ctx.map.destroy === 'function') svc.ctx.map.destroy()
  svc.ctx.map = createMap(svc.ctx.mapDiv, center, svc.state.settings.mapSource) 
  if (svc.ctx.map) svc.ctx.map.setZoom(zoom)
  svc.ctx.overlays = new Overlays(svc.ctx.map)
  bindMapEvents(svc, )
  if (svc.ctx.lastFix) {
    const p = svc.ctx.lastFix.mapCoord ? { lat: svc.ctx.lastFix.lat, lng: svc.ctx.lastFix.lng } : displayCoord(svc, svc.ctx.lastFix) 
  if (svc.ctx.overlays) svc.ctx.overlays.setLocation(p, svc.state.phase === 'navigating', carScreenRot(svc, svc.state.navi.heading))
  }
  if (svc.state.destination) svc.ctx.overlays.setEndpoints(originDisplay(svc, ), displayCoord(svc, svc.state.destination))
  if (svc.state.routes.length) { 
  if (svc.ctx.overlays) svc.ctx.overlays.drawRoutes(svc.state.routes, svc.state.selectedRoute, (i) => selectRoute(svc, i), { onlySelected: svc.state.phase === 'navigating' })
  }
  // 重建地图会丢失 heading：导航期恢复车头朝上切线航向，非导航朝北
  if (isHeadingUp(svc, )) svc.ctx.map.setHeading(mapTargetHeading(svc, ))
}

/**
 * 切换矢量/栅格（重建地图并恢复覆盖物）。
 * @param {ServiceInstance} svc
 * @param {string} v vector|raster
 */
export function setMapSource(svc, v) {
  if (svc.state.settings.mapSource === v) return
  svc.state.settings.mapSource = v
  rebuildMap(svc, )
  svc.emit('notify', { key: v === 'vector' ? 'map.switchVector' : 'map.switchRaster' })
}

// ---- 生命周期 ----
/**
 * 释放 watch/模拟/语音/常亮/覆盖物/地图实例。
 * @param {ServiceInstance} svc
 */
export function dispose(svc, ) {
  stopSimulation(svc, )
  stopWatch(svc, )
  svc.emit('cancel-announce')
  releaseWake(svc, )
  if (svc.ctx.overlays) svc.ctx.overlays.clearAll()
  if (svc.ctx.map && typeof svc.ctx.map.destroy === 'function') svc.ctx.map.destroy()
  svc.ctx.map = null
  svc.ctx.overlays = null
}
