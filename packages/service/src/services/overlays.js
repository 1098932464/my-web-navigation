// 地图覆盖物管理：定位点 / 起终点标记 / 路线蚯蚓线（HWNaviLine）
// 图标 base：vite 注入 BASE_URL；源码直跑（无 vite）时回退 './'，可由 window.__PETAL_ICON_BASE__ 覆盖
const iconBase = () =>
  (typeof window !== 'undefined' && window.__PETAL_ICON_BASE__) ||
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) ||
  './'
const iconUrl = (name) => `${iconBase()}icons/${name}`

export class Overlays {
  constructor(map) {
    this.map = map
    this.sdk = window.HWMapJsSDK
    this.locationMarker = null
    this.originMarker = null
    this.destMarker = null
    this.naviLines = []
    this.passedLine = null
  }

  // 定位点：导航中显示为可旋转的车标，其余显示蓝点。
  // 注意：HWMarker.setIcon 不会更新 rotation（旋转仅在创建时生效），
  // 故航向变化时需重建车标，否则车标朝向停留旧值、与旋转后的地图错位（箭头歪/倒）。
  setLocation(pos, navigating = false, headingDeg = 0) {
    if (navigating) {
      const delta = Math.abs(((headingDeg - (this._lastCarDeg || 0) + 540) % 360) - 180)
      const needNew = !this.locationMarker || this._carMode !== true || delta > 0.5
      if (needNew) {
        if (this.locationMarker) this.locationMarker.setMap(null)
        this.locationMarker = new this.sdk.HWMarker({
          map: this.map,
          position: pos,
          zIndex: 120,
          icon: { url: iconUrl('car.svg'), anchor: [0.5, 0.5], rotation: (headingDeg * Math.PI) / 180 }
        })
        this._carMode = true
        this._lastCarDeg = headingDeg
      } else {
        this.locationMarker.setPosition(pos)
      }
      return
    }
    this._carMode = false
    const icon = { url: iconUrl('location.svg'), anchor: [0.5, 0.5] }
    if (!this.locationMarker) {
      this.locationMarker = new this.sdk.HWMarker({
        map: this.map,
        position: pos,
        zIndex: 120,
        icon
      })
    } else {
      this.locationMarker.setPosition(pos)
      this.locationMarker.setIcon(icon)
    }
  }

  setEndpoints(origin, destination) {
    this.originMarker = this.upsertMarker(this.originMarker, origin, iconUrl('origin.svg'), 100)
    this.destMarker = this.upsertMarker(this.destMarker, destination, iconUrl('dest.svg'), 100)
  }

  upsertMarker(marker, pos, url, zIndex) {
    if (!pos) {
      if (marker) marker.setMap(null)
      return null
    }
    if (!marker) {
      return new this.sdk.HWMarker({
        map: this.map,
        position: pos,
        zIndex,
        icon: { url, anchor: [0.5, 1] }
      })
    }
    marker.setPosition(pos)
    if (!marker.getMap()) marker.setMap(this.map)
    return marker
  }

  // 绘制路线：选中路线高亮（可带路况色与路名），备选路线灰色
  drawRoutes(routes, selectedIndex, onSelect, { onlySelected = false } = {}) {
    this.clearRoutes()
    routes.forEach((route, i) => {
      if (onlySelected && i !== selectedIndex) return
      if (!route.points || route.points.length < 2) return
      const selected = i === selectedIndex
      // 用 HWPolyline 渲染路线（HWNaviLine 的 worker 在部分环境 importScripts 失败致空白/报错）
      const line = new this.sdk.HWPolyline({
        map: this.map,
        path: route.points,
        strokeColor: selected ? '#3d7eff' : '#b9c0c9',
        strokeWeight: selected ? 9 : 7,
        strokeOpacity: 1,
        zIndex: selected ? 20 : 10
      })
      if (typeof line.addListener === 'function') {
        line.addListener('click', () => onSelect && onSelect(i))
      }
      this.naviLines.push(line)
    })
  }

  clearRoutes() {
    for (const line of this.naviLines) {
      try {
        line.setMap(null)
      } catch {
        /* noop */
      }
    }
    this.naviLines = []
  }

  clearAll() {
    this.clearRoutes()
    this.clearPassed()
    for (const m of [this.locationMarker, this.originMarker, this.destMarker]) {
      if (m) m.setMap(null)
    }
    this.locationMarker = this.originMarker = this.destMarker = null
  }

  // 已走过路段：灰色覆盖折线，叠在规划路线之上（主流导航 passed 效果）
  setPassed(points) {
    if (!points || points.length < 2) {
      if (this.passedLine) this.passedLine.setMap(null)
      return
    }
    const options = {
      map: this.map,
      path: points,
      strokeColor: '#9aa0a6',
      strokeWeight: 9,
      strokeOpacity: 1,
      zIndex: 22
    }
    if (!this.passedLine) {
      this.passedLine = new this.sdk.HWPolyline(options)
      this.passedLine.setMap(this.map)
      return
    }
    if (typeof this.passedLine.setPath === 'function') {
      this.passedLine.setPath(points)
      this.passedLine.setMap(this.map)
    } else {
      this.passedLine.setMap(null)
      this.passedLine = new this.sdk.HWPolyline(options)
    }
  }

  clearPassed() {
    if (this.passedLine) {
      this.passedLine.setMap(null)
      this.passedLine = null
    }
  }
}
