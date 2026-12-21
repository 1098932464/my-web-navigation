// 轻量匀速模型（constant-velocity）卡尔曼滤波，在局部平面米制坐标上滤波再转回经纬度
import { toLocalXY, fromLocalXY } from './geo.js'

function matMul(A, B) {
  const n = A.length
  const m = B[0].length
  const k = B.length
  const C = Array.from({ length: n }, () => new Array(m).fill(0))
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      let s = 0
      for (let t = 0; t < k; t++) s += A[i][t] * B[t][j]
      C[i][j] = s
    }
  return C
}
const matT = (A) => A[0].map((_, j) => A.map((row) => row[j]))
const matAdd = (A, B) => A.map((row, i) => row.map((v, j) => v + B[i][j]))
const matSub = (A, B) => A.map((row, i) => row.map((v, j) => v - B[i][j]))
const eye4 = (s) => [
  [s, 0, 0, 0],
  [0, s, 0, 0],
  [0, 0, s, 0],
  [0, 0, 0, s]
]
function inv2(S) {
  const det = S[0][0] * S[1][1] - S[0][1] * S[1][0]
  const d = Math.abs(det) < 1e-9 ? 1e-9 : det
  return [
    [S[1][1] / d, -S[0][1] / d],
    [-S[1][0] / d, S[0][0] / d]
  ]
}

export class CVKalman {
  constructor(sigma = 0.5) {
    this.sigma = sigma // 过程加速度噪声（m/s^2），越小越平滑
    this.reset()
  }

  reset() {
    this.ref = null
    this.x = null
    this.P = null
    this.t = null
  }

  _r(accuracy) {
    const a = Math.max(5, Math.min(accuracy == null ? 30 : accuracy, 200))
    return a * a
  }

  _Q(dt) {
    const s = this.sigma * this.sigma
    const d2 = dt * dt
    const d3 = d2 * dt
    const d4 = d3 * dt
    return [
      [(s * d4) / 4, 0, (s * d3) / 2, 0],
      [0, (s * d4) / 4, 0, (s * d3) / 2],
      [(s * d3) / 2, 0, s * d2, 0],
      [0, (s * d3) / 2, 0, s * d2]
    ]
  }

  // 输入原始经纬度+精度+时间戳，输出平滑后经纬度
  filter(lat, lng, accuracy, ts) {
    if (!this.ref) {
      this.ref = { lat, lng }
      const r = this._r(accuracy)
      this.x = [0, 0, 0, 0]
      this.P = [
        [r, 0, 0, 0],
        [0, r, 0, 0],
        [0, 0, 100, 0],
        [0, 0, 0, 100]
      ]
      this.t = ts
      return { lat, lng }
    }
    let dt = (ts - this.t) / 1000
    this.t = ts
    if (!(dt > 0)) dt = 0.1
    dt = Math.min(dt, 5)

    const z = toLocalXY({ lat, lng }, this.ref)
    // predict
    const F = [
      [1, 0, dt, 0],
      [0, 1, 0, dt],
      [0, 0, 1, 0],
      [0, 0, 0, 1]
    ]
    const x = [
      this.x[0] + dt * this.x[2],
      this.x[1] + dt * this.x[3],
      this.x[2],
      this.x[3]
    ]
    const P = matAdd(matMul(matMul(F, this.P), matT(F)), this._Q(dt))
    // update（H 只观测位置）
    const r = this._r(accuracy)
    const S = [
      [P[0][0] + r, P[0][1]],
      [P[1][0], P[1][1] + r]
    ]
    const Sinv = inv2(S)
    const PHt = [
      [P[0][0], P[0][1]],
      [P[1][0], P[1][1]],
      [P[2][0], P[2][1]],
      [P[3][0], P[3][1]]
    ]
    const K = matMul(PHt, Sinv) // 4x2
    const y = [z.x - x[0], z.y - x[1]]
    const nx = [
      x[0] + K[0][0] * y[0] + K[0][1] * y[1],
      x[1] + K[1][0] * y[0] + K[1][1] * y[1],
      x[2] + K[2][0] * y[0] + K[2][1] * y[1],
      x[3] + K[3][0] * y[0] + K[3][1] * y[1]
    ]
    const H = [
      [1, 0, 0, 0],
      [0, 1, 0, 0]
    ]
    const KH = matMul(K, H) // 4x4
    this.P = matMul(matSub(eye4(1), KH), P)
    this.x = nx
    return fromLocalXY(nx[0], nx[1], this.ref)
  }
}
