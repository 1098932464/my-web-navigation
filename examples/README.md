# examples · 逐功能独立引入示例

每个示例**只 import 对应子路径**，证明可独立引入运行。不含真实密钥：SDK 类示例通过本地 `packages/web/public/key.js`（gitignore）注入 key；缺失时降级占位（地图不可用但示例不报错）。

## key 配置（必看）

```bash
cp packages/web/public/key.example.js packages/web/public/key.js
# 编辑 key.js 填入你的华为地图 JS API key（key.js 已 gitignore，不入库）
```

缺 key 时地图类示例会显示**醒目橙色配置提示**（不会默默空白）；填好 key 刷新即见基础地图。

## 运行（无需手动 build）

service 示例的 importmap 直接映射 **service 源码 ESM**（纯 JS、相对导入带 .js），无需构建 lib；仅 full-app 用 IIFE，`examples:serve`/`test:examples` 会**自动 build:iife**。

ESM/importmap 需 http（file:// 被 CORS 拦）：

```bash
pnpm examples:serve # 自动 build:iife 后 http://localhost:4173/examples/
pnpm test:examples  # headless 逐示例 smoke（自动 build:iife）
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
