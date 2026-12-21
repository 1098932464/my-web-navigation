// 屏幕常亮：Wake Lock API，导航期间保持常亮，退出释放；页面回显自动重新获取
import { store } from '../store'

let sentinel = null
let want = false
let listening = false

export function initWakeLock() {
  store.wakeLock.supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  if (listening) return
  listening = true
  document.addEventListener('visibilitychange', () => {
    if (want && document.visibilityState === 'visible' && !sentinel) acquire()
  })
}

async function acquire() {
  if (!store.wakeLock.supported) {
    store.wakeLock.active = false
    return
  }
  try {
    sentinel = await navigator.wakeLock.request('screen')
    store.wakeLock.active = true
    sentinel.addEventListener('release', () => {
      sentinel = null
      store.wakeLock.active = false
      // 系统释放后若仍需要且页面可见，稍后重新获取
      if (want && document.visibilityState === 'visible') setTimeout(acquire, 500)
    })
  } catch {
    sentinel = null
    store.wakeLock.active = false
  }
}

export function setWakeWant(on) {
  want = on
  if (on) acquire()
  else releaseWake()
}

export function releaseWake() {
  want = false
  if (sentinel) {
    try {
      sentinel.release()
    } catch {
      /* noop */
    }
    sentinel = null
  }
  store.wakeLock.active = false
}
