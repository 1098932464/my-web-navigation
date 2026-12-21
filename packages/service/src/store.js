// service 不持有状态实现：状态由调用方（web 的 vue reactive store）注入。
// store 为 ES module live binding：bindState 后所有 domain 模块读到调用方状态对象。
// service 零框架、零自定义可观察机制； mutate 注入状态即触发调用方响应式。
export let store = null

export function bindState(s) {
  store = s
}

let toastId = 0
export function toast(text, type = 'info', duration = 2600) {
  if (!store) return
  const id = ++toastId
  store.toasts.push({ id, text, type })
  setTimeout(() => {
    const i = store.toasts.findIndex((t) => t.id === id)
    if (i >= 0) store.toasts.splice(i, 1)
  }, duration)
}
