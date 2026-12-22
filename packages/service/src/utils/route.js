import { haversine } from './geo.js'
import { fmtDistance, fmtDuration } from './format.js'

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0)
const samePt = (a, b) => a && b && Math.abs(a.lat - b.lat) < 1e-9 && Math.abs(a.lng - b.lng) < 1e-9

function normalizePoints(raw) {
  if (!raw) return []
  const arr = Array.isArray(raw) ? raw : Array.isArray(raw.points) ? raw.points : []
  return arr
    .filter((p) => p && isFinite(p.lat) && isFinite(p.lng))
    .map((p) => ({ lat: +p.lat, lng: +p.lng }))
}

import { t, getLocale } from '../i18n.js'
import { PetalNavError, ERROR_CODES } from '../infra.js'

// 将 SDK 返回的 Route 规范化为导航用模型
/**
 * SDK Route 规范化为导航模型。
 * @param {Object} raw SDK route
 * @param {number} [index=0]
 * @returns {Object} {points,cum,steps,totalDistance,totalDuration,...}
 * @throws {PetalNavError} NO_ROUTE_DATA 缺坐标
 */
export function buildRoute(raw, index = 0) {
  const points = []
  const steps = []
  let pathDistance = 0
  let pathDuration = 0

  for (const path of raw.paths || []) {
    pathDistance += num(path.distance)
    pathDuration += num(path.duration)
    for (const st of path.steps || []) {
      let pts = normalizePoints(st.polyline)
      if (pts.length === 0) {
        pts = normalizePoints([st.startLocation, st.endLocation])
      }
      if (pts.length === 0) continue
      const startIndex = points.length
      for (let i = 0; i < pts.length; i++) {
        if (i === 0 && samePt(points[points.length - 1], pts[0])) continue
        points.push(pts[i])
      }
      const endIndex = points.length - 1
      if (endIndex <= startIndex && points.length > 1) {
        // 退化步骤（只有一个点）：并入上一段
        steps[steps.length - 1] && (steps[steps.length - 1].endIndex = endIndex)
        continue
      }
      let distance = num(st.distance)
      if (!distance) {
        for (let i = startIndex; i < endIndex; i++) distance += haversine(points[i], points[i + 1])
      }
      steps.push({
        instruction: chineseInstruction(st.instruction, normalizeAction(st.action), st.roadName),
        action: normalizeAction(st.action),
        roadName: st.roadName || '',
        distance,
        duration: num(st.duration),
        startIndex,
        endIndex,
        trafficStatus: st.trafficStatus ?? st.status ?? null
      })
    }
  }

  // 兜底：没有 steps 时使用 overviewPolyline
  if (points.length < 2) {
    const ov = normalizePoints(raw.overviewPolyline)
    if (ov.length >= 2) points.push(...ov)
  }
  if (points.length < 2) {
    throw new PetalNavError(ERROR_CODES.NO_ROUTE_DATA, 'plan.noCoords')
  }

  const cum = [0]
  for (let i = 1; i < points.length; i++) {
    cum[i] = cum[i - 1] + haversine(points[i - 1], points[i])
  }
  const totalDistance = num(raw.distance) || pathDistance || cum[cum.length - 1]
  const totalDuration = num(raw.duration) || pathDuration || steps.reduce((s, x) => s + x.duration, 0)

  // 视野范围
  let bounds = null
  if (raw.bounds && raw.bounds.southwest && raw.bounds.northeast) {
    bounds = { sw: raw.bounds.southwest, ne: raw.bounds.northeast }
  } else {
    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180
    for (const p of points) {
      minLat = Math.min(minLat, p.lat)
      maxLat = Math.max(maxLat, p.lat)
      minLng = Math.min(minLng, p.lng)
      maxLng = Math.max(maxLng, p.lng)
    }
    bounds = { sw: { lat: minLat, lng: minLng }, ne: { lat: maxLat, lng: maxLng } }
  }

  return {
    index,
    raw,
    points,
    cum,
    steps,
    totalDistance,
    totalDuration,
    distanceText: raw.distanceText || fmtDistance(totalDistance),
    durationText: raw.durationText || fmtDuration(totalDuration),
    bounds,
    trafficLightNum: raw.trafficLightNum ?? null,
    hasTolls: !!raw.hasTolls,
    hasFerry: !!raw.hasFerry
  }
}

// 转向动作键集（文案走 i18n act.*）
const ACTIONS = [
  'TURN_LEFT', 'TURN_RIGHT', 'TURN_SLIGHT_LEFT', 'TURN_SLIGHT_RIGHT',
  'TURN_SHARP_LEFT', 'TURN_SHARP_RIGHT', 'UTURN_LEFT', 'UTURN_RIGHT',
  'STRAIGHT', 'RAMP_LEFT', 'RAMP_RIGHT', 'MERGE', 'FORK_LEFT', 'FORK_RIGHT',
  'ROUNDABOUT_LEFT', 'ROUNDABOUT_RIGHT', 'ARRIVE'
]

/**
 * 转向动作 i18n 文案。
 * @param {string} action
 * @returns {string}
 */
export function actionText(action) {
  const s = t('act.' + action)
  return s === 'act.' + action ? t('act.default') : s
}

// 真实 SDK/REST 返回的 action 为小写连字符（turn-left / turn-slight-right / straight / end …），
// 亦兼容大写下划线（Map Kit）与小写下划线（Navi Kit）；统一归一化为内部大写键
/**
 * 归一化 SDK action 为内部大写键。
 * @param {string} a
 * @returns {string}
 */
export function normalizeAction(a) {
  if (!a) return 'STRAIGHT'
  const k = String(a).trim().replace(/-/g, '_').toUpperCase()
  if (k === 'END' || k === 'ARRIVE') return 'ARRIVE'
  if (k === 'WAYPOINT' || k === 'CONTINUE') return 'STRAIGHT'
  return ACTIONS.includes(k) ? k : 'STRAIGHT'
}

// instruction 随 locale：中文环境保留中文指令，英文环境保留英文指令；否则用动作+路名兜底
/**
 * instruction 随 locale 兜底（动作+路名）。
 * @param {string} raw
 * @param {string} action
 * @param {string} roadName
 * @returns {string}
 */
export function chineseInstruction(raw, action, roadName) {
  const isZh = /^zh/i.test(getLocale())
  if (raw) {
    if (isZh && /[一-鿿]/.test(raw) && !/^[A-Za-z]/.test(raw.trim())) return raw
    if (!isZh && /^[A-Za-z]/.test(raw.trim())) return raw
  }
  if (action === 'ARRIVE') return t('act.ARRIVE')
  const act = actionText(action)
  return roadName ? `${act} · ${roadName}` : act
}
