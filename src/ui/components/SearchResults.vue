<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { store } from '../../core/store'
import * as ctrl from '../../core/actions'
import UiIcon from './UiIcon.vue'
import { fmtDistance } from '../../core/utils/format'

const inputEl = ref(null)
let debounceTimer = null

const targetLabel = computed(() => (store.search.target === 'origin' ? '起点' : '终点'))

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
        :placeholder="'搜索地点设置' + targetLabel"
        :value="store.search.query"
        @input="onInput"
        @keyup.enter="onSubmit"
      />
      <button v-if="store.search.query" class="search-close" title="清空" @click="clearQuery">
        <UiIcon name="close" />
      </button>
      <button class="search-close" title="关闭" @click="ctrl.closeSearch()">
        <UiIcon name="close" />
      </button>
    </div>

    <div class="search-target-bar">
      <span>正在设置：<b>{{ targetLabel }}</b></span>
      <button class="link-btn" @click="switchTarget">切换为{{ store.search.target === 'origin' ? '终点' : '起点' }}</button>
    </div>

    <div class="search-list">
      <button class="search-row current-row" @click="ctrl.setCurrentAs(store.search.target)">
        <UiIcon name="locate" class="current-icon" />
        <span class="search-name">当前位置</span>
        <span class="search-addr">一键设为{{ targetLabel }}</span>
      </button>

      <div v-if="store.search.searching" class="search-state">搜索中…</div>
      <div v-else-if="store.search.error" class="search-state error">{{ store.search.error }}</div>
      <div v-else-if="!store.search.results.length && store.search.query" class="search-state">
        无结果，试试更详细的地址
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
