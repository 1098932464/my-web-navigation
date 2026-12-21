import { createApp } from 'vue'
import App from './App.vue'
import '../styles.css'
import { initOnlineWatch } from '../online.js'

createApp(App).mount('#app')
initOnlineWatch()

// 仅开发模式暴露调试钩子供 e2e 读取（web vue store + service ctx）
if (import.meta.env.DEV) {
  import('../store.js').then(({ store }) => {
    import('../service.js').then(({ default: svc }) => {
      import('petal-map-service').then(({ setLocale }) => {
        window.__petalDebug = { store, ctx: svc.ctx, setLocale, svc }
      })
    })
  })
}
