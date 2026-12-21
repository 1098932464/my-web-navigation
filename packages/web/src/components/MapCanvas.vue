<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import * as ctrl from 'petal-map-service'

const el = ref(null)
onMounted(() => ctrl.initMap(el.value))
onBeforeUnmount(() => ctrl.dispose())
</script>

<template>
  <div ref="el" class="map-canvas" role="application" aria-label="地图"></div>
</template>
