<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import * as ctrl from '../controller'

const el = ref(null)
onMounted(() => ctrl.initMap(el.value))
onBeforeUnmount(() => ctrl.dispose())
</script>

<template>
  <div ref="el" class="map-canvas"></div>
</template>
