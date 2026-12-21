// 薄 facade：统一 re-export 各领域模块（src/domain/*）的公开 action。
// 保持原 controller 的全部导出名不变，组件继续 `import * as ctrl from '../controller'` 无需改动。
// 本文件不含任何业务逻辑与状态，仅做导出聚合。
export { initMap, retryInit, setMapSource, dispose } from './domain/map'
export { refreshLocation, startWatch, stopWatch } from './domain/location'
export { setSignalThreshold } from './domain/signal'
export {
  startNavi,
  stopNavi,
  finishArrival,
  backToNavi,
  reroute,
  toggleSimulate,
  toggleSimOffset
} from './domain/navigation'
export {
  plan,
  selectRoute,
  setDestination,
  clearDestination,
  setMode,
  setManualOrigin,
  clearOrigin,
  swapEndpoints,
  backToPlan,
  applyManualOrigin,
  applyManualDest
} from './domain/planning'
export {
  openSearch,
  closeSearch,
  setSearchTarget,
  doSearch,
  pickSearchResult,
  setCurrentAs,
  clearSearchQuery
} from './domain/search'
export { openParking, closeParking, dismissParking, pickParking } from './domain/parking'
export {
  toggleVoice,
  toggleFilter,
  setKalmanSigma,
  toggleSnap,
  toggleWakeLock,
  setSpeedLimit,
  toggleVibrate,
  toggleGcj02,
  toggleAutoCoord,
  setOffRouteThreshold
} from './domain/settings'
