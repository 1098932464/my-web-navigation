<script setup>
import { tt } from '../i18n.js'
import { ref, onMounted, onBeforeUnmount } from 'vue'
import ctrl from '../service.js'

const el = ref(null)
onMounted(() => ctrl.initMap(el.value))
onBeforeUnmount(() => ctrl.dispose())
</script>

<template>
  <div ref="el" class="map-canvas" role="application" :aria-label="tt('map.aria')"></div>
</template>
