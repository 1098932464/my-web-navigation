// web 层直接用 Vue 响应式管理全部状态；注入给 service（service 纯逻辑 mutate 该对象）
import { reactive } from 'vue'
import { bindState } from 'petal-map-service'

export const store = reactive({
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
})

bindState(store)
