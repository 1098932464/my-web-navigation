// i18n 核心（纯 JS、零框架）：t(key,params)/setLocale/getLocale/addLocale/onLocale。
// 缺失 key 回退 zh-CN；使用方可 addLocale 注册/合并自定义语言包。
import zhCN from './locales/zh-CN.js'
import enUS from './locales/en-US.js'

const packs = { 'zh-CN': zhCN, 'en-US': enUS }
let current = 'zh-CN'
const listeners = new Set()

export function setLocale(locale) {
  if (!packs[locale]) return false
  current = locale
  for (const fn of [...listeners]) fn(locale)
  return true
}
export function getLocale() {
  return current
}
export function addLocale(locale, pack) {
  packs[locale] = { ...(packs[locale] || {}), ...pack }
}
export function onLocale(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function t(key, params) {
  const pack = packs[current] || {}
  let s = pack[key] != null ? pack[key] : (packs['zh-CN'][key] != null ? packs['zh-CN'][key] : key)
  if (params) s = String(s).replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? params[k] : m))
  return s
}
export function locales() {
  return Object.keys(packs)
}
