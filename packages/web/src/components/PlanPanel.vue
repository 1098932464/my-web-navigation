<script setup>
import { ref, computed } from 'vue'
import { store } from '../store'
import * as ctrl from 'petal-map-service'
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
  if (store.manualOrigin) return store.originName || '手动起点'
  if (store.locating) return '定位中…'
  if (store.location) return '当前位置'
  return '未定位'
})
const destLabel = computed(() =>
  store.destination ? store.destinationName || '已选终点' : ''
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
      <span class="summary-d" :class="{ placeholder: !store.destination }">{{ destLabel || '选择终点' }}</span>
      <span class="mode-tag">{{ modeIcon }}</span>
      <UiIcon name="expand" class="summary-chevron" />
    </button>

    <!-- 展开：紧凑编辑 -->
    <template v-else>
      <div class="plan-head">
        <span class="gps-state" :class="{ ok: store.watching }">
          <span class="pulse-dot"></span>
          {{ store.watching ? '定位中' : '未定位' }}
        </span>
        <button class="icon-btn" title="刷新定位" aria-label="刷新定位" :disabled="store.locating" @click="ctrl.refreshLocation()">
          <UiIcon name="refresh" />
        </button>
        <button class="icon-btn" :class="{ on: showSettings }" title="设置 / 手动 / 说明" aria-label="设置 / 手动 / 说明" @click="showSettings = !showSettings">
          <UiIcon name="settings" />
        </button>
        <button class="icon-btn" title="收起" aria-label="收起" @click="collapsed = true">
          <UiIcon name="collapse" />
        </button>
      </div>

      <div class="endpoint-box">
        <div class="endpoint-row">
          <span class="dot origin-dot"></span>
          <button class="endpoint-input" @click="ctrl.openSearch('origin')">{{ originLabel }}</button>
          <button class="icon-btn" title="起点设为当前位置" aria-label="起点设为当前位置" @click="ctrl.setCurrentAs('origin')">
            <UiIcon name="locate" />
          </button>
          <button v-if="store.manualOrigin" class="icon-btn" title="恢复当前位置" aria-label="恢复当前位置" @click="ctrl.clearOrigin()">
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
            {{ destLabel || '搜索终点 / 点击地图' }}
          </button>
          <button class="icon-btn" title="终点设为当前位置" aria-label="终点设为当前位置" @click="ctrl.setCurrentAs('dest')">
            <UiIcon name="locate" />
          </button>
          <button v-if="store.destination" class="icon-btn" title="清空终点" aria-label="清空终点" @click="ctrl.clearDestination()">
            <UiIcon name="close" />
          </button>
        </div>
        <button class="swap-btn" title="交换起终点" @click="ctrl.swapEndpoints()">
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
          {{ m.icon }} {{ m.label }}
        </button>
      </div>

      <p v-if="store.planError" class="plan-error">{{ store.planError }}</p>
      <button class="primary-btn" :disabled="!canPlan" @click="ctrl.plan()">
        {{ store.planning ? '路线规划中…' : '规划路线' }}
      </button>

      <!-- 设置 / 手动调试 / 说明：默认隐藏 -->
      <div v-if="showSettings" class="advanced-box">
        <div v-if="isDev" class="manual-grid">
          <input v-model="origLat" type="number" step="any" placeholder="起点纬度" />
          <input v-model="origLng" type="number" step="any" placeholder="起点经度" />
          <button class="mini-btn span2" @click="ctrl.applyManualOrigin(origLat, origLng)">应用手动起点</button>
          <input v-model="destLat" type="number" step="any" placeholder="终点纬度" />
          <input v-model="destLng" type="number" step="any" placeholder="终点经度" />
          <button class="mini-btn span2" @click="ctrl.applyManualDest(destLat, destLng)">应用手动终点</button>
        </div>
        <label class="advanced-row">
          偏移提醒阈值
          <input type="range" min="20" max="200" step="10" :value="store.settings.offRouteThreshold" @input="ctrl.setOffRouteThreshold(+$event.target.value)" />
          <span>{{ store.settings.offRouteThreshold }}m</span>
        </label>
        <label class="advanced-row">
          信号弱精度阈值
          <input type="range" min="20" max="200" step="10" :value="store.settings.signalThreshold" @input="ctrl.setSignalThreshold(+$event.target.value)" />
          <span>{{ store.settings.signalThreshold }}m</span>
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.filterOn" @change="ctrl.toggleFilter()" />
          卡尔曼滤波（平滑飘移）
        </label>
        <label class="advanced-row">
          滤波过程噪声
          <input type="range" min="0.1" max="2" step="0.1" :value="store.settings.kalmanSigma" @input="ctrl.setKalmanSigma(+$event.target.value)" />
          <span>{{ store.settings.kalmanSigma }}</span>
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.snapOn" @change="ctrl.toggleSnap()" />
          导航吸附到规划路线
        </label>
        <label class="advanced-row">
          超速限速
          <input type="range" min="60" max="200" step="10" :value="store.settings.speedLimit" @input="ctrl.setSpeedLimit(+$event.target.value)" />
          <span>{{ store.settings.speedLimit }}km/h</span>
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.vibrate" @change="ctrl.toggleVibrate()" />
          提醒震动
        </label>
        <label class="advanced-row">
          地图底图
          <select class="advanced-select" :value="store.settings.mapSource" @change="ctrl.setMapSource($event.target.value)">
            <option value="vector">矢量</option>
            <option value="raster">栅格</option>
          </select>
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.autoCoord" @change="ctrl.toggleAutoCoord()" />
          按区域自动纠偏
        </label>
        <label class="advanced-row">
          <input type="checkbox" :checked="store.settings.gcj02" :disabled="store.settings.autoCoord" @change="ctrl.toggleGcj02()" />
          手动 GCJ-02 纠偏
        </label>
        <p class="hint">点击地图可设终点；起终点齐备自动出多方案，选方案即可导航。</p>
      </div>
    </template>
  </div>
</template>
