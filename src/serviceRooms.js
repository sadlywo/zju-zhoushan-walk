import * as T from 'three'
import { privateSeat, quietRoom } from './quietRoom.js'
import { local } from './kit.js'

const iron = 0x273d48,
  cream = 0xf5f1e9,
  gray = 0x93acb3,
  wood = 0xce965e,
  sky = 0x125bae,
  red = 0xbd302a,
  jade = 0x147475
const colors = [0xd29651, 0x467b81, 0xf6ead0, 0xb84435, 0x334868]
const sides = [-1, 1]
function board(k, x, y, z, w, h, title, en, tone = jade, a = 0) {
  k.box(x, y, z, w + 0.04, h + 0.04, 0.055, tone, a)
  k.poster(x + Math.sin(a) * 0.031, y, z + Math.cos(a) * 0.031, w, h, a, (g, W, H) => {
    g.fillStyle = '#' + tone.toString(16).padStart(6, '0')
    g.fillRect(0, 0, W, H)
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    g.fillStyle = '#fffaf0'
    g.font = 'bold ' + H * 0.48 + 'px Microsoft YaHei'
    g.fillText(title, W / 2, H * 0.362, W * 0.91)
    g.fillStyle = '#ffe1a8'
    g.font = 'bold ' + H * 0.17 + 'px Arial'
    g.fillText(en, W / 2, H * 0.78, W * 0.86)
    g.fillRect(W * 0.045, H * 0.96, W * 0.91, H * 0.022)
  })
}
function canopy(k, m, x, z, w, color) {
  const B = k.box
  B(x, 3.66, z, w, 0.33, 1.38, color)
  for (let i = -3; i <= 3; i++) B(x + (i * w) / 8, 3.48, z, 0.31, 0.06, 0.28, m.lit)
}
function counter(k, m, x, z, w, c) {
  const B = k.box
  B(x, 0.524, z, w, 1.025, 0.92, c)
  B(x, 1.045, z, w + 0.12, 0.079, 1.04, cream)
  B(x, 0.129, z + 0.46, w, 0.18, 0.035, iron)
  for (let i = 0; i < w * 9; i++) B(x + (i + 0.5) / 9 - w / 2, 0.613, z + 0.467, 0.044, 0.77, 0.034, wood)
  k.obstacle(x, z, w + 0.1, 1.03, 0, 1.37)
  B(x - w * 0.28, 1.219, z + 0.05, 0.08, 0.301, 0.09, iron)
  B(x - w * 0.28, 1.45, z + 0.05, 0.574, 0.368, 0.06, iron)
  B(x - w * 0.28, 1.45, z + 0.083, 0.521, 0.32, 0.014, 0x276971)
  for (let i = 0; i < 4; i++)
    B(x - w * 0.28 - 0.05, 1.55 - i * 0.063, z + 0.094, 0.35 - 0.044 * i, 0.023, 0.008, i === 3 ? 0xffc053 : cream)
  B(x - w * 0.28, 1.11, z + 0.295, 0.489, 0.045, 0.182, iron)
}
export function coffeeBar(k, m) {
  const B = k.box,
    C = k.cylinder
  B(4.21, 1.91, -19.63, 8.32, 3.82, 0.18, red)
  for (let i = 0; i < 36; i++) B(0.35 + i * 0.218, 1.85, -19.51, 0.061, 3.62, 0.044, 0xa32622)
  canopy(k, m, 4.21, -17.5, 8.16, red)
  board(k, 4.12, 3, -16.85, 7.94, 0.92, '库 迪 小 站', 'C O T T I    C O F F E E     /     Z H O U S H A N', red)
  board(k, 4.4, 2.04, -19.32, 3.83, 0.83, '美式  9.9     生椰拿铁  12.9', 'AMERICANO      /      COCONUT LATTE', iron)
  board(k, 7.22, 2.04, -19.32, 1.62, 0.83, '拿铁  11.9', 'CAFFÈ  LATTE', iron)
  counter(k, m, 4.42, -16.72, 6.36, red)
  board(k, 2.2, 0.675, -16.176, 1.53, 0.491, '点单', 'ORDER', red)
  board(k, 6.41, 0.675, -16.176, 1.53, 0.491, '取杯', 'PICK UP', red)
  B(4.43, 0.54, -19.04, 7.81, 1.04, 0.77, cream)
  k.obstacle(4.43, -19.04, 7.85, 0.93, 0, 1.58)
  // Stainless twin-group machine with brew heads, steam wands, grinder and cup sleeves.
  B(4.3, 1.33, -16.91, 1.47, 0.48, 0.413, iron)
  B(4.3, 1.649, -16.798, 1.532, 0.31, 0.658, gray)
  B(4.3, 1.114, -16.661, 1.477, 0.067, 0.692, gray)
  for (let i = 0; i < 22; i++) B(3.61 + 0.066 * i, 1.154, -16.553, 0.02, 0.013, 0.384, iron)
  for (const s of sides) {
    const x = 4.3 + s * 0.347
    C(x, 1.464, -16.522, 0.107, 0.087, 0.124, iron)
    B(x + 0.129 * s, 1.43, -16.464, 0.285, 0.04, 0.056, iron, s * -0.35)
    for (let j = 0; j < 4; j++) B(x - 0.165 + j * 0.109, 1.643, -16.461, 0.057, 0.047, 0.02, j ? iron : m.lit)
    if (s > 0) {
      C(x, 1.254, -16.494, 0.074, 0.051, 0.178, red)
      C(x, 1.346, -16.494, 0.079, 0.078, 0.014, cream)
      C(x, 1.354, -16.494, 0.071, 0.069, 0.005, 0x814623)
    }
    C(4.3 + s * 0.683, 1.34, -16.526, 0.014, 0.014, 0.309, gray)
  }
  for (const x of [5.41, 5.78]) {
    B(x, 1.308, -16.865, 0.266, 0.424, 0.302, iron)
    C(x, 1.654, -16.86, 0.171, 0.062, 0.269, 0x573525, 16)
    C(x, 1.804, -16.86, 0.176, 0.177, 0.043, iron)
    B(x, 1.382, -16.699, 0.146, 0.057, 0.15, gray)
  }
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 9 - i; j++)
      C(6.23 + i * 0.192, 1.185 + j * 0.034, -16.81, 0.082, 0.057, 0.16, j % 2 ? cream : red, 12)
    C(6.23 + i * 0.192, 1.54 - i * 0.034, -16.81, 0.085, 0.085, 0.027, cream, 12)
  }
  for (let i = 0; i < 11; i++) {
    const x = 0.85 + i * 0.186
    C(x, 1.246, -19.01, 0.066, 0.067, 0.374, colors[i % 5], 10)
    C(x, 1.465, -19.01, 0.022, 0.065, 0.066, colors[i % 5], 10)
    C(x, 1.539, -19.01, 0.023, 0.021, 0.083, cream, 8)
    B(x, 1.589, -18.98, 0.042, 0.022, 0.119, iron)
  }
  board(k, 0, 3.25, -4.46, 3.28, 0.62, '库迪小站   ↑', 'COFFEE   /   教超内侧', red)
  for (const s of sides) B(1.21 * s, 3.7, -4.46, 0.023, 0.34, 0.023, iron)
  for (let i = -2; i <= 2; i++) B(i * 3.36, 3.78, -15.45, 0.426, 0.115, 2.71, m.lit)
}
const cartons = [0xad713f, 0xd4a469, 0xdab98d, 0x9a572b, 0xc08e57]
function parcelRack(k, x, z, letter) {
  const B = k.box
  const W = 6.82
  for (const s of sides) for (let i = 0; i < 3; i++) B(x + (i - 1) * 3.38, 1.16, z + s * 0.418, 0.071, 2.32, 0.072, sky)
  for (let j = 0; j < 5; j++) {
    const y = 0.17 + j * 0.51
    B(x, y, z, W, 0.076, 0.872, gray)
    B(x, y, z + 0.44, W, 0.079, 0.039, sky)
    if (j === 4) break
    for (let i = 0; i < 10; i++) {
      const u = x + (i - 4.5) * 0.666,
        h = 0.187 + ((j + 3 * i) % 5) * 0.052,
        w = 0.392 + ((i + j * 5) % 4) * 0.059
      B(u, y + 0.041 + h / 2, z, w, h, 0.653, cartons[(j + i) % 5])
      B(u, y + 0.044 + h / 2, z, 0.059, h + 0.009, 0.667, 0xe8ba71)
      B(u + 0.071, y + h * 0.63, z + 0.337, 0.16, 0.115, 0.015, cream)
      for (let n = 0; n < 7; n++)
        B(u + 0.027 + n * 0.014, y + h * 0.62, z + 0.346, n % 3 ? 0.004 : 0.009, 0.054, 0.003, iron)
      B(u, y, z + 0.464, 0.257, 0.065, 0.009, 0xffda72)
    }
  }
  board(k, x, 2.43, z + 0.386, 3.9, 0.5, letter + ' 区   ·   01 — 10', 'PARCEL SHELVES    /    ' + letter, sky)
  k.obstacle(x, z, W, 0.95, 0, 2.71)
}
export const machines = [-6.15, -4.63, -3.11, -1.59, 1.59, 3.11, 4.63, 6.15]
const rimMat = new T.MeshPhongMaterial({ color: 0x8c9da4, shininess: 78 })
const sealMat = new T.MeshLambertMaterial({ color: 0x223844 })
const drumMat = new T.MeshPhongMaterial({ color: 0x536977, shininess: 65 })
function appliance(k, x, z, i) {
  const B = k.box
  B(x, 0.954, z, 1.42, 1.892, 1.27, cream)
  B(x, 0.142, z + 0.62, 1.396, 0.243, 0.122, gray)
  B(x, 1.641, z + 0.654, 1.35, 0.315, 0.056, i < 4 ? jade : iron)
  B(x + 0.341, 1.658, z + 0.687, 0.384, 0.146, 0.02, 0x182832)
  for (let j = 0; j < 4; j++) B(x + 0.217 + 0.066 * j, 1.66, z + 0.702, 0.024, 0.075, 0.009, 0x8cefcb)
  B(x - 0.427, 1.647, z + 0.7, 0.324, 0.175, 0.035, cream)
  B(x - 0.427, 1.67, z + 0.721, 0.243, 0.045, 0.01, gray)
  B(x + 0.47, 0.593, z + 0.678, 0.113, 0.245, 0.101, gray)
  if (k.grouped) {
    for (const [r, t, d, mat] of [
      [0.505, 0.047, 0.68, rimMat],
      [0.428, 0.044, 0.708, sealMat],
      [0.383, 0.022, 0.719, rimMat],
    ])
      k.grouped(new T.TorusGeometry(r, t, 9, 36).translate(x, 0.889, z + d), mat)
    for (const [u, y, r, mat] of [
      [0, 0.889, 0.386, drumMat],
      [-0.043, 1.643, 0.106, rimMat],
    ])
      k.grouped(new T.CylinderGeometry(r, r, 0.083, 36).rotateX(Math.PI / 2).translate(x + u, y, z + 0.661), mat)
  }
  board(
    k,
    x,
    2.234,
    z,
    1.29,
    0.429,
    (i < 4 ? '洗衣 ' : '烘干 ') + ('0' + (i + 1)),
    i < 4 ? 'WASH' : 'DRY',
    i < 4 ? jade : iron,
  )
}
export function fitService(k, m, e) {
  const B = k.box,
    parcel = e.kind === 'parcel',
    c = parcel ? sky : jade
  canopy(k, m, 0, 0.48, 10.4, c)
  board(
    k,
    0,
    3.136,
    1.21,
    10.35,
    0.76,
    e.name,
    parcel ? 'CAINIAO    /    CAMPUS PICKUP' : 'WASH   /   DRY   /   FOLD',
    c,
  )
  for (const z of [-2.46, -5.62, -9.68])
    for (const x of [-5.24, 0, 5.24]) {
      B(x, 3.762, z, 2.96, 0.135, 0.304, iron)
      B(x, 3.685, z, 2.861, 0.03, 0.251, m.lit)
    }
  for (const s of sides) {
    B(s * 8.329, 1.035, -6.37, 0.149, 2.085, 12.26, c)
    B(s * 8.222, 2.101, -6.37, 0.061, 0.076, 12.26, wood)
    B(s * 8.217, 0.13, -6.37, 0.097, 0.26, 12.26, gray)
  }
  if (parcel) {
    for (const s of sides)
      for (let j = 0; j < 2; j++) parcelRack(k, 4.43 * s, -7.58 - j * 3.52, 'ABCD'[j * 2 + Number(s > 0)])
    counter(k, m, -4.25, -4.6, 4.97, sky)
    board(k, -4.27, 2.576, -4.7, 4.08, 0.634, '自助取件 · 扫码核验', '01   /   PICK UP', sky)
    for (const x of [-5.87, -2.64]) B(x, 3.34, -4.68, 0.032, 1.02, 0.036, gray)
    B(-4.11, 1.129, -4.4, 0.463, 0.088, 0.468, iron)
    B(-4.11, 1.179, -4.4, 0.405, 0.015, 0.369, 0x6ad7d7)
    B(-4.131, 1.463, -4.92, 0.108, 0.802, 0.143, iron)
    B(-4.131, 1.879, -4.661, 0.184, 0.114, 0.67, iron)
    B(-4.131, 1.806, -4.374, 0.134, 0.044, 0.158, 0xe34e46)
    counter(k, m, 4.41, -4.49, 4.333, wood)
    board(k, 4.41, 2.58, -4.56, 3.063, 0.565, '寄件打包台', 'PACKING', iron)
    for (let j = 0; j < 4; j++) B(5.6, 1.11 + j * 0.035, -4.5, 1.144, 0.034, 0.765, cartons[j], j * 0.04)
    for (let j = 0; j < 3; j++) k.cylinder(4.34, 1.12 + j * 0.084, -4.53, 0.086, 0.086, 0.08, 0xe2b444, 16)
  } else {
    machines.forEach((x, i) => appliance(k, x, -7, i))
    for (const s of sides) {
      k.obstacle(3.86 * s, -7, 6.08, 1.49, 0, 1.96)
      B(3.86 * s, 2.011, -7.493, 6, 0.152, 0.24, gray)
      B(3.86 * s, 1.039, -11.78, 6.11, 0.082, 1.064, wood)
      for (let i = 0; i < 6; i++) {
        const x = 3.86 * s + (i - 2.5)
        B(x, 0.514, -11.78, 0.935, 1.016, 0.985, cream)
        B(x, 1.304, -11.78, 0.085, 0.535, 0.617, gray)
        for (let n = 0; n < 4; n++)
          B(x + 0.242, 1.132 + 0.092 * n, -11.72, 0.411, 0.091, 0.63, colors[(i + n) % 5], 0.037 * n)
      }
      k.obstacle(3.86 * s, -11.78, 6.11, 1.08, 0, 1.4)
      board(
        k,
        3.86 * s,
        2.52,
        -11.94,
        3.1,
        0.672,
        s < 0 ? '洗涤用品' : '衣物整理台',
        s < 0 ? 'DETERGENT' : 'FOLDING AREA',
      )
    }
    for (let i = 0; i < 4; i++) {
      const x = -6.5 + i * 0.66
      B(x, 0.329, -3.53, 0.61, 0.654, 0.781, colors[i % 5])
      for (let j = 0; j < 5; j++) B(x, 0.083 + j * 0.112, -3.134, 0.496, 0.051, 0.016, iron)
      B(x, 0.618, -3.125, 0.545, 0.049, 0.017, cream)
    }
    k.obstacle(-5.51, -3.53, 2.75, 0.802, 0, 0.664)
    for (const s of sides) B(5.2 + s * 1.313, 0.221, -3.48, 0.18, 0.456, 0.61, iron)
    B(5.2, 0.474, -3.48, 3.397, 0.117, 0.713, wood)
    k.obstacle(5.2, -3.48, 3.43, 0.72, 0, 0.53)
  }
}

// The chair frame is local +Z toward the table. The seated avatar uses
// the very same centre and rotation, including the seat at the head.
export const chairs = [
  [-1, -21.96, 0],
  [1, -21.96, 0],
  [1, -19.64, Math.PI],
  [-1, -19.64, Math.PI],
  [-2.477, -20.8, Math.PI / 2],
]
export function fitStudy(k, m) {
  const B = k.box,
    C = k.cylinder
  board(k, 0, 3.15, -15.27, 4.2, 0.714, '学生休息交流室', 'STUDENT COMMONS   /   自习 · 研讨', jade)
  for (const s of sides) {
    const x = s * 5.27
    B(x, 1.918, -20.79, 0.078, 3.82, 6.14, m.window)
    k.obstacle(x, -20.79, 0.12, 6.14, 0, 3.82)
    for (let i = -2; i <= 2; i++) B(x, 1.93, -20.79 + i * 1.518, 0.092, 3.86, 0.09, iron)
    for (const y of [0.095, 1.243, 2.922, 3.76]) B(x, y, -20.79, 0.115, 0.084, 6.173, iron)
    B(x, 1.182, -20.79, 0.1, 0.17, 6.12, m.frost)
    board(
      k,
      7.63 * s,
      2.635,
      -25.995,
      4.112,
      0.72,
      s < 0 ? '资料室' : '茶歇区',
      s < 0 ? 'ARCHIVE  /  01' : 'PANTRY  /  02',
    )
    for (let j = 0; j < 3; j++) {
      const z = -17.05 - j * 3.98
      B(7.562 * s, 3.756, z, 3.377, 0.122, 0.273, iron)
      B(7.562 * s, 3.681, z, 3.293, 0.044, 0.228, m.lit)
    }
  }
  for (const x of [-8.88, -6.39]) {
    B(x, 1.11, -25.883, 2.37, 2.222, 0.137, iron)
    for (let j = 0; j < 5; j++) {
      B(x, 0.126 + j * 0.434, -25.64, 2.44, 0.041, 0.58, wood)
      for (let n = 0; n < 25; n++) {
        const u = x - 1.076 + n * 0.088,
          h = 0.244 + 0.031 * ((n + j) % 5)
        B(u, 0.147 + h * 0.5 + j * 0.434, -25.61, 0.081, h, 0.352, colors[(j + Math.floor(n / 4)) % 5])
        B(u, 0.217 + j * 0.434, -25.432, 0.057, 0.026, 0.012, cream)
      }
    }
    k.obstacle(x, -25.64, 2.44, 0.66, 0, 2.28)
  }
  quietRoom(k,m,board)
  for (const x of [9.22]) {
    const s = Math.sign(x)
    B(x, 0.26, -20.7, 1.234, 0.52, 4.912, iron)
    B(x + s * 0.491, 0.78, -20.7, 0.268, 0.831, 4.92, jade)
    for (let i = -2; i <= 2; i++) {
      B(x - s * 0.107, 0.513, -20.7 + i * 0.957, 1.044, 0.211, 0.929, 0x7ba6a5)
      B(x + s * 0.318, 0.896, -20.7 + i * 0.957, 0.24, 0.722, 0.927, 0x638f93)
    }
    k.obstacle(x, -20.7, 1.374, 4.99, 0, 1.25)
    B(x * 0.779, 0.496, -20.681, 0.85, 0.065, 2.192, wood)
    for (const j of sides) B(x * 0.779, 0.247, -20.681 + j * 0.87, 0.65, 0.491, 0.062, iron)
    k.obstacle(x * 0.779, -20.681, 0.89, 2.201, 0, 0.54)
    for (let j = 0; j < 3; j++) B(x * 0.779, 0.553 + j * 0.035, -20.275, 0.295, 0.033, 0.422, colors[j], j * 0.28)
  }
  counter(k, m, 7.73, -25.42, 4.22, jade)
  B(8.9, 1.464, -25.53, 0.503, 0.764, 0.528, cream)
  B(8.9, 1.427, -25.269, 0.363, 0.41, 0.079, iron)
  C(8.9, 1.999, -25.53, 0.206, 0.178, 0.32, 0x65aec5)
  for (const s of sides) B(8.9 + 0.075 * s, 1.603, -25.188, 0.074, 0.091, 0.115, s > 0 ? red : sky)
  // Acoustic baffles, suspended luminaires and a framed writing board.
  for (let i = -11; i <= 11; i++) B(i * 0.346, 3.719, -20.84, 0.096, 0.244, 7.831, wood)
  for (const z of [-21.77, -19.81]) {
    for (const x of sides) B(1.45 * x, 3.392, z, 0.022, 0.71, 0.02, iron)
    B(0, 3.096, z, 3.925, 0.14, 0.218, iron)
    B(0, 3.018, z, 3.881, 0.026, 0.192, m.lit)
  }
  B(0, 1.948, -26.158, 6.83, 2.335, 0.127, iron)
  k.poster(0, 1.948, -26.081, 6.718, 2.226, 0, (g, W, H) => {
    g.fillStyle = '#f5f5ed'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#265069'
    g.font = 'bold 32px Microsoft YaHei'
    g.fillText('海洋观测 · 研讨记录', 44, 58)
    g.font = '23px Microsoft YaHei'
    ;[
      '01   回波测深    d = ct / 2',
      '02   温盐剖面    闭瓶采样',
      '03   流速剖面    分层判读',
      '04   沉积物       柱样编录',
    ].forEach((t, i) => g.fillText(t, 52, 112 + 53 * i))
    for (let i = 0; i < 8; i++) {
      g.fillStyle = '#d3e2e6'
      g.fillRect(W * 0.48, 54 + i * 32, W * 0.46, 2)
    }
    for (const j of sides) {
      g.strokeStyle = j === 1 ? '#c36928' : '#017c8e'
      g.lineWidth = 4
      g.beginPath()
      for (let i = 0; i <= 120; i++)
        g.lineTo(W * (0.711 + j * (0.148 * Math.tanh((i - 70) / 19) + 0.018 * Math.sin(i * 0.21))), 55 + i * 1.85)
      g.stroke()
    }
  })
  B(0, 0.769, -26.02, 5.75, 0.051, 0.218, gray)
  B(0, 0.011, -20.8, 7.29, 0.019, 5.23, 0x476673)
  for (const s of sides) B(0, 0.024, -20.8 + 2.494 * s, 7.13, 0.007, 0.032, 0xc7b492)
  B(0, 0.764, -20.8, 4.071, 0.091, 1.493, m.wood)
  B(0, 0.709, -20.8, 3.972, 0.046, 1.392, wood)
  for (const x of sides) for (const s of sides) B(x * 1.55, 0.381, -20.8 + s * 0.495, 0.104, 0.724, 0.103, iron)
  k.obstacle(0, -20.8, 4.12, 1.51, 0, 0.812)
  for (const [j, [x, z, a]] of [...chairs, privateSeat].entries()) {
    function b(u, y, v, w, h, d, c) {
      const [X, Z] = local(x, z, a, u, v)
      B(X, y, Z, w, h, d, c, a)
    }
    for (const s of sides) {
      for (const o of sides) b(0.213 * s, 0.24, 0.206 * o, 0.039, 0.44, 0.042, iron)
      b(0.226 * s, 0.709, -0.201, 0.036, 0.551, 0.039, iron)
    }
    b(0, 0.46, 0, 0.53, 0.099, 0.494, j === 4 ? 0xc77746 : jade)
    b(0, 0.891, -0.223, 0.547, 0.349, 0.074, j === 4 ? 0xc77746 : jade)
    b(0, 0.891, -0.269, 0.474, 0.085, 0.021, wood)
    b(0, 0.822, 0.612, 0.351, 0.021, 0.315, iron)
    b(0, 0.835, 0.612, 0.324, 0.007, 0.294, cream)
    for (let i = 0; i < 7; i++) b(-0.017, 0.84, 0.513 + 0.027 * i, 0.247, 0.001, 0.005, gray)
    b(0.215, 0.844, 0.633, 0.018, 0.016, 0.138, sky)
    const [X, Z] = local(x, z, a, -0.308, 0.728)
    C(X, 0.882, Z, 0.063, 0.049, 0.142, colors[j]??jade, 16)
    C(X, 0.956, Z, 0.057, 0.057, 0.005, 0x49382d, 16)
    k.obstacle(x, z, 0.58, 0.574, 0, 1.06)
  }
}
