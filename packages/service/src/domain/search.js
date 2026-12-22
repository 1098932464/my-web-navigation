// 地址 / 地点搜索编排：打开 / 关闭浮层、执行搜索、选择结果设为起终点、一键当前位置、清空输入。
import { search } from '../services/search.js'
import * as geo from '../utils/geo.js'
import { displayCoord, fromMapCoord } from './coord.js'
import { setManualOrigin, setDestination } from './planning.js'
import { withRetry } from '../infra.js'

/**
 * 打开搜索浮层。
 * @param {ServiceInstance} svc
 * @param {string} [target=dest] origin|dest
 */
export function openSearch(svc, target = 'dest') {
  svc.state.search.target = target
  svc.state.search.open = true
  svc.state.search.query = ''
  svc.state.search.results = []
  svc.state.search.error = ''
}

/**
 * 切换填写目标。
 * @param {ServiceInstance} svc
 * @param {string} t
 */
export function setSearchTarget(svc, t) {
  svc.state.search.target = t
}

/**
 * 关闭浮层。
 * @param {ServiceInstance} svc
 */
export function closeSearch(svc, ) {
  svc.state.search.open = false
  svc.state.search.results = []
  svc.state.search.error = ''
  svc.state.search.searching = false
}

/**
 * 执行搜索（竞态+退避+断网守卫）。
 * @param {ServiceInstance} svc
 * @param {string} query
 * @returns {Promise<void>}
 */
export async function doSearch(svc, query) {
  const q = (query || '').trim()
  svc.state.search.query = q
  if (!q) {
    svc.state.search.results = []
    svc.state.search.error = ''
    return
  }
  svc.state.search.searching = true
  svc.state.search.error = ''
  const seq = ++svc.ctx.searchSeq
  try {
    svc.assertOnline()
    const bias = svc.state.location ? displayCoord(svc, svc.state.location) : svc.ctx.map ? svc.ctx.map.getCenter() : null
    const list = await withRetry(() => search(q, bias))
    if (seq !== svc.ctx.searchSeq) return
    svc.state.search.results = list.map((s) => ({ ...s, distance: bias ? geo.haversine(bias, s) : null }))
    if (!list.length) svc.state.search.error = 'search.noResult'
  } catch (e) {
    if (seq !== svc.ctx.searchSeq) return
    svc.state.search.error = e.messageKey || e.message
    svc.state.search.results = []
  } finally {
    if (seq === svc.ctx.searchSeq) svc.state.search.searching = false
  }
}

// 点搜索结果：按当前填写目标设为起点/终点；居中并自动规划
/**
 * 选结果设为起/终点并居中/自动规划。
 * @param {ServiceInstance} svc
 * @param {Object} site
 */
export function pickSearchResult(svc, site) {
  const c = fromMapCoord(svc, { lat: site.lat, lng: site.lng })
  if (svc.state.search.target === 'origin') {
    setManualOrigin(svc, c, site.name || '')
    svc.emit('notify', { key: 'search.setOrigin', type: 'success' })
  } else {
    setDestination(svc, c, site.name || '')
  }
  if (svc.ctx.map) { 
  if (svc.ctx.map) svc.ctx.map.setCenter(displayCoord(svc, c)) 
  if (svc.ctx.map) svc.ctx.map.setZoom(15)
  }
  closeSearch(svc, )
}

// 一键把起点/终点设为当前定位
/**
 * 一键当前位置设为起/终点。
 * @param {ServiceInstance} svc
 * @param {string} target
 */
export function setCurrentAs(svc, target) {
  if (!svc.state.location) {
    svc.emit('notify', { key: 'search.needLoc', type: 'error' })
    return
  }
  if (target === 'origin') {
    setManualOrigin(svc, null)
    svc.emit('notify', { key: 'search.originCurrent', type: 'success' })
  } else {
    setDestination(svc, { lat: svc.state.location.lat, lng: svc.state.location.lng }, '当前位置')
    svc.emit('notify', { key: 'search.destCurrent', type: 'success' })
  }
  closeSearch(svc, )
}

// 清空搜索输入与结果（原 SearchResults 内直接改 store 的逻辑下沉；不清防抖定时器，保持原行为）
/**
 * 清空输入与结果。
 * @param {ServiceInstance} svc
 */
export function clearSearchQuery(svc, ) {
  svc.state.search.query = ''
  svc.state.search.results = []
  svc.state.search.error = ''
}
