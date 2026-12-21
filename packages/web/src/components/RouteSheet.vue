<script setup>
import { tt } from '../i18n.js'
import { ref, computed } from 'vue'
import { store } from '../store'
import ctrl from '../service.js'
import { MODES } from 'petal-map-service'
import UiIcon from './UiIcon.vue'

// 默认收起，只露摘要栏，把地图空间还给用户；点开展开看全部方案
const expanded = ref(false)
const modeLabel = computed(() => tt('mode.' + store.mode))
const sel = computed(() => store.routes[store.selectedRoute])
</script>

<template>
  <div class="route-sheet" :class="{ expanded }" @pointerdown.stop @touchstart.stop>
    <span class="grip"></span>

    <!-- 收起：精简摘要栏 -->
    <div v-if="!expanded" class="sheet-summary" @click="expanded = true">
      <div class="summary-text">
        <span class="summary-name">{{ tt('plan.scheme', { n: store.selectedRoute + 1 }) }}</span>
        <span class="summary-duration">{{ sel?.durationText }}</span>
        <span class="summary-dist">{{ sel?.distanceText }}</span>
      </div>
      <button class="primary-btn summary-go" @click.stop="ctrl.startNavi()">{{ tt('plan.start') }}</button>
      <UiIcon name="expand" class="summary-chevron" />
    </div>

    <!-- 展开：完整方案列表 -->
    <template v-else>
      <div class="sheet-header">
        <button class="collapse-btn" :title="tt('common.collapse')" @click="expanded = false">
          <UiIcon name="collapse" />
        </button>
        <div class="sheet-title">
          {{ tt('plan.chooseRoute') }} <span class="mode-tag">{{ modeLabel }}</span>
        </div>
        <div class="sheet-actions">
          <button class="link-btn" @click="ctrl.openSearch()">{{ tt('common.search') }}</button>
          <button class="link-btn" :disabled="store.planning" @click="ctrl.plan()">
            {{ store.planning ? tt('plan.replanning') : tt('plan.replan') }}
          </button>
          <button class="link-btn" @click="ctrl.backToPlan()">{{ tt('common.edit') }}</button>
        </div>
      </div>

      <div class="mode-tabs sheet-modes">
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

      <div class="route-list">
        <div
          v-for="(r, i) in store.routes"
          :key="i"
          class="route-card"
          :class="{ active: i === store.selectedRoute }"
          @click="ctrl.selectRoute(i)"
        >
          <div class="route-main">
            <span class="route-name">{{ tt('plan.scheme', { n: i + 1 }) }}</span>
            <span v-if="i === 0" class="tag-recommend">{{ tt('plan.recommend') }}</span>
            <span class="route-duration">{{ r.durationText }}</span>
          </div>
          <div class="route-sub">
            {{ r.distanceText }}
            <template v-if="r.trafficLightNum != null">{{ tt('plan.lights', { n: r.trafficLightNum }) }}</template>
            <template v-if="r.hasTolls">{{ tt('plan.tolls') }}</template>
            <template v-if="r.hasFerry">{{ tt('plan.ferry') }}</template>
          </div>
        </div>
      </div>

      <button class="primary-btn" @click="ctrl.startNavi()">{{ tt('plan.start') }}</button>
    </template>
  </div>
</template>
