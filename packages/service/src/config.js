// 华为花瓣地图 JS SDK 配置。
// key 不入库：由 gitignore 的 public/key.js 注入 window.__HW_MAP_KEY__（见 key.example.js）。
export const HW_MAP_KEY_PLACEHOLDER = 'YOUR_HUAWEI_MAP_KEY_HERE'
/**
 * 读取注入 key：window.__HW_MAP_KEY__ 否则占位符（key 不入库）。
 * @returns {string}
 */
export function getMapKey() {
  return (typeof window !== 'undefined' && window.__HW_MAP_KEY__) || HW_MAP_KEY_PLACEHOLDER
}

export const SDK_URL = 'https://mapapi.cloud.huawei.com/mapjs/v1/api/js'

// 定位失败时的默认地图中心（北京）
export const FALLBACK_CENTER = { lat: 39.90923, lng: 116.397428 }

export const MODES = [
  { key: 'driving', label: '驾车', icon: '🚗', simSpeed: 12 },
  { key: 'walking', label: '步行', icon: '🚶', simSpeed: 1.4 },
  { key: 'bicycling', label: '骑行', icon: '🚲', simSpeed: 4.5 }
]

export const NAVI_DEFAULTS = {
  offRouteThreshold: 50, // 偏移判定阈值（米）
  offRouteFixes: 3, // 连续 N 次定位超阈值才判定偏移（防抖）
  rerouteCooldown: 10000, // 自动重算冷却时间（毫秒）
  arriveDistance: 50, // 到达判定距离（米）
  followZoom: 17, // 导航跟随缩放级别
  maneuverAnnounceDistances: [300, 100] // 转向播报距离（米）
}

// 接近目的地分级提示距离（米）
export const APPROACH_DISTANCES = [500, 200]

// 超速判定防抖（连续 N 次定位超阈值才提醒）
export const SPEED = { badTicks: 3, goodTicks: 2 }

// 驾车接近终点推荐附近停车场
export const PARKING = {
  triggerDistance: 1500, // 剩余距离小于该值（米）触发推荐
  radius: 2000 // 以终点为中心的搜索半径（米）
}

// 卫星信号弱间接判定（H5 无信号强度，用精度 + 更新间隔/错误码）
export const SIGNAL = {
  staleMs: 12000, // 超过该时长无新定位判为更新中断
  tickMs: 2000, // 判定轮询间隔
  badTicks: 3, // 连续 N 次异常才置为信号弱（防抖）
  goodTicks: 2, // 连续 N 次正常才解除（防抖）
  defaultThreshold: 50 // 精度阈值（米），可在高级设置调整
}

// 导航内本地地图匹配（吸附到规划路线）
export const SNAP = {
  maxDist: 60, // 平滑点离路线超过该距离（米）不吸附，保留偏移可见
  vertexWindow: 12, // 路口顶点前后切线插值窗口（米）
  segEps: 0.5 // 段滞回：进度越过段终点该容差后才切段（米）
}

// 定位质量门限（位置平滑前置过滤，非航向）
export const POSITION = {
  maxAccuracy: 500, // 精度差于该值（米）丢弃
  maxDriftSpeed: 120 // 隐含速度超过该值（米/秒）视为漂移跳变
}

// 地图航向过弯时间平滑常数（秒）
export const MAP_HEADING_TAU = { turn: 0.06, straight: 0.12 }

// createService 默认配置（可注入覆盖；无硬编码密钥）
export const DEFAULT_CONFIG = {
  apiKey: '',
  locale: 'zh-CN',
  thresholds: { offRoute: 50, signal: 50, speedLimit: 120 },
  timeouts: { sdk: 30000, plan: 15000, search: 15000 },
  snap: SNAP,
  position: POSITION,
  headingTau: MAP_HEADING_TAU
}
