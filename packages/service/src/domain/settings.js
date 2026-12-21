import { t } from '../i18n.js'
// 设置开关：语音 / 滤波 / 滤波噪声 / 吸附 / 常亮 / 限速 / 震动 / 偏移阈值 / 坐标纠偏，
// 以及纠偏开关变化后重建覆盖物保证坐标系一致。
import { setWakeWant } from '../services/wakelock'
import { displayCoord, carScreenRot } from './coord'
import { originDisplay, selectRoute, fitOverview } from './planning'

export function toggleVoice(svc, ) {
  svc.state.navi.voice = !svc.state.navi.voice
  svc.emit('voice-change', svc.state.navi.voice)
  svc.emit('notify', { key: svc.state.navi.voice ? 'svc.voiceOn' : 'svc.voiceOff' })
}

export function toggleFilter(svc, ) {
  svc.state.settings.filterOn = !svc.state.settings.filterOn
  svc.ctx.kalman.reset()
  svc.emit('notify', { key: svc.state.settings.filterOn ? 'svc.filterOn' : 'svc.filterOff' })
}

export function setKalmanSigma(svc, v) {
  svc.state.settings.kalmanSigma = v
  svc.ctx.kalman.sigma = v
}

export function toggleSnap(svc, ) {
  svc.state.settings.snapOn = !svc.state.settings.snapOn
  svc.emit('notify', { key: svc.state.settings.snapOn ? 'svc.snapOn' : 'svc.snapOff' })
}

export function toggleWakeLock(svc, ) {
  svc.state.wakeLock.on = !svc.state.wakeLock.on
  setWakeWant(svc, svc.state.wakeLock.on && svc.state.phase === 'navigating')
  svc.emit('notify', { key: svc.state.wakeLock.on ? 'svc.wakeOn' : 'svc.wakeOff' })
}

export function setSpeedLimit(svc, v) {
  svc.state.settings.speedLimit = v
}

export function toggleVibrate(svc, ) {
  svc.state.settings.vibrate = !svc.state.settings.vibrate
  svc.emit('notify', { key: svc.state.settings.vibrate ? 'svc.vibrateOn' : 'svc.vibrateOff' })
}

export function setOffRouteThreshold(svc, v) {
  svc.state.settings.offRouteThreshold = v
}

export function toggleGcj02(svc, ) {
  svc.state.settings.gcj02 = !svc.state.settings.gcj02
  svc.emit('notify', { key: svc.state.settings.gcj02 ? 'svc.gcjOn' : 'svc.gcjOff' })
  refreshCoordOverlays(svc, )
}

export function toggleAutoCoord(svc, ) {
  svc.state.settings.autoCoord = !svc.state.settings.autoCoord
  svc.emit('notify', { key: svc.state.settings.autoCoord ? 'svc.autoCoordOn' : 'svc.autoCoordOff' })
  refreshCoordOverlays(svc, )
}

// 纠偏开关变化后，用同一套 displayCoord 重建所有覆盖物，保证坐标系一致
function refreshCoordOverlays(svc, ) {
  if (svc.ctx.overlays && svc.ctx.lastFix) {
    const p = svc.ctx.lastFix.mapCoord ? { lat: svc.ctx.lastFix.lat, lng: svc.ctx.lastFix.lng } : displayCoord(svc, svc.ctx.lastFix)
    svc.ctx.overlays.setLocation(p, svc.state.phase === 'navigating', carScreenRot(svc, svc.state.navi.heading))
  }
  if (svc.ctx.overlays && svc.state.destination) {
    svc.ctx.overlays.setEndpoints(originDisplay(svc, ), displayCoord(svc, svc.state.destination))
  }
  if (svc.state.routes.length && svc.state.phase === 'preview') {
    svc.ctx.overlays.drawRoutes(svc.state.routes, svc.state.selectedRoute, (i) => selectRoute(svc, i))
    fitOverview(svc, )
  }
}
