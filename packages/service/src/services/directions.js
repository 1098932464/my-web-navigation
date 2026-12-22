import { PetalNavError, ERROR_CODES as C } from '../errors.js'
import { linkAbort } from '../infra.js'
// 花瓣地图路径规划：HWDirectionsService
const STATUS_TEXT = {
  0: 'dir.success',
  1: 'dir.badParam',
  2: 'dir.internal',
  3: 'dir.quota',
  4: 'dir.auth',
  5: 'dir.noRoute',
  6: 'dir.unsupported',
  7: 'dir.busy'
}

/**
 * 花瓣路径规划（纯请求）。
 * @param {Object} req {origin,destination,mode,alternatives}
 * @param {Object} [opts] {signal} AbortSignal
 * @returns {Promise<Object>} SDK 原始 DirectionsResult
 * @throws {PetalNavError} SDK_NOT_READY/PLAN_TIMEOUT/PLAN_FAILED/ABORTED
 */
export function planRoute({ origin, destination, mode, alternatives = false }, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const unlink = linkAbort(signal, reject)
    const sdk = window.HWMapJsSDK
    if (!sdk || !sdk.HWDirectionsService) {
      unlink()
      reject(new PetalNavError(C.SDK_NOT_READY, 'map.sdkNotReady'))
      return
    }
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        unlink()
        reject(new PetalNavError(C.PLAN_TIMEOUT, 'dir.timeout'))
      }
    }, 25000)

    const callback = (result, status) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      unlink()
      if (String(status) === '0' && result && Array.isArray(result.routes) && result.routes.length > 0) {
        resolve(result)
      } else {
        const reasonKey = STATUS_TEXT[status] || 'dir.errCode'
        reject(new PetalNavError(C.PLAN_FAILED, 'dir.fail', { reason: reasonKey, code: status }))
      }
    }

    const service = new sdk.HWDirectionsService()
    const request = {
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng }
    }
    try {
      if (mode === 'walking') {
        service.routeWalking(request, callback)
      } else if (mode === 'bicycling') {
        service.routeBicycling(request, callback)
      } else {
        request.alternatives = !!alternatives
        service.routeDriving(request, callback)
      }
    } catch (e) {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        unlink()
        reject(new PetalNavError(C.PLAN_FAILED, 'dir.err', { msg: e.message || e }, e))
      }
    }
  })
}
