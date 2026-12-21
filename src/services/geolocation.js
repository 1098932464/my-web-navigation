// H5 Geolocation API 封装：getCurrentPosition + watchPosition
function normalizeFix(pos) {
  const c = pos.coords
  return {
    lat: c.latitude,
    lng: c.longitude,
    accuracy: c.accuracy,
    heading: isFinite(c.heading) ? c.heading : null,
    speed: isFinite(c.speed) ? c.speed : null,
    timestamp: pos.timestamp
  }
}

function errorText(e) {
  switch (e.code) {
    case 1:
      return '定位权限被拒绝，请在浏览器设置中允许访问位置信息'
    case 2:
      return '无法获取位置（信号弱或设备定位服务不可用）'
    case 3:
      return '定位超时，请重试'
    default:
      return `定位失败：${e.message || '未知错误'}`
  }
}

export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('当前浏览器不支持 H5 地理定位'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(normalizeFix(pos)),
      (e) => reject(new Error(errorText(e))),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    )
  })
}

export function startWatch(onFix, onError) {
  if (!('geolocation' in navigator)) return null
  return navigator.geolocation.watchPosition(
    (pos) => onFix(normalizeFix(pos)),
    (e) => onError(errorText(e), e.code),
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
  )
}

export function stopWatch(id) {
  if (id != null && 'geolocation' in navigator) {
    navigator.geolocation.clearWatch(id)
  }
}
