// 共享运行时上下文：集中存放跨领域模块的可变运行时引用（地图实例、定位缓存、
// 航向、导航/信号/模拟状态、手势标记等）。各领域模块 import { ctx } 读写同一份状态，
// 避免重复声明。本模块只依赖纯工具（卡尔曼），不依赖其它 domain 模块，杜绝初始化期循环调用。
import { CVKalman } from '../utils/kalman.js'

export const ctx = {
  // 地图 / 覆盖物
  map: null,
  overlays: null,
  mapDiv: null,

  // 定位
  watchId: null,
  lastFix: null,
  prevRaw: null,
  centeredOnLocation: false,
  kalman: new CVKalman(),

  mapHeading: 0, // 车头朝上时地图旋转目标（吸附点路线切线，平滑过渡）
  lastMapHeadingTs: 0,
  navSegIndex: null, // 当前行进段（滞回：越过路口顶点才切下一段）
  rotateSupported: true, // 运行时检测：浏览器是否真正支持程序化地图旋转
  rotateChecked: false,

  // 导航状态机
  offRouteCount: 0,
  lastRerouteAt: 0,
  announced: new Set(),
  approachAnnounced: new Set(),
  speedBad: 0,
  speedGood: 0,
  lastPassedAt: 0, // 已走过路段覆盖更新节流

  // 手势 / 跟随
  userInteracting: false, // 用户是否正在手势操作地图（拖拽/捏合）
  followProtectUntil: 0, // 恢复跟随后的短保护期，忽略同一次触摸的后续暂停事件

  // 信号弱判定
  signalTimer: null,
  lastRealFixAt: 0,
  sigBad: 0,
  sigGood: 0,

  // 模拟导航
  simTimer: null,
  simProgress: 0
}
