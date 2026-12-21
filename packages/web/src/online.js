// 断网降级（app 层关注点，不进桥接）：提示 + 标记；恢复后自动恢复定位/重规划
import { store } from './store.js'
import { toast } from './toast.js'
import { t } from 'petal-map-service'
import svc from './service.js'

function setOffline(off) {
  svc.ctx.offline = off
  store.offline = off
  toast(t(off ? 'net.offline' : 'net.online'), off ? 'error' : 'success')
  if (!off) {
    svc.refreshLocation(false)
    if (store.destination) svc.plan()
  }
}

export function initOnlineWatch() {
  if (typeof navigator === 'undefined') return
  svc.ctx.offline = !navigator.onLine
  store.offline = !navigator.onLine
  window.addEventListener('offline', () => setOffline(true))
  window.addEventListener('online', () => setOffline(false))
}
