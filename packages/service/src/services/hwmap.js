// SDK 加载/建图：config 注入 apiKey（回退 window 注入/占位），失败抛 PetalNavError
import { SDK_URL, HW_MAP_KEY_PLACEHOLDER } from '../config.js'
import { PetalNavError, ERROR_CODES as C } from '../errors.js'

let loadPromise = null

/**
 * 加载花瓣 JS SDK（config.apiKey 回退 window 注入/占位）。
 * @param {Object} [config] {apiKey,timeouts}
 * @returns {Promise<Object>} HWMapJsSDK
 * @throws {PetalNavError} SDK_TIMEOUT/SDK_LOAD_FAILED
 */
export function loadHWMapSdk(config = {}) {
  if (window.HWMapJsSDK) return Promise.resolve(window.HWMapJsSDK)
  if (loadPromise) return loadPromise
  const key = config.apiKey || (typeof window !== 'undefined' && window.__HW_MAP_KEY__) || HW_MAP_KEY_PLACEHOLDER
  const timeout = (config.timeouts && config.timeouts.sdk) || 30000
  loadPromise = Promise.resolve(window.__HW_KEY_READY__ || null).then(() => new Promise((resolve, reject) => {
    const cbName = `__hwMapInitCb_${Date.now()}`
    const timer = setTimeout(() => {
      cleanup()
      loadPromise = null
      reject(new PetalNavError(C.SDK_TIMEOUT, 'map.sdkTimeout'))
    }, timeout)
    function cleanup() {
      clearTimeout(timer)
      try {
        delete window[cbName]
      } catch {
        window[cbName] = undefined
      }
    }
    window[cbName] = () => {
      cleanup()
      if (window.HWMapJsSDK) resolve(window.HWMapJsSDK)
      else {
        loadPromise = null
        reject(new PetalNavError(C.SDK_LOAD_FAILED, 'map.sdkInitFail'))
      }
    }
    const script = document.createElement('script')
    script.src = `${SDK_URL}?callback=${cbName}&key=${encodeURIComponent(key)}`
    script.onerror = () => {
      cleanup()
      loadPromise = null
      reject(new PetalNavError(C.SDK_LOAD_FAILED, 'map.sdkLoadFail'))
    }
    document.head.appendChild(script)
  }))
  loadPromise.catch(() => {
    loadPromise = null
  })
  return loadPromise
}

/**
 * 建图（仅花瓣；禁用双指旋转）。
 * @param {HTMLElement} div
 * @param {LatLng} center
 * @param {string} [sourceType=vector]
 * @returns {Object} HWMap 实例
 */
export function createMap(div, center, sourceType = 'vector') {
  const sdk = window.HWMapJsSDK
  const map = new sdk.HWMap(div, {
    center,
    zoom: 12,
    sourceType,
    zoomControl: true,
    rotateControl: false,
    scaleControl: true,
    rasterPreload: false
  })
  // 彻底禁用双指旋转：捏合=仅缩放、单指=仅平移
  if (typeof map.setPinchRotate === 'function') map.setPinchRotate(false)
  return map
}
