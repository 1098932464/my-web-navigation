# petal-map-service API

纯 JS 花瓣地图/导航逻辑（零 vue、零 toast、零全局状态）。实例化 `createService(config)`；提示/语音以事件输出；失败抛 `PetalNavError`。
架构见 [ARCHITECTURE.md](../../ARCHITECTURE.md)。本文由 `pnpm docs` 从源码 JSDoc 生成。

> 约定：domain 函数首参 `svc` 为 createService 实例；坐标 `{lat,lng}`；内部统一 WGS-84，进出地图经 coord 纠偏。

## createService(config)

| 键 | 默认 | 说明 |
|---|---|---|
| apiKey | "" | 花瓣 key；空则回退 window.__HW_MAP_KEY__/占位（key 不入库） |
| locale | "zh-CN" | UI/TTS/Intl 语言 |
| thresholds | {"offRoute":50,"signal":50,"speedLimit":120} | offRoute 米 / signal 米 / speedLimit km/h |
| timeouts | {"sdk":30000,"plan":15000,"search":15000} | sdk/plan/search 毫秒 |
| snap | {"maxDist":60,"vertexWindow":12,"segEps":0.5} | 吸附 maxDist/vertexWindow/segEps |
| position | {"maxAccuracy":500,"maxDriftSpeed":120} | 定位门限 maxAccuracy/maxDriftSpeed |
| headingTau | {"turn":0.06,"straight":0.12} | 过弯平滑常数 turn/straight |

配置经类型校验并 `Object.freeze`；类型错误抛 `CONFIG_INVALID`。

## 事件（svc.on）

| 事件 | payload | 说明 |
|---|---|---|
| notify | {key,params?,message?,type?,duration?} | 提示（web 映射 toast，key 经 i18n） |
| announce | {key,params?,message?,priority?} | 语音播报（web 映射 TTS） |
| cancel-announce | — | 打断当前播报 |
| voice-change | boolean | 语音开关变更 |

## 错误码（PetalNavError）

`{code,messageKey,params,retryable,cause}`；retryable 者经 withRetry 指数退避自动重试。

| code | messageKey | retryable |
|---|---|---|
| SDK_LOAD_FAILED | map.sdkLoadFail | 是 |
| SDK_TIMEOUT | map.sdkTimeout | 是 |
| SDK_NOT_READY | map.sdkNotReady | 否 |
| GEO_DENIED | loc.denied | 否 |
| GEO_UNAVAILABLE | loc.unavailable | 是 |
| GEO_TIMEOUT | loc.timeout | 是 |
| GEO_UNSUPPORTED | loc.unsupported | 否 |
| GEO_FAILED | loc.fail | 否 |
| PLAN_FAILED | dir.fail | 否 |
| PLAN_TIMEOUT | dir.timeout | 是 |
| SEARCH_FAILED | search.fail | 否 |
| SEARCH_TIMEOUT | search.timeout | 是 |
| NETWORK | net.offline | 是 |
| OFF_ROUTE | svc.offRouteReroute | 否 |
| BAD_COORD | plan.badCoord | 否 |
| NO_ROUTE_DATA | plan.noCoords | 否 |
| ABORTED | common.cancelled | 否 |
| CONFIG_INVALID | config.badType | 否 |

## 取消与销毁

```js
const ac = new AbortController()
planRoute(req, { signal: ac.signal })   // 中止抛 ABORTED
ac.abort()
svc.dispose()                            // 逆序释放 watch/timer/监听/覆盖物/地图
```

## i18n

```js
setLocale('en-US'); addLocale('ja-JP', { 'plan.plan': 'ルート' }); t('plan.plan')
```

## 纯 JS 使用示例

```js
import { createService, loadHWMapSdk, planRoute } from 'petal-map-service'
window.__HW_MAP_KEY__ = '你的key'
const state = { /* 调用方持有 */ }
const svc = createService({ state, locale: 'zh-CN' })
svc.on('notify', (p) => console.log(p.key, p.params))
svc.on('announce', (p) => console.log('speak', p.key))
await loadHWMapSdk(svc.config)
svc.setManualOrigin({ lat: 31.82, lng: 117.22 }, '起点')
svc.setDestination({ lat: 31.86, lng: 117.28 }, '终点')
await svc.plan()
svc.startNavi()
// ... 导航中 state 被更新、事件被发出
svc.stopNavi()
svc.dispose()
```

## 子路径导出

### `.`

- `APPROACH_DISTANCES`
- `CVKalman`
- `DEFAULT_CONFIG`
- `ERROR_CODES`
- `FALLBACK_CENTER`
- `HW_MAP_KEY_PLACEHOLDER`
- `MAP_HEADING_TAU`
- `MODES`
- `NAVI_DEFAULTS`
- `Overlays`
- `PARKING`
- `POSITION`
- `PetalNavError`
- `SDK_URL`
- `SIGNAL`
- `SNAP`
- `SPEED`
- `actionText`
- `addLocale`
- `bearing`
- `buildRoute`
- `chineseInstruction`
- `createLifecycle`
- `createMap`
- `createService`
- `fmtCoord`
- `fmtDistance`
- `fmtDuration`
- `fmtEta`
- `fmtSpeed`
- `fromLocalXY`
- `gcj02ToWgs84`
- `geocode`
- `getCurrentPosition`
- `getLocale`
- `getMapKey`
- `haversine`
- `initWakeLock`
- `isInChina`
- `lerpAngle`
- `linkAbort`
- `loadHWMapSdk`
- `locales`
- `nearestOnRoute`
- `normalizeAction`
- `offsetPoint`
- `onLocale`
- `planRoute`
- `pointAtProgress`
- `releaseWake`
- `search`
- `searchByText`
- `searchParking`
- `setLocale`
- `setWakeWant`
- `startWatch`
- `stopWatch`
- `t`
- `tangentAtProgress`
- `tangentSmooth`
- `toDeg`
- `toLocalXY`
- `toRad`
- `wgs84ToGcj02`
- `withRetry`

### `./createService`

```js
export function createService(options = {})
```
创建 service 实例（纯 JS，无全局状态）。config 校验+冻结；state 由调用方注入；事件输出提示/语音。
- **param** {Object} [options] 配置见 DEFAULT_CONFIG；options.state 为调用方状态对象
- **returns** {ServiceInstance} { config, ctx, state, on, emit, lifecycle, dispose, ...domainActions }
- **throws** {PetalNavError} CONFIG_INVALID 配置类型错误

### `./errors`

- `ERROR_CODES`
- `PetalNavError`

### `./i18n`

```js
export function setLocale(locale)
```
切换 locale（UI/TTS/Intl 随之）。
- **param** {string} locale 已注册语言码
- **returns** {boolean} 是否切换成功

```js
export function getLocale()
```
当前 locale。
- **returns** {string}

```js
export function addLocale(locale, pack)
```
注册/合并自定义语言包（缺失 key 回退 zh-CN）。
- **param** {string} locale
- **param** {Object<string,string>} pack key→文案

```js
export function onLocale(fn)
```
订阅 locale 变更。
- **param** {Function} fn (locale)=>void
- **returns** {Function} 取消订阅

```js
export function t(key, params)
```
翻译 key；缺失回退 zh-CN；{param} 插值。
- **param** {string} key
- **param** {Object} [params]
- **returns** {string}

```js
export function locales()
```
已注册语言码列表。
- **returns** {string[]}

### `./config`

```js
export const HW_MAP_KEY_PLACEHOLDER = 'YOUR_HUAWEI_MAP_KEY_HERE'
```

```js
export function getMapKey()
```
读取注入 key：window.__HW_MAP_KEY__ 否则占位符（key 不入库）。
- **returns** {string}

```js
export const SDK_URL = 'https://mapapi.cloud.huawei.com/mapjs/v1/api/js'
```

```js
export const FALLBACK_CENTER = { lat: 39.90923, lng: 116.397428 }
```

```js
export const MODES = [
```

```js
export const NAVI_DEFAULTS =
```

```js
export const APPROACH_DISTANCES = [500, 200]
```

```js
export const SPEED = { badTicks: 3, goodTicks: 2 }
```

```js
export const PARKING =
```

```js
export const SIGNAL =
```

```js
export const SNAP =
```

```js
export const POSITION =
```

```js
export const MAP_HEADING_TAU = { turn: 0.06, straight: 0.12 }
```

```js
export const DEFAULT_CONFIG =
```

### `./utils`

- `CVKalman`
- `actionText`
- `bearing`
- `buildRoute`
- `chineseInstruction`
- `fmtCoord`
- `fmtDistance`
- `fmtDuration`
- `fmtEta`
- `fmtSpeed`
- `fromLocalXY`
- `gcj02ToWgs84`
- `haversine`
- `isInChina`
- `lerpAngle`
- `nearestOnRoute`
- `normalizeAction`
- `offsetPoint`
- `pointAtProgress`
- `tangentAtProgress`
- `tangentSmooth`
- `toDeg`
- `toLocalXY`
- `toRad`
- `wgs84ToGcj02`

### `./map`

```js
export async function initMap(svc, div)
```
加载 SDK 并建图/绑定手势/启动定位；失败置 sdkState=error。
- **param** {ServiceInstance} svc
- **param** {HTMLElement} div 容器
- **returns** {Promise<void>}

```js
export function retryInit(svc, )
```
重试初始化。
- **param** {ServiceInstance} svc

```js
export function setMapSource(svc, v)
```
切换矢量/栅格（重建地图并恢复覆盖物）。
- **param** {ServiceInstance} svc
- **param** {string} v vector|raster

```js
export function dispose(svc, )
```
释放 watch/模拟/语音/常亮/覆盖物/地图实例。
- **param** {ServiceInstance} svc

### `./navigation`

```js
export function startNavi(svc, )
```
进入导航（车头朝上/跟随/常亮/播报）。
- **param** {ServiceInstance} svc

```js
export function stopNavi(svc, )
```
退出导航回 plan，释放模拟/常亮。
- **param** {ServiceInstance} svc

```js
export function finishArrival(svc, )
```
到达收尾（停止模拟/语音/常亮）。
- **param** {ServiceInstance} svc

```js
export function backToNavi(svc, )
```
手势后恢复跟随+航向。
- **param** {ServiceInstance} svc

```js
export function resetNaviTracking(svc, route)
```
重置导航跟踪状态（段/播报/超速计数）。
- **param** {ServiceInstance} svc
- **param** {Object} route

```js
export function updateNavigation(svc, p, fix, centerP)
```
逐点更新：剩余/ETA/转向/超速/偏移/接近/已走过/航向。
- **param** {ServiceInstance} svc
- **param** {LatLng} p 平滑点
- **param** {Object} fix
- **param** {LatLng} centerP 吸附点

```js
export async function reroute(svc, force = false)
```
偏移重算（冷却/防抖）；成功发 notify+announce。
- **param** {ServiceInstance} svc
- **param** {boolean} [force=false]
- **returns** {Promise<void>}

```js
export function toggleSimulate(svc, )
```
开关模拟导航（沿路线自动移动）。
- **param** {ServiceInstance} svc

```js
export function toggleSimOffset(svc, )
```
模拟偏离 120m 演示偏移重算。
- **param** {ServiceInstance} svc

```js
export function stopSimulation(svc, )
```
停止模拟 timer。
- **param** {ServiceInstance} svc

### `./location`

```js
export async function refreshLocation(svc, center = true)
```
单次定位并居中；失败发 notify 错误。
- **param** {ServiceInstance} svc
- **param** {boolean} [center=true]
- **returns** {Promise<void>}

```js
export function startWatch(svc, )
```
持续 watchPosition；fix 经门限/卡尔曼/吸附后更新状态。
- **param** {ServiceInstance} svc

```js
export function stopWatch(svc, )
```
停止 watch 与信号计时。
- **param** {ServiceInstance} svc

```js
export function applyFix(svc, fix)
```
接收定位点：门限剔除→平滑→吸附→航向→导航更新。
- **param** {ServiceInstance} svc
- **param** {Object} fix {lat,lng,accuracy,speed,heading,timestamp,simulated?}

```js
export function snapInfo(svc, p)
```
导航吸附+唯一航向来源（段滞回+顶点插值切线）。
- **param** {ServiceInstance} svc
- **param** {LatLng} p
- **returns** {{point:LatLng, heading:number|null}}

### `./search`

```js
export function openSearch(svc, target = 'dest')
```
打开搜索浮层。
- **param** {ServiceInstance} svc
- **param** {string} [target=dest] origin|dest

```js
export function setSearchTarget(svc, t)
```
切换填写目标。
- **param** {ServiceInstance} svc
- **param** {string} t

```js
export function closeSearch(svc, )
```
关闭浮层。
- **param** {ServiceInstance} svc

```js
export async function doSearch(svc, query)
```
执行搜索（竞态+退避+断网守卫）。
- **param** {ServiceInstance} svc
- **param** {string} query
- **returns** {Promise<void>}

```js
export function pickSearchResult(svc, site)
```
选结果设为起/终点并居中/自动规划。
- **param** {ServiceInstance} svc
- **param** {Object} site

```js
export function setCurrentAs(svc, target)
```
一键当前位置设为起/终点。
- **param** {ServiceInstance} svc
- **param** {string} target

```js
export function clearSearchQuery(svc, )
```
清空输入与结果。
- **param** {ServiceInstance} svc

### `./planning`

```js
export function setDestination(svc, latlng, name = '')
```
设终点（自动规划）。
- **param** {ServiceInstance} svc
- **param** {LatLng} latlng
- **param** {string} [name]

```js
export function clearDestination(svc, )
```
清终点。
- **param** {ServiceInstance} svc

```js
export function setMode(svc, mode)
```
切换 driving/walking/bicycling。
- **param** {ServiceInstance} svc
- **param** {string} mode

```js
export function setManualOrigin(svc, latlng, name = '')
```
设手动起点。
- **param** {ServiceInstance} svc
- **param** {LatLng} latlng
- **param** {string} [name]

```js
export function clearOrigin(svc, )
```
恢复当前定位起点。
- **param** {ServiceInstance} svc

```js
export function swapEndpoints(svc, )
```
交换起终点。
- **param** {ServiceInstance} svc

```js
export function originDisplay(svc, )
```
起点地图坐标。
- **param** {ServiceInstance} svc
- **returns** {LatLng|null}

```js
export async function plan(svc, )
```
路径规划（竞态 latest-wins + 退避重试 + 断网守卫）。
- **param** {ServiceInstance} svc
- **returns** {Promise<void>}

```js
export function selectRoute(svc, i)
```
选方案并重绘/总览。
- **param** {ServiceInstance} svc
- **param** {number} i

```js
export function fitOverview(svc, )
```
总览视野 fitBounds。
- **param** {ServiceInstance} svc

```js
export function backToPlan(svc, )
```
回规划编辑阶段。
- **param** {ServiceInstance} svc

```js
export function applyManualOrigin(svc, latStr, lngStr)
```
解析手动起点经纬度字符串。
- **param** {ServiceInstance} svc
- **param** {string} latStr
- **param** {string} lngStr

```js
export function applyManualDest(svc, latStr, lngStr)
```
解析手动终点经纬度字符串。
- **param** {ServiceInstance} svc
- **param** {string} latStr
- **param** {string} lngStr

### `./signal`

```js
export function startSignalTimer(svc, )
```
启动信号弱判定轮询。
- **param** {ServiceInstance} svc

```js
export function clearSignalTimer(svc, )
```
停止轮询。
- **param** {ServiceInstance} svc

```js
export function resetSignal(svc, )
```
重置信号状态。
- **param** {ServiceInstance} svc

```js
export function evaluateSignal(svc, )
```
判定信号弱（精度/间隔/错误码防抖）；弱时发 notify 最后已知位置。
- **param** {ServiceInstance} svc

```js
export function setSignalThreshold(svc, v)
```
信号弱精度阈值米。
- **param** {ServiceInstance} svc
- **param** {number} v

### `./settings`

```js
export function toggleVoice(svc, )
```
开关语音播报（发 voice-change）。
- **param** {ServiceInstance} svc

```js
export function toggleFilter(svc, )
```
开关卡尔曼滤波。
- **param** {ServiceInstance} svc

```js
export function setKalmanSigma(svc, v)
```
滤波过程噪声。
- **param** {ServiceInstance} svc
- **param** {number} v

```js
export function toggleSnap(svc, )
```
开关导航吸附。
- **param** {ServiceInstance} svc

```js
export function toggleWakeLock(svc, )
```
开关屏幕常亮。
- **param** {ServiceInstance} svc

```js
export function setSpeedLimit(svc, v)
```
超速阈值 km/h。
- **param** {ServiceInstance} svc
- **param** {number} v

```js
export function toggleVibrate(svc, )
```
开关提醒震动。
- **param** {ServiceInstance} svc

```js
export function setOffRouteThreshold(svc, v)
```
偏移阈值米。
- **param** {ServiceInstance} svc
- **param** {number} v

```js
export function toggleGcj02(svc, )
```
开关手动 GCJ-02 纠偏。
- **param** {ServiceInstance} svc

```js
export function toggleAutoCoord(svc, )
```
开关按区域自动纠偏。
- **param** {ServiceInstance} svc

### `./parking`

```js
export function resetParking(svc, )
```
重置停车场推荐状态。
- **param** {ServiceInstance} svc

```js
export function openParking(svc, )
```
打开停车场列表。
- **param** {ServiceInstance} svc

```js
export function closeParking(svc, )
```
关闭列表。
- **param** {ServiceInstance} svc

```js
export function dismissParking(svc, )
```
忽略本次推荐。
- **param** {ServiceInstance} svc

```js
export async function fetchParking(svc, )
```
搜终点附近停车场（按距离升序）。
- **param** {ServiceInstance} svc
- **returns** {Promise<void>}

```js
export async function pickParking(svc, site)
```
选停车场为终点并继续导航。
- **param** {ServiceInstance} svc
- **param** {Object} site
- **returns** {Promise<void>}

### `./directions`

```js
export function planRoute({ origin, destination, mode, alternatives = false }, { signal } = {})
```
花瓣路径规划（纯请求）。
- **param** {Object} req {origin,destination,mode,alternatives}
- **param** {Object} [opts] {signal} AbortSignal
- **returns** {Promise<Object>} SDK 原始 DirectionsResult
- **throws** {PetalNavError} SDK_NOT_READY/PLAN_TIMEOUT/PLAN_FAILED/ABORTED

### `./search-service`

```js
export function searchByText(query, opts = {})
```
关键字搜索。
- **param** {string} query
- **param** {Object} [opts] SDK 参数+signal
- **returns** {Promise<Array>} sites
- **throws** {PetalNavError} SDK_NOT_READY/SEARCH_TIMEOUT/SEARCH_FAILED/ABORTED

```js
export function geocode(address, opts = {})
```
正地理编码。
- **param** {string} address
- **param** {Object} [opts]
- **returns** {Promise<Array>} sites
- **throws** {PetalNavError} 同 searchByText

```js
export async function search(query, biasLocation, { signal } = {})
```

```js
export async function searchParking(center, radius = 2000, { signal } = {})
```
终点附近停车场（距离升序）。
- **param** {LatLng} center
- **param** {number} [radius=2000]
- **param** {Object} [opts] {signal}
- **returns** {Promise<Array>} 含 distance

### `./hwmap`

```js
export function loadHWMapSdk(config = {})
```
加载花瓣 JS SDK（config.apiKey 回退 window 注入/占位）。
- **param** {Object} [config] {apiKey,timeouts}
- **returns** {Promise<Object>} HWMapJsSDK
- **throws** {PetalNavError} SDK_TIMEOUT/SDK_LOAD_FAILED

```js
export function createMap(div, center, sourceType = 'vector')
```
建图（仅花瓣；禁用双指旋转）。
- **param** {HTMLElement} div
- **param** {LatLng} center
- **param** {string} [sourceType=vector]
- **returns** {Object} HWMap 实例

### `./geolocation`

```js
export function getCurrentPosition({ signal } = {})
```
H5 单次定位。
- **param** {Object} [opts] {signal}
- **returns** {Promise<Object>} fix
- **throws** {PetalNavError} GEO_UNSUPPORTED/GEO_DENIED/GEO_UNAVAILABLE/GEO_TIMEOUT/GEO_FAILED/ABORTED

```js
export function startWatch(onFix, onError)
```
H5 持续定位。
- **param** {Function} onFix (fix)=>void
- **param** {Function} onError (PetalNavError,code)=>void
- **returns** {number|null} watchId

```js
export function stopWatch(id)
```
停止 watch。
- **param** {number|null} id

### `./wakelock`

```js
export function initWakeLock(svc)
```
初始化常亮监听（页面回显自动重获取）。
- **param** {ServiceInstance} svc

```js
export function setWakeWant(svc, on)
```
设置常亮意愿并获取/释放。
- **param** {ServiceInstance} svc
- **param** {boolean} on

```js
export function releaseWake(svc)
```
释放常亮。
- **param** {ServiceInstance} svc

### `./overlays`

```js
export class Overlays
```

### `./services`

- `Overlays`
- `createMap`
- `geocode`
- `getCurrentPosition`
- `initWakeLock`
- `loadHWMapSdk`
- `planRoute`
- `releaseWake`
- `search`
- `searchByText`
- `searchParking`
- `setWakeWant`
- `startWatch`
- `stopWatch`

