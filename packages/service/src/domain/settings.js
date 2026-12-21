// 设置开关：语音 / 滤波 / 滤波噪声 / 吸附 / 常亮 / 限速 / 震动 / 偏移阈值 / 坐标纠偏，
// 以及纠偏开关变化后重建覆盖物保证坐标系一致。
import { store, toast } from '../store'
import { setVoiceEnabled } from '../services/speech'
import { setWakeWant } from '../services/wakelock'
import { ctx } from './context'
import { displayCoord, carScreenRot } from './coord'
import { originDisplay, selectRoute, fitOverview } from './planning'

export function toggleVoice() {
  store.navi.voice = !store.navi.voice
  setVoiceEnabled(store.navi.voice)
  toast(store.navi.voice ? '语音播报已开启' : '语音播报已关闭')
}

export function toggleFilter() {
  store.settings.filterOn = !store.settings.filterOn
  ctx.kalman.reset()
  toast(store.settings.filterOn ? '卡尔曼滤波已开启' : '卡尔曼滤波已关闭')
}

export function setKalmanSigma(v) {
  store.settings.kalmanSigma = v
  ctx.kalman.sigma = v
}

export function toggleSnap() {
  store.settings.snapOn = !store.settings.snapOn
  toast(store.settings.snapOn ? '导航路线吸附已开启' : '导航路线吸附已关闭')
}

export function toggleWakeLock() {
  store.wakeLock.on = !store.wakeLock.on
  setWakeWant(store.wakeLock.on && store.phase === 'navigating')
  toast(store.wakeLock.on ? '导航屏幕常亮已开启' : '导航屏幕常亮已关闭')
}

export function setSpeedLimit(v) {
  store.settings.speedLimit = v
}

export function toggleVibrate() {
  store.settings.vibrate = !store.settings.vibrate
  toast(store.settings.vibrate ? '提醒震动已开启' : '提醒震动已关闭')
}

export function setOffRouteThreshold(v) {
  store.settings.offRouteThreshold = v
}

export function toggleGcj02() {
  store.settings.gcj02 = !store.settings.gcj02
  toast(store.settings.gcj02 ? '已开启 GCJ-02 坐标纠偏' : '已关闭坐标纠偏')
  refreshCoordOverlays()
}

export function toggleAutoCoord() {
  store.settings.autoCoord = !store.settings.autoCoord
  toast(store.settings.autoCoord ? '已开启按区域自动纠偏' : '已关闭自动纠偏，使用手动设置')
  refreshCoordOverlays()
}

// 纠偏开关变化后，用同一套 displayCoord 重建所有覆盖物，保证坐标系一致
function refreshCoordOverlays() {
  if (ctx.overlays && ctx.lastFix) {
    const p = ctx.lastFix.mapCoord ? { lat: ctx.lastFix.lat, lng: ctx.lastFix.lng } : displayCoord(ctx.lastFix)
    ctx.overlays.setLocation(p, store.phase === 'navigating', carScreenRot(store.navi.heading))
  }
  if (ctx.overlays && store.destination) {
    ctx.overlays.setEndpoints(originDisplay(), displayCoord(store.destination))
  }
  if (store.routes.length && store.phase === 'preview') {
    ctx.overlays.drawRoutes(store.routes, store.selectedRoute, selectRoute)
    fitOverview()
  }
}
