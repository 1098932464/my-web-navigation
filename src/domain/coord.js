// 坐标处理：内部统一 WGS-84，进出地图时按设置纠偏；并提供朝向模式判定。纯读取 store/config。
import { store } from '../store'
import { FALLBACK_CENTER } from '../config'
import * as geo from '../utils/geo'
import { ctx } from './context'

// 生效纠偏开关：自动模式按当前区域判断（国内 GCJ-02 / 海外 WGS-84），否则用手动设置
export function coordEnabled() {
  if (store.settings.autoCoord) {
    const ref = store.location || store.manualOrigin || store.destination || FALLBACK_CENTER
    return geo.isInChina(ref.lng, ref.lat)
  }
  return store.settings.gcj02
}
export function displayCoord(p) {
  if (!p) return null
  return coordEnabled() ? geo.wgs84ToGcj02(p) : { lat: p.lat, lng: p.lng }
}
export function fromMapCoord(p) {
  if (!p) return null
  return coordEnabled() ? geo.gcj02ToWgs84(p) : { lat: p.lat, lng: p.lng }
}

// 导航阶段固定车头朝上（主流导航）；规划/总览阶段朝北
export function isHeadingUp() {
  return store.phase === 'navigating'
}

// 车头朝上且浏览器确实支持旋转才生效；否则诚实降级朝北（车标指行进）
export function headingUpActive() {
  return store.phase === 'navigating' && ctx.rotateSupported
}
export function mapTargetHeading() {
  return headingUpActive() ? ctx.mapHeading : 0
}
export function carScreenRot(heading) {
  return headingUpActive() ? 0 : heading
}
