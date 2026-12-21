<script setup>
import { tt } from '../i18n.js'
// 全功能开箱即用组件：内置地图+规划+导航+HUD+提示，传 key 即可跑
import { onMounted, watch, computed } from 'vue'
import { store } from '../store.js'
import svc from '../service.js'
import { setLocale, t } from 'petal-map-service'
import MapCanvas from './MapCanvas.vue'
import PlanPanel from './PlanPanel.vue'
import RouteSheet from './RouteSheet.vue'
import NaviHud from './NaviHud.vue'
import ArriveCard from './ArriveCard.vue'
import ToastHost from './ToastHost.vue'
import '../styles.css'

const props = defineProps({
  apiKey: { type: String, default: '' },
  center: { type: Object, default: () => ({ lat: 39.90923, lng: 116.397428 }) },
  zoom: { type: Number, default: 12 },
  mode: { type: String, default: 'driving', validator: (v) => ['driving', 'walking', 'bicycling'].includes(v) },
  destination: { type: Object, default: null },
  origin: { type: Object, default: null },
  theme: { type: String, default: 'auto', validator: (v) => ['light', 'dark', 'auto'].includes(v) },
  locale: { type: String, default: '' },
  offRouteThreshold: { type: Number, default: 50 },
  speedLimit: { type: Number, default: 120 }
})
const emit = defineEmits(['route-planned', 'nav-start', 'nav-stop', 'arrive', 'off-route', 'error', 'update:destination', 'update:mode'])

const themeAttr = computed(() => {
  if (props.theme !== 'auto') return props.theme
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
})

onMounted(() => {
  if (props.apiKey && typeof window !== 'undefined') window.__HW_MAP_KEY__ = props.apiKey
  if (props.locale) setLocale(props.locale)
  store.settings.offRouteThreshold = props.offRouteThreshold
  store.settings.speedLimit = props.speedLimit
  if (props.mode) store.mode = props.mode
  if (props.origin) svc.setManualOrigin(props.origin, t('plan.customOrigin'))
  if (props.destination) svc.setDestination(props.destination, t('plan.customDest'))
  watch(
    () => store.mapReady,
    (r) => {
      if (r && svc.ctx.map) {
        svc.ctx.map.setCenter(props.center)
        svc.ctx.map.setZoom(props.zoom)
      }
    },
    { immediate: true }
  )
})
watch(() => props.destination, (d) => { if (d) { svc.setDestination(d, t('plan.customDest')); emit('update:destination', d) } })
watch(() => props.mode, (m) => { svc.setMode(m); emit('update:mode', m) })
watch(() => props.locale, (l) => { if (l) setLocale(l) })
watch(() => store.routes, (r) => { if (r.length) emit('route-planned', r) })
watch(() => store.phase, (p, old) => {
  if (p === 'navigating') emit('nav-start')
  if (old === 'navigating' && p !== 'navigating') emit('nav-stop')
  if (p === 'arrived') emit('arrive')
})
watch(() => store.navi.offRoute, (o) => { if (o) emit('off-route', store.navi.offRouteDistance) })
watch(() => store.sdkState, (s) => { if (s === 'error') emit('error', store.sdkError) })
</script>

<template>
  <div class="petal-nav" :data-theme="themeAttr">
    <MapCanvas />
    <div v-if="store.sdkState === 'loading'" class="mask" role="status" aria-live="polite">
      <div class="spinner"></div>
      <p>{{ tt('map.loading') }}</p>
    </div>
    <div v-else-if="store.sdkState === 'error'" class="mask" role="alert">
      <p class="mask-error">{{ tt('map.loadFail') }}</p>
      <p class="mask-detail">{{ store.sdkError }}</p>
      <button class="primary-btn mask-btn" @click="svc.retryInit()">{{ tt('common.retry') }}</button>
    </div>
    <template v-if="store.mapReady">
      <PlanPanel v-if="store.phase === 'plan'" />
      <RouteSheet v-else-if="store.phase === 'preview'" />
      <NaviHud v-else-if="store.phase === 'navigating'" />
      <ArriveCard v-else-if="store.phase === 'arrived'" />
    </template>
    <ToastHost />
  </div>
</template>
