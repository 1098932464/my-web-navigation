<script setup>
import { computed } from 'vue'

const props = defineProps({
  action: { type: String, default: 'STRAIGHT' }
})

const SLIGHT_LEFT = ['M30 42 V28 L16 14', 'M14 26 L16 14 L28 16']
const SLIGHT_RIGHT = ['M18 42 V28 L32 14', 'M34 26 L32 14 L20 16']

const ICONS = {
  STRAIGHT: ['M24 42 V12', 'M14 22 L24 12 L34 22'],
  TURN_LEFT: ['M32 42 V26 Q32 16 22 16 H14', 'M22 8 L14 16 L22 24'],
  TURN_RIGHT: ['M16 42 V26 Q16 16 26 16 H34', 'M26 8 L34 16 L26 24'],
  TURN_SLIGHT_LEFT: SLIGHT_LEFT,
  TURN_SLIGHT_RIGHT: SLIGHT_RIGHT,
  TURN_SHARP_LEFT: ['M32 42 V20 Q32 10 24 16 L14 26', 'M12 14 L14 26 L26 24'],
  TURN_SHARP_RIGHT: ['M16 42 V20 Q16 10 24 16 L34 26', 'M36 14 L34 26 L22 24'],
  UTURN_LEFT: ['M32 42 V20 A8 8 0 0 0 16 20 V30', 'M8 22 L16 30 L24 22'],
  UTURN_RIGHT: ['M16 42 V20 A8 8 0 0 1 32 20 V30', 'M40 22 L32 30 L24 22'],
  RAMP_LEFT: SLIGHT_LEFT,
  RAMP_RIGHT: SLIGHT_RIGHT,
  FORK_LEFT: SLIGHT_LEFT,
  FORK_RIGHT: SLIGHT_RIGHT,
  MERGE: ['M24 42 V12', 'M14 22 L24 12 L34 22', 'M10 38 Q22 34 24 24'],
  ARRIVE: ['M14 42 V8', 'M14 8 H34 L28 15 L34 22 H14']
}

const isRoundabout = computed(() => props.action.startsWith('ROUNDABOUT'))
const roundaboutLeft = computed(() => props.action === 'ROUNDABOUT_LEFT')
const paths = computed(() => ICONS[props.action] || ICONS.STRAIGHT)
</script>

<template>
  <!-- 根为 span：父级传入的尺寸类落在 span 上，内部 svg 用固定像素，避免被 width:100% 撑满 -->
  <span class="maneuver-wrap">
    <svg viewBox="0 0 48 48" class="maneuver-svg" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
        <template v-if="isRoundabout">
          <circle cx="24" cy="18" r="8" />
          <path d="M24 42 V26" />
          <template v-if="roundaboutLeft">
            <path d="M16 18 H8" />
            <path d="M14 12 L8 18 L14 24" />
          </template>
          <template v-else>
            <path d="M32 18 H40" />
            <path d="M34 12 L40 18 L34 24" />
          </template>
        </template>
        <path v-for="(d, i) in paths" v-else :key="i" :d="d" />
      </g>
    </svg>
  </span>
</template>
