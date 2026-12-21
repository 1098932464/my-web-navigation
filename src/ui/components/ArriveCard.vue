<script setup>
import { computed } from 'vue'
import { store } from '../../core/store'
import * as ctrl from '../../core/actions'

const route = computed(() => store.routes[store.selectedRoute])
</script>

<template>
  <div class="arrive-card" @pointerdown.stop @touchstart.stop>
    <div class="arrive-emoji">🎉</div>
    <div class="arrive-title">已到达目的地</div>
    <div v-if="route" class="arrive-sub">全程 {{ route.distanceText }} · 预计用时 {{ route.durationText }}</div>
    <button class="primary-btn" @click="ctrl.finishArrival()">完成</button>
  </div>
</template>
