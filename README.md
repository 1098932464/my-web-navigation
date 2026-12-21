# petal-map-navi · 花瓣地图移动端导航（monorepo）

华为花瓣地图（Petal Maps）移动端导航：**packages/service** 纯 JS 逻辑层（零框架）+ **packages/web** Vue 组件与 demo。H5 Geolocation 定位、多路线规划、车头朝上导航、偏移提醒/自动重算、信号弱/超速/接近/到达提醒、附近停车场、已走过灰段、地址搜索选点。

## 仓库结构

```
packages/
  service/   petal-map-service：纯 JS 地图/导航逻辑（零框架、无自定义可观察状态）。SDK 加载/路径规划/
             地点搜索/定位/覆盖物/语音/常亮/导航编排(domain)/纯函数(utils)；状态由调用方注入(bindState)
  web/       petal-map-web：Vue 组件(按需导出)+composables+demo(app/)；**vue reactive 直管全部状态**并注入 service
scripts/e2e.mjs   端到端自测（真实 Chrome）
```

## 职责与引入

- **service（纯 JS 地图逻辑，可独立 npm publish）**：不 import vue/任何 UI 框架、无 Proxy/subscribe 自定义状态；函数纯输入输出或 mutate 调用方注入的状态（`bindState(state)`）。key 由使用方注入 `window.__HW_MAP_KEY__`（service 不含 key）。
- **web（Vue + 状态 + 渲染）**：`src/store.js` 用 vue `reactive` 直管全部状态并 `bindState` 注入 service；组件读 vue state；调用 service 后状态自动响应式更新。
  ```js
  import { loadHWMapSdk } from 'petal-map-service/hwmap'
  import { planRoute } from 'petal-map-service/directions'
  import { getCurrentPosition, startWatch } from 'petal-map-service/geolocation'
  import { store, subscribe, startNavi, initMap } from 'petal-map-service'
  window.__HW_MAP_KEY__ = '你的key'
  await loadHWMapSdk()
  const result = await planRoute({ origin, destination, mode: 'driving', alternatives: true })
  subscribe(() => { /* store 变更回调 */ })
  ```
- **web（Vue 组件 + demo）**：仅通过 import service 使用逻辑；`src/store.js` 桥接 service store → vue reactive 镜像；组件只读镜像 + 调 service actions。
  ```js
  import { NaviHud, MapCanvas, useNavigation } from 'petal-map-web'
  import 'petal-map-web/styles.css'
  ```

### service 子路径

`.` `./store` `./config` `./actions` `./utils` `./map` `./navigation` `./location` `./search` `./planning` `./signal` `./settings` `./parking` `./directions`(纯请求) `./search-service`(纯请求) `./hwmap` `./geolocation` `./speech` `./wakelock` `./overlays` `./services`

### web 子路径

`.` `./store`(reactive 镜像) `./composables` `./components/<Name>`(MapCanvas/PlanPanel/RouteSheet/NaviHud/ArriveCard/ToastHost/ManeuverIcon/UiIcon) `./styles.css`

依赖提示：`directions`/`search-service` 需先 `loadHWMapSdk`；`overlays` 需 hwmap(SDK)+传入 map 实例；`wakelock` 依赖 store；`geolocation`/`speech` 无外部依赖。

## 快速开始

### npm（Vue 项目，开箱即用）

```bash
npm i petal-map-web petal-map-service vue
```

```js
import { createApp } from 'vue'
import PetalNav, { PetalNavigation } from 'petal-map-web'
import 'petal-map-web/styles.css' // 或靠插件自动注入

const app = createApp({
  components: { PetalNavigation },
  template: `<PetalNavigation :api-key="key" @arrive="onArrive" @route-planned="onRoutes" />`
})
app.use(PetalNav, { key: '你的华为地图key' }) // 插件注入 key + 自动注入样式
app.mount('#app')
```

或免构建 mount：`import { mount } from 'petal-map-web'; mount('#app', { key: '...' })`。

### CDN / script 标签（IIFE，免构建）

```html
<div id="app" style="height:100vh"></div>
<script src="./packages/web/dist-iife/petal-nav.iife.js"></script>
<script>
  PetalNav.mount('#app', { key: '你的华为地图key', center: { lat: 31.82, lng: 117.22 }, zoom: 13 })
</script>
```

`pnpm build:iife` 产出单文件（内含 Vue + 样式自动注入），全局 `PetalNav`。见 [examples/basic.html](./examples/basic.html)。

### 全功能组件 props / emits

| Prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| apiKey | String | '' | 华为地图 key（注入 window.__HW_MAP_KEY__） |
| center | {lat,lng} | 北京 | 初始中心 |
| zoom | Number | 12 | 初始缩放 |
| mode | 'driving'\|'walking'\|'bicycling' | driving | 出行方式（v-model:mode） |
| destination | {lat,lng}\|null | null | 终点（v-model:destination） |
| origin | {lat,lng}\|null | null | 起点（默认当前定位） |
| theme | 'light'\|'dark'\|'auto' | auto | 主题（CSS 变量，暗色可选） |
| offRouteThreshold | Number | 50 | 偏移阈值（米） |
| speedLimit | Number | 120 | 超速阈值（km/h） |

| Emit | 载荷 | 时机 |
|---|---|---|
| route-planned | routes[] | 规划完成 |
| nav-start / nav-stop | — | 开始/退出导航 |
| arrive | — | 到达终点 |
| off-route | distance | 判定偏移 |
| error | message | SDK/加载失败 |
| update:destination / update:mode | value | v-model 同步 |

内置零配置状态：SDK loading/失败重试、定位拒绝/弱信号提示、规划 loading、超速/接近/到达横幅、toast。

```bash
pnpm install
cp packages/web/public/key.example.js packages/web/public/key.js  # 填 key（gitignore）
pnpm dev          # web demo http://localhost:5173
pnpm build        # service lib + web demo(dist)
pnpm build:web:lib# web 组件库 lib
pnpm build:iife   # IIFE/CDN 单文件
pnpm e2e          # 端到端自测（需 dev server + key）
```

key 不入库：`packages/web/public/key.js`（gitignore）注入 `window.__HW_MAP_KEY__`；缺失静默降级占位不报错。定位需 HTTPS/localhost。

## 已知限制

- 航向/绑路为本地地图匹配（吸附路线切线）；华为 snapToRoads 仅 ArkTS 端，Web 无浏览器接口。
- 部分环境矢量 worker 失败：默认栅格底图，可选矢量（设置切换）。
- 真实逐路限速未必提供，超速按可设阈值。
- 探针页依赖本地 real-route.json（gitignore）。

## 许可证

[MIT](./LICENSE)
