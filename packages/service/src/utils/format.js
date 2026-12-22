// 格式化随 locale（Intl 数字/时间 + 语言包单位）
import { t, getLocale } from '../i18n.js'

const nf = () => new Intl.NumberFormat(getLocale())

/**
 * 距离格式化（Intl+locale 单位）。
 * @param {number} m 米
 * @returns {string}
 */
export function fmtDistance(m) {
  if (m == null || !isFinite(m)) return '--'
  if (m < 1000) return t('fmt.m', { n: nf().format(Math.round(m)) })
  return t('fmt.km', { n: nf().format(+(m / 1000).toFixed(m < 10000 ? 1 : 0)) })
}

/**
 * 时长格式化。
 * @param {number} s 秒
 * @returns {string}
 */
export function fmtDuration(s) {
  if (s == null || !isFinite(s)) return '--'
  s = Math.max(0, Math.round(s))
  if (s < 60) return t('fmt.s', { n: nf().format(s) })
  const m = Math.round(s / 60)
  if (m < 60) return t('fmt.min', { n: nf().format(m) })
  const h = Math.floor(m / 60)
  return m % 60 ? t('fmt.hm', { h: nf().format(h), m: nf().format(m % 60) }) : t('fmt.h', { n: nf().format(h) })
}

/**
 * ETA 时刻（Intl 随 locale）。
 * @param {number} secondsFromNow
 * @returns {string}
 */
export function fmtEta(secondsFromNow) {
  const d = new Date(Date.now() + Math.max(0, secondsFromNow) * 1000)
  return new Intl.DateTimeFormat(getLocale(), { hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
}

/**
 * 速度 km/h。
 * @param {number} mps 米/秒
 * @returns {string}
 */
export function fmtSpeed(mps) {
  if (mps == null || !isFinite(mps)) return ''
  return `${nf().format(Math.round(mps * 3.6))} km/h`
}

/**
 * 坐标字符串。
 * @param {LatLng} p
 * @returns {string}
 */
export function fmtCoord(p) {
  if (!p) return ''
  return `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`
}
