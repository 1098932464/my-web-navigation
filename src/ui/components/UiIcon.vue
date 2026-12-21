<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true }
})

// 24x24 线性图标（stroke 风格），用于底部操作按钮等
const ICONS = {
  exit: ['M9 21 H5 a2 2 0 0 1 -2 -2 V5 a2 2 0 0 1 2 -2 h4', 'M16 17 l5 -5 -5 -5', 'M21 12 H9'],
  voice: ['M11 5 L6 9 H2 v6 h4 l5 4 V5 z', 'M15.5 8.5 a5 5 0 0 1 0 7', 'M18.5 5.5 a9 9 0 0 1 0 13'],
  'voice-off': ['M11 5 L6 9 H2 v6 h4 l5 4 V5 z', 'M22 9 l-6 6', 'M16 9 l6 6'],
  play: ['M3 12 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0', 'M10 8.5 L16 12 L10 15.5 Z'],
  offset: ['M16 3 h5 v5', 'M4 20 L21 3', 'M21 16 v5 h-5', 'M15 15 l6 6', 'M4 4 l5 5'],
  locate: [
    'M5 12 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0',
    'M12 2 v3',
    'M12 19 v3',
    'M2 12 h3',
    'M19 12 h3',
    'M10.5 12 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0'
  ],
  warn: ['M12 3 L22 20 H2 Z', 'M12 9 v5', 'M12 17.5 v0.5'],
  signal: ['M4 18 v-3', 'M9 18 v-6', 'M14 18 v-9', 'M19 18 v-12', 'M3 3 l18 18'],
  expand: ['M6 14 l6 -6 6 6'],
  collapse: ['M6 10 l6 6 6 -6'],
  search: ['M4 11 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0', 'M16 16 L21 21'],
  close: ['M6 6 l12 12', 'M18 6 l-12 12'],
  sun: ['M8 12 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0', 'M12 2 v2', 'M12 20 v2', 'M2 12 h2', 'M20 12 h2', 'M4.9 4.9 l1.4 1.4', 'M17.7 17.7 l1.4 1.4', 'M4.9 19.1 l1.4 -1.4', 'M17.7 6.3 l1.4 -1.4'],
  parking: ['M4 4 h16 v16 H4 z', 'M9 16 V8 h4 a3 3 0 0 1 0 6 H9'],
  swap: ['M7 4 v12', 'M4 13 l3 3 3 -3', 'M17 20 V8', 'M14 11 l3 -3 3 3'],
  refresh: ['M20 12 a8 8 0 1 1 -2.34 -5.66', 'M20 4 v4 h-4'],
  settings: ['M4 6 h16', 'M4 12 h16', 'M4 18 h16', 'M9 4 v4', 'M15 10 v4', 'M7 16 v4']
}

const paths = computed(() => ICONS[props.name] || ICONS.locate)
</script>

<template>
  <svg viewBox="0 0 24 24" class="ui-icon" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <path v-for="(d, i) in paths" :key="i" :d="d" />
    </g>
  </svg>
</template>
