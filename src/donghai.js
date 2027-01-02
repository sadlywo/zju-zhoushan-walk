import * as T from 'three'
import { PI } from './kit.js'

// Compact interpretation of the headquarters south of Haitian Avenue.
// The three pavilions, circulation and public exhibits are illustrative.
export const donghaiPrograms = {
  dhData: ['智慧海洋数据中心', '海洋观测浮标', 'OCEAN OBSERVATION', 0x105774],
  dhOptics: ['光学感知平台', '多参数传感器', 'OPTICAL SENSING', 0x176663],
  dhRobots: ['深海潜航器', '海洋机器人', 'MARINE ROBOTICS', 0x224b71],
}

export const donghaiFootprints = [
  ['东海实验室', 'dhData', -3, 420, 58, 30, 9],
  ['东海实验室 · 感知楼', 'dhOptics', -41, 451, 40, 22, 5],
  ['东海实验室 · 装备楼', 'dhRobots', 66, 419, 52, 26, 6],
].map(([name, kind, x, z, w, d, floors]) => ({
  name,
  kind,
  x,
  z,
  w,
  d,
  floors,
  angle: PI,
  points: [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) => [x + (u * w) / 2, z + (v * d) / 2]),
}))

export function inDonghai(x, z) {
  return (x >= -70 && x <= 118 && z >= 352 && z <= 491) || (x >= -25 && x <= 19 && z >= 325 && z <= 353)
}

const navy = 0x14334a,
  silver = 0xb3c4ca,
  ivory = 0xe7eae5,
  blue = 0x197898,
  gold = 0xe8ac3f
const sides = [-1, 1]

export function donghaiGround(kit, surfaces) {
  const paving = new T.MeshLambertMaterial({ color: 0xc2c8c6 })
  const asphalt = new T.MeshLambertMaterial({ color: 0x555f63 })
  const stripe = new T.MeshLambertMaterial({ color: 0xf1eee3 })
  function road(x, z, w, d, y, material) {
    const geo = new T.PlaneGeometry(w, d).rotateX(-PI / 2).translate(x, y, z)
    surfaces.add(geo)
    kit.grouped(geo, material, false)
  }
  road(-3, 350, 40, 13, 0.038, paving)
  road(-3, 354, 12, 55, 0.049, paving)
  for (const x of [-18, 12]) {
    road(x, 357, 9, 62, 0.053, asphalt)
    for (const s of sides) road(x + 4.2 * s, 357, 0.14, 61, 0.063, stripe)
    for (let j = 0; j < 7; j++) road(x, 331 + j * 7.5, 0.16, 3.8, 0.065, stripe)
  }
  for (let i = -5; i <= 5; i++) road(-3 + i * 1.03, 336, 0.55, 12.1, 0.063, stripe)
  road(22, 391, 169, 24, 0.024, paving)
  for (const [x, z, w, d] of [
    [22, 387, 168, 10],
    [33, 432, 9, 82],
    [101, 432, 9, 82],
    [21, 477, 170, 9],
    [-65, 432, 8, 82],
  ]) {
    road(x, z, w, d, 0.04, asphalt)
    const along = w > d
    for (let j = 4; j < Math.max(w, d); j += 8) {
      road(
        along ? x - w / 2 + j : x,
        along ? z : z - d / 2 + j,
        along ? 4 : 0.15,
        along ? 0.15 : 4,
        0.054,
        stripe,
      )
    }
  }
  road(-3, 400, 57, 10, 0.044, paving)
  road(-41, 419, 32, 45, 0.046, paving)
  road(66, 401, 52, 10, 0.048, paving)
  road(-4, 455, 36, 11, 0.034, paving)
  road(22, 430, 11, 56, 0.029, paving)
  for (const x of [-3, 66, -41]) for (let j = -4; j <= 4; j++) road(x + j * 0.86, 387, 0.47, 9, 0.061, stripe)
}

const planters = [375, 396].flatMap((z) => [-52, -25, 22, 46, 88].map((x) => [x, z]))

export function plantDonghai(flora) {
  for (const [x, z] of planters) {
    for (const d of [-2, 2]) flora.tree(x + d, z, 5.35 + d * 0.16, 'camphor', 0.86)
    for (let i = -3; i <= 3; i++) flora.shrub(x + i * 1.04, z + (i % 2) * 0.24, 0.85, 0.86)
  }
}

export function buildDonghai(kit, entries, ground) {
  const { box: B, obstacle: hit, sign, cylinder: C } = kit
  const window = kit.glass ?? 0x315470
  const level = ground(-3, 377)
  for (const site of donghaiFootprints) {
    const { name, kind, x, z, w, d, floors } = site
    const front = z - d / 2,
      H = 4.26 * floors
    entries.push({
      id: kind,
      name,
      kind,
      x,
      z: front,
      d,
      rot: PI,
      base: level + 0.064,
      half: 10.6,
      passage: false,
    })
    // Preserve a 21.2 m wide cutout for the real foyer and sliding doors.
    const wing = w / 2 - 10.6
    for (const s of sides) {
      const u = x + s * (10.6 + wing / 2)
      B(u, 2.02, z, wing, 4.12, d, navy)
      hit(u, z, wing, d, 0, H)
      for (let i = 0; i < Math.floor(wing / 2); i++) {
        const post = x + s * (11.3 + i * 2)
        B(post, 2.12, front - 0.07, 1.74, 3.42, 0.13, window)
        B(post - 0.89 * s, 2.12, front - 0.22, 0.14, 4.2, 0.45, silver)
      }
      for (let j = 0; j < d / 2; j++)
        B(x + s * (w / 2 + 0.035), 2, front + 1 + j * 2, 0.13, 3.31, 1.8, window)
    }
    const rear = d - (kind === 'dhData' ? 26.5 : 15.25)
    if(kind === 'dhData') entries.at(-1).studyDepth = 26.5
    B(x, 2.02, front + d - rear / 2, 21.2, 4.12, rear, navy)
    hit(x, front + d - rear / 2, 21.2, rear, 0, H)
    B(x, 4.088, z, w + 0.92, 0.3, d + 0.97, ivory)
    // The ribbon glazing recedes level by level. Oversailing white decks
    // and angled fins give the three buildings a common profile.
    for (let i = 1; i < floors; i++) {
      const y = 4.26 * i,
        taper = (i - 1) ** 1.5 * 0.49
      const W = w - taper,
        X = x + (kind === 'dhRobots' ? 1 : -1) * taper * 0.5
      // The optical lab occupies the front-centre bay on the first upper
      // level. Keep each exterior band intact around the 19.6 × 17 m room.
      function band(Y, width, height, depth, color) {
        if (kind !== 'dhData' || Y + height/2 < level + 4.9 || Y - height/2 > level + 9.28)
          return B(X, Y, z, width, height, depth, color)
        const from = front+.39, to = front+17.588
        const frontDepth = from-(z-depth/2), rearDepth = z+depth/2-to
        B(X,Y,from-frontDepth/2,width,height,frontDepth,color)
        B(X,Y,to+rearDepth/2,width,height,rearDepth,color)
        for(const side of sides) {
          const edge = x+side*9.866, outer = X+side*width/2
          B((edge+outer)/2,Y,(from+to)/2,Math.abs(edge-outer),height,to-from,color)
        }
      }
      band(y + 2.05, W, 4.21, d, window)
      band(y + 0.26, W + 0.68, 0.56, d + 0.74, ivory)
      band(y + 3.9, W + 0.2, 0.46, d + 0.22, 0x577b92)
      band(y + 0.61, W + 0.19, 0.125, d + 0.24, 0x28465b)
      for (const s of sides) {
        for (let j = 0; j <= Math.floor(W / 2.8); j++) {
          const u = X + W / 2 - (j * W) / Math.floor(W / 2.8)
          B(u, y + 2.31, z + s * (d / 2 + 0.16), 0.125, 3.66, 0.59, j % 3 ? 0x9cb5bf : ivory, 0.26 * s)
        }
        for (let j = 0; j < d / 2; j++)
          B(X + s * (W / 2 + 0.13), y + 2.3, front + 1 + j * 2, 0.38, 3.66, 0.124, silver)
        B(X + s * (W / 2 - 0.1), y + 2.15, z, 1, 4.28, d + 0.34, ivory)
      }
      B(X, y + 4.11, z, W + 1.63, 0.45, d + 1.33, ivory)
      B(X, y + 4.43, z, W + 1.08, 0.22, d + 1.04, silver)
    }
    B(x, H + 0.89, z, w * 0.46, 2.15, d * 0.44, 0xd0d4d0)
    for (let j = -2; j <= 2; j++) B(x + j * 2.36, H + 2, z, 1.86, 0.56, 4.82, 0x425868)
    B(x, 3.98, front - 1.98, 23.7, 0.19, 5.81, ivory)
    B(x, 4.69, front - 4.84, 23.73, 1.29, 0.19, navy)
    B(x, 5.38, front - 4.84, 23.86, 0.104, 0.24, 0x6fcecf)
    sign(name, x, 4.67, front - 4.96, kind === 'dhData' ? 7.43 : 12.18, 0.94, PI, 'white')
    for (const s of sides) {
      B(x + s * 10.51, 2, front - 4, 0.36, 4, 0.38, ivory)
      hit(x + s * 10.51, front - 4, 0.39, 0.39, 0, 4)
      for (let j = 0; j < 4; j++)
        B(x + s * (1.82 + j * 2.15), 3.857, front - 2.6, 1.57, 0.047, 0.29, 0xffefbc)
    }
  }

  // An enclosed glazed link crosses the eastern access road above traffic.
  B(33, 9.09, 417, 14.3, 3.1, 6, kit.glass ?? blue)
  for (const y of [7.4, 10.83]) B(33, y, 417, 14.4, 0.35, 6.42, ivory)
  for (let x = 26; x <= 40; x += 1.4) for (const z of [413.95, 420.05]) B(x, 9.1, z, 0.09, 3.28, 0.18, ivory)

  // Forecourt frames the pedestrian axis. The two vehicle lanes stay clear.
  for (const s of sides) {
    const x = -3 + s * 32
    B(x, 1.09, 364, 20, 2.19, 1.04, navy)
    B(x, 2.25, 364, 20.26, 0.12, 1.17, silver)
    hit(x, 364, 20, 1.07, 0, 2.31)
    sign(s < 0 ? '东海实验室' : 'DONGHAI LABORATORY', x, 1.16, 363.41, s < 0 ? 11.5 : 16.5, 1.12, PI, 'white')
    for (let j = 0; j < 4; j++) {
      const u = -3 + s * (7 + j * 0.79)
      B(u, 2.6 + j * 0.42, 364, 0.46, 5.2 + j * 0.84, 1.42, j % 2 ? blue : ivory)
    }
    hit(-3 + s * 8.2, 364, 3.08, 1.46, 0, 7.7)
  }
  for (const [x, z] of planters) {
    B(x, 0.32, z, 8, 0.65, 2.2, 0xafb9b7)
    B(x, 0.72, z, 7.8, 0.31, 2, 0x436842)
    hit(x, z, 8, 2.2, 0, 0.89)
  }
  // Bollard lighting and inset guide stripes lead back to the crossings.
  for (const x of [-8.31, 2.31]) {
    B(x, 0.054, 357, 0.105, 0.008, 36, ivory)
    for (const z of [352, 361, 372, 380]) {
      C(x, 0.42, z, 0.13, 0.14, 0.83, navy, 10)
      C(x, 0.79, z, 0.136, 0.136, 0.117, 0xffedbf, 10)
      hit(x, z, 0.29, 0.29, 0, 0.85)
    }
  }
}

// Each enclosure uses a separate exhibit. Keep the central two metres clear
// so the same corridors work for walking in and for the two room anchors.
export function furnishDonghai(k, kind, side) {
  const { box: B, cylinder: C, obstacle: hit, sign } = k
  const title = donghaiPrograms[kind][+(side > 0)]
  const accent = donghaiPrograms[kind][3]
  const room = kind + side
  B(0, 2.86, -4.78, 6.81, 0.84, 0.11, accent)
  sign(title, 0, 2.86, -4.707, 4.68, 0.49, 0, 'white')
  function bench(x, z, w, d) {
    B(x, 0.41, z, w - 0.12, 0.79, d - 0.06, ivory)
    B(x, 0.86, z, w, 0.11, d, navy)
    hit(x, z, w, d, 0, 1.86)
  }
  function screen(x, y, z, w) {
    B(x, y, z, w, 1.04, 0.13, navy)
    B(x, y, z + 0.077, w - 0.1, 0.92, 0.034, 0x123952)
    for (let i = 0; i < 24; i++) {
      const h = 0.3 + 0.17 * Math.sin(i * 0.7 + x) + 0.1 * Math.cos(i * 0.41)
      B(
        x + ((i - 11.5) * (w - 0.34)) / 24,
        y - 0.32 + h / 2,
        z + 0.104,
        (w - 0.4) / 30,
        h,
        0.014,
        i % 7 ? 0x43bbbd : gold,
      )
    }
  }
  for (const s of sides) {
    bench(3.15 * s, 1.82, 1.18, 3.78)
    for (let i = 0; i < 4; i++) {
      B(s * 3.15, 1.06, 0.54 + i * 0.84, 0.74, 0.29, 0.58, i % 2 ? accent : silver)
      for (let j = 0; j < 4; j++)
        B(s * 2.772, 1.07, 0.4 + i * 0.84 + j * 0.082, 0.029, 0.05, 0.032, j % 3 ? 0x32dcba : gold)
    }
  }
  if (room === 'dhData-1') {
    for (let s of sides)
      for (let i = 0; i < 4; i++) {
        const x = s * 3.08,
          z = -3.7 + i
        B(x, 1.14, z, 1.26, 2.28, 0.91, navy)
        hit(x, z, 1.28, 0.92, 0, 2.3)
        for (let j = 0; j < 11; j++) {
          B(x - s * 0.647, 0.22 + 0.178 * j, z, 0.06, 0.14, 0.8, 0x46515c)
          B(x - s * 0.69, 0.22 + 0.178 * j, z + 0.25, 0.022, 0.04, 0.18, j % 3 ? 0x2cd5ad : gold)
        }
      }
    bench(0, -3.13, 3.67, 0.94)
    for (let i = -1; i <= 1; i++) screen(i * 1.2, 1.63, -3.23, 1.15)
  } else if (room === 'dhData1') {
    C(0, 0.13, -3.13, 1.32, 1.38, 0.26, navy)
    C(0, 0.54, -3.13, 1.16, 1, 0.58, gold)
    C(0, 0.88, -3.13, 1.14, 1.16, 0.11, ivory)
    C(0, 1.55, -3.13, 0.046, 0.069, 1.51, silver)
    C(0, 2.38, -3.13, 0.147, 0.147, 0.21, 0xe7501b)
    for (const s of sides) {
      B(0.48 * s, 1.3, -3.13, 0.07, 0.98, 0.07, silver)
      B(0.48 * s, 1.64, -3.1, 0.78, 0.56, 0.13, navy)
      for (let j = -2; j <= 2; j++) B(0.48 * s + 0.136 * j, 1.64, -3.02, 0.115, 0.49, 0.024, blue)
    }
    hit(0, -3.13, 2.73, 2.74, 0, 2.52)
  } else if (room === 'dhOptics-1') {
    bench(0, -3.17, 5.46, 1.7)
    for (let i = -2; i <= 2; i++) {
      const x = i * 1.04
      C(x, 1.16, -2.88, 0.055, 0.055, 0.56, silver, 12)
      B(x, 1.54, -2.88, 0.18, 0.68, 0.65, accent)
      B(x, 1.54, -2.88, 0.24, 0.51, 0.47, i % 2 ? 0x4abcc4 : 0xa6d9df)
      B(x, 1.54, -2.53, 0.12, 0.039, 0.067, gold)
    }
    B(0, 1.55, -2.88, 4.75, 0.016, 0.018, 0x6ffcc4)
  } else if (room === 'dhOptics1') {
    bench(0, -3.23, 5.3, 1.54)
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.64
      C(x, 1.08, -3.16, 0.248, 0.27, 0.38, navy)
      C(x, 1.56, -3.16, 0.14, 0.14, 0.78, silver)
      C(x, 1.67, -3.16, 0.16, 0.165, 0.27, i % 2 ? blue : gold)
      for (const s of sides) C(x + s * 0.08, 2.01, -3.16, 0.027, 0.029, 0.29, accent)
    }
  } else if (room === 'dhRobots-1') {
    bench(0, -3.13, 5, 1.49)
    const hull = new T.SphereGeometry(1, 32, 16).scale(2.22, 0.46, 0.48).translate(0, 1.56, -3.1)
    k.mesh(hull, new T.MeshLambertMaterial({ color: 0xf4b527 }))
    for (const s of sides) {
      B(s * 1.18, 1.09, -3.1, 0.23, 0.36, 0.98, navy)
      B(s * 0.55, 1.55, -3.08, 0.34, 0.032, 2.13, gold)
    }
    B(-1.81, 1.91, -3.1, 0.45, 0.78, 0.055, accent)
    B(1.69, 1.56, -2.83, 0.27, 0.25, 0.21, navy)
  } else {
    bench(0, -3.13, 4.2, 1.97)
    for (const s of sides) {
      for (const y of [1.08, 2.03]) B(0, y, -3.12 + s * 0.61, 2.83, 0.116, 0.115, gold)
      for (const x of [-1.31, 1.31]) B(x, 1.54, -3.12 + s * 0.61, 0.136, 1.24, 0.133, gold)
      B(s * 0.84, 1.87, -3.12, 0.62, 0.35, 1.42, ivory)
      C(0.89 * s, 1.33, -3.18, 0.37, 0.37, 0.37, navy)
      B(0.82 * s, 1.28, -2.43, 0.159, 0.159, 1.31, 0xe59c32, 0.24 * s)
    }
    B(0, 1.68, -2.87, 0.71, 0.44, 0.74, navy)
    B(0, 1.68, -2.45, 0.27, 0.28, 0.12, blue)
    hit(0, -2.38, 2.47, 1.24, 0, 1.72)
  }
}
