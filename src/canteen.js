import { windows, tables, steamer, seatZ, seatX } from './canteenPlan.js'
import { serving } from './diningFood.js'

// The public opening report describes five counters, solid wood tables,
// self-service screens and suspended lamps. Only circulation and the original
// bamboo basket anchor are constrained by the existing campus mesh.
const sides = [-1, 1]
const sea = 0x155b5b,
  dark = 0x203c3e,
  oak = 0xb87942,
  maple = 0xe0b173,
  walnut = 0x674331
const bone = 0xffefd4,
  brass = 0xdaaa61,
  porcelain = 0xfff9ec,
  steel = 0x97aeb4,
  green = 0x3e7045
const half = Math.PI / 2
const floors = new WeakMap()
export const diningFloor = (entry) => floors.get(entry)

function label(k, x, y, z, w, h, yaw, title, sub, color = '#115b5c', serial = '') {
  k.poster(x, y, z, w, h, yaw, (g, W, H) => {
    g.fillStyle = color
    g.fillRect(0, 0, W, H)
    g.strokeStyle = '#ffe7ac47'
    g.lineWidth = H * 0.017
    for (let i = 0; i < 9; i++) {
      g.beginPath()
      g.ellipse(W * 0.96, H * 1.37, H * (0.58 + i * 0.145), H * (0.56 + i * 0.096), -0.15, 0, Math.PI * 2)
      g.stroke()
    }
    g.fillStyle = '#f4ca82'
    g.fillRect(0, H * 0.965, W, H * 0.035)
    const inset = serial ? Math.min(W * 0.2, H * 1.02) : 0
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (serial) {
      g.font = 'bold ' + H * 0.43 + 'px Georgia'
      g.fillText(serial, inset * 0.55, H * 0.49)
      g.fillRect(inset, H * 0.17, H * 0.009, H * 0.66)
    }
    g.fillStyle = '#fff9e7'
    g.font = 'bold ' + Math.min(H * 0.48, ((W - inset) * 0.75) / title.length) + 'px Microsoft YaHei'
    g.fillText(title, (W + inset) / 2, H * 0.37, (W - inset) * 0.86)
    g.font = '500 ' + H * 0.215 + 'px Microsoft YaHei'
    g.fillStyle = '#ffe5ae'
    g.fillText(sub, (W + inset) / 2, H * 0.758, (W - inset) * 0.85)
  })
}

function counter(k, m, stall, i) {
  const { x, z, yaw, width: w, name, tag, color, dishes } = stall
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const wood = m.wood ?? oak,
    light = m.lit ?? bone
  const tint = parseInt(color.slice(1), 16)
  function B(u, y, v, width, height, depth, mat) {
    k.box(x + u * c + v * s, y, z + v * c - u * s, width, height, depth, mat, yaw)
  }
  function C(u, y, v, rt, rb, h, mat, n) {
    k.cylinder(x + u * c + v * s, y, z + v * c - u * s, rt, rb, h, mat, n)
  }
  // A full working bay between the tiled backsplash and the serving shelf.
  k.obstacle(x - s * 1.355, z - c * 1.355, w, 3.44, yaw, 2.3)
  B(0, 1.88, -2.87, w, 3.76, 0.28, bone)
  B(0, 0.45, -2.43, w, 0.9, 0.86, steel)
  B(0, 0.935, -2.4, w, 0.08, 0.94, porcelain)
  for (let n = 0; n < 9; n++) B(0, 1.02 + n * 0.16, -2.72, w, 0.008, 0.025, 0x9b9e8c)
  for (let n = 1; n < 18; n++) B(((n - 9) * w) / 18, 1.63, -2.721, 0.009, 1.34, 0.026, 0x9b9e8c)
  B(0, 2.38, -2.35, w - 0.44, 0.46, 0.92, steel)
  for (let n = -10; n <= 10; n++) B((n * (w - 0.62)) / 21, 2.32, -1.88, 0.039, 0.14, 0.019, dark)
  for (const t of sides) {
    const u = t * (w * 0.5 - 0.095)
    B(u, 1.91, -1.29, 0.18, 3.82, 3.28, walnut)
    B(u, 1.86, 0.36, 0.095, 3.72, 0.045, brass)
    B(t * w * 0.265, 2.99, -1.09, 0.87, 0.042, 2.1, light)
    // Pots, rings, pressure lids and handles.
    C(t * w * 0.23, 1.101, -2.36, 0.266, 0.213, 0.25, steel)
    C(t * w * 0.23, 1.246, -2.36, 0.182, 0.29, 0.047, porcelain)
    C(t * w * 0.23, 1.288, -2.36, 0.043, 0.035, 0.044, dark)
    for (const side of sides) B(t * w * 0.23 + side * 0.29, 1.18, -2.36, 0.14, 0.032, 0.077, dark)
  }
  B(0, 0.466, -0.18, w - 0.31, 0.926, 1, wood)
  B(0, 0.153, 0.33, w - 0.31, 0.26, 0.036, dark)
  for (let n = 0; n < Math.floor((w - 0.52) / 0.12); n++)
    B(-w / 2 + 0.26 + n * 0.12, 0.582, 0.343, 0.05, 0.633, 0.057, maple)
  B(0, 0.962, -0.12, w - 0.14, 0.105, 1.16, porcelain)
  B(0, 0.905, 0.425, w - 0.31, 0.035, 0.107, brass)
  // Two sneeze guards leave the central pass and cook's wok unobstructed.
  for (const side of sides) {
    const span = (w - 1.82) / 2,
      center = side * (0.755 + span / 2)
    B(center, 1.405, -0.24, span, 0.024, 0.732, steel)
    B(center, 1.384, -0.01, span - 0.06, 0.018, 0.135, light)
    for (const t of sides) B(center + t * (0.5 * span - 0.045), 1.21, -0.122, 0.038, 0.399, 0.04, dark)
    B(center, 1.272, -0.122, span - 0.082, 0.237, 0.012, m.window ?? steel)
  }
  for (let n = 0; n < 6; n++) {
    const u = ((w - 0.92) * (n - 2.5)) / 6
    B(u, 1.035, -0.24, 0.54, 0.089, 0.54, steel)
    B(u, 1.074, -0.24, 0.503, 0.017, 0.485, 0x765037)
    if (n === 2 || n === 3) continue
    if (k.grouped) {
      const meal = serving(dishes[(n > 3 ? n - 2 : n) % dishes.length][4])
      const geometry = meal.geometry.clone().scale(2.27, 1.47, 2.27).rotateY(yaw)
      geometry.translate(x + u * c - 0.24 * s, 1.083, z - 0.24 * c - u * s)
      k.grouped(geometry, meal.material, false)
    }
  }
  for (const j of sides) {
    const u = j * (w / 2 - 0.51)
    B(u, 1.123, 0.241, 0.134, 0.22, 0.116, dark)
    B(u, 1.32, 0.263, 0.252, 0.237, 0.098, dark)
    B(u, 1.32, 0.315, 0.213, 0.197, 0.017, 0x66c8bb)
    B(u, 1.047, 0.278, 0.275, 0.059, 0.28, steel)
  }
  B(0, 2.908, 0.022, w, 0.849, 0.792, tint)
  B(0, 2.452, 0.066, w, 0.067, 0.877, brass)
  B(0, 2.402, -0.019, w - 0.35, 0.04, 0.536, light)
  label(
    k,
    x + 0.426 * s,
    2.91,
    z + 0.426 * c,
    w - 0.088,
    0.79,
    yaw,
    name,
    tag + '    ·    现场点餐',
    color,
    '0' + (i + 1),
  )
  B(0, 3.577, -0.067, w, 0.478, 0.498, walnut)
  for (let j = 0; j < 30; j++) B((w * (j - 14.5)) / 30, 3.577, 0.213, w / 56, 0.48, 0.059, maple)
  k.poster(x + 0.147 * s, 2.092, z + 0.147 * c, w - 0.48, 0.46, yaw, (g, W, H) => {
    g.fillStyle = '#292c29'
    g.fillRect(0, 0, W, H)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (const [j, [, dish, price]] of dishes.entries()) {
      const u = (W * (j + 0.5)) / dishes.length
      g.fillStyle = '#fff3da'
      g.font = '600 ' + Math.min(0.43 * H, W / dishes.length / 5) + 'px Microsoft YaHei'
      g.fillText(dish, u, H * 0.32)
      g.fillStyle = '#fcd180'
      g.font = '600 ' + H * 0.316 + 'px Arial'
      g.fillText('¥ ' + price, u, H * 0.776)
    }
  })
}

function table(k, m, x, z, index) {
  const { box: B, cylinder: C } = k
  const wood = m.wood ?? maple
  B(x, 0.741, z, 1.86, 0.064, 0.868, wood)
  B(x, 0.692, z, 1.824, 0.047, 0.83, walnut)
  B(x, 0.135, z, 1.44, 0.064, 0.063, oak)
  k.obstacle(x, z, 1.95, 2.02, 0, 0.96)
  for (const side of sides) {
    for (const corner of sides) {
      B(x + side * 0.824, 0.343, z + corner * 0.324, 0.075, 0.669, 0.072, oak)
      const u = x + side * Math.abs(seatX),
        v = z + corner * seatZ
      B(u, 0.434, v, 0.442, 0.059, 0.422, wood)
      B(u, 0.728, v + corner * 0.196, 0.46, 0.179, 0.045, wood)
      B(u, 0.811, v + corner * 0.196, 0.462, 0.018, 0.048, walnut)
      B(u, 0.479, v, 0.402, 0.042, 0.369, index % 3 === 0 ? 0x618b78 : 0xa75d39)
      for (const t of sides) {
        B(u + t * 0.175, 0.383, v + corner * 0.179, 0.047, 0.757, 0.047, oak)
        B(u + t * 0.175, 0.211, v - corner * 0.165, 0.047, 0.409, 0.047, oak)
        B(u + t * 0.175, 0.199, v, 0.032, 0.038, 0.341, oak)
      }
    }
  }
  // Shared condiments, chopstick cup and napkin holder.
  B(x, 0.841, z, 0.186, 0.135, 0.132, sea)
  B(x, 0.916, z, 0.114, 0.031, 0.067, bone)
  C(x + 0.206, 0.844, z, 0.052, 0.048, 0.146, porcelain, 12)
  for (let j = 0; j < 4; j++) B(x + 0.184 + j * 0.014, 0.964, z, 0.009, 0.157 + (j % 2) * 0.023, 0.009, walnut)
  C(x - 0.162, 0.838, z, 0.036, 0.04, 0.133, 0x853520, 10)
  C(x - 0.162, 0.92, z, 0.022, 0.022, 0.041, brass, 10)
  C(x - 0.162, 0.846, z, 0.038, 0.039, 0.047, bone, 10)
  C(x, 3.164, z, 0.011, 0.011, 1.403, dark, 8)
  C(x, 2.575, z, 0.065, 0.068, 0.126, brass, 12)
  C(x, 2.468, z, 0.067, 0.22, 0.174, index % 2 ? sea : 0xad5729, 18)
  C(x, 2.38, z, 0.219, 0.213, 0.033, 0xffe098, 18)
  B(x, 2.345, z, 0.143, 0.08, 0.105, m.lit ?? bone)
}

function accessories(k, m) {
  const { box: B, cylinder: C, obstacle: hit } = k
  const wood = m.wood ?? oak,
    light = m.lit ?? bone
  // Seafood bay partition and a sight line to the sign from the front doors.
  B(-12.085, 1.89, -4.86, 3.33, 3.78, 4.1, wood)
  hit(-12.085, -4.86, 3.33, 4.1, 0, 3.78)
  B(-9.58, 2.631, -2.784, 5.03, 1.28, 0.086, sea)
  label(k, -9.58, 2.63, -2.73, 4.99, 1.24, 0, '海鲜小炒', '舟山带鱼     葱油沙蛤     盐水海虾')
  for (const [x, z] of [
    [-4.61, -3.56],
    [4.03, -3.56],
  ]) {
    B(x, 3.058, z, 3.49, 0.645, 0.096, sea)
    for (const s of sides) B(x + s * 1.201, 3.58, z, 0.021, 0.39, 0.015, dark)
    const left = x < 0
    label(
      k,
      x,
      3.057,
      z + 0.051,
      3.48,
      0.63,
      0,
      left ? '←   海鲜小炒' : '自助点餐   →',
      left ? 'SEAFOOD     /     01' : 'ORDER HERE      /      01 – 05',
    )
    label(
      k,
      x,
      3.057,
      z - 0.051,
      3.48,
      0.63,
      Math.PI,
      left ? '海鲜小炒   →' : '←   自助点餐',
      left ? 'SEAFOOD     /     01' : 'ORDER HERE      /      01 – 05',
    )
  }
  // Bamboo steamers stay exactly where the hidden keepsake used to be.
  const { x, z } = steamer
  B(x + 1.03, 0.501, z - 0.19, 3.18, 0.988, 1.155, wood)
  B(x + 1.03, 1.029, z - 0.19, 3.273, 0.071, 1.202, bone)
  hit(x + 1.03, z - 0.19, 3.27, 1.21, 0, 1.46)
  for (let col = 0; col < 4; col++) {
    const u = x + col * 0.694
    for (let n = 0; n < 3 + (col % 2); n++) {
      const y = 1.119 + n * 0.104
      C(u, y, z, 0.226, 0.234, 0.105, 0xcc8c49, 18)
      C(u, y + 0.041, z, 0.239, 0.239, 0.018, 0x925d31, 18)
      if (n === 2 + (col % 2)) {
        C(u, y + 0.051, z, 0.211, 0.21, 0.013, 0x97744d, 18)
        for (const a of sides)
          for (const b of sides) {
            C(u + a * 0.086, y + 0.084, z + b * 0.078, 0.057, 0.067, 0.06, bone, 10)
            C(u + a * 0.086, y + 0.125, z + b * 0.078, 0.021, 0.057, 0.03, porcelain, 10)
          }
      }
    }
  }
  B(x + 1.03, 2.388, z - 0.472, 3.203, 0.533, 0.087, walnut)
  for (const s of sides) B(x + 1.03 + s * 1.133, 3.248, z - 0.477, 0.02, 1.226, 0.025, dark)
  label(k, x + 1.03, 2.39, z - 0.421, 3.167, 0.493, 0, '手工面点', '竹蒸笼   ·   现蒸现取', '#824724')
  // Ordering kiosk and the tray-return station.
  for (const u of [3.16, 4.108]) {
    B(u, 0.712, -4.2, 0.561, 1.411, 0.394, dark)
    B(u, 0.12, -4.2, 0.754, 0.228, 0.59, steel)
    B(u, 1.486, -4.113, 0.676, 0.977, 0.21, porcelain)
    B(u, 1.509, -3.998, 0.591, 0.803, 0.02, dark)
    label(k, u, 1.64, -3.983, 0.545, 0.386, 0, '点餐', '轻触屏幕')
    for (let i = 0; i < 3; i++) B(u + 0.174 * (i - 1), 1.303, -3.967, 0.146, 0.167, 0.013, [brass, sea, 0xbd6745][i])
    hit(u, -4.2, 0.76, 0.621, 0, 1.97)
  }
  // The front-left bay takes the Blender waste chutes and tray conveyor.
  B(10.4, .428, -3.95, 5.38, .86, .902, steel)
  B(11.8, 0.55, -3.65, 2.518, 1.102, 1.502, steel)
  B(11.8, 1.117, -3.65, 2.543, 0.064, 1.55, porcelain)
  hit(10.4, -3.65, 5.45, 1.55, 0, 1.18)
  for (let n = 2; n < 4; n++) {
    B(8.72 + n * 0.946, 1.158, -3.615, 0.742, 0.029, 0.873, dark)
    B(8.72 + n * 0.946, 1.171, -3.615, 0.677, 0.029, 0.814, 0x53646c)
  }
  for (let i = 0; i < 11; i++) B(12.45, 1.17 + i * 0.032, -3.617, 0.703, 0.021, 0.588, i % 2 ? sea : 0x8fa49d)
  B(10.431, 2.633, -3.918, 3.642, 0.638, 0.067, sea)
  for (const s of sides) B(10.43 + 1.34 * s, 3.407, -3.918, 0.03, 0.983, 0.03, dark)
  for (const r of [0, 1])
    label(k, 10.431, 2.633, -3.918 + (r ? -0.04 : 0.04), 3.627, 0.625, r * Math.PI, '餐具回收', 'TRAY RETURN')
  for (const s of sides) {
    const x = s * 13.675
    B(x, 2.14, -10.44, 0.132, 1.665, 3.016, dark)
    label(k, x - s * 0.078, 2.14, -10.44, 2.867, 1.506, -s * half, '今日渔讯', '舟山  ·  东海开渔季', '#226680')
    for (const z of [-15.808, -6.15]) {
      B(x, 1.827, z, 0.103, 2.691, 4.62, m.skyPanel ?? 0xcee5d6)
      for (let j = 0; j < 10; j++) B(x - 0.078 * s, 1.795, z + 2.02 - j * 0.443, 0.106, 2.977, 0.12, wood)
      B(x - s * 0.08, 0.493, z, 0.377, 0.103, 4.846, oak)
    }
    for (const [u, z] of [
      [2.38, -1.17],
      [12.55, -6.24],
      [7.41, -15.31],
      [12.76, -18.31],
    ]) {
      const a = s * u
      C(a, 0.245, z, 0.29, 0.224, 0.469, bone, 12)
      C(a, 0.493, z, 0.289, 0.301, 0.055, walnut, 12)
      hit(a, z, 0.535, 0.539, 0, 1.05)
      for (let n = 0; n < 11; n++) {
        const v = a + 0.251 * Math.cos(n * 2.4),
          b = z + 0.249 * Math.sin(n * 2.4)
        const h = 0.31 + 0.179 * (n % 4)
        C((a + v) * 0.5, 0.483 + 0.5 * h, (z + b) * 0.5, 0.014, 0.009, h, green, 6)
        C(v, h + 0.533, b, 0.026, 0.135, 0.38, n % 2 ? green : 0x6f9148, 7)
      }
    }
  }
  // Acoustic slat ceiling, light coves and the central circulation strip.
  for (let n = 0; n < 32; n++) {
    const z = -0.41 - 0.697 * n
    for (const s of sides) B(s * 7.584, 3.712, z, 12.348, 0.25, 0.099, wood)
  }
  for (const x of [-12.32, -6.4, -1.34, 1.34, 6.4, 12.32]) {
    B(x, 3.673, -11.466, 0.161, 0.309, 22.733, walnut)
    B(x, 3.509, -11.466, 0.087, 0.024, 22.733, light)
  }
  for (const x of [-1.48, 1.48]) B(x, 0.009, -10.813, 0.056, 0.011, 17.68, brass)
}
export function buildCanteen(k, m, e) {
  windows.forEach((w, i) => counter(k, m, w, i))
  tables.forEach(([x, z], i) => table(k, m, x, z, i))
  accessories(k, m)
  return (group) => {
    const state = { group }
    floors.set(e, state)
    return (dt, active) => state.tick?.(dt, active)
  }
}
