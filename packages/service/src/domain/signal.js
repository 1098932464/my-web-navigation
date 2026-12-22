import { t } from '../i18n.js'
// 卫星信号弱判定（accuracy 阈值 + 更新间隔/错误码，防抖）与信号阈值设置。
import { SIGNAL } from '../config.js'

/**
 * 启动信号弱判定轮询。
 * @param {ServiceInstance} svc
 */
export function startSignalTimer(svc, ) {
  if (svc.ctx.signalTimer != null) return
  svc.ctx.signalTimer = setInterval(() => evaluateSignal(svc), SIGNAL.tickMs)
}

/**
 * 停止轮询。
 * @param {ServiceInstance} svc
 */
export function clearSignalTimer(svc, ) {
  if (svc.ctx.signalTimer != null) {
    clearInterval(svc.ctx.signalTimer)
    svc.ctx.signalTimer = null
  }
}

/**
 * 重置信号状态。
 * @param {ServiceInstance} svc
 */
export function resetSignal(svc, ) {
  svc.ctx.sigBad = 0
  svc.ctx.sigGood = 0
  svc.state.signal.weak = false
  svc.state.signal.reason = ''
  svc.state.signal.stale = false
  svc.state.signal.error = ''
  svc.state.signal.errorCode = 0
  svc.state.signal.accuracy = null
}

/**
 * 判定信号弱（精度/间隔/错误码防抖）；弱时发 notify 最后已知位置。
 * @param {ServiceInstance} svc
 */
export function evaluateSignal(svc, ) {
  // 模拟导航或非持续定位时不做信号判定
  if (svc.state.navi.simulate || !svc.state.watching) {
    resetSignal(svc, )
    return
  }
  const now = Date.now()
  const stale = svc.ctx.lastRealFixAt > 0 && now - svc.ctx.lastRealFixAt > SIGNAL.staleMs
  const acc = svc.state.signal.accuracy
  const badAcc = acc != null && acc > svc.state.settings.signalThreshold
  const errBad = svc.state.signal.errorCode === 2 || svc.state.signal.errorCode === 3
  svc.state.signal.stale = stale
  const reason = stale
    ? t('sig.stale')
    : errBad
      ? t('sig.timeout')
      : badAcc
        ? t('sig.acc', { m: Math.round(acc) })
        : ''
  if (stale || badAcc || errBad) {
    svc.ctx.sigBad++
    svc.ctx.sigGood = 0
    if (svc.ctx.sigBad >= SIGNAL.badTicks) {
      if (!svc.state.signal.weak) svc.emit('notify', { key: 'loc.lastKnown', type: 'info' })
      svc.state.signal.weak = true
      svc.state.signal.reason = reason
    }
  } else {
    svc.ctx.sigGood++
    svc.ctx.sigBad = 0
    if (svc.ctx.sigGood >= SIGNAL.goodTicks) {
      svc.state.signal.weak = false
      svc.state.signal.reason = ''
    }
  }
}

/**
 * 信号弱精度阈值米。
 * @param {ServiceInstance} svc
 * @param {number} v
 */
export function setSignalThreshold(svc, v) {
  svc.state.settings.signalThreshold = v
  evaluateSignal(svc, )
}
