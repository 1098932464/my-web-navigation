import { getMapKey, SDK_URL } from '../config'

let loadPromise = null

// 动态加载花瓣地图 JS SDK（script + callback 方式）；先等本地 key 注入就绪
export function loadHWMapSdk() {
  if (window.HWMapJsSDK) return Promise.resolve(window.HWMapJsSDK)
  if (loadPromise) return loadPromise
  loadPromise = Promise.resolve(window.__HW_KEY_READY__ || null).then(() => new Promise((resolve, reject) => {
    const cbName = `__hwMapInitCb_${Date.now()}`
    const timer = setTimeout(() => {
      cleanup()
      loadPromise = null
      reject(new Error('地图 SDK 加载超时，请检查网络后重试'))
    }, 30000)
    function cleanup() {
      clearTimeout(timer)
      try {
        delete window[cbName]
      } catch {
        window[cbName] = undefined
      }
    }
    window[cbName] = () => {
      cleanup()
      if (window.HWMapJsSDK) resolve(window.HWMapJsSDK)
      else {
        loadPromise = null
        reject(new Error('地图 SDK 初始化失败'))
      }
    }
    const script = document.createElement('script')
    script.src = `${SDK_URL}?callback=${cbName}&key=${encodeURIComponent(getMapKey())}`
    script.onerror = () => {
      cleanup()
      loadPromise = null
      reject(new Error('地图 SDK 加载失败，请检查网络或 public/key.js 是否配置'))
    }
    document.head.appendChild(script)
  }))
  loadPromise.catch(() => {
    loadPromise = null
  })
  return loadPromise
}

export function createMap(div, center, sourceType = 'vector') {
  const sdk = window.HWMapJsSDK
  const map = new sdk.HWMap(div, {
    center,
    zoom: 12,
    language: 'zh',
    sourceType, // vector 矢量（默认）/ raster 栅格
    zoomControl: true, // 提供 +/- 缩放按钮，移动端捏合不便时可用
    locationControl: false,
    rotateControl: false,
    scaleControl: true,
    copyrightControl: true,
    logoPosition: 'BOTTOM_LEFT',
    maxZoom: 18,
    rasterPreload: false // 关闭栅格预加载，减少首屏瓦片请求
  })
  // 彻底禁用双指旋转手势：捏合=仅缩放、单指=仅平移（rotateControl 只隐藏罗盘按钮，不够）。
  // 地图 heading 仅由导航车头朝上/朝北逻辑自动控制，两种朝向模式均禁用手动旋转。
  if (typeof map.setPinchRotate === 'function') map.setPinchRotate(false)
  return map
}
