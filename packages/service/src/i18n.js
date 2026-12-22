// i18n 核心（纯 JS、零框架）：t(key,params)/setLocale/getLocale/addLocale/onLocale。
// 缺失 key 回退 zh-CN；使用方可 addLocale 注册/合并自定义语言包。
import zhCN from './locales/zh-CN.js'
import enUS from './locales/en-US.js'

const packs = { 'zh-CN': zhCN, 'en-US': enUS }
let current = 'zh-CN'
const listeners = new Set()

/**
 * 切换 locale（UI/TTS/Intl 随之）。
 * @param {string} locale 已注册语言码
 * @returns {boolean} 是否切换成功
 */
export function setLocale(locale) {
  if (!packs[locale]) return false
  current = locale
  for (const fn of [...listeners]) fn(locale)
  return true
}
/**
 * 当前 locale。
 * @returns {string}
 */
export function getLocale() {
  return current
}
/**
 * 注册/合并自定义语言包（缺失 key 回退 zh-CN）。
 * @param {string} locale
 * @param {Object<string,string>} pack key→文案
 */
export function addLocale(locale, pack) {
  packs[locale] = { ...(packs[locale] || {}), ...pack }
}
/**
 * 订阅 locale 变更。
 * @param {Function} fn (locale)=>void
 * @returns {Function} 取消订阅
 */
export function onLocale(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
/**
 * 翻译 key；缺失回退 zh-CN；{param} 插值。
 * @param {string} key
 * @param {Object} [params]
 * @returns {string}
 */
export function t(key, params) {
  const pack = packs[current] || {}
  let s = pack[key] != null ? pack[key] : (packs['zh-CN'][key] != null ? packs['zh-CN'][key] : key)
  if (params) s = String(s).replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? params[k] : m))
  return s
}
/**
 * 已注册语言码列表。
 * @returns {string[]}
 */
export function locales() {
  return Object.keys(packs)
}
