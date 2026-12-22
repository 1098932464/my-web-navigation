// 屏幕常亮：Wake Lock API，导航期间保持常亮，退出释放；页面回显自动重新获取。
// 状态存于实例 ctx（service 无模块级全局状态）。
/**
 * 初始化常亮监听（页面回显自动重获取）。
 * @param {ServiceInstance} svc
 */
export function initWakeLock(svc) {
  svc.state.wakeLock.supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  if (svc.ctx.wakeListening) return
  svc.ctx.wakeListening = true
  document.addEventListener('visibilitychange', () => {
    if (svc.ctx.wakeWant && document.visibilityState === 'visible' && !svc.ctx.wakeSentinel) acquire(svc)
  })
}

async function acquire(svc) {
  if (!svc.state.wakeLock.supported) {
    svc.state.wakeLock.active = false
    return
  }
  try {
    svc.ctx.wakeSentinel = await navigator.wakeLock.request('screen')
    svc.state.wakeLock.active = true
    svc.ctx.wakeSentinel.addEventListener('release', () => {
      svc.ctx.wakeSentinel = null
      svc.state.wakeLock.active = false
      // 系统释放后若仍需要且页面可见，稍后重新获取
      if (svc.ctx.wakeWant && document.visibilityState === 'visible') setTimeout(() => acquire(svc), 500)
    })
  } catch {
    svc.ctx.wakeSentinel = null
    svc.state.wakeLock.active = false
  }
}

/**
 * 设置常亮意愿并获取/释放。
 * @param {ServiceInstance} svc
 * @param {boolean} on
 */
export function setWakeWant(svc, on) {
  svc.ctx.wakeWant = on
  if (on) acquire(svc)
  else releaseWake(svc)
}

/**
 * 释放常亮。
 * @param {ServiceInstance} svc
 */
export function releaseWake(svc) {
  svc.ctx.wakeWant = false
  if (svc.ctx.wakeSentinel) {
    try {
      svc.ctx.wakeSentinel.release()
    } catch {
      /* noop */
    }
    svc.ctx.wakeSentinel = null
  }
  svc.state.wakeLock.active = false
}
