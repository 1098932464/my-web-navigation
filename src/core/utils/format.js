export function fmtDistance(m) {
  if (m == null || !isFinite(m)) return '--'
  if (m < 1000) return `${Math.round(m)}米`
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)}公里`
}

export function fmtDuration(s) {
  if (s == null || !isFinite(s)) return '--'
  s = Math.max(0, Math.round(s))
  if (s < 60) return `${s}秒`
  const m = Math.round(s / 60)
  if (m < 60) return `${m}分钟`
  const h = Math.floor(m / 60)
  return m % 60 ? `${h}小时${m % 60}分钟` : `${h}小时`
}

export function fmtEta(secondsFromNow) {
  const d = new Date(Date.now() + Math.max(0, secondsFromNow) * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fmtSpeed(mps) {
  if (mps == null || !isFinite(mps)) return ''
  return `${Math.round(mps * 3.6)} km/h`
}

export function fmtCoord(p) {
  if (!p) return ''
  return `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`
}
