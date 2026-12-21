// 组合式 API：vue 响应式 store 镜像 + service 纯 JS actions
import { store } from './store.js'
import * as service from 'petal-map-service'

const { ctx, ...actions } = service

export function usePetalMap() {
  return { store, ctx, actions }
}
export function useMap() {
  return { store, ctx, initMap: actions.initMap, retryInit: actions.retryInit, setMapSource: actions.setMapSource }
}
export function useLocation() {
  return { store, refreshLocation: actions.refreshLocation, startWatch: actions.startWatch, stopWatch: actions.stopWatch }
}
export function useNavigation() {
  return {
    store,
    ctx,
    startNavi: actions.startNavi,
    stopNavi: actions.stopNavi,
    backToNavi: actions.backToNavi,
    finishArrival: actions.finishArrival,
    reroute: actions.reroute,
    toggleSimulate: actions.toggleSimulate
  }
}
export function useSearch() {
  return {
    store,
    openSearch: actions.openSearch,
    closeSearch: actions.closeSearch,
    setSearchTarget: actions.setSearchTarget,
    doSearch: actions.doSearch,
    pickSearchResult: actions.pickSearchResult,
    setCurrentAs: actions.setCurrentAs
  }
}
export function usePlanning() {
  return { store, plan: actions.plan, selectRoute: actions.selectRoute, setDestination: actions.setDestination, setMode: actions.setMode, swapEndpoints: actions.swapEndpoints }
}
