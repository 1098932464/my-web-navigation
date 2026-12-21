import { PetalNavError, ERROR_CODES as C } from '../errors.js'
import { linkAbort } from '../infra.js'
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

function navError(e) {
  switch (e.code) {
    case 1:
      return new PetalNavError(C.GEO_DENIED, 'loc.denied')
    case 2:
      return new PetalNavError(C.GEO_UNAVAILABLE, 'loc.unavailable')
    case 3:
      return new PetalNavError(C.GEO_TIMEOUT, 'loc.timeout')
    default:
      return new PetalNavError(C.GEO_FAILED, 'loc.fail', { msg: e.message || 'loc.unknown' })
  }
}

export function getCurrentPosition({ signal } = {}) {
  return new Promise((resolve, reject) => {
    const unlink = linkAbort(signal, reject)
    if (!('geolocation' in navigator)) {
      unlink()
      reject(new PetalNavError(C.GEO_UNSUPPORTED, 'loc.unsupported'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => { unlink(); resolve(normalizeFix(pos)) },
      (e) => { unlink(); reject(navError(e)) },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    )
  })
}

export function startWatch(onFix, onError) {
  if (!('geolocation' in navigator)) return null
  return navigator.geolocation.watchPosition(
    (pos) => onFix(normalizeFix(pos)),
    (e) => onError(navError(e), e.code),
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
  )
}

export function stopWatch(id) {
  if (id != null && 'geolocation' in navigator) {
    navigator.geolocation.clearWatch(id)
  }
}
