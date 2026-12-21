<script setup>
import { tt } from '../i18n.js'
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { store } from '../store'
import ctrl from '../service.js'
import UiIcon from './UiIcon.vue'
import { fmtDistance } from 'petal-map-service/utils'

const inputEl = ref(null)
let debounceTimer = null

const targetLabel = computed(() => (store.search.target === 'origin' ? tt('search.origin') : tt('search.dest')))

function onInput(e) {
  const q = e.target.value
  store.search.query = q
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => ctrl.doSearch(q), 450)
}
function onSubmit() {
  if (debounceTimer) clearTimeout(debounceTimer)
  ctrl.doSearch(store.search.query)
}
function clearQuery() {
  ctrl.clearSearchQuery()
  if (inputEl.value) inputEl.value.focus()
}
function switchTarget() {
  ctrl.setSearchTarget(store.search.target === 'origin' ? 'dest' : 'origin')
}

onMounted(() => inputEl.value && inputEl.value.focus())
onBeforeUnmount(() => debounceTimer && clearTimeout(debounceTimer))
</script>

<template>
  <div v-if="store.search.open" class="search-overlay" @pointerdown.stop @touchstart.stop>
    <div class="search-head">
      <UiIcon name="search" class="search-head-icon" />
      <input
        ref="inputEl"
        class="search-input"
        type="search"
        enterkeyhint="search"
        :placeholder="tt('search.placeholder', { target: targetLabel })"
        :value="store.search.query"
        @input="onInput"
        @keyup.enter="onSubmit"
      />
      <button v-if="store.search.query" class="search-close" :title="tt('common.clear')" @click="clearQuery">
        <UiIcon name="close" />
      </button>
      <button class="search-close" :title="tt('common.close')" @click="ctrl.closeSearch()">
        <UiIcon name="close" />
      </button>
    </div>

    <div class="search-target-bar">
      <span>{{ tt('search.setting') }}<b>{{ targetLabel }}</b></span>
      <button class="link-btn" @click="switchTarget">{{ tt('search.switchTo', { target: store.search.target === 'origin' ? tt('search.dest') : tt('search.origin') }) }}</button>
    </div>

    <div class="search-list">
      <button class="search-row current-row" @click="ctrl.setCurrentAs(store.search.target)">
        <UiIcon name="locate" class="current-icon" />
        <span class="search-name">{{ tt('search.current') }}</span>
        <span class="search-addr">{{ tt('search.oneClick', { target: targetLabel }) }}</span>
      </button>

      <div v-if="store.search.searching" class="search-state">{{ tt('search.searching') }}</div>
      <div v-else-if="store.search.error" class="search-state error">{{ tt(store.search.error) }}</div>
      <div v-else-if="!store.search.results.length && store.search.query" class="search-state">
        {{ tt('search.noResult') }}
      </div>
      <button
        v-for="(r, i) in store.search.results"
        :key="i"
        class="search-row"
        @click="ctrl.pickSearchResult(r)"
      >
        <span class="search-row-text">
          <span class="search-name">{{ r.name }}</span>
          <span class="search-addr">{{ r.address }}</span>
        </span>
        <span v-if="r.distance != null" class="search-dist">{{ fmtDistance(r.distance) }}</span>
      </button>
    </div>
  </div>
</template>
