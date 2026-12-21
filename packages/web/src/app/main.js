import { createApp } from 'vue'
import App from './App.vue'
import '../styles.css'

createApp(App).mount('#app')

// 仅开发模式暴露调试钩子供 e2e 读取（web vue store + service ctx）
if (import.meta.env.DEV) {
  import('../store.js').then(({ store }) => {
    import('petal-map-service').then(({ ctx }) => {
      window.__petalDebug = { store, ctx }
    })
  })
}
