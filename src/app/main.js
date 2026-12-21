import { createApp } from 'vue'
import App from './App.vue'
import '../ui/styles.css'

createApp(App).mount('#app')

// 仅开发模式暴露调试钩子，供 e2e 自测读取状态（生产构建不暴露）
if (import.meta.env.DEV) {
  import('../core/store/index.js').then(({ store }) => {
    import('../core/domain/context.js').then(({ ctx }) => {
      window.__petalDebug = { store, ctx }
    })
  })
}
