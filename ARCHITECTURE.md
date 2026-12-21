# 架构（petal-map-navi）

简单、实用、好维护、皮实耐用。双包 monorepo，单向数据流，开闭扩展。

## 分层

```
┌────────────────────────── packages/web (Vue) ──────────────────────────┐
│  components(只渲染+emit) → actions → service 实例                        │
│        ↑ 读                       │ 事件/返回                            │
│  store.js (单一 vue reactive) ←── service.js 桥接(仅适配) ←─ notify/announce │
│  toast.js / speech.js / online.js / i18n.js(tt) / styles.css(主题/暗色)   │
└────────────────────────────────────────────────────────────────────────┘
                 │ import（子路径按需）
┌────────────────────────── packages/service (纯 JS) ────────────────────┐
│  createService(config) → 实例 { config, ctx, state(调用方注入), on/emit }  │
│  domain: map / location / navigation / planning / search / parking /     │
│          signal / settings / coord                                      │
│  services: hwmap(仅花瓣) / directions / geolocation / search / overlays / │
│          wakelock                                                       │
│  utils: geo / route / format / kalman   i18n + locales(zh-CN/en-US)      │
│  infra: errors(PetalNavError/码/retryable) / withRetry / linkAbort /      │
│         createLifecycle                                                 │
└────────────────────────────────────────────────────────────────────────┘
```

- **service**：零 vue、零 toast、零全局状态。状态由调用方注入（`state`），运行时上下文随实例（`ctx`，createCtx）。提示/语音以**语义中立事件**输出：`notify`/`announce`/`cancel-announce`/`voice-change`；失败抛 `PetalNavError`。地图仅花瓣直连（不做多 provider）。
- **web**：单一 vue reactive store；桥接只做 service↔store/呈现适配；组件只渲染+emit；toast/TTS/断网/主题在 web。

## 单向数据流

组件 emit → web action → service 实例方法 →（mutate 注入 state / 发事件 / 抛错）→ 桥接订阅事件 → store/toast/TTS → 组件重渲染。组件不直接改 service 内部。

## 扩展点（开闭）

加领域 = 新增 `domain/x.js`（函数首参 svc）+ `createService` 绑定 + 子路径 exports + 事件 + config 默认值；**不改现有接口**。组件 props/emits 稳定。

## 错误码（PetalNavError.code / messageKey / retryable）

| code | messageKey | retryable |
|---|---|---|
| SDK_LOAD_FAILED / SDK_TIMEOUT / SDK_NOT_READY | map.* | 是/是/否 |
| GEO_DENIED / GEO_UNAVAILABLE / GEO_TIMEOUT / GEO_UNSUPPORTED / GEO_FAILED | loc.* | 否/是/是/否/否 |
| PLAN_FAILED / PLAN_TIMEOUT | dir.* | 否/是 |
| SEARCH_FAILED / SEARCH_TIMEOUT | search.* | 否/是 |
| NETWORK / ABORTED / CONFIG_INVALID / BAD_COORD / NO_ROUTE_DATA / OFF_ROUTE | net.offline / common.cancelled / config.badType / plan.badCoord / plan.noCoords / svc.offRouteReroute | 是/否/否/否/否/否 |

重试：`withRetry` 指数退避（默认 2 次、400ms 起），仅 retryable；配额/鉴权不重试。竞态：plan/search 用 ctx seq latest-wins。取消：`linkAbort(signal)`。清理：`svc.dispose()`（地图/watch/timer/覆盖物 + lifecycle 逆序）。

## config（createService 注入，校验+冻结）

| 键 | 默认 | 说明 |
|---|---|---|
| apiKey | ''（回退 window.__HW_MAP_KEY__/占位） | 花瓣 key，不入库 |
| locale | zh-CN | UI/TTS/Intl |
| state | {} | 调用方持有（web 传 vue store） |
| thresholds | {offRoute:50, signal:50, speedLimit:120} | 米/km/h |
| timeouts | {sdk:30000, plan:15000, search:15000} | ms |
| snap / position / headingTau | 见 config.js | 吸附/定位门限/过弯平滑 |

## 测试

`scripts/unit.mjs`（geo/kalman/route/snap/errors/retry/多实例/i18n）、`scripts/e2e.mjs`（主流程 16 项）、`scripts/robust.mjs`（SDK 失败/定位拒绝/断网/搜索无结果/反复 start-stop/i18n 切换）。
