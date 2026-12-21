// Vue 插件 + 免构建 mount：app.use(PetalNav, { key }) 或 PetalNav.mount(el, { key })
import { createApp } from 'vue'
import { setLocale } from 'petal-map-service'
import cssText from './styles.css?inline'
import PetalNavigation from './components/PetalNavigation.vue'
import MapCanvas from './components/MapCanvas.vue'
import PlanPanel from './components/PlanPanel.vue'
import RouteSheet from './components/RouteSheet.vue'
import NaviHud from './components/NaviHud.vue'
import ArriveCard from './components/ArriveCard.vue'
import ToastHost from './components/ToastHost.vue'

function injectStyles() {
  if (typeof document === 'undefined') return
  if (document.getElementById('petal-nav-styles')) return
  const s = document.createElement('style')
  s.id = 'petal-nav-styles'
  s.textContent = cssText
  document.head.appendChild(s)
}

export function install(app, options = {}) {
  if (typeof window !== 'undefined' && options.key) window.__HW_MAP_KEY__ = options.key
  if (options.locale) setLocale(options.locale)
  injectStyles()
  app.component('PetalNavigation', PetalNavigation)
  if (options.registerAll) {
    app.component('MapCanvas', MapCanvas)
    app.component('PlanPanel', PlanPanel)
    app.component('RouteSheet', RouteSheet)
    app.component('NaviHud', NaviHud)
    app.component('ArriveCard', ArriveCard)
    app.component('ToastHost', ToastHost)
  }
}

// 免构建开箱即用：PetalNav.mount('#app', { key, ...props })
export function mount(el, options = {}) {
  injectStyles()
  const { key, ...props } = options
  const app = createApp(PetalNavigation, { ...props, apiKey: key || props.apiKey })
  app.mount(el)
  return app
}

export default { install }
