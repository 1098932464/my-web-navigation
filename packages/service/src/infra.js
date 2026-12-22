// 基础设施集中模块：错误码/typed error/重试退避/取消/资源生命周期。
// 扩展新领域时复用这里，不改现有接口（开闭）。
export const ERROR_CODES = {
  SDK_LOAD_FAILED: 'SDK_LOAD_FAILED',
  SDK_TIMEOUT: 'SDK_TIMEOUT',
  SDK_NOT_READY: 'SDK_NOT_READY',
  GEO_DENIED: 'GEO_DENIED',
  GEO_UNAVAILABLE: 'GEO_UNAVAILABLE',
  GEO_TIMEOUT: 'GEO_TIMEOUT',
  GEO_UNSUPPORTED: 'GEO_UNSUPPORTED',
  GEO_FAILED: 'GEO_FAILED',
  PLAN_FAILED: 'PLAN_FAILED',
  PLAN_TIMEOUT: 'PLAN_TIMEOUT',
  SEARCH_FAILED: 'SEARCH_FAILED',
  SEARCH_TIMEOUT: 'SEARCH_TIMEOUT',
  NETWORK: 'NETWORK',
  OFF_ROUTE: 'OFF_ROUTE',
  BAD_COORD: 'BAD_COORD',
  NO_ROUTE_DATA: 'NO_ROUTE_DATA',
  ABORTED: 'ABORTED',
  CONFIG_INVALID: 'CONFIG_INVALID'
}

// 网络/超时类可重试；配额/鉴权/参数类不重试
const RETRYABLE = new Set([
  ERROR_CODES.SDK_LOAD_FAILED,
  ERROR_CODES.SDK_TIMEOUT,
  ERROR_CODES.GEO_TIMEOUT,
  ERROR_CODES.GEO_UNAVAILABLE,
  ERROR_CODES.PLAN_TIMEOUT,
  ERROR_CODES.SEARCH_TIMEOUT,
  ERROR_CODES.NETWORK
])

export class PetalNavError extends Error {
  constructor(code, messageKey, params = {}, cause) {
    super(messageKey)
    this.name = 'PetalNavError'
    this.code = code
    this.messageKey = messageKey
    this.params = params
    this.retryable = RETRYABLE.has(code)
    if (cause) this.cause = cause
  }
}

// 指数退避重试：仅 retryable 错误重试，其余直接抛
/**
 * 指数退避重试；仅 error.retryable 为真时重试。
 * @param {Function} fn 异步任务
 * @param {Object} [opts] { retries=2, base=400 }
 * @returns {Promise<*>} fn 结果
 * @throws {PetalNavError} 最后一次错误
 */
export async function withRetry(fn, { retries = 2, base = 400 } = {}) {
  let last
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn()
    } catch (e) {
      last = e
      if (!e || !e.retryable || i === retries) throw e
      await new Promise((r) => setTimeout(r, base * 2 ** i))
    }
  }
  throw last
}

// AbortSignal 联动：signal 中止时以 ABORTED 拒绝；返回清理函数
/**
 * AbortSignal 联动：中止时以 ABORTED 拒绝。
 * @param {AbortSignal} [signal]
 * @param {Function} reject Promise reject
 * @returns {Function} 清理函数（移除监听）
 */
export function linkAbort(signal, reject) {
  if (!signal) return () => {}
  if (signal.aborted) {
    reject(new PetalNavError(ERROR_CODES.ABORTED, 'common.cancelled'))
    return () => {}
  }
  const onAbort = () => reject(new PetalNavError(ERROR_CODES.ABORTED, 'common.cancelled'))
  signal.addEventListener('abort', onAbort, { once: true })
  return () => signal.removeEventListener('abort', onAbort)
}

// 资源生命周期：注册 disposer，dispose 逆序释放（watch/timer/监听/地图）
/**
 * 资源生命周期：注册 disposer，dispose 逆序释放。
 * @returns {{add:Function, dispose:Function}}
 */
export function createLifecycle() {
  const disposers = []
  return {
    add(fn) {
      disposers.push(fn)
      return () => {
        const i = disposers.indexOf(fn)
        if (i >= 0) disposers.splice(i, 1)
      }
    },
    dispose() {
      while (disposers.length) {
        const fn = disposers.pop()
        try {
          fn()
        } catch {
          /* 释放失败不阻断其余清理 */
        }
      }
    }
  }
}
