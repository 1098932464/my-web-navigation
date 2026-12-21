// 地址 / 地点搜索编排：打开 / 关闭浮层、执行搜索、选择结果设为起终点、一键当前位置、清空输入。
import { store, toast } from '../store'
import { search } from '../services/search'
import * as geo from '../utils/geo'
import { ctx } from './context'
import { displayCoord, fromMapCoord } from './coord'
import { setManualOrigin, setDestination } from './planning'

export function openSearch(target = 'dest') {
  store.search.target = target
  store.search.open = true
  store.search.query = ''
  store.search.results = []
  store.search.error = ''
}

export function setSearchTarget(t) {
  store.search.target = t
}

export function closeSearch() {
  store.search.open = false
  store.search.results = []
  store.search.error = ''
  store.search.searching = false
}

export async function doSearch(query) {
  const q = (query || '').trim()
  store.search.query = q
  if (!q) {
    store.search.results = []
    store.search.error = ''
    return
  }
  store.search.searching = true
  store.search.error = ''
  try {
    const bias = store.location ? displayCoord(store.location) : ctx.map ? ctx.map.getCenter() : null
    const list = await search(q, bias)
    store.search.results = list.map((s) => ({ ...s, distance: bias ? geo.haversine(bias, s) : null }))
    if (!list.length) store.search.error = '未找到相关地点，试试更详细的地址'
  } catch (e) {
    store.search.error = e.message
    store.search.results = []
  } finally {
    store.search.searching = false
  }
}

// 点搜索结果：按当前填写目标设为起点/终点；居中并自动规划
export function pickSearchResult(site) {
  const c = fromMapCoord({ lat: site.lat, lng: site.lng })
  if (store.search.target === 'origin') {
    setManualOrigin(c, site.name || '')
    toast('已设为起点')
  } else {
    setDestination(c, site.name || '')
  }
  if (ctx.map) {
    ctx.map.setCenter(displayCoord(c))
    ctx.map.setZoom(15)
  }
  closeSearch()
}

// 一键把起点/终点设为当前定位
export function setCurrentAs(target) {
  if (!store.location) {
    toast('尚未定位成功，请先定位', 'error')
    return
  }
  if (target === 'origin') {
    setManualOrigin(null)
    toast('起点已设为当前位置')
  } else {
    setDestination({ lat: store.location.lat, lng: store.location.lng }, '当前位置')
    toast('终点已设为当前位置')
  }
  closeSearch()
}

// 清空搜索输入与结果（原 SearchResults 内直接改 store 的逻辑下沉；不清防抖定时器，保持原行为）
export function clearSearchQuery() {
  store.search.query = ''
  store.search.results = []
  store.search.error = ''
}
