<script setup>
import { tt } from '../i18n.js'
import { computed } from 'vue'
import { store } from '../store'
import ctrl from '../service.js'
import ManeuverIcon from './ManeuverIcon.vue'
import UiIcon from './UiIcon.vue'
import { fmtDistance, fmtDuration } from 'petal-map-service/utils'

const route = computed(() => store.routes[store.selectedRoute])
const kmh = computed(() => Math.round((store.navi.speed || 0) * 3.6))
const speedFrac = computed(() => Math.min(1, kmh.value / Math.max(1, store.settings.speedLimit)))
const approachText = computed(() =>
  store.navi.approachLevel === 1 ? tt('nav.approach1') : store.navi.approachLevel === 2 ? tt('nav.approach2') : ''
)
const isArrive = computed(() => store.navi.maneuverAction === 'ARRIVE')
// 再下一个动作（“随后”提示）
const thenAction = computed(() => {
  const steps = route.value?.steps || []
  const a = steps[store.navi.stepIndex + 1]?.action
  return a && a !== 'ARRIVE' ? a : ''
})
const gpsText = computed(() => {
  if (store.location && store.location.simulated) return tt('loc.sim')
  if (store.watching) return tt('loc.gpsWatch')
  return tt('loc.gpsPaused')
})
const gpsSim = computed(() => !!(store.location && store.location.simulated))
</script>

<template>
  <div class="navi-hud" @pointerdown.stop @touchstart.stop>
    <!-- 顶部：紧凑转向引导 -->
    <div class="navi-top">
      <div class="guidance-card">
        <ManeuverIcon :action="store.navi.maneuverAction" class="maneuver-icon" />
        <div class="guidance-text">
          <div class="guidance-dist" :class="{ arrive: isArrive }">
            <template v-if="isArrive">{{ tt('nav.arrive') }}</template>
            <template v-else>{{ fmtDistance(store.navi.maneuverDistance) }}</template>
          </div>
          <div class="guidance-instruction">{{ store.navi.maneuverInstruction }}</div>
        </div>
        <div v-if="thenAction" class="guidance-then">
          <ManeuverIcon :action="thenAction" class="then-icon" />
          <span class="then-label">{{ tt('nav.then') }}</span>
        </div>
      </div>

      <div v-if="store.signal.weak" class="signal-banner">
        <UiIcon name="signal" class="banner-icon" />
        <span>{{ tt('nav.weakSignal') }}</span>
        <span v-if="store.signal.reason" class="signal-reason">{{ store.signal.reason }}</span>
      </div>

      <div v-if="store.navi.speeding" class="speed-banner" role="alert">
        <UiIcon name="warn" class="banner-icon" />
        <span>{{ tt('nav.speeding', { kmh, limit: store.settings.speedLimit }) }}</span>
      </div>
      <div v-else-if="approachText" class="approach-banner" role="status">
        <UiIcon name="locate" class="banner-icon" />
        <span>{{ approachText }}</span>
      </div>

      <button
        v-if="store.parking.available && !store.parking.open"
        class="parking-entry"
        @click="ctrl.openParking()"
      >
        <UiIcon name="parking" class="banner-icon" />
        <span>{{ tt('nav.parking') }}</span>
        <span class="parking-entry-sub">{{ tt('nav.parkingDist', { dist: fmtDistance(store.navi.remainingDistance) }) }}</span>
      </button>

      <div v-if="store.navi.offRoute" class="offroute-banner" role="alert">
        <UiIcon name="warn" class="banner-icon" />
        <span>{{ tt('nav.offRoute', { dist: fmtDistance(store.navi.offRouteDistance) }) }}</span>
        <span v-if="store.navi.rerouting" class="rerouting">{{ tt('nav.rerouting') }}</span>
        <button v-else class="retry-btn" @click="ctrl.reroute(true)">{{ tt('nav.replan') }}</button>
      </div>
      <div v-else-if="store.navi.rerouteError" class="offroute-banner warn" role="alert">
        <UiIcon name="warn" class="banner-icon" />
        <span>{{ tt('nav.replanFail') }}</span>
        <button class="retry-btn" @click="ctrl.reroute(true)">{{ tt('common.retry') }}</button>
      </div>
    </div>

    <!-- 回到导航 / GPS 状态 -->
    <button v-if="!store.navi.follow" class="back-to-navi" @click="ctrl.backToNavi()">
      <UiIcon name="locate" />
      {{ tt('nav.backToNav') }}
    </button>
    <div class="gps-badge" :class="{ sim: gpsSim, weak: store.signal.weak }">
      <span class="pulse-dot"></span>
      {{ gpsText }}
    </div>

    <!-- 附近停车场列表 -->
    <div v-if="store.parking.open" class="parking-panel">
      <div class="parking-head">
        <span class="parking-title">{{ tt('nav.parkingTitle') }}</span>
        <button class="link-btn" @click="ctrl.dismissParking()">{{ tt('common.ignore') }}</button>
        <button class="search-close" :title="tt('common.close')" @click="ctrl.closeParking()">
          <UiIcon name="close" />
        </button>
      </div>
      <div class="parking-list">
        <div v-if="store.parking.loading" class="search-state">{{ tt('search.searching') }}</div>
        <div v-else-if="store.parking.error" class="search-state error">{{ tt(store.parking.error) }}</div>
        <div v-for="(p, i) in store.parking.results" :key="i" class="parking-row">
          <div class="parking-row-text">
            <span class="search-name">{{ p.name }}</span>
            <span class="search-addr">{{ tt('nav.parkingDist', { dist: fmtDistance(p.distance) }) }}</span>
          </div>
          <button class="parking-set" @click="ctrl.pickParking(p)">{{ tt('nav.setDest') }}</button>
        </div>
      </div>
    </div>

    <!-- 底部：行程信息 + 操作 -->
    <div class="navi-bottom">
      <div class="navi-info">
        <div class="info-block">
          <span class="info-value">{{ fmtDistance(store.navi.remainingDistance) }}</span>
          <span class="info-label">{{ tt('nav.remainDist') }}</span>
        </div>
        <div class="info-divider"></div>
        <div class="info-block">
          <span class="info-value">{{ fmtDuration(store.navi.remainingDuration) }}</span>
          <span class="info-label">{{ tt('nav.remainTime') }}</span>
        </div>
        <div class="info-divider"></div>
        <div class="info-block info-eta">
          <span class="info-value">{{ store.navi.eta }}</span>
          <span class="info-label">{{ tt('nav.eta') }}</span>
        </div>
        <span v-if="store.wakeLock.active" class="wake-chip">{{ tt('nav.wake') }}</span>
        <div
          class="speed-ring"
          :class="{ moving: kmh > 0, speeding: store.navi.speeding }"
          :style="{ '--frac': speedFrac }"
        >
          <b>{{ kmh }}</b>
          <i>km/h</i>
        </div>
      </div>

      <div class="navi-controls">
        <button class="ctrl-btn danger" @click="ctrl.stopNavi()">
          <UiIcon name="exit" />
          <span>{{ tt('nav.exit') }}</span>
        </button>
        <button class="ctrl-btn" :class="{ on: store.navi.voice }" @click="ctrl.toggleVoice()">
          <UiIcon :name="store.navi.voice ? 'voice' : 'voice-off'" />
          <span>{{ store.navi.voice ? tt('nav.voice') : tt('nav.mute') }}</span>
        </button>
        <button
          class="ctrl-btn"
          :class="{ on: store.wakeLock.on }"
          :disabled="!store.wakeLock.supported"
          :title="store.wakeLock.supported ? tt('nav.wakeTitle') : tt('nav.wakeUnsupported')"
          @click="ctrl.toggleWakeLock()"
        >
          <UiIcon name="sun" />
          <span>{{ tt('nav.wake') }}</span>
        </button>
        <button class="ctrl-btn" :class="{ on: store.navi.simulate }" @click="ctrl.toggleSimulate()">
          <UiIcon name="play" />
          <span>{{ tt('nav.sim') }}</span>
        </button>
        <button
          v-if="store.navi.simulate"
          class="ctrl-btn"
          :class="{ on: store.navi.simOffset }"
          @click="ctrl.toggleSimOffset()"
        >
          <UiIcon name="offset" />
          <span>{{ tt('nav.simOffset') }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
