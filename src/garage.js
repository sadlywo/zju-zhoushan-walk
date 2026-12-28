import * as T from 'three'

// The two levels share the same XZ footprint. Only the open ramp changes
// levels. Remember the previous floor when walking, parking and respawning.
export const B1 = -5.24
export const garageSpawn = ['地下停车场', 155.1, 218.6, 2.12, B1]
export const garageBays = [115, 121, 130, 142, 151, 157, 166]
export const rampHole = [
  [154.5, 243],
  [165.5, 243],
  [165.5, 273],
  [154.5, 273],
]

export function below(x, z, y) {
  return y < -2 && x > 108 && x < 176 && z > 209 && z < 276
}
export function onRamp(x, z) {
  return x > 154.5 && x < 165.5 && z >= 243 && z <= 273
}
export function sameLevel(wall, lower) {
  if (wall.toppled) return false
  if (wall.vehicle) return below(wall.x, wall.z, wall.y) === lower
  return wall.ramp || !!wall.b1 === lower
}
function slope(z) {
  // Ease into the grade over the first and last four metres.
  const d = T.MathUtils.clamp(z - 243, 0, 30)
  const run = d < 4 ? (d * d) / 8 : d > 26 ? 26 - (30 - d) ** 2 / 8 : d - 2
  return B1 + (run * (0.012 - B1)) / 26
}
export function garageHeight(x, z, y = 0) {
  if (onRamp(x, z)) return slope(z)
  if (z < 244 && below(x, z, y)) return B1
}
export function grade(x, z) {
  return onRamp(x, z) ? Math.atan((slope(z + 1.2) - slope(z - 1.2)) / 2.4) : 0
}

export function buildGarage(kit) {
  const { box, sign } = kit
  const concrete = 0xbfc9cc,
    navy = 0x173c52,
    teal = 0x007d86,
    gold = 0xffbd35,
    chalk = 0xf6f5ea,
    asphalt = 0x414d59,
    steel = 0x364653
  const concreteMat = new T.MeshLambertMaterial({ color: concrete })
  const light = new T.MeshBasicMaterial({ color: 0xfff9e5 })
  const dark = new T.MeshLambertMaterial({ color: asphalt })
  const paint = new Map([
    [asphalt, dark],
    [concrete, concreteMat],
  ])
  function collider(x, z, w, d, b1, ramp = false, h = 4.8) {
    kit.colliders.push({ x, z, w, d, rot: 0, h, b1, ramp })
  }
  function label(text, x, y, z, w, color = teal, rot = 0, h = 0.78) {
    box(x, y, z, w, 0.99 * h, 0.092, color, rot)
    sign(text, x + 0.052 * Math.sin(rot), y, z + 0.052 * Math.cos(rot), w * 0.92, h * 0.64, rot, 'white')
  }
  function line(x, y, z, w, d, color = chalk) {
    box(x, y, z, w, 0.014, d, color, 0, undefined, false)
  }
  function slat(x, z, w, d, offset, h, c) {
    const a = slope(z - d / 2),
      b = slope(z + d / 2)
    const geo = new T.BoxGeometry(w, h, Math.hypot(d, b - a) + 0.008)
    geo.rotateX(-Math.atan2(b - a, d)).translate(x, offset + (a + b) / 2, z)
    if (!paint.has(c)) paint.set(c, new T.MeshLambertMaterial({ color: c }))
    kit.grouped(geo, paint.get(c), false)
  }
  // The ramp is cut out of the lawn mesh. Kerbs and handrails protect the
  // edge on both levels without blocking the underground access lane.
  box(160, 0.001, 275.5, 11, 0.024, 5, asphalt)
  for (let j = 0; j < 30; j++) {
    const z = 243.5 + j
    slat(160, z, 11, 1, -0.092, 0.18, asphalt)
    if (j % 3 !== 0) slat(160, z, 0.12, 1, 0.008, 0.012, chalk)
    for (const s of [-1, 1]) {
      slat(160 + s * 4.95, z, 0.56, 1, 0.064, 0.14, concrete)
      slat(160 + s * 4.55, z, 0.105, 1, 0.012, 0.012, gold)
      if (j % 2 === 0) slat(160 + s * 2.24, z, 3.85, 0.09, 0.008, 0.009, 0x94a2a7)
    }
  }
  for (const s of [-1, 1]) {
    const x = 160 + s * 5.45
    box(x, -2.45, 258, 0.42, 5.7, 30, concrete)
    collider(x, 258, 0.5, 30, false, true, 1.18)
    for (let j = 0; j <= 15; j++) {
      box(x, 0.68, 243 + j * 2, 0.08, 0.98, 0.084, steel)
      if (j % 2 === 0) box(x - s * 0.234, slope(243 + j * 2) + 0.56, 243 + j * 2, 0.05, 0.88, 0.31, gold)
    }
    for (const y of [0.61, 0.88, 1.14]) box(x, y, 258, 0.083, 0.07, 30, steel)
    box(x, 0.49, 272, 0.6, 1.3, 0.91, navy)
    box(x, 2.45, 272, 0.25, 3.9, 0.34, steel)
    box(x, 1.13, 272, 0.38, 0.15, 0.96, gold)
    box(x - s * 0.28, 0.76, 272, 0.22, 0.09, 0.91, light)
  }
  label('P    地下停车场   ↓   B1', 160, 4.18, 272, 11.3, navy, 0, 1.12)
  label('出口  →', 160, 4.18, 271.84, 11.3, teal, Math.PI, 1.1)
  for (const s of [-1, 1]) {
    const x = 160 + s * 2.5
    box(x, 3.59, 272, 4.94, 0.08, 0.36, light)
    for (let i = 0; i < 6; i++) line(x + (i - 2.5) * 0.63, 0.034, 273.6, 0.27, 0.67, gold)
  }
  // B1, with two open aisles, parking bays, charging pedestals and a service core.
  const f = B1
  box(142, f - 0.113, 228, 60.5, 0.22, 30.5, 0x677581)
  box(142, -0.37, 228, 60.5, 0.38, 30.2, 0xb0bec5)
  for (const [x, z, w, d] of [
    [142, 213, 60, 0.4],
    [112, 228, 0.4, 30],
    [172, 228, 0.4, 30],
    [133.25, 243, 42.5, 0.4],
    [168.75, 243, 6.5, 0.4],
  ]) {
    collider(x, z, w, d, true)
    box(x, f + 2.42, z, w, 5.04, d, concrete)
    box(x, f + 0.67, z, w + 0.045, 1.37, d + 0.045, navy)
    box(x, f + 1.43, z, w + 0.05, 0.155, d + 0.05, teal)
  }
  collider(160, 243, 11, 0.34, false, false, 1.16)
  for (const y of [0.33, 0.74, 1.09]) box(160, y, 243, 11, 0.085, 0.1, steel)
  for (let i = 0; i < 6; i++) box(155.2 + i * 1.92, 0.55, 243, 0.08, 1.11, 0.08, steel)
  label('B1  地下停车场     ↑  出口', 160, f + 3.43, 242.53, 10.5, teal, Math.PI, 0.82)
  label('B1     A 区     ←    停车', 160, f + 3.43, 242.65, 10.5, navy, 0, 0.82)
  label('B1     访客车位', 143, f + 2.88, 213.27, 9.6, teal, 0, 1.15)
  for (let i = 0; i <= 19; i++) {
    const x = 113.5 + 3 * i
    line(x, f + 0.006, 216.65, 0.095, 5.55)
    if (i <= 13) line(x, f + 0.006, 239.65, 0.095, 5.55)
    if (i < 19)
      for (const s of [-1, 1]) {
        box(x + 1.5 + s * 0.73, f + 0.085, 214.83, 0.69, 0.17, 0.22, steel)
        box(x + 1.5 + s * 0.73, f + 0.18, 214.83, 0.34, 0.026, 0.22, gold)
      }
    if (i % 3 === 0) {
      box(x, f + 4.25, 228, 0.41, 0.79, 30, 0x8b9ba2)
      for (const z of [219.55, 236.1]) {
        if (z > 230 && x > 152) continue
        collider(x, z, 0.72, 0.72, true)
        box(x, f + 2.22, z, 0.7, 4.5, 0.7, concrete)
        const paint = z > 230 ? teal : 0x1268a3
        box(x, f + 1.38, z, 0.733, 2.16, 0.733, paint)
        box(x, f + 0.33, z, 0.747, 0.66, 0.747, steel)
        for (let j = 0; j < 3; j++) box(x, f + 0.128 + j * 0.21, z, 0.76, 0.085, 0.76, gold)
        const signZ = z > 230 ? -1 : 1
        sign(
          (signZ > 0 ? 'A' : 'B') + (1 + i / 3),
          x,
          f + 1.85,
          z + signZ * 0.371,
          0.54,
          0.34,
          signZ > 0 ? 0 : Math.PI,
          'white',
        )
      }
    }
  }
  for (const z of [222.5, 232.2]) {
    box(142, f + 3.97, z, 59.2, 0.125, 0.18, 0x963c2e)
    box(142, f + 4.02, z + 0.27, 59.2, 0.094, 0.105, steel)
    for (let i = 0; i < 10; i++) {
      const x = 115 + i * 6
      box(x, f + 3.79, z, 0.37, 0.16, 3.5, steel)
      box(x, f + 3.687, z, 0.285, 0.058, 3.39, light)
      line(x, f + 0.012, 228, 3.3, 0.11)
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = 117.8 + 3 * i
    box(x, f + 0.92, 242, 0.65, 1.84, 0.43, teal)
    box(x, f + 1.21, 241.75, 0.49, 0.48, 0.07, navy)
    box(x, f + 1.51, 241.72, 0.3, 0.05, 0.03, light)
    collider(x, 242, 0.74, 0.63, true)
    line(x, f + 0.013, 239.25, 2.81, 4.43, 0x227975)
  }
  label('新能源充电区', 122, f + 2.48, 242.68, 6.8, teal, Math.PI)
  for (const x of [119, 129, 139, 149]) {
    line(x, f + 0.015, 232, 3.15, 0.19)
    line(x, f + 0.015, 224, 3.15, 0.19)
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        box(x + s * 1.32, f + 0.015, 228 + 4 * s + t * 0.295, 0.92, 0.014, 0.18, chalk, s * t * 0.75)
  }
}
