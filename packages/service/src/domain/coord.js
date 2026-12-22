// 坐标处理：内部统一 WGS-84，进出地图时按设置纠偏；并提供朝向模式判定。纯读取 store/config。
import { FALLBACK_CENTER } from '../config.js'
import * as geo from '../utils/geo.js'

// 生效纠偏开关：自动模式按当前区域判断（国内 GCJ-02 / 海外 WGS-84），否则用手动设置
/**
 * 是否启用 GCJ-02 纠偏（autoCoord 按区域 / 手动 gcj02）。
 * @param {ServiceInstance} svc
 * @returns {boolean}
 */
export function coordEnabled(svc, ) {
  if (svc.state.settings.autoCoord) {
    const ref = svc.state.location || svc.state.manualOrigin || svc.state.destination || FALLBACK_CENTER
    return geo.isInChina(ref.lng, ref.lat)
  }
  return svc.state.settings.gcj02
}
/**
 * WGS-84 → 地图坐标（按纠偏策略）。输入输出均 {lat,lng}。
 * @param {ServiceInstance} svc
 * @param {LatLng} p WGS-84
 * @returns {LatLng} 地图坐标
 */
export function displayCoord(svc, p) {
  if (!p) return null
  return coordEnabled(svc, ) ? geo.wgs84ToGcj02(p) : { lat: p.lat, lng: p.lng }
}
/**
 * 地图坐标 → WGS-84。
 * @param {ServiceInstance} svc
 * @param {LatLng} p 地图坐标
 * @returns {LatLng} WGS-84
 */
export function fromMapCoord(svc, p) {
  if (!p) return null
  return coordEnabled(svc, ) ? geo.gcj02ToWgs84(p) : { lat: p.lat, lng: p.lng }
}

// 导航阶段固定车头朝上（主流导航）；规划/总览阶段朝北
/**
 * 导航阶段是否车头朝上。
 * @param {ServiceInstance} svc
 * @returns {boolean}
 */
export function isHeadingUp(svc, ) {
  return svc.state.phase === 'navigating'
}

// 车头朝上且浏览器确实支持旋转才生效；否则诚实降级朝北（车标指行进）
/**
 * 车头朝上且浏览器支持旋转才生效。
 * @param {ServiceInstance} svc
 * @returns {boolean}
 */
export function headingUpActive(svc, ) {
  return svc.state.phase === 'navigating' && svc.ctx.rotateSupported
}
/**
 * 地图旋转目标（车头朝上=ctx.mapHeading，否则 0）。
 * @param {ServiceInstance} svc
 * @returns {number} 度
 */
export function mapTargetHeading(svc, ) {
  return headingUpActive(svc, ) ? svc.ctx.mapHeading : 0
}
/**
 * 车标屏幕旋转（车头朝上=0，朝北=航向）。
 * @param {ServiceInstance} svc
 * @param {number} heading
 * @returns {number} 度
 */
export function carScreenRot(svc, heading) {
  return headingUpActive(svc, ) ? 0 : heading
}
