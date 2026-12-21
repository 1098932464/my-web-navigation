// 附近停车场（驾车接近终点推荐）：重置 / 打开 / 关闭 / 忽略、搜索、选为终点并继续导航。
import { store, toast } from '../store'
import { searchParking } from '../services/search'
import { planRoute } from '../services/directions'
import { speak } from '../services/speech'
import { buildRoute } from '../utils/route'
import { PARKING } from '../config'
import { ctx } from './context'
import { displayCoord, fromMapCoord } from './coord'
import { originDisplay, selectRoute } from './planning'
import { resetNaviTracking } from './navigation'

export function resetParking() {
  store.parking.available = false
  store.parking.open = false
  store.parking.loading = false
  store.parking.fetched = false
  store.parking.dismissed = false
  store.parking.error = ''
  store.parking.results = []
}

export function openParking() {
  store.parking.open = true
  if (!store.parking.fetched && !store.parking.loading) fetchParking()
}

export function closeParking() {
  store.parking.open = false
}

export function dismissParking() {
  store.parking.dismissed = true
  store.parking.available = false
  store.parking.open = false
}

export async function fetchParking() {
  if (!store.destination) return
  store.parking.loading = true
  store.parking.error = ''
  try {
    const list = await searchParking(displayCoord(store.destination), PARKING.radius)
    store.parking.results = list
    if (!list.length) store.parking.error = '附近未找到停车场，可直接导航到终点'
  } catch (e) {
    store.parking.error = e.message || '停车场搜索失败'
    store.parking.results = []
  } finally {
    store.parking.loading = false
    store.parking.fetched = true
  }
}

// 点停车场：替换终点并重新规划、保持导航状态继续
export async function pickParking(site) {
  const c = fromMapCoord({ lat: site.lat, lng: site.lng })
  store.destination = { lat: c.lat, lng: c.lng }
  if (ctx.overlays) ctx.overlays.setEndpoints(originDisplay(), displayCoord(c))
  store.parking.open = false
  await continueWithNewDestination()
  resetParking()
  store.parking.dismissed = true
}

async function continueWithNewDestination() {
  const origin = ctx.lastFix
  if (!origin || !store.destination) return
  try {
    const result = await planRoute({
      origin: origin.mapCoord ? { lat: origin.lat, lng: origin.lng } : displayCoord(origin),
      destination: displayCoord(store.destination),
      mode: store.mode,
      alternatives: false
    })
    store.routes = result.routes.map((r, i) => buildRoute(r, i))
    store.selectedRoute = 0
    resetNaviTracking(store.routes[0])
    ctx.overlays.drawRoutes(store.routes, 0, selectRoute, { onlySelected: true })
    if (ctx.overlays) ctx.overlays.clearPassed()
    ctx.lastPassedAt = 0
    toast('已切换终点为停车场，继续导航', 'success')
    speak('已切换终点为停车场，继续导航')
  } catch (e) {
    toast(`切换终点失败：${e.message}`, 'error', 4000)
  }
}
