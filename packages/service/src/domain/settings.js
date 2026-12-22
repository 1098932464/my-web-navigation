import { t } from '../i18n.js'
// 设置开关：语音 / 滤波 / 滤波噪声 / 吸附 / 常亮 / 限速 / 震动 / 偏移阈值 / 坐标纠偏，
// 以及纠偏开关变化后重建覆盖物保证坐标系一致。
import { setWakeWant } from '../services/wakelock.js'
import { displayCoord, carScreenRot } from './coord.js'
import { originDisplay, selectRoute, fitOverview } from './planning.js'

/**
 * 开关语音播报（发 voice-change）。
 * @param {ServiceInstance} svc
 */
export function toggleVoice(svc, ) {
  svc.state.navi.voice = !svc.state.navi.voice
  svc.emit('voice-change', svc.state.navi.voice)
  svc.emit('notify', { key: svc.state.navi.voice ? 'svc.voiceOn' : 'svc.voiceOff' })
}

/**
 * 开关卡尔曼滤波。
 * @param {ServiceInstance} svc
 */
export function toggleFilter(svc, ) {
  svc.state.settings.filterOn = !svc.state.settings.filterOn
  svc.ctx.kalman.reset()
  svc.emit('notify', { key: svc.state.settings.filterOn ? 'svc.filterOn' : 'svc.filterOff' })
}

/**
 * 滤波过程噪声。
 * @param {ServiceInstance} svc
 * @param {number} v
 */
export function setKalmanSigma(svc, v) {
  svc.state.settings.kalmanSigma = v
  svc.ctx.kalman.sigma = v
}

/**
 * 开关导航吸附。
 * @param {ServiceInstance} svc
 */
export function toggleSnap(svc, ) {
  svc.state.settings.snapOn = !svc.state.settings.snapOn
  svc.emit('notify', { key: svc.state.settings.snapOn ? 'svc.snapOn' : 'svc.snapOff' })
}

/**
 * 开关屏幕常亮。
 * @param {ServiceInstance} svc
 */
export function toggleWakeLock(svc, ) {
  svc.state.wakeLock.on = !svc.state.wakeLock.on
  setWakeWant(svc, svc.state.wakeLock.on && svc.state.phase === 'navigating')
  svc.emit('notify', { key: svc.state.wakeLock.on ? 'svc.wakeOn' : 'svc.wakeOff' })
}

/**
 * 超速阈值 km/h。
 * @param {ServiceInstance} svc
 * @param {number} v
 */
export function setSpeedLimit(svc, v) {
  svc.state.settings.speedLimit = v
}

/**
 * 开关提醒震动。
 * @param {ServiceInstance} svc
 */
export function toggleVibrate(svc, ) {
  svc.state.settings.vibrate = !svc.state.settings.vibrate
  svc.emit('notify', { key: svc.state.settings.vibrate ? 'svc.vibrateOn' : 'svc.vibrateOff' })
}

/**
 * 偏移阈值米。
 * @param {ServiceInstance} svc
 * @param {number} v
 */
export function setOffRouteThreshold(svc, v) {
  svc.state.settings.offRouteThreshold = v
}

/**
 * 开关手动 GCJ-02 纠偏。
 * @param {ServiceInstance} svc
 */
export function toggleGcj02(svc, ) {
  svc.state.settings.gcj02 = !svc.state.settings.gcj02
  svc.emit('notify', { key: svc.state.settings.gcj02 ? 'svc.gcjOn' : 'svc.gcjOff' })
  refreshCoordOverlays(svc, )
}

/**
 * 开关按区域自动纠偏。
 * @param {ServiceInstance} svc
 */
export function toggleAutoCoord(svc, ) {
  svc.state.settings.autoCoord = !svc.state.settings.autoCoord
  svc.emit('notify', { key: svc.state.settings.autoCoord ? 'svc.autoCoordOn' : 'svc.autoCoordOff' })
  refreshCoordOverlays(svc, )
}

// 纠偏开关变化后，用同一套 displayCoord 重建所有覆盖物，保证坐标系一致
function refreshCoordOverlays(svc, ) {
  if (svc.ctx.overlays && svc.ctx.lastFix) {
    const p = svc.ctx.lastFix.mapCoord ? { lat: svc.ctx.lastFix.lat, lng: svc.ctx.lastFix.lng } : displayCoord(svc, svc.ctx.lastFix) 
  if (svc.ctx.overlays) svc.ctx.overlays.setLocation(p, svc.state.phase === 'navigating', carScreenRot(svc, svc.state.navi.heading))
  }
  if (svc.ctx.overlays && svc.state.destination) { 
  if (svc.ctx.overlays) svc.ctx.overlays.setEndpoints(originDisplay(svc, ), displayCoord(svc, svc.state.destination))
  }
  if (svc.state.routes.length && svc.state.phase === 'preview') { 
  if (svc.ctx.overlays) svc.ctx.overlays.drawRoutes(svc.state.routes, svc.state.selectedRoute, (i) => selectRoute(svc, i))
    fitOverview(svc, )
  }
}
