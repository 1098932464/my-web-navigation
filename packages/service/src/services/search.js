import { PetalNavError, ERROR_CODES as C } from '../errors.js'
import { linkAbort } from '../infra.js'
import { t, getLocale } from '../i18n.js'
// 花瓣地图地点搜索 / 正地理编码：HWMapJsSDK.HWSiteService（JS SDK 内置，无 CORS 问题）
import { haversine } from '../utils/geo.js'

function invoke(method, request, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const unlink = linkAbort(signal, reject)
    const sdk = window.HWMapJsSDK
    if (!sdk || !sdk.HWSiteService) {
      unlink()
      reject(new PetalNavError(C.SDK_NOT_READY, 'map.sdkNotReady'))
      return
    }
    const service = new sdk.HWSiteService()
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        unlink()
        reject(new PetalNavError(C.SEARCH_TIMEOUT, 'search.timeout'))
      }
    }, 15000)
    const callback = (result, status) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      unlink()
      if (String(status) === '0' && result && Array.isArray(result.sites)) {
        resolve(result.sites)
      } else {
        reject(new PetalNavError(C.SEARCH_FAILED, 'search.fail', { code: status }))
      }
    }
    try {
      service[method](request, callback)
    } catch (e) {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        unlink()
        reject(new PetalNavError(C.SEARCH_FAILED, 'search.err', { msg: e.message || e }, e))
      }
    }
  })
}

/**
 * 关键字搜索。
 * @param {string} query
 * @param {Object} [opts] SDK 参数+signal
 * @returns {Promise<Array>} sites
 * @throws {PetalNavError} SDK_NOT_READY/SEARCH_TIMEOUT/SEARCH_FAILED/ABORTED
 */
export function searchByText(query, opts = {}) {
  const { signal, ...req } = opts
  return invoke('searchByText', { query, ...req }, { signal })
}

/**
 * 正地理编码。
 * @param {string} address
 * @param {Object} [opts]
 * @returns {Promise<Array>} sites
 * @throws {PetalNavError} 同 searchByText
 */
export function geocode(address, opts = {}) {
  const { signal, ...req } = opts
  return invoke('geocode', { address, ...req }, { signal })
}

// 关键字搜索优先；无结果时回退正地理编码（适合完整地址）
export async function search(query, biasLocation, { signal } = {}) {
  const lang = /^zh/i.test(getLocale()) ? 'zh' : 'en'
  const opts = { language: lang, pageSize: 10, pageIndex: 1, signal }
  if (biasLocation && isFinite(biasLocation.lat) && isFinite(biasLocation.lng)) {
    opts.location = { lat: biasLocation.lat, lng: biasLocation.lng }
    opts.radius = 50000
  }
  let sites = []
  try {
    sites = await searchByText(query, opts)
  } catch {
    sites = []
  }
  if (!sites.length) {
    sites = await geocode(query, { language: lang, signal })
  }
  return sites
    .map((s) => ({
      name: s.name || '',
      address: s.formatAddress || '',
      lat: s.location && s.location.lat,
      lng: s.location && s.location.lng
    }))
    .filter((x) => isFinite(x.lat) && isFinite(x.lng))
}

// 以终点为中心搜附近停车场，附距终点距离并按距离升序
/**
 * 终点附近停车场（距离升序）。
 * @param {LatLng} center
 * @param {number} [radius=2000]
 * @param {Object} [opts] {signal}
 * @returns {Promise<Array>} 含 distance
 */
export async function searchParking(center, radius = 2000, { signal } = {}) {
  const sites = await invoke('searchByText', {
    query: t('search.parkingQuery'),
    location: { lat: center.lat, lng: center.lng },
    radius,
    pageSize: 10,
    pageIndex: 1,
    language: /^zh/i.test(getLocale()) ? 'zh' : 'en'
  }, { signal })
  return sites
    .map((s) => ({
      name: s.name || '',
      address: s.formatAddress || '',
      lat: s.location && s.location.lat,
      lng: s.location && s.location.lng,
      distance: s.location ? haversine(center, s.location) : Infinity
    }))
    .filter((x) => isFinite(x.lat) && isFinite(x.lng))
    .sort((a, b) => a.distance - b.distance)
}
