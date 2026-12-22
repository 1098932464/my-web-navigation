# petal-map-navi · 花瓣地图移动端导航

双包 monorepo：**petal-map-service**（纯 JS 地图/导航逻辑，零框架）+ **petal-map-web**（Vue 组件 + demo）。
架构/数据流/扩展点/错误码/config 详见 [ARCHITECTURE.md](./ARCHITECTURE.md)；service 完整 API 见 [packages/service/API.md](./packages/service/API.md)（`pnpm docs` 从 JSDoc 生成）。

## 快速开始

```bash
pnpm install
cp packages/web/public/key.example.js packages/web/public/key.js   # 填华为地图 key（gitignore）
pnpm dev        # demo http://localhost:5173
pnpm build      # service lib + web demo(dist)
pnpm build:iife # CDN 单文件
pnpm test:e2e   # 主流程自测
```

npm（Vue 项目）：
```js
import PetalNav, { PetalNavigation } from 'petal-map-web'
import 'petal-map-web/styles.css'
app.use(PetalNav, { key: '你的key', locale: 'zh-CN' })
// <PetalNavigation :api-key="key" @arrive="..." />
```

CDN（免构建）：
```html
<div id="app" style="height:100vh"></div>
<script src="./packages/web/dist-iife/petal-nav.iife.js"></script>
<script>PetalNav.mount('#app', { key: '你的key' })</script>
```

纯 JS（不用 Vue）：
```js
import { createService, loadHWMapSdk, planRoute } from 'petal-map-service'
window.__HW_MAP_KEY__ = '你的key'
const svc = createService({ state: myState, locale: 'zh-CN' })
svc.on('notify', (p) => console.log(p.key, p.params))
await loadHWMapSdk(svc.config)
const result = await planRoute({ origin, destination, mode: 'driving', alternatives: true })
```

## 子路径（按需）

service：`.` `./createService` `./errors` `./i18n` `./config` `./utils` `./map` `./navigation` `./location` `./search` `./planning` `./signal` `./settings` `./parking` `./directions` `./search-service` `./hwmap` `./geolocation` `./wakelock` `./overlays` `./services`
web：`.` `./store` `./composables` `./components/<Name>` `./styles.css`

## config（createService 注入，校验+冻结）

`apiKey`（不入库）、`locale`(zh-CN/en-US/自定义 addLocale)、`state`（调用方持有）、`thresholds{offRoute,signal,speedLimit}`、`timeouts{sdk,plan,search}`、`snap/position/headingTau`。默认值见 `service/src/config.js`。

## 错误码

`PetalNavError{code,messageKey,params,retryable,cause}`；网络/超时类自动退避重试，配额/鉴权不重试；`AbortSignal` 取消；`svc.dispose()` 释放资源。完整表见 [ARCHITECTURE.md](./ARCHITECTURE.md#错误码petalnaverrorcode--messagekey--retryable)。

## 示例

逐功能独立引入示例见 [examples/README.md](./examples/README.md)（`pnpm examples:serve` 后访问 http://localhost:4173/examples/）。

## 功能

导航/多路线规划/定位/搜索/偏移重算/信号弱/超速/接近到达/停车场/手势(单指平移双指缩放不旋转)/i18n/主题暗色/按需/CDN。默认配置开箱即用。

## 许可证

[MIT](./LICENSE)
