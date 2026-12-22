// 实例工厂：service 无全局状态。createService 返回持有自身 config/ctx/state 与事件 emitter 的实例。
// state 可由调用方注入（web 传 vue reactive store）；提示/语音以事件输出，错误以 PetalNavError 抛出。
import { createCtx } from './domain/context.js'
import { DEFAULT_CONFIG } from './config.js'
import { setLocale } from './i18n.js'
import { createLifecycle, PetalNavError, ERROR_CODES } from './infra.js'
import * as map from './domain/map.js'
import * as location from './domain/location.js'
import * as navigation from './domain/navigation.js'
import * as planning from './domain/planning.js'
import * as search from './domain/search.js'
import * as parking from './domain/parking.js'
import * as signal from './domain/signal.js'
import * as settings from './domain/settings.js'
import * as coord from './domain/coord.js'

/**
 * 创建 service 实例（纯 JS，无全局状态）。config 校验+冻结；state 由调用方注入；事件输出提示/语音。
 * @param {Object} [options] 配置见 DEFAULT_CONFIG；options.state 为调用方状态对象
 * @returns {ServiceInstance} { config, ctx, state, on, emit, lifecycle, dispose, ...domainActions }
 * @throws {PetalNavError} CONFIG_INVALID 配置类型错误
 */
export function createService(options = {}) {
  // config schema 校验（类型）+ 默认值 + 冻结
  if (options.apiKey != null && typeof options.apiKey !== 'string') throw new PetalNavError(ERROR_CODES.CONFIG_INVALID, 'config.badType', { field: 'apiKey' })
  for (const k of ['thresholds', 'timeouts']) {
    if (options[k] != null && typeof options[k] !== 'object') throw new PetalNavError(ERROR_CODES.CONFIG_INVALID, 'config.badType', { field: k })
  }
  const config = {
    ...DEFAULT_CONFIG,
    ...options,
    thresholds: { ...DEFAULT_CONFIG.thresholds, ...(options.thresholds || {}) },
    timeouts: { ...DEFAULT_CONFIG.timeouts, ...(options.timeouts || {}) }
  }
  Object.freeze(config)
  if (options.locale) setLocale(options.locale)
  const listeners = new Map()
  const lifecycle = createLifecycle()
  const svc = {
    config,
    ctx: createCtx(),
    state: options.state || {},
    on(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, new Set())
      listeners.get(ev).add(fn)
      return () => listeners.get(ev).delete(fn)
    },
    emit(ev, payload) {
      const set = listeners.get(ev)
      if (set) for (const fn of [...set]) fn(payload)
    },
    lifecycle,
    assertOnline() {
      if (typeof navigator !== 'undefined' && !navigator.onLine) throw new PetalNavError(ERROR_CODES.NETWORK, 'net.offline')
    }
  }
  for (const mod of [map, location, navigation, planning, search, parking, signal, settings, coord]) {
    for (const [name, fn] of Object.entries(mod)) {
      if (typeof fn === 'function' && !name.startsWith('create')) svc[name] = (...a) => fn(svc, ...a)
    }
  }
  // 统一 dispose：地图/_watch/timer/覆盖物 + 生命周期 disposer 逆序释放
  const disposeMap = svc.dispose
  svc.disposeMap = disposeMap
  svc.dispose = () => {
    disposeMap(svc)
    lifecycle.dispose()
  }
  return svc
}
