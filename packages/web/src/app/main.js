import { createApp } from 'vue'
import App from './App.vue'
import '../styles.css'

createApp(App).mount('#app')

// 仅开发模式暴露调试钩子供 e2e 读取（直接暴露 service 纯 JS store/ctx）
if (import.meta.env.DEV) {
  import('petal-map-service').then(({ store, ctx }) => {
    window.__petalDebug = { store, ctx }
  })
}
