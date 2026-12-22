// 实例作用域运行时上下文工厂（service 无全局状态）：createService 每实例一份。
import { CVKalman } from '../utils/kalman.js'

/**
 * 创建实例作用域运行时上下文（地图/定位/导航/信号/模拟/常亮/竞态）。
 * @returns {Object} ctx
 */
export function createCtx() {
  return {
    map: null,
    overlays: null,
    mapDiv: null,
    watchId: null,
    lastFix: null,
    prevRaw: null,
    centeredOnLocation: false,
    kalman: new CVKalman(),
    mapHeading: 0,
    lastMapHeadingTs: 0,
    navSegIndex: null,
    rotateSupported: true,
    rotateChecked: false,
    offRouteCount: 0,
    lastRerouteAt: 0,
    announced: new Set(),
    approachAnnounced: new Set(),
    speedBad: 0,
    speedGood: 0,
    lastPassedAt: 0,
    userInteracting: false,
    followProtectUntil: 0,
    signalTimer: null,
    lastRealFixAt: 0,
    sigBad: 0,
    sigGood: 0,
    simTimer: null,
    simProgress: 0,

    // 常亮 / 请求竞态 / 离线
    wakeSentinel: null,
    wakeWant: false,
    wakeListening: false,
    planSeq: 0,
    searchSeq: 0,
    offline: false
  }
}
