// 卫星信号弱判定（accuracy 阈值 + 更新间隔/错误码，防抖）与信号阈值设置。
import { store } from '../store'
import { SIGNAL } from '../config'
import { ctx } from './context'

export function startSignalTimer() {
  if (ctx.signalTimer != null) return
  ctx.signalTimer = setInterval(evaluateSignal, SIGNAL.tickMs)
}

export function clearSignalTimer() {
  if (ctx.signalTimer != null) {
    clearInterval(ctx.signalTimer)
    ctx.signalTimer = null
  }
}

export function resetSignal() {
  ctx.sigBad = 0
  ctx.sigGood = 0
  store.signal.weak = false
  store.signal.reason = ''
  store.signal.stale = false
  store.signal.error = ''
  store.signal.errorCode = 0
  store.signal.accuracy = null
}

export function evaluateSignal() {
  // 模拟导航或非持续定位时不做信号判定
  if (store.navi.simulate || !store.watching) {
    resetSignal()
    return
  }
  const now = Date.now()
  const stale = ctx.lastRealFixAt > 0 && now - ctx.lastRealFixAt > SIGNAL.staleMs
  const acc = store.signal.accuracy
  const badAcc = acc != null && acc > store.settings.signalThreshold
  const errBad = store.signal.errorCode === 2 || store.signal.errorCode === 3
  store.signal.stale = stale
  const reason = stale
    ? '定位更新中断'
    : errBad
      ? '定位超时/不可用'
      : badAcc
        ? `精度约±${Math.round(acc)}米`
        : ''
  if (stale || badAcc || errBad) {
    ctx.sigBad++
    ctx.sigGood = 0
    if (ctx.sigBad >= SIGNAL.badTicks) {
      store.signal.weak = true
      store.signal.reason = reason
    }
  } else {
    ctx.sigGood++
    ctx.sigBad = 0
    if (ctx.sigGood >= SIGNAL.goodTicks) {
      store.signal.weak = false
      store.signal.reason = ''
    }
  }
}

export function setSignalThreshold(v) {
  store.settings.signalThreshold = v
  evaluateSignal()
}
