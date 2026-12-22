// petal-map-web 组件库构建：ESM + preserveModules，external vue 与 service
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
        store: 'src/store.js',
        speech: 'src/speech.js',
        toast: 'src/toast.js',
        composables: 'src/composables.js',
        'components/MapCanvas': 'src/components/MapCanvas.vue',
        'components/PlanPanel': 'src/components/PlanPanel.vue',
        'components/RouteSheet': 'src/components/RouteSheet.vue',
        'components/NaviHud': 'src/components/NaviHud.vue',
        'components/ArriveCard': 'src/components/ArriveCard.vue',
        'components/ToastHost': 'src/components/ToastHost.vue',
        'components/ManeuverIcon': 'src/components/ManeuverIcon.vue',
        'components/UiIcon': 'src/components/UiIcon.vue'
      },
      formats: ['es'],
      fileName: 'index'
    },
    rollupOptions: {
      external: ['vue', 'petal-map-service', /^petal-map-service\//],
      output: { preserveModules: true, preserveModulesRoot: 'src', entryFileNames: '[name].js' }
    }
  }
})
