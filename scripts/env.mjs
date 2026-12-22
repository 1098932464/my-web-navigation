// 脚本共享环境解析：仓库根 / Chrome 路径 / 基础 URL，避免硬编码绝对路径
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'

export const repoRoot = fileURLToPath(new URL('..', import.meta.url))

export function resolveChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA && process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ]
  for (const c of candidates) if (c && existsSync(c)) return c
  throw new Error('未找到 Chrome，请设置环境变量 CHROME_PATH 指向 chrome 可执行文件')
}

export const baseUrl = (envName = 'E2E_URL', fallback = 'http://localhost:5173/') =>
  process.env[envName] || fallback
