import { local, PI } from './kit.js'

// Midpoint of OSM ways 543898185 and 543898186 where they meet the perimeter.
// u follows the wall, v points into campus along the two parallel carriageways.
const x = 151.185,
  z = -302.195,
  angle = -0.797,
  c = Math.cos(angle),
  s = Math.sin(angle)

export const northPoint = (u, v) => local(x, z, angle, u, v)

export function inNorthPlaza(X, Z) {
  const u = (X - x) * c - (Z - z) * s
  const v = (X - x) * s + (Z - z) * c
  return Math.abs(u) < 33 && v > -28 && v < 21
}

export function northSquare({ plane, asphalt, paving, sidewalk, stripe, curb, flora, tree, bench, lamp }) {
  // Repaint the junction where the imported road strips overlap. These planes
  // join the same walking and driving surface index as the original approaches.
  function patch(u, v, w, d, y, mat, turn = 0) {
    plane(...northPoint(u, v), w, d, y, mat, angle + turn)
  }
  patch(0, -16, 66, 23, 0.048, sidewalk)
  patch(0, -16, 66, 16.2, 0.051, curb)
  patch(0, -16, 66, 15.6, 0.054, asphalt)
  patch(3.5, -32, 7, 18, 0.055, asphalt)
  patch(-34, -31, 51, 12, 0.037, paving)
  patch(43, -31, 56, 14, 0.038, paving)
  patch(0, 1, 32, 23.5, 0.057, paving)
  patch(0, 2.5, 17.4, 24, 0.06, curb)
  patch(0, 2.5, 16.8, 24, 0.063, asphalt)
  patch(0, -10.1, 16.8, 2, 0.064, asphalt)
  for (let i = -10; i <= 10; i++) {
    patch(i * 0.78, -9.3, 0.38, 2.86, 0.074, stripe)
    patch(i * 0.78, 10.1, 0.38, 2.86, 0.074, stripe)
  }
  for (const side of [-1, 1]) {
    const lane = side * 5.4
    for (const u of [2.57, 8.12]) patch(side * u, 0, 0.13, 14.6, 0.072, stripe)
    for (const v of [-5.2, 5.2]) {
      patch(lane, v, 0.23, 3.3, 0.073, stripe)
      for (const s of [-1, 1])
        patch(lane + s * 0.34, v - side * 1.09, 0.23, 1.46, 0.074, stripe, side * s * 0.55)
    }
    for (const u of [15, 23, 31]) patch(side * u, -16, 3.9, 0.14, 0.063, stripe)
    for (let j = 0; j < 17; j++) patch(side * 12, -22.4 + j * 0.8, 3.2, 0.43, 0.068, stripe)
    patch(side * 12, 24, 4.2, 25, 0.055, sidewalk)
    patch(side * 22, -5, 13.6, 5, 0.053, paving)
    patch(side * 18, 7.8, 9, 3.6, 0.055, paving)
    lamp(...northPoint(side * 15.8, -6.1), angle + PI)
    lamp(...northPoint(side * 14.7, 16), angle)
    bench(...northPoint(side * 17.3, 6.8), angle)
    for (const [u, v, h] of [
      [29, -3.4, 7.3],
      [31, 6, 8.4],
      [22, 5, 6.8],
      [17, 14, 7.3],
      [26, -25.7, 6.9],
    ]) {
      tree(...northPoint(side * u, v), h, 'camphor')
    }
    for (let j = 0; j < 17; j++) {
      flora.shrub(...northPoint(side * (16.2 + j * 0.7), -1.3), 0.68 + (j % 3) * 0.09)
      flora.shrub(...northPoint(side * (17.4 + j * 0.74), 1.6), 1.12 + (j % 4) * 0.08)
    }
    for (let j = 0; j < 5; ++j)
      flora.tree(...northPoint(side * (13.5 + j * 10), -27.3), 5.2 + (j % 2) * 1.4, 'camphor')
  }
  for (let j = 0; j < 7; j++) {
    flora.tree(...northPoint(12, -35 - 9.4 * j), 7 + (j % 4), 'camphor')
    flora.tree(...northPoint(-7, -41 - 9 * j), 7 + (j % 3), 'camphor')
  }
}

// The hand-drawn campus plan places this entrance between Longquan and the
// athletics field. The guardhouse and streetscape are architectural estimates.
export function northGate(kit) {
  const { brick, glass, stone } = kit
  const cream = 0xe5ded1,
    slate = 0x363e48,
    steel = 0xa9b4b6,
    navy = 0x153b59
  function part(u, y, v, w, h, d, mat, tint, cast = true) {
    const [X, Z] = northPoint(u, v)
    kit.box(X, y, Z, w, h, d, mat, angle, tint, cast)
  }
  function block(u, v, w, d, h) {
    kit.obstacle(...northPoint(u, v), w, d, angle, h)
  }
  function sign(text, u, y, v, w, h, side, style = 'white') {
    const [X, Z] = northPoint(u, v)
    kit.sign(text, X, y, Z, w, h, angle + (side < 0 ? PI : 0), style)
  }
  function cap(u, y, v, w, d, rise) {
    const [X, Z] = northPoint(u, v)
    kit.roof(X, y, Z, w, d, rise, angle)
  }

  // A compact, glazed sentry pavilion separates the two six-metre lanes.
  block(0, 0, 4.48, 7.42, 4.95)
  part(0, 0.115, 0, 4.52, 0.23, 7.45, stone)
  part(0, 0.58, 0, 3.85, 0.75, 5.45, brick)
  part(0, 0.98, 0, 4.03, 0.13, 5.62, cream)
  part(0, 1.88, 0, 3.76, 1.72, 5.36, glass)
  part(0, 2.48, 0, 3.81, 0.07, 5.41, slate)
  part(0, 3.05, 0, 3.97, 0.72, 5.52, brick)
  part(0, 3.53, 0, 4.65, 0.24, 6.04, cream)
  cap(0, 3.97, 0, 5.06, 6.69, 1.1)
  for (const side of [-1, 1]) {
    for (const j of [-1, 0, 1]) {
      part(j * 0.89, 1.88, side * 2.69, 0.06, 1.74, 0.065, slate)
      part(side * 1.88, 1.88, j * 1.29, 0.065, 1.74, 0.06, slate)
    }
    for (const end of [-1, 1]) {
      part(side * 1.81, 1.77, end * 2.62, 0.28, 3.24, 0.31, cream)
      part(side * 1.81, 1.7, end * 2.8, 0.08, 2.95, 0.08, slate)
    }
    part(0, 3.05, side * 2.84, 3.47, 0.85, 0.18, 0xc7ad6e)
    part(0, 3.05, side * 2.95, 3.39, 0.77, 0.07, navy)
    sign('北门', 0, 3.15, side * 3, 1.99, 0.5, side)
    sign('NORTH GATE', 0, 2.802, side * 3, 1.54, 0.158, side)
    // Raised boom and card terminal sit outside the clear swept path.
    const pole = side * 2.82,
      row = side * 1.68
    block(pole, row, 0.49, 0.57, 4.02)
    part(pole, 0.64, row, 0.47, 1.16, 0.57, 0x424f59)
    part(pole, 1.1, row, 0.48, 0.095, 0.58, 0x50deaf)
    part(pole, 2.53, row, 0.13, 2.91, 0.13, 0xf5efe5)
    for (let i = 0; i < 5; ++i) part(pole, 1.47 + i * 0.54, row, 0.14, 0.26, 0.14, 0xe3503c)
    // Covered pedestrian channels. The reader islands leave three open aisles.
    for (const [u, h] of [
      [9.21, 5.08],
      [15.13, 4.52],
    ]) {
      const at = u * side
      block(at, 0, 1.6, 1.62, h + 0.32)
      part(at, h / 2, 0, 1.29, h, 1.31, brick)
      for (const [y, w, height] of [
        [0.46, 1.59, 0.92],
        [1, 1.46, 0.16],
        [h - 0.29, 1.43, 0.14],
        [h, 1.65, 0.24],
        [h + 0.22, 1.47, 0.2],
      ])
        part(at, y, 0, w, height, w, stone)
      for (const end of [-1, 1]) {
        part(at, 2.36, end * 0.72, 0.34, 1.09, 0.21, slate)
        part(at, 2.36, end * 0.84, 0.23, 0.92, 0.05, 0xffdfa5)
        for (const j of [-1, 0, 1]) part(at, 2.36 + j * 0.25, end * 0.87, 0.27, 0.036, 0.04, slate)
      }
    }
    const mid = 12.17 * side
    part(mid, 3.14, 0, 4.82, 0.27, 4.05, cream)
    cap(mid, 3.65, 0, 5.13, 4.26, 0.62)
    for (let j = -2; j <= 2; j++) part(mid + j * 0.91, 2.98, 0, 0.11, 0.11, 3.99, 0x784931)
    for (const end of [-1, 1]) {
      part(mid, 2.76, end * 1.82, 3.7, 0.46, 0.13, navy)
      sign('人行通道', mid, 2.76, end * 1.9, 2.27, 0.34, end)
    }
    for (const offset of [-2.01, -0.67, 0.67, 2.01]) {
      const u = mid + offset
      block(u, 0, 0.2, 1.72, 1.23)
      part(u, 0.54, 0, 0.19, 0.92, 1.72, steel)
      part(u, 1.02, 0, 0.21, 0.08, 1.76, slate)
      for (const end of [-1, 1]) {
        part(u, 1.14, end * 0.64, 0.16, 0.25, 0.08, slate)
        part(u, 1.15, end * 0.69, 0.13, 0.18, 0.025, 0x72bec2)
        part(u, 0.86, end * 0.87, 0.13, 0.065, 0.03, 0x12d5a5)
      }
    }
    const wall = 21.2 * side
    part(wall, 1.09, 0, 10.85, 2.18, 0.76, stone)
    part(wall, 2.24, 0, 10.97, 0.15, 0.95, cream)
    part(wall, 0.23, 0, 10.98, 0.46, 1.05, 0x99948d)
    part(wall, 1.34, -0.421, 10.35, 1.5, 0.17, stone, 0xfffdf5)
    sign(side < 0 ? '浙江大学' : '舟山校区', wall, 1.36, -0.525, 8.43, 1.07, -1, 'gold')
    sign(side < 0 ? '求是创新' : '浙江大学', wall, 1.36, 0.4, 7.52, 0.94, 1, 'gold')
    block(wall, 0, 11.17, 1.08, 2.35)
    // Low brick plinth with an open iron fence continuing along the perimeter.
    block(side * 31.3, 0, 9.58, 0.7, 2.17)
    for (const u of [26.73, 31.26, 35.79]) {
      part(u * side, 1.04, 0, 0.64, 2.08, 0.69, brick)
      part(u * side, 2.12, 0, 0.82, 0.18, 0.84, cream)
    }
    part(31.26 * side, 0.26, 0, 9.04, 0.52, 0.46, stone)
    for (const y of [0.67, 1.77]) part(31.26 * side, y, 0, 9.04, 0.08, 0.095, slate)
    for (let i = 0; i < 37; i++) part((27.2 + 0.226 * i) * side, 1.22, 0, 0.038, 1.41, 0.045, slate)
  }

  // Street elevations only. The market and Yongxing complex stand across the
  // intersection, beyond the playable boundary. Storefront names are illustrative.
  part(-33, 2.08, -39.3, 46, 4.16, 11.8, brick)
  part(-33, 4.16, -39.3, 46.8, 0.23, 12.6, cream)
  cap(-33, 4.61, -39.3, 47.2, 13.4, 1.84)
  const shops = [
    ['生活超市', 0x2e7161],
    ['面馆', 0x984534],
    ['花店', 0x607850],
    ['海岛茶饮', 0x3f7894],
    ['文印', 0x32465b],
    ['烘焙坊', 0xab692d],
  ]
  shops.forEach(([name, color], i) => {
    const u = -51.75 + 7.5 * i
    part(u, 1.42, -33.34, 6.96, 2.84, 0.2, glass)
    part(u, 3.51, -33.26, 7.34, 0.96, 0.31, color)
    sign(name, u, 3.51, -33.08, name.length * 0.91, 0.65, 1)
    part(u, 2.92, -32.42, 7.39, 0.13, 2.39, cream)
    part(u, 2.81, -31.2, 7.39, 0.25, 0.1, color)
    for (const j of [-2, -1, 0, 1, 2]) part(u + j * 1.13, 1.42, -33.22, 0.068, 2.84, 0.08, slate)
    part(u, 1.09, -33.17, 6.95, 0.14, 0.04, color)
  })
  function residence(u, v, floors, name) {
    const h = floors * 3.28
    part(u, h / 2, v, 43, h, 18, brick)
    part(u, h + 0.09, v, 44, 0.42, 19, cream)
    part(u, h + 0.49, v, 43.7, 0.4, 18.7, slate)
    part(u + 7.4, h + 1.36, v, 8.3, 2.61, 7.9, stone)
    for (const side of [-1, 1]) {
      const face = v + 9 * side
      for (let i = 0; i <= 10; i++) part(u - 19.6 + i * 3.92, h / 2, face, 0.4, h, 0.62, stone)
      for (let j = 0; j < floors; j++) {
        const y = 3.28 * j
        part(u, y + 0.34, face, 41.1, 0.26, 0.92, cream)
        for (let i = 0; i < 10; i++) {
          const tone = [0xa6b6c3, 0xbdc7cd, 0xfefefe, 0x9ca3b1][(i * 7 + j * 3) % 4]
          part(u - 17.64 + i * 3.92, y + 1.81, face, 2.83, 1.98, 0.19, glass, tone, false)
        }
        for (const offset of [-5, 5])
          part(u + side * 21.52, y + 1.89, v + offset, 0.18, 1.84, 2.47, glass, undefined, false)
      }
    }
    part(u, 3.65, v + 10, 9.6, 0.99, 2.9, navy)
    sign(name, u, 3.65, v + 11.49, 4.84, 0.79, 1)
    for (const a of [-4.3, 4.3]) part(u + a, 1.59, v + 10.85, 0.47, 3.18, 0.46, stone)
  }
  residence(42, -88, 18, '永兴北楼')
  residence(46, -45, 9, '永兴南楼')
  part(59, 8.2, -66.5, 8.2, 16.4, 25, brick)
  part(59, 16.55, -66.5, 8.84, 0.32, 25.65, cream)
  for (const side of [-1, 1])
    for (let j = 0; j < 5; j++) part(59 + side * 4.15, 1.8 + j * 3.28, -66.5, 0.24, 1.9, 22.88, glass)
}
