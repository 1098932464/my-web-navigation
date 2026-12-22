// 静态服务 repo 根，供 examples/ 以 http 运行（ESM/importmap 需 http，file:// 被 CORS 拦）
// 运行：node scripts/serve-examples.mjs  → http://localhost:4173/examples/
import http from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { repoRoot } from './env.mjs'

const ROOT = repoRoot
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' }

export function startServer(port = Number(process.env.EXAMPLES_PORT) || 4173) {
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0])
    const file = join(ROOT, path === '/' ? 'examples/index.html' : path)
    if (!existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404); res.end('not found'); return
    }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  return new Promise((resolve) => server.listen(port, () => resolve(server)))
}

if (process.argv[1] && process.argv[1].endsWith('serve-examples.mjs')) {
  startServer().then((s) => console.log('examples: http://localhost:' + s.address().port + '/examples/'))
}
