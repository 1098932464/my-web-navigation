// 纯 JS 可观察 store（零框架依赖）：深层 Proxy 拦截写入 + 微任务批量通知订阅者。
// web 包通过 subscribe 把变更同步到 vue reactive 镜像；service 自身不依赖任何 UI 框架。
const raw = {
  sdkState: 'loading',
  sdkError: '',
  mapReady: false,
  geoSupported: typeof navigator !== 'undefined' && 'geolocation' in navigator,
  secureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
  locating: false,
  location: null,
  locationError: '',
  watching: false,
  manualOrigin: null,
  originName: '',
  destinationName: '',
  phase: 'plan',
  mode: 'driving',
  destination: null,
  planning: false,
  planError: '',
  routes: [],
  selectedRoute: 0,
  navi: {
    offRoute: false,
    offRouteDistance: 0,
    rerouting: false,
    rerouteError: '',
    remainingDistance: 0,
    remainingDuration: 0,
    eta: '--:--',
    stepIndex: 0,
    maneuverDistance: 0,
    maneuverAction: 'STRAIGHT',
    maneuverInstruction: '',
    follow: true,
    voice: true,
    simulate: false,
    simOffset: false,
    speed: 0,
    speeding: false,
    approachLevel: 0,
    heading: 0
  },
  parking: { available: false, open: false, loading: false, fetched: false, dismissed: false, error: '', results: [] },
  wakeLock: {
    supported: typeof navigator !== 'undefined' && 'wakeLock' in navigator,
    on: true,
    active: false
  },
  settings: {
    offRouteThreshold: 50,
    signalThreshold: 50,
    filterOn: true,
    kalmanSigma: 0.5,
    snapOn: true,
    speedLimit: 120,
    vibrate: true,
    mapSource: 'raster',
    gcj02: true,
    autoCoord: true
  },
  signal: { weak: false, reason: '', accuracy: null, stale: false, error: '', errorCode: 0 },
  search: { open: false, target: 'dest', query: '', results: [], searching: false, error: '' },
  toasts: []
}

const listeners = new Set()
let pending = false
function notify() {
  if (pending) return
  pending = true
  queueMicrotask(() => {
    pending = false
    for (const fn of [...listeners]) fn()
  })
}
const cache = new WeakMap()
function wrap(obj) {
  if (cache.has(obj)) return cache.get(obj)
  const p = new Proxy(obj, {
    get(t, k) {
      const v = t[k]
      return v && typeof v === 'object' ? wrap(v) : v
    },
    set(t, k, v) {
      t[k] = v
      notify()
      return true
    },
    deleteProperty(t, k) {
      delete t[k]
      notify()
      return true
    }
  })
  cache.set(obj, p)
  return p
}

export const store = wrap(raw)
export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

let toastId = 0
export function toast(text, type = 'info', duration = 2600) {
  const id = ++toastId
  store.toasts.push({ id, text, type })
  setTimeout(() => {
    const i = store.toasts.findIndex((t) => t.id === id)
    if (i >= 0) store.toasts.splice(i, 1)
  }, duration)
}
