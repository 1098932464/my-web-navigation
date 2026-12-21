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

// 将 SDK 返回的 Route 规范化为导航用模型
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
    throw new Error('路线数据缺少坐标点')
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

// 转向动作 -> 中文播报文本
const ACTION_TEXT = {
  TURN_LEFT: '左转',
  TURN_RIGHT: '右转',
  TURN_SLIGHT_LEFT: '向左前方行驶',
  TURN_SLIGHT_RIGHT: '向右前方行驶',
  TURN_SHARP_LEFT: '向左后方行驶',
  TURN_SHARP_RIGHT: '向右后方行驶',
  UTURN_LEFT: '左转掉头',
  UTURN_RIGHT: '右转掉头',
  STRAIGHT: '直行',
  RAMP_LEFT: '靠左进入匝道',
  RAMP_RIGHT: '靠右进入匝道',
  MERGE: '并入主路',
  FORK_LEFT: '靠左行驶',
  FORK_RIGHT: '靠右行驶',
  ROUNDABOUT_LEFT: '从环岛左侧出口驶出',
  ROUNDABOUT_RIGHT: '从环岛右侧出口驶出',
  ARRIVE: '到达目的地'
}

export function actionText(action) {
  return ACTION_TEXT[action] || '继续行驶'
}

// 真实 SDK/REST 返回的 action 为小写连字符（turn-left / turn-slight-right / straight / end …），
// 亦兼容大写下划线（Map Kit）与小写下划线（Navi Kit）；统一归一化为内部大写键
export function normalizeAction(a) {
  if (!a) return 'STRAIGHT'
  const k = String(a).trim().replace(/-/g, '_').toUpperCase()
  if (k === 'END' || k === 'ARRIVE') return 'ARRIVE'
  if (k === 'WAYPOINT' || k === 'CONTINUE') return 'STRAIGHT'
  return ACTION_TEXT[k] ? k : 'STRAIGHT'
}

// instruction 可能为英文或空；无中文时用动作+路名生成中文兜底文案
export function chineseInstruction(raw, action, roadName) {
  // 仅当指令以中文开头且含中文时保留；英文开头（含中英混合）重新生成中文
  if (raw && /[一-鿿]/.test(raw) && !/^[A-Za-z]/.test(raw.trim())) return raw
  if (action === 'ARRIVE') return '到达目的地'
  const t = actionText(action)
  return roadName ? `${t} · ${roadName}` : t
}
