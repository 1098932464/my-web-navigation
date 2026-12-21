// IIFE/CDN 构建：单文件含 Vue + 样式注入，script 标签开箱即用（全局 PetalNav）
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: 'dist-iife',
    emptyOutDir: true,
    lib: { entry: 'src/index.js', formats: ['iife'], name: 'PetalNav', fileName: 'petal-nav' },
    rollupOptions: { external: [] }
  }
})
