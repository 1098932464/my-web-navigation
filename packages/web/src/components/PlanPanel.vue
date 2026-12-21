<script setup>
import { tt } from '../i18n.js'
import { ref, computed } from 'vue'
import { store } from '../store'
import ctrl from '../service.js'
import { MODES } from 'petal-map-service'
import UiIcon from './UiIcon.vue'

const collapsed = ref(false)
const showSettings = ref(false)
// 手动坐标输入仅开发模式可见（调试用），生产/开源构建隐藏
const isDev = import.meta.env.DEV
const origLat = ref('')
const origLng = ref('')
const destLat = ref('')
const destLng = ref('')

// 主视觉只显示名称，不铺原始坐标（坐标仅在设置/手动调试里可见）
const originLabel = computed(() => {
  if (store.manualOrigin) return store.originName || tt('loc.manual')
  if (store.locating) return tt('loc.locating')
  if (store.location) return tt('loc.current')
  return tt('loc.none')
})
const destLabel = computed(() =>
  store.destination ? store.destinationName || tt('loc.selected') : ''
)
const modeIcon = computed(() => MODES.find((m) => m.key === store.mode)?.icon || '')
const canPlan = computed(
  () => !!store.destination && !!(store.location || store.manualOrigin) && !store.planning
)

</script>

<template>
  <div class="plan-panel" :class="{ collapsed }" @pointerdown.stop @touchstart.stop>
    <span class="grip" @click="collapsed = !collapsed"></span>

    <!-- 收起：单行摘要 -->
    <button v-if="collapsed" class="plan-summary" @click="collapsed = false">
      <span class="summary-o">{{ originLabel }}</span>
      <span class="summary-arrow">→</span>
      <span class="summary-d" :class="{ placeholder: !store.destination }">{{ destLabel || tt('loc.chooseDest') }}</span>
      <span class="mode-tag">{{ modeIcon }}</span>
      <UiIcon name="expand" class="summary-chevron" />
    </button>

    <!-- 展开：紧凑编辑 -->
    <template v-else>
      <div class="plan-head">
        <span class="gps-state" :class="{ ok: store.watching }">
          <span class="pulse-dot"></span>
          {{ store.watching ? tt('loc.watching') : tt('loc.none') }}
        </span>
        <button class="icon-btn" :title="tt('plan.refresh')" :aria-label="tt('plan.refresh')" :disabled="store.locating" @click="ctrl.refreshLocation()">
          <UiIcon name="refresh" />
        </button>
        <button class="icon-btn" :class="{ on: showSettings }" :title="tt('plan.settings')" :aria-label="tt('plan.settings')" @click="showSettings = !showSettings">
          <UiIcon name="settings" />
        </button>
        <button class="icon-btn" :title="tt('common.collapse')" :aria-label="tt('common.collapse')" @click="collapsed = true">
          <UiIcon name="collapse" />
        </button>
      </div>

      <div class="endpoint-box">
        <div class="endpoint-row">
          <span class="dot origin-dot"></span>
          <button class="endpoint-input" @click="ctrl.openSearch('origin')">{{ originLabel }}</button>
          <button class="icon-btn" :title="tt('plan.setOriginCur')" :aria-label="tt('plan.setOriginCur')" @click="ctrl.setCurrentAs('origin')">
            <UiIcon name="locate" />
          </button>
          <button v-if="store.manualOrigin" class="icon-btn" :title="tt('plan.restoreCur')" :aria-label="tt('plan.restoreCur')" @click="ctrl.clearOrigin()">
            <UiIcon name="close" />
          </button>
        </div>
        <div class="endpoint-row">
          <span class="dot dest-dot"></span>
          <button
            class="endpoint-input"
            :class="{ placeholder: !store.destination }"
            @click="ctrl.openSearch('dest')"
          >
            {{ destLabel || tt('loc.searchDest') }}
          </button>
          <button class="icon-btn" :title="tt('plan.setDestCur')" :aria-label="tt('plan.setDestCur')" @click="ctrl.setCurrentAs('dest')">
            <UiIcon name="locate" />
          </button>
          <button v-if="store.destination" class="icon-btn" :title="tt('plan.clearDest')" :aria-label="tt('plan.clearDest')" @click="ctrl.clearDestination()">
            <UiIcon name="close" />
          </button>
        </div>
        <button class="swap-btn" :title="tt('plan.swap')" @click="ctrl.swapEndpoints()">
          <UiIcon name="swap" />
        </button>
      </div>

      <div class="mode-tabs">
        <button
          v-for="m in MODES"
          :key="m.key"
          class="mode-tab"
          :class="{ active: store.mode === m.key }"
          @click="ctrl.setMode(m.key)"
        >
          {{ m.icon }} {{ tt('mode.' + m.key) }}
        </button>
      </div>

      <p v-if="store.planError" class="plan-error">{{ tt(store.planError) }}</p>
      <button class="primary-btn" :disabled="!canPlan" @click="ctrl.plan()">
        {{ store.planning ? tt('plan.planning') : tt('plan.plan') }}
      </button>

      <!-- 设置 / 手动调试 / 说明：默认隐藏 -->
      <div v-if="showSettings" class="advanced-box">
        <div v-if="isDev" class="manual-grid">
          <input v-model="origLat" type="number" step="any" :placeholder="tt('plan.origLat')" />
          <input v-model="origLng" type="number" step="any" :placeholder="tt('plan.origLng')" />
          <button class="mini-btn span2" @click="ctrl.applyManualOrigin(origLat, origLng)">{{ tt('plan.applyOrigin') }}</button>
          <input v-model="destLat" type="number" step="any" :placeholder="tt('plan.destLat')" />
          <input v-model="destLng" type="number" step="any" :placeholder="tt('plan.destLng')" />
          <button class="mini-btn span2" @click="ctrl.applyManualDest(destLat, destLng)">{{ tt('plan.applyDest') }}</button>
        </div>
        <label class="advanced-row">
          {{ tt('plan.offThreshold') }}
          <input type="range" min="20" max="200" step="10" :value="store.settings.offRouteThreshold" @input="ctrl.setOffRouteThreshold(+$event.target.value)" />
          <span>{{ store.settings.offRouteThreshold }}m</span>
        </label>
        <label class="advanced-row">
          {{ tt('plan.sigThreshold') }}
          <input type="range" min="20" max="200" step="10" :value="store.settings.signalThreshold" @input="ctrl.setSignalThreshold(+$event.target.value)" />
          <span>{{ store.settings.signalThreshold }}m</span>
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.filterOn" @change="ctrl.toggleFilter()" />
          {{ tt('plan.kalman') }}
        </label>
        <label class="advanced-row">
          {{ tt('plan.kalmanSigma') }}
          <input type="range" min="0.1" max="2" step="0.1" :value="store.settings.kalmanSigma" @input="ctrl.setKalmanSigma(+$event.target.value)" />
          <span>{{ store.settings.kalmanSigma }}</span>
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.snapOn" @change="ctrl.toggleSnap()" />
          {{ tt('plan.snap') }}
        </label>
        <label class="advanced-row">
          {{ tt('plan.speedLimit') }}
          <input type="range" min="60" max="200" step="10" :value="store.settings.speedLimit" @input="ctrl.setSpeedLimit(+$event.target.value)" />
          <span>{{ store.settings.speedLimit }}km/h</span>
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.vibrate" @change="ctrl.toggleVibrate()" />
          {{ tt('plan.vibrate') }}
        </label>
        <label class="advanced-row">
          {{ tt('plan.basemap') }}
          <select class="advanced-select" :value="store.settings.mapSource" @change="ctrl.setMapSource($event.target.value)">
            <option value="vector">{{ tt('plan.vector') }}</option>
            <option value="raster">{{ tt('plan.raster') }}</option>
          </select>
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.autoCoord" @change="ctrl.toggleAutoCoord()" />
          {{ tt('plan.autoCoord') }}
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.gcj02" :disabled="store.settings.autoCoord" @change="ctrl.toggleGcj02()" />
          {{ tt('plan.gcj02') }}
        </label>
        <p class="hint">{{ tt('plan.hint') }}</p>
      </div>
    </template>
  </div>
</template>
