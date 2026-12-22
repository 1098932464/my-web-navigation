import { t } from '../i18n.js'
// 附近停车场（驾车接近终点推荐）：重置 / 打开 / 关闭 / 忽略、搜索、选为终点并继续导航。
import { searchParking } from '../services/search.js'
import { planRoute } from '../services/directions.js'
import { buildRoute } from '../utils/route.js'
import { PARKING } from '../config.js'
import { displayCoord, fromMapCoord } from './coord.js'
import { originDisplay, selectRoute } from './planning.js'
import { resetNaviTracking } from './navigation.js'

/**
 * 重置停车场推荐状态。
 * @param {ServiceInstance} svc
 */
export function resetParking(svc, ) {
  svc.state.parking.available = false
  svc.state.parking.open = false
  svc.state.parking.loading = false
  svc.state.parking.fetched = false
  svc.state.parking.dismissed = false
  svc.state.parking.error = ''
  svc.state.parking.results = []
}

/**
 * 打开停车场列表。
 * @param {ServiceInstance} svc
 */
export function openParking(svc, ) {
  svc.state.parking.open = true
  if (!svc.state.parking.fetched && !svc.state.parking.loading) fetchParking(svc, )
}

/**
 * 关闭列表。
 * @param {ServiceInstance} svc
 */
export function closeParking(svc, ) {
  svc.state.parking.open = false
}

/**
 * 忽略本次推荐。
 * @param {ServiceInstance} svc
 */
export function dismissParking(svc, ) {
  svc.state.parking.dismissed = true
  svc.state.parking.available = false
  svc.state.parking.open = false
}

/**
 * 搜终点附近停车场（按距离升序）。
 * @param {ServiceInstance} svc
 * @returns {Promise<void>}
 */
export async function fetchParking(svc, ) {
  if (!svc.state.destination) return
  svc.state.parking.loading = true
  svc.state.parking.error = ''
  try {
    const list = await searchParking(displayCoord(svc, svc.state.destination), PARKING.radius)
    svc.state.parking.results = list
    if (!list.length) svc.state.parking.error = t('svc.parkingNone')
  } catch (e) {
    svc.state.parking.error = e.message || t('svc.parkingFail')
    svc.state.parking.results = []
  } finally {
    svc.state.parking.loading = false
    svc.state.parking.fetched = true
  }
}

// 点停车场：替换终点并重新规划、保持导航状态继续
/**
 * 选停车场为终点并继续导航。
 * @param {ServiceInstance} svc
 * @param {Object} site
 * @returns {Promise<void>}
 */
export async function pickParking(svc, site) {
  const c = fromMapCoord(svc, { lat: site.lat, lng: site.lng })
  svc.state.destination = { lat: c.lat, lng: c.lng }
  if (svc.ctx.overlays) svc.ctx.overlays.setEndpoints(originDisplay(svc, ), displayCoord(svc, c))
  svc.state.parking.open = false
  await continueWithNewDestination(svc, )
  resetParking(svc, )
  svc.state.parking.dismissed = true
}

async function continueWithNewDestination(svc, ) {
  const origin = svc.ctx.lastFix
  if (!origin || !svc.state.destination) return
  try {
    const result = await planRoute({
      origin: origin.mapCoord ? { lat: origin.lat, lng: origin.lng } : displayCoord(svc, origin),
      destination: displayCoord(svc, svc.state.destination),
      mode: svc.state.mode,
      alternatives: false
    })
    svc.state.routes = result.routes.map((r, i) => buildRoute(r, i))
    svc.state.selectedRoute = 0
    resetNaviTracking(svc, svc.state.routes[0]) 
  if (svc.ctx.overlays) svc.ctx.overlays.drawRoutes(svc.state.routes, 0, (i) => selectRoute(svc, i), { onlySelected: true })
  if (svc.ctx.overlays) svc.ctx.overlays.clearPassed()
    svc.ctx.lastPassedAt = 0
    svc.emit('notify', { key: 'svc.parkingSwitch', type: 'success' })
    svc.emit('announce', { key: 'svc.parkingSwitch', priority: true })
  } catch (e) {
    svc.emit('notify', { key: 'svc.parkingSwitchFail', params: { msg: e.message }, type: 'error', duration: 4000 })
  }
}
