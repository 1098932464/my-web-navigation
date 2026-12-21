<script setup>
import { defineAsyncComponent } from 'vue'
import { store } from '../store'
import * as ctrl from 'petal-map-service'
import MapCanvas from '../components/MapCanvas.vue'
import PlanPanel from '../components/PlanPanel.vue'
import ToastHost from '../components/ToastHost.vue'

// 首屏非必需面板异步加载，精简首屏 payload
const RouteSheet = defineAsyncComponent(() => import('../components/RouteSheet.vue'))
const NaviHud = defineAsyncComponent(() => import('../components/NaviHud.vue'))
const ArriveCard = defineAsyncComponent(() => import('../components/ArriveCard.vue'))
const SearchResults = defineAsyncComponent(() => import('../components/SearchResults.vue'))
</script>

<template>
  <div class="app">
    <MapCanvas />

    <div v-if="store.sdkState === 'loading'" class="mask">
      <div class="spinner"></div>
      <p>地图加载中…</p>
    </div>
    <div v-else-if="store.sdkState === 'error'" class="mask">
      <p class="mask-error">地图加载失败</p>
      <p class="mask-detail">{{ store.sdkError }}</p>
      <button class="primary-btn mask-btn" @click="ctrl.retryInit()">重试</button>
    </div>

    <template v-if="store.mapReady">
      <PlanPanel v-if="store.phase === 'plan'" />
      <RouteSheet v-else-if="store.phase === 'preview'" />
      <NaviHud v-else-if="store.phase === 'navigating'" />
      <ArriveCard v-else-if="store.phase === 'arrived'" />

      <SearchResults />

      <div v-if="!store.secureContext && store.phase === 'plan'" class="insecure-banner">
        ⚠ 当前页面不是安全上下文（HTTPS / localhost），浏览器可能禁止定位。
      </div>
    </template>

    <ToastHost />
  </div>
</template>
