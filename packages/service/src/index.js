// petal-map-service 根入口：纯 JS 地图/导航逻辑（零框架、零全局状态、零 UI 反馈）。
// 实例化 createService；错误抛 PetalNavError；提示/语音以事件输出；config 注入。
export { createService } from './createService.js'
export { PetalNavError, ERROR_CODES } from './errors.js'
export { withRetry, linkAbort, createLifecycle } from './infra.js'
export { t, setLocale, getLocale, addLocale, onLocale, locales } from './i18n.js'
export * from './config.js'
export * from './utils/index.js'
export * from './services/index.js'
