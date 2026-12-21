// 花瓣地图地点搜索 / 正地理编码：HWMapJsSDK.HWSiteService（JS SDK 内置，无 CORS 问题）
import { haversine } from '../utils/geo.js'

function invoke(method, request) {
  return new Promise((resolve, reject) => {
    const sdk = window.HWMapJsSDK
    if (!sdk || !sdk.HWSiteService) {
      reject(new Error('地图 SDK 未就绪'))
      return
    }
    const service = new sdk.HWSiteService()
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        reject(new Error('搜索超时，请重试'))
      }
    }, 15000)
    const callback = (result, status) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (String(status) === '0' && result && Array.isArray(result.sites)) {
        resolve(result.sites)
      } else {
        reject(new Error(`搜索失败（错误码 ${status}）`))
      }
    }
    try {
      service[method](request, callback)
    } catch (e) {
      if (!settled) {
        settled = true
        clearTimeout(timer)
        reject(new Error(`搜索调用异常：${e.message || e}`))
      }
    }
  })
}

export function searchByText(query, opts = {}) {
  return invoke('searchByText', { query, ...opts })
}

export function geocode(address, opts = {}) {
  return invoke('geocode', { address, ...opts })
}

// 关键字搜索优先；无结果时回退正地理编码（适合完整地址）
export async function search(query, biasLocation) {
  const opts = { language: 'zh', pageSize: 10, pageIndex: 1 }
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
    sites = await geocode(query, { language: 'zh' })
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
export async function searchParking(center, radius = 2000) {
  const sites = await invoke('searchByText', {
    query: '停车场',
    location: { lat: center.lat, lng: center.lng },
    radius,
    pageSize: 10,
    pageIndex: 1,
    language: 'zh'
  })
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
