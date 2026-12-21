// web 响应式 i18n 桥接：tt(key) 读取 store.locale 建立响应式依赖，locale 切换自动重渲染
import { store } from './store.js'
import { t, onLocale, setLocale, getLocale, addLocale, locales } from 'petal-map-service'

onLocale((l) => {
  store.locale = l
})

export function tt(key, params) {
  void store.locale // 响应式依赖
  return t(key, params)
}
export { setLocale, getLocale, addLocale, locales }
