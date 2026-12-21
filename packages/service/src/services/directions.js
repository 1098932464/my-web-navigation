// 花瓣地图路径规划：HWDirectionsService
const STATUS_TEXT = {
  0: '成功',
  1: '请求参数错误',
  2: '服务内部错误',
  3: '配额超限',
  4: '鉴权失败（请检查 key）',
  5: '无可用路线',
  6: '起点或终点不支持',
  7: '请求过于频繁'
}

export function planRoute({ origin, destination, mode, alternatives = false }) {
  return new Promise((resolve, reject) => {
    const sdk = window.HWMapJsSDK
    if (!sdk || !sdk.HWDirectionsService) {
      reject(new Error('地图 SDK 未就绪'))
      return
    }
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        reject(new Error('路径规划超时，请重试'))
      }
    }, 25000)

    const callback = (result, status) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (String(status) === '0' && result && Array.isArray(result.routes) && result.routes.length > 0) {
        resolve(result)
      } else {
        const reason = STATUS_TEXT[status] || `错误码 ${status}`
        reject(new Error(`路径规划失败：${reason}`))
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
        reject(new Error(`路径规划调用异常：${e.message || e}`))
      }
    }
  })
}
