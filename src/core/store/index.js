import { reactive } from 'vue'

export const store = reactive({
  sdkState: 'loading', // loading | ready | error
  sdkError: '',
  mapReady: false,

  geoSupported: typeof navigator !== 'undefined' && 'geolocation' in navigator,
  secureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
  locating: false,
  location: null, // 最近一次定位（WGS-84 原始值）
  locationError: '',
  watching: false,
  manualOrigin: null, // 手动起点（调试用，WGS-84）
  originName: '', // 起点名称（搜索/当前位置标签）
  destinationName: '', // 终点名称

  phase: 'plan', // plan | preview | navigating | arrived
  mode: 'driving',
  destination: null, // WGS-84
  planning: false,
  planError: '',
  routes: [], // buildRoute 后的路线模型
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
    speeding: false, // 超速判定（防抖后）
    approachLevel: 0, // 接近目的地分级 0/1/2
    heading: 0 // 当前航向（度）= 吸附进度处路线切线（唯一来源）
  },

  parking: {
    available: false, // 是否显示「附近停车场」入口
    open: false, // 停车场列表浮层
    loading: false,
    fetched: false,
    dismissed: false, // 用户忽略后本次导航不再提示
    error: '',
    results: [] // {name,address,lat,lng,distance}
  },

  wakeLock: {
    supported: typeof navigator !== 'undefined' && 'wakeLock' in navigator,
    on: true, // 导航期间常亮开关
    active: false // 当前是否持有 wake lock
  },

  settings: {
    offRouteThreshold: 50,
    signalThreshold: 50,
    filterOn: true, // 卡尔曼滤波开关
    kalmanSigma: 0.5, // 滤波过程噪声（m/s^2），越小越平滑
    snapOn: true, // 导航吸附到路线开关
    speedLimit: 120, // 超速阈值（km/h），真实逐路限速 JS SDK 未必提供，按可设阈值
    vibrate: true, // 提醒震动开关
    mapSource: 'raster', // 底图默认栅格（矢量 worker 在部分环境失败致空白）；可选 vector
    gcj02: true, // 手动 GCJ-02 纠偏（默认开启，国内底图为 GCJ-02）
    autoCoord: true // 按区域自动纠偏（国内 GCJ-02 / 海外 WGS-84），优先于手动
  },

  signal: {
    weak: false, // 防抖后的信号弱判定
    reason: '', // 弱信号原因
    accuracy: null, // 最近一次真实定位精度（米）
    stale: false, // 是否长时间无更新
    error: '', // 最近定位错误信息
    errorCode: 0 // 最近定位错误码（2 不可用 / 3 超时）
  },

  search: {
    open: false, // 搜索浮层开关
    target: 'dest', // 当前正在填写：origin / dest
    query: '',
    results: [], // {name,address,lat,lng}
    searching: false,
    error: ''
  },

  toasts: []
})

let toastId = 0
export function toast(text, type = 'info', duration = 2600) {
  const id = ++toastId
  store.toasts.push({ id, text, type })
  setTimeout(() => {
    const i = store.toasts.findIndex((t) => t.id === id)
    if (i >= 0) store.toasts.splice(i, 1)
  }, duration)
}
