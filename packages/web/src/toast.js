// web 层 toast 呈现（service 只发事件/抛错，不做 UI）
import { store } from './store.js'

let toastId = 0
export function toast(text, type = 'info', duration = 2600) {
  const id = ++toastId
  store.toasts.push({ id, text, type })
  setTimeout(() => {
    const i = store.toasts.findIndex((t) => t.id === id)
    if (i >= 0) store.toasts.splice(i, 1)
  }, duration)
}
