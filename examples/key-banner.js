// 缺 key 醒目配置提示（所有依赖地图/SDK 的示例共用）；key 不入库
window.__keyMissing = !window.__HW_MAP_KEY__ || window.__HW_MAP_KEY__ === 'YOUR_HUAWEI_MAP_KEY_HERE'
function showKeyBanner() {
  if (!window.__keyMissing || document.getElementById('key-banner')) return
  const d = document.createElement('div')
  d.id = 'key-banner'
  d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:999;background:#ff9f0a;color:#fff;padding:10px 14px;font:14px/1.5 sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3)'
  d.textContent = '缺少地图 key：请复制 packages/web/public/key.example.js 为 packages/web/public/key.js，填入你的华为地图 key 后刷新（key 不入库）。'
  document.body.prepend(d)
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showKeyBanner)
else showKeyBanner()
window.__showKeyBanner = showKeyBanner
