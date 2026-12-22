// petal-map-service 库构建：纯 JS ESM + preserveModules，零框架依赖
import { defineConfig } from 'vite'

const entry = {
  index: 'src/index.js',
  createService: 'src/createService.js',
  errors: 'src/errors.js',
  i18n: 'src/i18n.js',
  config: 'src/config.js',
  'utils/index': 'src/utils/index.js',
  'domain/context': 'src/domain/context.js',
  'domain/coord': 'src/domain/coord.js',
  'domain/map': 'src/domain/map.js',
  'domain/coord': 'src/domain/coord.js',
  'domain/location': 'src/domain/location.js',
  'domain/navigation': 'src/domain/navigation.js',
  'domain/planning': 'src/domain/planning.js',
  'domain/search': 'src/domain/search.js',
  'domain/signal': 'src/domain/signal.js',
  'domain/settings': 'src/domain/settings.js',
  'domain/parking': 'src/domain/parking.js',
  'services/index': 'src/services/index.js',
  'services/hwmap': 'src/services/hwmap.js',
  'services/directions': 'src/services/directions.js',
  'services/search': 'src/services/search.js',
  'services/geolocation': 'src/services/geolocation.js',
  'services/wakelock': 'src/services/wakelock.js',
  'services/overlays': 'src/services/overlays.js'
}

export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'lib',
    emptyOutDir: true,
    lib: { entry, formats: ['es'], fileName: 'index' },
    rollupOptions: {
      external: [],
      output: { preserveModules: true, preserveModulesRoot: 'src', entryFileNames: '[name].js' }
    }
  }
})
