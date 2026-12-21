// vue 桥接：把 service 纯 JS store 的变更同步到 vue reactive 镜像，供组件响应式读取
import { reactive } from 'vue'
import { store as serviceStore, subscribe } from 'petal-map-service'

export const store = reactive({})

function sync(t, s) {
  for (const k of Object.keys(s)) {
    const sv = s[k]
    if (sv && typeof sv === 'object') {
      if (Array.isArray(sv)) {
        if (!Array.isArray(t[k])) t[k] = []
        t[k].length = sv.length
        sv.forEach((item, i) => {
          if (item && typeof item === 'object') {
            if (!t[k][i] || typeof t[k][i] !== 'object') t[k][i] = Array.isArray(item) ? [] : {}
            sync(t[k][i], item)
          } else {
            t[k][i] = item
          }
        })
      } else {
        if (!t[k] || typeof t[k] !== 'object' || Array.isArray(t[k])) t[k] = {}
        sync(t[k], sv)
      }
    } else {
      t[k] = sv
    }
  }
  for (const k of Object.keys(t)) {
    if (!(k in s)) delete t[k]
  }
}

sync(store, serviceStore)
subscribe(() => sync(store, serviceStore))
