// petal-map-web demo 构建/开发：alias 指向 service 源码（免预构建），vue 独立分包
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'

const serviceSrc = fileURLToPath(new URL('../service/src', import.meta.url))

export default defineConfig({
  plugins: [vue()],
  base: './',
  resolve: {
    alias: [
      { find: /^petal-map-service\/utils$/, replacement: serviceSrc + '/utils/index.js' },
      { find: /^petal-map-service$/, replacement: serviceSrc + '/index.js' }
    ]
  },
  server: {
    host: true,
    port: 5173,
    allowedHosts: ['.loca.lt'],
    watch: {
      ignored: ['**/*.tmp', '**/*.tmpdir/**', '**/node_modules/**', '**/.docs/**', '**/.git/**', '**/dist/**', '**/lib/**'],
      usePolling: true,
      interval: 300
    }
  },
  build: {
    target: 'es2018',
    outDir: 'dist',
    rollupOptions: { output: { manualChunks: { vue: ['vue'] } } }
  },
  preview: { host: true, port: 4173, allowedHosts: ['.loca.lt'] }
})
