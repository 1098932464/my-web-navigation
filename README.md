# petal-map-navi · 花瓣地图移动端导航（monorepo）

华为花瓣地图（Petal Maps）移动端导航：**packages/service** 纯 JS 逻辑层（零框架）+ **packages/web** Vue 组件与 demo。H5 Geolocation 定位、多路线规划、车头朝上导航、偏移提醒/自动重算、信号弱/超速/接近/到达提醒、附近停车场、已走过灰段、地址搜索选点。

## 仓库结构

```
packages/
  service/   petal-map-service：纯 JS（零框架）。SDK 加载/路径规划/地点搜索/定位/覆盖物/语音/常亮/
             导航编排(domain)/纯函数(utils)/纯 JS 可观察 store(Proxy+订阅)
  web/       petal-map-web：Vue 组件(按需导出)+composables+demo(app/)；vue 桥接把 service store 同步为 reactive
scripts/e2e.mjs   端到端自测（真实 Chrome）
```

## 职责与引入

- **service（纯 JS，可独立 npm publish）**：不 import vue/任何 UI 框架；状态为纯 JS 可观察 store（`subscribe` 订阅变更）。key 由使用方注入 `window.__HW_MAP_KEY__`（service 不含 key）。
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

```bash
pnpm install
cp packages/web/public/key.example.js packages/web/public/key.js  # 填 key（gitignore）
pnpm dev          # web demo http://localhost:5173
pnpm build        # service lib + web demo(dist)
pnpm build:web:lib# web 组件库 lib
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
