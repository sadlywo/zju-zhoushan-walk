// Metres in the campus projection. The roads and channel are generalised
// from OpenStreetMap, with the final approach aligned to the satellite view.
export const portRoads = [
  {
    name: '海天大道',
    width: 14,
    points: [
      [-145, 341],
      [460, 341],
    ],
  },
  {
    name: '浙大路',
    width: 13,
    points: [
      [460, 341],
      [458, 413],
      [458, 478],
    ],
  },
  {
    name: '惠飞路',
    width: 12,
    points: [
      [458, 478],
      [269, 549],
      [33, 634],
      [-45, 662],
      [-90, 712],
      [-100, 727],
    ],
  },
  {
    name: '华定路',
    width: 9,
    points: [
      [-100, 727],
      [-50, 813],
      [-20, 854],
      [-6, 875],
      [-4, 893],
      [-6, 916],
      [-18, 962],
    ],
  },
  {
    name: '码头引道',
    width: 8,
    points: [
      [-18, 962],
      [-2, 965],
      [41, 998],
      [64, 1021],
    ],
  },
  {
    name: '西侧支路',
    width: 9,
    points: [
      [-145, 341],
      [-98, 401],
      [-80, 529],
      [-58, 572],
      [-36, 582],
      [4, 574],
      [7, 604],
      [33, 634],
    ],
  },
]

// u along the pontoon (toward the east), v out to sea.
const k = Math.SQRT1_2
export const quayAngle = Math.PI / 4
export const worldPoint = (u, v) => [94 + (u + v) * k, 1051 + (v - u) * k]
export const dockPoint = (x, z) => [(x - z + 957) * k, (x + z - 1145) * k]
export const harbor = ['惠民桥码头', ...worldPoint(1.25, 0.25), Math.PI - quayAngle]
export const berth = { u: 0, v: 7.95, yaw: Math.PI / 2 }
export const coast = [
  [-1480, -230],
  [-920, -224],
  [-661, -199],
  [-375, -82],
  [-247, -45],
  [-102, -28],
  [-38, -24],
  [38, -24],
  [154, -68],
  [194, -52],
  [244, -20],
  [331, 11],
  [467, -29],
  [507, -48],
  [561, -10],
  [640, 5],
  [773, 21],
  [903, 67],
  [1010, 129],
  [1152, 234],
  [1460, 300],
]
export const opposite = [
  [1460, 945],
  [1070, 1014],
  [943, 827],
  [818, 527],
  [709, 428],
  [665, 400],
  [510, 352],
  [399, 360],
  [338, 382],
  [240, 421],
  [-28, 574],
  [-315, 782],
  [-654, 1090],
  [-1050, 1270],
  [-1480, 1340],
]
export const seaOutline = [...coast, ...opposite]
export const seaOpening = seaOutline.map((p) => worldPoint(...p))
export const islands = [
  [-404, 139, 44, 41, 17],
  [-573, 120, 37, 52, 21],
  [-610, 497, 17, 19, 8],
  [-922, 175, 201, 124, 46],
  [-1090, 499, 89, 117, 31],
  [-842, 628, 72, 118, 28],
]
export const quays = [
  [0, 0, 46, 9],
  [0, -14.25, 5.4, 20.5],
  [-141, -7.65, 37, 7],
  [-141, -22, 3.4, 31],
  [148, -17, 121, 7],
  [145, -43, 4, 49],
  [101, -9, 55, 9],
  [196, -8, 37, 10],
  [-131.1, -14.103, 12, 4.4],
  [-151.3, -14.103, 12, 4.4],
]
export const buoys = [
  [-87, 46],
  [-303, 59],
  [-446, 9],
  [-511, 227],
  [-250, 402],
  [46, 340],
  [271, 222],
  [466, 115],
  [670, 284],
  [853, 197],
]

const sections = portRoads.flatMap(({ points, width, name }) =>
  points.slice(1).map(([ex, ez], i) => {
    const [x, z] = points[i],
      dx = ex - x,
      dz = ez - z
    return { x, z, dx, dz, inv: 1 / (dx * dx + dz * dz), r2: (width / 2 + 4.2) ** 2, name }
  }),
)
export function portRoadAt(x, z) {
  if (x > 147 && x < 219 && z > 352.2 && z < 375) return '海天大道 · 商业街'
  if (x >= -415 && x <= 58 && z > 1025 && z < 1340) {
    const [u, v] = dockPoint(x, z)
    if (u > -451 && u < -28 && Math.abs(v - coastlineAt(u) + 8) <= 5.5) return '滨海公路'
  }
  if (z < 329 || z > 1030 || x < -157 || x > 472) return
  for (const s of sections) {
    const a = x - s.x,
      b = z - s.z,
      t = Math.max(0, Math.min(1, (a * s.dx + b * s.dz) * s.inv))
    if ((a - t * s.dx) ** 2 + (b - t * s.dz) ** 2 <= s.r2) return s.name
  }
}
export function inHarbor(x, z, vehicle = false) {
  if (z < 329) return false
  if (x > 147 && x < 219 && z > 352.2 && z < 375) return !vehicle
  if (portRoadAt(x, z)) return true
  if (!vehicle && z > 1062 && z < 1170) {
    const [u, v] = dockPoint(x, z)
    if ((Math.abs(u + 141) < 1.52 && v > -38 && v <= -8) ||
        (Math.abs(u + 141) < 18.18 && Math.abs(v + 7.65) < 3.34)) return true
  }
  if (z < 930 || z > 1072 || x < 0 || x > 119) return false
  const [u, v] = dockPoint(x, z)
  return (
    (Math.abs(u) < 37 && v >= -79 && v <= -24.1) ||
    (!vehicle && ((Math.abs(u) < 2.57 && v >= -25 && v <= 0) || (Math.abs(u) < 22.7 && Math.abs(v) < 4.27)))
  )
}
export function canBoard(x, z) {
  const [u, v] = dockPoint(x, z)
  return Math.abs(u - 1.25) < 5.3 && v >= -2.8 && v < 4.5
}
export function coastlineAt(u, line = coast) {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1],
      [x, z] = line[i]
    if ((a <= u && u <= x) || (x <= u && u <= a)) return b + ((z - b) * (u - a)) / (x - a)
  }
  return Infinity
}
