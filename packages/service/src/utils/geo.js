// 地理计算工具：距离、方位、折线投影、坐标纠偏
const R = 6371008.8 // 地球平均半径（米）
const PI = Math.PI

export const toRad = (d) => (d * PI) / 180
export const toDeg = (r) => (r * 180) / PI

// 两点球面距离（米）
/**
 * 球面距离米。
 * @param {LatLng} a
 * @param {LatLng} b
 * @returns {number}
 */
export function haversine(a, b) {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)))
}

// a -> b 的方位角（0-360，正北为 0）
/**
 * 方位角 0-360 正北为 0。
 * @param {LatLng} a
 * @param {LatLng} b
 * @returns {number}
 */
export function bearing(a, b) {
  const φ1 = toRad(a.lat)
  const φ2 = toRad(b.lat)
  const Δλ = toRad(b.lng - a.lng)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

// 以参考纬度做等距圆柱投影，转局部米制坐标（短距离足够精确）
function toLocalMeters(p, refLat) {
  const k = Math.cos(toRad(refLat))
  return { x: toRad(p.lng) * R * k, y: toRad(p.lat) * R }
}

// 点到线段的投影（输入为米制坐标），返回 { t, dist }
function projectSegment(p, a, b) {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const len2 = abx * abx + aby * aby
  let t = 0
  if (len2 > 0) {
    t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2
    t = Math.max(0, Math.min(1, t))
  }
  const px = a.x + abx * t
  const py = a.y + aby * t
  return { t, dist: Math.hypot(p.x - px, p.y - py) }
}

// 在路线折线上找最近点：返回 { dist, index, t, progress }
// points: Array<LatLng>，cum: 累计距离数组。
// hint: 上一次匹配段索引；给定时优先局部窗口扫描（防平行辅路/自交路线吸错段），
// 局部结果过远(>150m)才回退全局扫描。
/**
 * 折线最近点（hint 局部窗口防吸错段）。
 * @param {LatLng} pos
 * @param {LatLng[]} points
 * @param {number[]} cum
 * @param {number} [hint]
 * @param {number} [windowSeg=60]
 * @returns {{dist,index,t,progress}}
 */
export function nearestOnRoute(pos, points, cum, hint = null, windowSeg = 60) {
  if (!points || points.length < 2) return { dist: Infinity, index: 0, t: 0, progress: 0 }
  const p = toLocalMeters(pos, pos.lat)
  const locals = points.map((pt) => toLocalMeters(pt, pos.lat))
  const scan = (lo, hi) => {
    let best = { dist: Infinity, index: lo, t: 0, progress: cum[lo] }
    for (let i = lo; i < hi; i++) {
      const { t, dist } = projectSegment(p, locals[i], locals[i + 1])
      if (dist < best.dist) {
        best = { dist, index: i, t, progress: cum[i] + t * (cum[i + 1] - cum[i]) }
      }
    }
    return best
  }
  const end = locals.length - 1
  if (hint != null && hint >= 0) {
    const local = scan(Math.max(0, hint - windowSeg), Math.min(end, hint + windowSeg + 1))
    return local.dist > 150 ? scan(0, end) : local
  }
  return scan(0, end)
}

// 按累计里程取路线上的插值点
/**
 * 按累计距离取折线点。
 * @param {LatLng[]} points
 * @param {number[]} cum
 * @param {number} s
 * @returns {LatLng}
 */
export function pointAtProgress(points, cum, s) {
  const total = cum[cum.length - 1]
  if (s <= 0) return { ...points[0] }
  if (s >= total) return { ...points[points.length - 1] }
  let lo = 0
  let hi = cum.length - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (cum[mid] <= s) lo = mid
    else hi = mid
  }
  const segLen = cum[hi] - cum[lo]
  const t = segLen > 0 ? (s - cum[lo]) / segLen : 0
  return {
    lat: points[lo].lat + (points[hi].lat - points[lo].lat) * t,
    lng: points[lo].lng + (points[hi].lng - points[lo].lng) * t
  }
}

// 从 p 沿方位角 brg 前进 dist 米后的坐标
/**
 * 沿方位偏移 dist 米。
 * @param {LatLng} p
 * @param {number} brg
 * @param {number} dist
 * @returns {LatLng}
 */
export function offsetPoint(p, brg, dist) {
  const δ = dist / R
  const θ = toRad(brg)
  const φ1 = toRad(p.lat)
  const λ1 = toRad(p.lng)
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ))
  const λ2 =
    λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2))
  return { lat: toDeg(φ2), lng: ((toDeg(λ2) + 540) % 360) - 180 }
}

// 路线在里程 s 处的切线方向（所在段方位），用于导航吸附航向主来源
/**
 * 进度处切线方位。
 * @param {LatLng[]} points
 * @param {number[]} cum
 * @param {number} s
 * @returns {number|null}
 */
export function tangentAtProgress(points, cum, s) {
  if (!points || points.length < 2) return null
  const total = cum[cum.length - 1]
  const ss = Math.max(0, Math.min(total, s))
  let lo = 0
  let hi = cum.length - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (cum[mid] <= ss) lo = mid
    else hi = mid
  }
  return bearing(points[lo], points[hi])
}

// 顶点窗口内对转入/转出切线按 progress 插值，避免路口地图旋转跳变
/**
 * 顶点窗口插值切线（过弯平滑）。
 * @param {LatLng[]} points
 * @param {number[]} cum
 * @param {number} s
 * @param {number} [win=12]
 * @returns {number|null}
 */
export function tangentSmooth(points, cum, s, win = 12) {
  if (!points || points.length < 2) return null
  const total = cum[cum.length - 1]
  const ss = Math.max(0, Math.min(total, s))
  let i = 0
  let hi = cum.length - 1
  while (i < hi - 1) {
    const mid = (i + hi) >> 1
    if (cum[mid] <= ss) i = mid
    else hi = mid
  }
  const tCur = bearing(points[i], points[i + 1])
  const vAhead = cum[i + 1]
  if (i + 1 <= points.length - 2 && vAhead - ss <= win) {
    const tNext = bearing(points[i + 1], points[i + 2])
    return lerpAngle(tCur, tNext, 0.5 * (1 - (vAhead - ss) / win))
  }
  const vBehind = cum[i]
  if (i >= 1 && ss - vBehind <= win) {
    const tPrev = bearing(points[i - 1], points[i])
    return lerpAngle(tPrev, tCur, 0.5 * (1 + (ss - vBehind) / win))
  }
  return tCur
}

// 局部平面米制坐标（等距圆柱近似，相对参考点），用于卡尔曼滤波
/**
 * 等距圆柱投影局部米制。
 * @param {LatLng} p
 * @param {LatLng} ref
 * @returns {{x,y}}
 */
export function toLocalXY(p, ref) {
  const k = Math.cos(toRad(ref.lat))
  return { x: toRad(p.lng - ref.lng) * R * k, y: toRad(p.lat - ref.lat) * R }
}

/**
 * 局部米制反投影。
 * @param {number} x
 * @param {number} y
 * @param {LatLng} ref
 * @returns {LatLng}
 */
export function fromLocalXY(x, y, ref) {
  const k = Math.cos(toRad(ref.lat))
  return { lat: ref.lat + toDeg(y / R), lng: ref.lng + toDeg(x / (R * k)) }
}

// 角度插值（走最短弧）
/**
 * 角度插值（跨 0/360 最短路径）。
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function lerpAngle(a, b, t) {
  const d = ((b - a + 540) % 360) - 180
  return (a + d * t + 360) % 360
}

// ---- WGS-84 <-> GCJ-02 纠偏 ----
const A = 6378245.0
const EE = 0.00669342162296594323

function outOfChina(lng, lat) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271
}

/**
 * 是否国内（GCJ-02 判定）。
 * @param {number} lng
 * @param {number} lat
 * @returns {boolean}
 */
export function isInChina(lng, lat) {
  return !outOfChina(lng, lat)
}

function transformLat(x, y) {
  let ret = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
  ret += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3
  ret += ((20 * Math.sin(y * PI) + 40 * Math.sin((y / 3) * PI)) * 2) / 3
  ret += ((160 * Math.sin((y / 12) * PI) + 320 * Math.sin((y * PI) / 30)) * 2) / 3
  return ret
}

function transformLng(x, y) {
  let ret = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
  ret += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3
  ret += ((20 * Math.sin(x * PI) + 40 * Math.sin((x / 3) * PI)) * 2) / 3
  ret += ((150 * Math.sin((x / 12) * PI) + 300 * Math.sin((x / 30) * PI)) * 2) / 3
  return ret
}

/**
 * WGS-84→GCJ-02。
 * @param {LatLng} p
 * @returns {LatLng}
 */
export function wgs84ToGcj02(p) {
  if (outOfChina(p.lng, p.lat)) return { lat: p.lat, lng: p.lng }
  let dLat = transformLat(p.lng - 105, p.lat - 35)
  let dLng = transformLng(p.lng - 105, p.lat - 35)
  const radLat = toRad(p.lat)
  let magic = Math.sin(radLat)
  magic = 1 - EE * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI)
  dLng = (dLng * 180) / ((A / sqrtMagic) * Math.cos(radLat) * PI)
  return { lat: p.lat + dLat, lng: p.lng + dLng }
}

/**
 * GCJ-02→WGS-84。
 * @param {LatLng} p
 * @returns {LatLng}
 */
export function gcj02ToWgs84(p) {
  if (outOfChina(p.lng, p.lat)) return { lat: p.lat, lng: p.lng }
  const g = wgs84ToGcj02(p)
  return { lat: p.lat * 2 - g.lat, lng: p.lng * 2 - g.lng }
}
