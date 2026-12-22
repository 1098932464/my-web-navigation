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

## 索引（一功能一示例）

每个示例顶部 `<pre>` 展示 import 语句与最小调用，页面可交互观察。

| 功能 | 子路径 | 示例 |
|---|---|---|
| 地图渲染 | service/hwmap | [map-render](./map-render.html) |
| 地图生命周期/底图切换/dispose | service/map | [map](./map.html) |
| 路径规划请求+画线 | service/directions | [route-planning](./route-planning.html) |
| 规划编排/选路/交换 | service/planning | [planning](./planning.html) |
| 定位/_watch/吸附 | service/location | [location](./location.html) |
| H5 定位纯封装 | service/geolocation | [geolocation](./geolocation.html) |
| 地点搜索请求 | service/search-service | [search](./search.html) |
| 搜索编排/选结果 | service/search | [search-domain](./search-domain.html) |
| 导航状态机+模拟 | service/navigation | [navigation](./navigation.html) |
| 覆盖物 | service/overlays | [overlays](./overlays.html) |
| 停车场推荐 | service/parking | [parking](./parking.html) |
| 信号弱判定 | service/signal | [signal](./signal.html) |
| 设置开关 | service/settings | [settings](./settings.html) |
| 坐标纠偏 | service/coord | [coord](./coord.html) |
| 屏幕常亮 | service/wakelock | [wakelock](./wakelock.html) |
| 错误/重试/取消 | service/errors + infra | [errors](./errors.html) |
| 配置注入/校验 | service/config | [config](./config.html) |
| 实例工厂/多实例/事件 | service/createService | [createService](./createService.html) |
| i18n 切换/自定义 | service/i18n | [i18n](./i18n.html) |
| 纯函数 geo/format/kalman/route | service/utils | [utils-geo](./utils-geo.html) |
| services 桶 | service/services | [services](./services.html) |
| 语音播报 | web/speech | [speech](./speech.html) |
| 组合式 API | web/composables | [web-composables](./web-composables.html) |
| vue 响应式 store | web/store | [web-store](./web-store.html) |
| toast + ToastHost | web/toast + components | [web-toast](./web-toast.html) |
| 组件逐个引入 | web/components/<Name> | [web-components](./web-components.html) |
| 全功能组件 | web IIFE 全量 | [full-app](./full-app.html) / [basic](./basic.html) |

CDN 方式见 [full-app](./full-app.html)（`dist-iife/petal-nav.iife.js` + `PetalNav.mount`）。
