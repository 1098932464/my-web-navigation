# petal-map-navi · 花瓣地图移动端导航

基于 **Vue 3 + Vite** 的移动端网页导航应用：华为花瓣地图（Petal Maps）JavaScript API 做底图与路径规划，**H5 Geolocation API** 获取/持续跟踪位置。支持多路线选择、车头朝上导航、路线偏移提醒与自动重算、卫星信号弱提醒、超速/接近/到达提醒、附近停车场推荐、已走过路段灰显、地址搜索选点等。

## 功能

- **定位**：H5 `getCurrentPosition` + `watchPosition`（高精度、权限/超时/信号弱中文提示）。
- **规划**：驾车/步行/骑行，驾车多方案；起终点双输入位 + 地址搜索（HWSiteService）+ 地图点选 + 交换 + 一键当前位置。
- **导航**：车头朝上（地图随路线切线旋转、车标朝上）/ 朝北总览；转向引导、剩余/ETA、车速环；偏移提醒 + 自动重算；接近/到达提醒；超速提醒；已走过灰段。
- **航向**：唯一来源 = 吸附进度处路线切线（顶点插值过弯平滑 + 段滞回防提前跳段），无多源融合、无陀螺依赖。
- **其它**：屏幕常亮（Wake Lock）、提醒震动、GCJ-02 自动纠偏、矢量/栅格底图切换、卡尔曼位置平滑。

## 技术栈

Vue 3（`<script setup>`）· Vite 7 · 华为花瓣地图 JS SDK（HWMap / HWDirectionsService / HWSiteService / HWNaviLine / HWPolyline / HWMarker）· H5 Geolocation / Wake Lock / Web Speech。

## 快速开始

```bash
pnpm install        # 或 npm install
cp public/key.example.js public/key.js   # 填入你的华为地图 JS API key（key.js 已 gitignore）
pnpm dev            # http://localhost:5173
pnpm build          # 生产构建到 dist/
pnpm preview        # 预览生产构建
```

### 配置 key（必需）

key **不入库**。复制 `public/key.example.js` 为 `public/key.js`（已 gitignore），填入你在 [华为 AGC](https://developer.huawei.com/consumer/cn/) 申请的地图 JS API key：

```js
window.__HW_MAP_KEY__ = '你的key'
```

缺失 `key.js` 时应用降级为占位符、不报错（地图不可用）。`index.html` 通过 fetch 静默注入 `key.js`。

### 定位需安全上下文

H5 定位仅在 **HTTPS 或 localhost** 可用。手机局域网调试请改用 HTTPS（内网穿透/反向代理），否则浏览器禁止定位（页面会提示）。

## 脚本

| 命令 | 说明 |
|---|---|
| `pnpm dev` | 开发服务器（host 开放，含 Windows 友好 watch） |
| `pnpm build` | 生产构建（vue 独立分包 + 面板异步加载） |
| `pnpm preview` | 预览生产构建（静态资源长缓存头） |

## 目录结构

```
src/
  core/                # 纯逻辑层（不依赖 Vue 渲染）
    config.js          # 常量/阈值（key 仅占位符，真实 key 走 public/key.js）
    store/             # reactive 状态 + toast
    actions.js         # 薄 facade：聚合 domain 导出
    domain/            # 领域编排：context/coord/map/location/navigation/planning/search/parking/signal/settings
    services/          # SDK/外部 API 封装：hwmap/geolocation/directions/search/speech/wakelock/overlays
    utils/             # 纯函数：geo/route/format/kalman
  ui/                  # Vue 组件层（逐个按需导出，不全局注册）+ composables + styles.css
  app/                 # demo 入口（main.js / App.vue）
  index.js             # 库根入口（core + ui）
public/
  key.example.js       # key 示例（可提交）
  key.js               # 本地真实 key（gitignore）
  icons/               # 车标/起终点/定位点 SVG
  sdk-probe.html       # 开发探针：SDK 旋转/手势约定验证
  nav-probe.html       # 开发探针：真实路线转弯逐帧验证（需本地 real-route.json）
```

## 按需引入（库模式）

`pnpm build:lib` 产出 ESM `lib/`（`preserveModules` 保留模块结构，`vue` 为 external），支持子路径按需引入：

```js
// 纯路径规划请求（不依赖地图 UI / store）：需先加载 SDK
import { loadHWMapSdk } from 'petal-map-navi/services'
import { planRoute } from 'petal-map-navi/directions'
await loadHWMapSdk() // 读取 public/key.js 注入的 key
const result = await planRoute({
  origin: { lat: 31.82, lng: 117.22 },
  destination: { lat: 31.86, lng: 117.28 },
  mode: 'driving', // driving | walking | bicycling
  alternatives: true // 驾车多方案
})
// result 为 SDK 原始 DirectionsResult（routes[].paths[].steps[]…），自行渲染或处理

// './planning' 与 './directions' 区别：
//   './directions' = 纯请求封装（planRoute），无 store/地图编排，返回 SDK 原始结果
//   './planning'   = 带 store/地图编排（plan/selectRoute/setDestination/swap…），驱动 demo 状态与覆盖物

// 只要地图初始化 / 导航 / 定位 / 搜索逻辑（不引组件）
import { initMap } from 'petal-map-navi/map'
import { startNavi, stopNavi } from 'petal-map-navi/navigation'
import { refreshLocation, startWatch } from 'petal-map-navi/location'
import { openSearch, doSearch } from 'petal-map-navi/search'
import { haversine, tangentSmooth } from 'petal-map-navi/utils'

// 组合式 API（不用内置组件时直接驱动 core）
import { useNavigation, useSearch } from 'petal-map-navi/composables'

// 按需引组件 + 样式
import { NaviHud, MapCanvas } from 'petal-map-navi/components'
import 'petal-map-navi/styles.css'

// 或全量
import * as petal from 'petal-map-navi'
```

core 为纯逻辑（store 用 Vue reactivity，但不依赖渲染）；ui 组件只读 store + 调薄 action，props/emits 清晰、不全局注册；app 为 demo。`sideEffects` 仅声明 CSS。

### 子路径一览与依赖

| 子路径 | 内容 | 依赖 |
|---|---|---|
| `.` | core + ui 全量 | vue |
| `./core` | actions + store + config + utils 桶 | vue(reactivity) |
| `./map` | 地图初始化/重建/手势/朝向/底图切换 | store、hwmap(SDK+key) |
| `./navigation` | 导航状态机（开始/退出/跟随/偏移重算/到达/模拟） | store、location、planning、speech、wakelock |
| `./location` | 定位 watch/刷新/门限/卡尔曼/吸附/航向 | store、geolocation、signal |
| `./search` | 搜索编排（openSearch/doSearch/pick/setCurrentAs） | store、search-service(SDK) |
| `./planning` | 规划编排（plan/selectRoute/setDestination/swap） | store、directions(SDK)、overlays |
| `./signal` / `./settings` / `./parking` | 信号弱判定 / 设置开关 / 停车场推荐 | store |
| `./directions` | **纯路径规划请求** planRoute | 需先 loadHWMapSdk |
| `./search-service` | 纯地点搜索/地理编码请求 | 需先 loadHWMapSdk |
| `./hwmap` | SDK 加载 loadHWMapSdk / createMap | key 注入(window.__HW_MAP_KEY__) |
| `./geolocation` | H5 定位纯封装 | 无 |
| `./speech` | Web Speech 播报纯封装 | 无 |
| `./wakelock` | 屏幕常亮封装 | store |
| `./overlays` | 地图覆盖物（标记/路线/已走灰段） | hwmap(SDK) + 传入 map 实例 |
| `./services` | 以上 services 桶 | 视各模块 |
| `./utils` | 纯函数 geo/route/format/kalman | 无 |
| `./composables` | usePetalMap/useMap/useLocation/useNavigation/useSearch/usePlanning | core |
| `./components` | 组件桶 + composables + 样式 | vue、core |
| `./components/<Name>` | 单个组件（MapCanvas/PlanPanel/RouteSheet/NaviHud/ArriveCard/ToastHost/ManeuverIcon/UiIcon） | vue、core；样式另引 `./styles.css` |
| `./styles.css` | 样式 | 无 |

### 各功能单独引入示例

```js
// 定位（纯 H5，无 SDK）
import { getCurrentPosition, startWatch, stopWatch } from 'petal-map-navi/geolocation'
// 语音播报
import { speak, setVoiceEnabled } from 'petal-map-navi/speech'
// 屏幕常亮
import { setWakeWant, releaseWake } from 'petal-map-navi/wakelock'
// 地图覆盖物（需先有 map 实例）
import { Overlays } from 'petal-map-navi/overlays'
// 纯地点搜索
import { search, searchParking } from 'petal-map-navi/search-service'
// 单组件 + 样式
import NaviHud from 'petal-map-navi/components/NaviHud'
import 'petal-map-navi/styles.css'
```

## 已知限制

- 航向/绑路为**本地地图匹配**（吸附到规划路线切线）；华为 `snapToRoads` 仅 HarmonyOS ArkTS 端提供，Web 无浏览器可用接口。
- 部分浏览器（如某些 iOS Safari 矢量底图）`setHeading` 不生效：运行时检测后**诚实降级朝北 + 车标指行进**并提示。
- 真实逐路限速数据 JS SDK 未必提供，超速按可设阈值判定。
- 陀螺仪辅助已移除（航向单一来源更稳定）；无 IMU 依赖。
- 探针页 `nav-probe.html` 依赖本地 `real-route.json`（gitignore），缺失时提示而非报错。

## 许可证

[MIT](./LICENSE)
