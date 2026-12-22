# examples · 逐功能独立引入示例

每个示例**只 import 对应子路径**，证明可独立引入运行。不含真实密钥：SDK 类示例通过本地 `packages/web/public/key.js`（gitignore）注入 key；缺失时降级占位（地图不可用但示例不报错）。

## 运行

ESM/importmap 需 http（file:// 被 CORS 拦）：

```bash
pnpm build          # 先产出 service lib / web lib / iife
pnpm examples:serve # http://localhost:4173/examples/
pnpm test:examples  # headless 逐示例 smoke
```

## 索引

| 示例 | 引入子路径 | 演示 |
|---|---|---|
| [map-render](./map-render.html) | service/hwmap | 仅地图渲染 |
| [route-planning](./route-planning.html) | service/directions (+hwmap 加载SDK) | 仅规划 + canvas 画线（无地图 UI） |
| [geolocation](./geolocation.html) | service/geolocation | 仅单次/持续定位 |
| [search](./search.html) | service/search-service (+hwmap) | 仅地点搜索 |
| [navigation](./navigation.html) | service/createService + navigation + utils | 仅导航状态机+模拟（无地图 UI） |
| [overlays](./overlays.html) | service/hwmap + overlays | 仅覆盖物（起终点/路线/车标） |
| [speech](./speech.html) | web/speech | 仅语音播报 |
| [wakelock](./wakelock.html) | service/createService + wakelock | 仅屏幕常亮 |
| [i18n](./i18n.html) | service/i18n | 仅切换/自定义语言包 |
| [utils-geo](./utils-geo.html) | service/utils | 仅纯函数 |
| [full-app](./full-app.html) | web IIFE 全量 | 全功能组件开箱即用 |

CDN 方式见 [full-app](./full-app.html)（`dist-iife/petal-nav.iife.js` + `PetalNav.mount`）。
