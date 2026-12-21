import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 生产预览时为带哈希的静态资源加长缓存头（index.html 不缓存）
function assetCacheHeaders() {
  return {
    name: 'asset-cache-headers',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        }
        next()
      })
    }
  }
}

export default defineConfig({
  plugins: [vue(), assetCacheHeaders()],
  base: './',
  server: {
    host: true,
    port: 5173,
    allowedHosts: ['.loca.lt'],
    watch: {
      // Windows 下编辑器原子写入会产生瞬时 .tmp 文件，原生 fs.watch 易触发 EBUSY；
      // 忽略临时文件并改用轮询，避免开发服务器崩溃。
      ignored: ['**/*.tmp', '**/*.tmpdir/**', '**/node_modules/**', '**/.docs/**', '**/.git/**', '**/dist/**'],
      usePolling: true,
      interval: 300
    }
  },
  build: {
    target: 'es2018',
    rollupOptions: {
      output: {
        // vue 运行时单独分包，利于跨版本缓存
        manualChunks: { vue: ['vue'] }
      }
    }
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: ['.loca.lt']
  }
})
