<script setup>
import { tt } from '../i18n.js'
import { computed } from 'vue'
import { store } from '../store'
import ctrl from '../service.js'

const route = computed(() => store.routes[store.selectedRoute])
</script>

<template>
  <div class="arrive-card" @pointerdown.stop @touchstart.stop>
    <div class="arrive-emoji">🎉</div>
    <div class="arrive-title">{{ tt('arrive.title') }}</div>
    <div v-if="route" class="arrive-sub">{{ tt('arrive.sub', { dist: route.distanceText, dur: route.durationText }) }}</div>
    <button class="primary-btn" @click="ctrl.finishArrival()">{{ tt('common.done') }}</button>
  </div>
</template>
