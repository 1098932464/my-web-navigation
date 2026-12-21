<script setup>
import { ref, computed } from 'vue'
import { store } from '../../core/store'
import * as ctrl from '../../core/actions'
import { MODES } from '../../core/config'
import UiIcon from './UiIcon.vue'

// 默认收起，只露摘要栏，把地图空间还给用户；点开展开看全部方案
const expanded = ref(false)
const modeLabel = computed(() => MODES.find((m) => m.key === store.mode)?.label || '')
const sel = computed(() => store.routes[store.selectedRoute])
</script>

<template>
  <div class="route-sheet" :class="{ expanded }" @pointerdown.stop @touchstart.stop>
    <span class="grip"></span>

    <!-- 收起：精简摘要栏 -->
    <div v-if="!expanded" class="sheet-summary" @click="expanded = true">
      <div class="summary-text">
        <span class="summary-name">方案{{ store.selectedRoute + 1 }}</span>
        <span class="summary-duration">{{ sel?.durationText }}</span>
        <span class="summary-dist">{{ sel?.distanceText }}</span>
      </div>
      <button class="primary-btn summary-go" @click.stop="ctrl.startNavi()">开始导航</button>
      <UiIcon name="expand" class="summary-chevron" />
    </div>

    <!-- 展开：完整方案列表 -->
    <template v-else>
      <div class="sheet-header">
        <button class="collapse-btn" title="收起" @click="expanded = false">
          <UiIcon name="collapse" />
        </button>
        <div class="sheet-title">
          选择路线 <span class="mode-tag">{{ modeLabel }}</span>
        </div>
        <div class="sheet-actions">
          <button class="link-btn" @click="ctrl.openSearch()">搜索</button>
          <button class="link-btn" :disabled="store.planning" @click="ctrl.plan()">
            {{ store.planning ? '规划中…' : '重新规划' }}
          </button>
          <button class="link-btn" @click="ctrl.backToPlan()">编辑</button>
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
          {{ m.icon }} {{ m.label }}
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
            <span class="route-name">方案{{ i + 1 }}</span>
            <span v-if="i === 0" class="tag-recommend">推荐</span>
            <span class="route-duration">{{ r.durationText }}</span>
          </div>
          <div class="route-sub">
            {{ r.distanceText }}
            <template v-if="r.trafficLightNum != null"> · 红绿灯{{ r.trafficLightNum }}个</template>
            <template v-if="r.hasTolls"> · 含收费</template>
            <template v-if="r.hasFerry"> · 含轮渡</template>
          </div>
        </div>
      </div>

      <button class="primary-btn" @click="ctrl.startNavi()">开始导航</button>
    </template>
  </div>
</template>
