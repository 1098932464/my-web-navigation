// 库构建：ESM + preserveModules 保留模块结构，便于 tree-shaking / 按需引入。
// 多入口保证各子路径桶模块真实产出；publicDir 关闭避免把本地 key.js 等拷进 lib。
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  publicDir: false,
  build: {
    outDir: 'lib',
    emptyOutDir: true,
    lib: {
      entry: {
        index: 'src/index.js',
        'core/index': 'src/core/index.js',
        'core/utils/index': 'src/core/utils/index.js',
        'ui/index': 'src/ui/index.js',
        'ui/composables': 'src/ui/composables.js',
        'core/domain/map': 'src/core/domain/map.js',
        'core/domain/navigation': 'src/core/domain/navigation.js',
        'core/domain/location': 'src/core/domain/location.js',
        'core/domain/search': 'src/core/domain/search.js',
        'core/domain/planning': 'src/core/domain/planning.js',
        'core/domain/signal': 'src/core/domain/signal.js',
        'core/domain/settings': 'src/core/domain/settings.js',
        'core/domain/parking': 'src/core/domain/parking.js',
        'core/services/directions': 'src/core/services/directions.js',
        'core/services/index': 'src/core/services/index.js',
        'core/services/hwmap': 'src/core/services/hwmap.js',
        'core/services/geolocation': 'src/core/services/geolocation.js',
        'core/services/speech': 'src/core/services/speech.js',
        'core/services/wakelock': 'src/core/services/wakelock.js',
        'core/services/overlays': 'src/core/services/overlays.js',
        'core/services/search': 'src/core/services/search.js',
        'ui/components/MapCanvas': 'src/ui/components/MapCanvas.vue',
        'ui/components/PlanPanel': 'src/ui/components/PlanPanel.vue',
        'ui/components/RouteSheet': 'src/ui/components/RouteSheet.vue',
        'ui/components/NaviHud': 'src/ui/components/NaviHud.vue',
        'ui/components/ArriveCard': 'src/ui/components/ArriveCard.vue',
        'ui/components/ToastHost': 'src/ui/components/ToastHost.vue',
        'ui/components/ManeuverIcon': 'src/ui/components/ManeuverIcon.vue',
        'ui/components/UiIcon': 'src/ui/components/UiIcon.vue'
      },
      formats: ['es'],
      fileName: 'index'
    },
    rollupOptions: {
      external: ['vue'],
      output: {
        preserveModules: true,
        preserveModulesRoot: 'src',
        entryFileNames: '[name].js'
      }
    }
  }
})
