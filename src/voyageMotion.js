import { berth, buoys, coastlineAt, islands, opposite, quays } from './harbor.js'
import { vesselSpec } from './zijinVessel.js'

export const knot = 1852 / 3600
export const topSpeed = vesselSpec.maxKnots * knot
export const newVoyage = () => ({ ...berth, speed: 0, rudder: 0, rate: 0, log: 0, warning: '', clear: 0 })

const half = vesselSpec.length / 2
const radii = [1.35, 2.28, 2.75, 2.8, 2.8, 2.8, 2.8, 2.8, 2.8, 2.78]
// Sweep overlapping waterline sections instead of testing the pivot. The bow
// tapers into the fairway while the squared-off stern stays clear of the quay.
export function obstruction(u, v, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  for (let i = 0; i < radii.length; i++) {
    const z = -half + 1.35 + ((2 * half - 4.1) * i) / (radii.length - 1)
    const a = u + z * s,
      b = v + z * c,
      r = radii[i] + 0.24
    if (Math.abs(a) > 1100 - r) return '已到航区边界'
    if (b < coastlineAt(a) + r + 1 || b > coastlineAt(a, opposite) - r - 2) return '靠近岸线'
    for (const [x, y, rx, ry] of islands)
      if (((x - a) / (rx + r + 1.8)) ** 2 + ((y - b) / (ry + r + 1.8)) ** 2 < 1) return '靠近浅礁'
    if (b < 22) {
      for (const [x, y, w, d] of quays)
        if (Math.abs(x - a) < w / 2 + r && Math.abs(y - b) < d / 2 + r) return '靠近泊位'
      if (Math.abs(a + 141) < 16 + r && Math.abs(b - 0.72) < 4.6 + r) return '靠近作业船'
    }
    for (const [x, y] of buoys) if ((a - x) ** 2 + (b - y) ** 2 < (r + 0.79) ** 2) return '靠近航标'
  }
  return ''
}
const approach = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d))
export function sail(state, dt, engine, helm, stop = false) {
  const t = state
  while (dt > 1e-7) {
    const h = Math.min(dt, 0.025)
    dt -= h
    t.clear -= h
    if (t.clear <= 0) t.warning = ''
    const target = stop ? 0 : engine > 0 ? topSpeed : engine < 0 ? -2.35 : 0
    const power = stop
      ? 2.26
      : !engine
        ? 0.14 + 0.009 * t.speed * t.speed
        : engine * t.speed < 0
          ? 1.66
          : engine > 0
            ? 1.13
            : 0.72
    t.speed = approach(t.speed, target, power * h)
    t.rudder = approach(t.rudder, helm, h * (helm ? 1.17 : 1.55))
    const yawRate = t.rudder * (t.speed < -0.1 ? -1 : 1) * (0.077 + 0.128 * Math.min(1, Math.abs(t.speed) / 4.5))
    t.rate += (yawRate - t.rate) * (1 - Math.exp(-2.18 * h))
    // A short, automatic push off from the berth before the stern swings.
    const casting = t.log < 12 && Math.abs(t.speed) > 0.01 && t.v < 14 && Math.abs(t.u) < 13
    const a = t.yaw + h * t.rate
    if (!obstruction(t.u, t.v, a)) t.yaw = a
    else t.rate = 0
    const d = t.speed * h
    const x = t.u - Math.sin(t.yaw) * d
    const z = t.v - Math.cos(t.yaw) * d + (casting ? h * 1.35 : 0)
    const hit = obstruction(x, z, t.yaw)
    if (!hit) {
      t.u = x
      t.v = z
      t.log += Math.abs(d)
    } else {
      t.speed = 0
      t.warning = hit + ' · 请反向操车'
      t.clear = 1.7
    }
  }
}
