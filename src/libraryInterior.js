import { BufferGeometry, Float32BufferAttribute, MeshLambertMaterial, DoubleSide } from 'three'
import { local, PI } from './kit.js'
import { librarySeats } from './libraryLevels.js'

const ink = 0x243b44,
  walnut = 0x624438,
  oak = 0xc9935c,
  maple = 0xe0b47c,
  brass = 0xc59e54,
  jade = 0x2d6d65,
  teal = 0x174d50,
  sage = 0x8ba6a0,
  cream = 0xf1ebd9,
  red = 0x993f31,
  slate = 0x566f77,
  grey = 0xb6beba
const sides = [-1, 1]
const spines = [teal, brass, slate, red, cream, 0xa8b997, walnut, 0x49607b, 0xdf8b43]
const text = (g, t, x, y, size, width, color) => {
  g.fillStyle = color
  g.font = '600 ' + size + 'px "Microsoft YaHei",sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(t, x, y, width)
}
function plaque(k, x, y, z, w, h, a, title, line) {
  const B = k.box
  B(x, y, z, w + 0.06, h + 0.06, 0.063, walnut, a)
  const [u, v] = local(x, z, a, 0, 0.036)
  k.poster(u, y, v, w, h, a, (g, W, H) => {
    g.fillStyle = '#194b49'
    g.fillRect(0, 0, W, H)
    g.strokeStyle = '#dfbc80'
    g.lineWidth = H * 0.014
    g.strokeRect(H * 0.046, H * 0.046, W - H * 0.092, H * 0.908)
    text(g, title, W * 0.5, H * 0.362, H * 0.4, W * 0.91, '#fff7df')
    text(g, line, W * 0.5, H * 0.753, H * 0.162, W * 0.9, '#edcb89')
  })
}

// Door recesses at all three stops use the same west-wall coordinates.
export function libraryLift(k, level, m) {
  const B = k.box
  B(-10.251, 1.62, -3.45, 0.36, 3.24, 2.648, ink)
  B(-10.043, 1.566, -3.45, 0.082, 3.087, 2.576, walnut)
  for (const s of sides) {
    B(-9.98, 1.296, -3.45 + s * 0.563, 0.067, 2.531, 1.108, grey)
    B(-9.966, 1.294, -3.45 + s * 1.147, 0.107, 2.565, 0.067, brass)
    B(-9.94, 1.314, -3.45 + s * 0.05, 0.017, 2.38, 0.023, slate)
    B(-9.963, 1.194, -3.45 + s * 1.322, 0.141, 0.48, 0.191, ink)
    for (const h of [1.12, 1.265]) B(-9.881, h, -3.45 + s * 1.322, 0.019, 0.057, 0.101, h > 1.2 ? m.lit : grey)
  }
  B(-9.977, 0.027, -3.45, 0.433, 0.045, 2.383, grey)
  B(-9.923, 2.633, -3.45, 0.137, 0.063, 2.396, m.lit)
  plaque(
    k,
    -9.962,
    2.936,
    -3.45,
    2.412,
    0.473,
    PI / 2,
    level + 'F　图书馆电梯',
    '1F  门厅     ·     2F  大堂     ·     4F  自习',
  )
  k.obstacle(-10.177, -3.45, 0.532, 2.758, 0, 3.23)
  if (level === 1) {
    plaque(k, -4.424, 2.93, -4.84, 2.891, 0.485, 0, '← 电梯 · 二楼 / 四楼', 'LOBBY      /      READING ROOM')
    for (const x of [-5.47, -3.39]) B(x, 3.382, -4.84, 0.028, 0.4, 0.032, brass)
  }
}

// A silk-screened archipelago frieze, also used on the glass acoustic baffles.
function seascape(g, W, H) {
  const grad = g.createLinearGradient(0, 0, 0, H)
  ;['#86b7c4', '#e7e7cc', '#c2dbda', '#548b91'].forEach((c, i) => grad.addColorStop([0, 0.52, 0.54, 1][i], c))
  g.fillStyle = grad
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#f9df9e'
  g.beginPath()
  g.arc(W * 0.66, H * 0.32, H * 0.114, 0, 2 * PI)
  g.fill()
  for (let j = 0; j < 4; j++) {
    const horizon = 0.534 + j * 0.06
    g.fillStyle = ['#98b7ba', '#659093', '#467376', '#315958'][j]
    g.beginPath()
    g.moveTo(0, H * horizon)
    for (let i = 0; i <= 200; i++) {
      const r = i / 200
      const wave = Math.sin(r * 13 + j * 1.76) + Math.cos(r * 28 - j * 0.55) * 0.4 + Math.sin(r * 47 + j * 2.09) * 0.11
      g.lineTo(r * W, H * (horizon - Math.max(0, 0.091 - j * 0.02 + wave * 0.086)))
    }
    g.lineTo(W, H * horizon)
    g.fill()
  }
  g.fillStyle = '#f7eaca79'
  for (let i = 0; i < 91; i++)
    g.fillRect((((i * 47) % 101) * W) / 101, (0.72 + (i % 19) * 0.014) * H, W * (0.01 + (i % 4) * 0.009), 1.5)
  for (const [x, y] of [
    [0.21, 0.31],
    [0.275, 0.244],
    [0.37, 0.283],
    [0.456, 0.198],
  ]) {
    g.strokeStyle = '#376469'
    g.lineWidth = H * 0.007
    g.beginPath()
    for (let i = -9; i <= 9; i++) g.lineTo(W * x + i * H * 0.006, H * y - H * 0.026 * Math.sin(Math.abs(i) * 0.254))
    g.stroke()
  }
}

function shell(k, m, n) {
  const B = k.box
  const h = 4.35
  B(0, -0.074, -9.75, 21.17, 0.146, 18.28, m.tile)
  B(0, h, -9.75, 21.18, 0.174, 18.28, cream)
  function wall(x, z, w, d) {
    B(x, h * 0.5, z, w, h, d, m.plaster)
    B(x, 0.142, z, w + 0.039, 0.286, d + 0.039, walnut)
    B(x, 0.278, z, w + 0.048, 0.025, d + 0.048, brass)
    B(x, 3.994, z, w + 0.114, 0.234, d + 0.114, oak)
    k.obstacle(x, z, w, d, 0, h)
  }
  for (const s of sides) {
    wall(s * 10.478, -9.75, 0.198, 18.28)
    wall(0, -9.75 + s * 9.054, 21.164, 0.197)
    for (const u of [1.427, 1.571, 8.086]) B(s * u, 0.003, -9.74, u === 1.571 ? 0.026 : 0.06, 0.007, 17.787, brass)
    for (const z of [-3.258, -6.38, -9.5, -12.62, -15.74]) {
      B(s * 7.06, 4.119, z, 6.84, 0.213, 0.149, walnut)
      B(s * 7.06, 3.993, z, 6.46, 0.052, 0.086, m.lit)
      for (const d of [-2.502, 2.502]) B(s * 7.06 + d, 3.929, z, 0.058, 0.168, 0.22, brass)
    }
    for (let i = 0; i < 27; i++) B(s * (3.552 + i * 0.259), 4.215, -9.75, 0.084, 0.11, 17.966, oak)
    for (const q of [2.13, 7.96]) {
      B(s * q, 2.085, -1.044, 0.393, 4.162, 0.475, walnut)
      for (const y of [0.178, 3.608]) B(s * q, y, -1.044, 0.451, 0.198, 0.548, brass)
    }
  }
  B(0, 2.103, -0.854, 15.91, 3.272, 0.087, teal)
  k.poster(0, 2.122, -0.917, 15.811, 3.214, PI, seascape)
  for (let j = -5; j <= 5; j++) B(j * 1.32, 2.106, -0.959, 0.058, 3.231, 0.082, ink)
  for (const h of [0.556, 1.22, 3.212, 3.668]) B(0, h, -0.954, 15.75, 0.065, 0.085, ink)
  for (const z of [-4.285, -15.287]) {
    B(0, 4.09, z, 7.026, 0.242, 0.166, teal)
    B(0, 3.952, z, 6.837, 0.036, 0.123, m.lit)
  }
  B(0, 2.076, -18.688, 20.632, 3.51, 0.09, teal)
  for (let i = -18; i <= 18; i++) B(i * 0.54, 2.128, -18.605, 0.067, 3.611, 0.125, oak)
  libraryLift(k, n, m)
}

function shelves(k, x, z, a, width, rows, seed) {
  const B = (u, y, v, w, h, d, c) => k.box(...place(u, y, v), w, h, d, c, a)
  const place = (u, y, v) => {
    const [X, Z] = local(x, z, a, u, v)
    return [X, y, Z]
  }
  const H = 0.39 * rows + 0.189
  B(0, H / 2, -0.192, width - 0.061, H, 0.11, walnut)
  B(0, 0.063, 0, width, 0.124, 0.476, teal)
  for (const s of sides) B((s * (width - 0.033)) / 2, H / 2, 0, 0.058, H, 0.483, oak)
  for (let j = 0; j <= rows; j++) {
    const y = 0.149 + 0.39 * j
    B(0, y, 0, width, 0.045, 0.475, j === rows ? walnut : oak)
    if (j === rows) break
    const count = Math.floor((width - 0.156) / 0.079)
    for (let i = 0; i < count; i++) {
      const n = i * 3 + j * 19 + seed
      const h = 0.209 + 0.017 * ((n + i * j) % 8),
        u = (i - (count - 1) * 0.5) * 0.079
      const depth = 0.154 + 0.008 * Math.cos(n)
      B(u, y + 0.023 + h / 2, depth - 0.157, 0.074, h, 0.312, spines[(n + Math.floor(i / 4)) % spines.length])
      B(u, y + 0.088, depth + 0.006, 0.056, 0.029, 0.009, n % 4 ? cream : brass)
    }
  }
  k.obstacle(x, z, width, 0.512, a, H)
}

const foliage = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true })
function planter(k, x, z) {
  const C = k.cylinder
  C(x, 0.338, z, 0.334, 0.218, 0.651, cream, 12)
  C(x, 0.654, z, 0.329, 0.351, 0.071, brass, 12)
  C(x, 0.681, z, 0.302, 0.321, 0.035, walnut, 12)
  const vertices = [],
    colors = [],
    triangles = []
  for (let i = 0; i < 26; i++) {
    const t = i * 2.4,
      c = Math.cos(t),
      s = Math.sin(t),
      layer = i / 26
    const reach = 0.18 + 0.46 * layer
    const rise = 0.964 + 0.102 * Math.sin(t * 7.47) - 0.517 * layer
    for (let j = 0; j <= 9; j++) {
      const q = j / 9,
        r = 0.035 + reach * q * q,
        h = 0.66 + rise * Math.sin(q * 2.13),
        w = 0.087 * Math.sin(q * PI) ** 0.85
      for (let side = -1; side <= 1; side++) {
        const edge = w * side * (1 + 0.067 * Math.cos(i * 3 + j))
        vertices.push(x + r * c - s * edge, h + 0.23 * Math.abs(edge), z + r * s + c * edge)
        const gain = (0.45 + 0.55 * q) * (side === 0 ? 1 : side > 0 ? 0.7 : 0.9)
        colors.push((0.08 + (i % 5) * 0.022) * gain, (0.31 + (i % 5) * 0.04) * gain, 0.13 * gain)
      }
      if (j)
        for (let u = vertices.length / 3 - 6; u < vertices.length / 3 - 4; u++)
          triangles.push(u, u + 1, u + 3, u + 1, u + 4, u + 3)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  k.grouped(geo, foliage)
  k.obstacle(x, z, 0.665, 0.665, 0, 1.783)
}

function sofa(k, x, z, a, len, material) {
  function b(u, y, v, w, h, d, c) {
    const [X, Z] = local(x, z, a, u, v)
    k.box(X, y, Z, w, h, d, c, a)
  }
  b(0, 0.189, 0, len, 0.262, 0.74, walnut)
  b(0, 0.62, -0.32, len, 0.682, 0.183, material)
  for (const side of sides) b((side * (len - 0.137)) / 2, 0.454, 0, 0.142, 0.38, 0.82, oak)
  const seats = Math.round(len / 0.692),
    l = (len - 0.289) / seats
  for (let i = 0; i < seats; i++) {
    const u = (i - (seats - 1) * 0.5) * l
    b(u, 0.394, 0.101, l - 0.019, 0.161, 0.625, material)
    b(u, 0.71, -0.202, l - 0.019, 0.535, 0.14, material)
    b(u, 0.709, -0.126, 0.044, 0.044, 0.017, sage)
  }
  k.obstacle(x, z, len, 0.857, a, 1)
}

function display(k, m, x) {
  const B = k.box,
    z = -4.579
  B(x, 0.516, z, 2.749, 1.017, 0.786, teal)
  B(x, 1.037, z, 2.88, 0.105, 0.934, m.wood)
  for (let i = -13; i <= 13; i++) B(x + i * 0.098, 0.538, z + 0.402, 0.042, 0.829, 0.061, oak)
  B(x, 0.515, z + 0.431, 1.473, 0.519, 0.104, teal)
  plaque(k, x, 0.52, z + 0.49, 1.39, 0.406, 0, x < 0 ? '借阅咨询' : '自助检索', x < 0 ? 'READER SERVICES' : 'CATALOGUE')
  for (const s of sides) {
    const u = x + s * 0.614
    B(u, 1.118, z, 0.332, 0.048, 0.28, ink)
    B(u, 1.286, z, 0.065, 0.39, 0.065, slate)
    B(u, 1.523, z, 0.722, 0.485, 0.082, ink)
    B(u, 1.526, z + 0.046, 0.68, 0.418, 0.022, m.skyPanel)
    for (let i = 0; i < 6; i++) {
      B(u - 0.092, 1.628 - i * 0.039, z + 0.062, 0.409 + 0.05 * Math.cos(i), 0.014, 0.009, i === 0 ? teal : slate)
      B(u + 0.218, 1.641 - i * 0.048, z + 0.062, 0.11, 0.031, 0.011, i % 2 ? jade : brass)
    }
    B(u, 1.108, z + 0.244, 0.437, 0.039, 0.177, ink)
    for (let i = -4; i <= 4; i++) B(u + i * 0.044, 1.136, z + 0.24, 0.031, 0.018, 0.115, slate)
  }
  k.obstacle(x, z, 2.903, 0.947, 0, 1.78)
}

// Eight timber posts and a stepped octagonal coffer give the lobby its
// pavilion silhouette. Keep the circulation line between both entrance piers.
function pavilion(k, m) {
  const { box: B, cylinder: C } = k,
    z = -10.415
  const ray = (a, r) => [Math.sin(a) * r, z + Math.cos(a) * r]
  const span = 2 * Math.sin(PI / 8),
    cos = Math.cos(PI / 8)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    const [x, v] = ray(a + PI / 8, 3.739)
    B(x, 1.689, v, 0.268, 3.347, 0.274, walnut, a + PI / 8)
    for (const y of [0.193, 2.958]) {
      B(x, y, v, 0.379, 0.367, 0.379, teal, a + PI / 8)
      B(x, y + 0.148, v, 0.403, 0.052, 0.403, brass, a + PI / 8)
    }
    for (let j = 0; j < 3; j++)
      for (const d of [0, PI / 2])
        B(x, 3.11 + j * 0.106, v, 0.482 + j * 0.284, 0.106, 0.161, j % 2 ? brass : jade, a + d + PI / 8)
    k.obstacle(x, v, 0.323, 0.323, a + PI / 8, 3.66)
    for (const [r, h, w, depth, c] of [
      [3.706, 0.009, 0.006, 0.068, brass],
      [4.023, 0.009, 0.006, 0.037, teal],
      [4.218, 3.374, 0.217, 0.222, teal],
      [4.214, 3.505, 0.062, 0.235, brass],
      [4.248, 3.609, 0.144, 0.304, walnut],
      [3.89, 3.765, 0.147, 0.504, oak],
      [3.81, 3.843, 0.067, 0.231, brass],
      [3.483, 4.035, 0.346, 0.326, teal],
      [2.887, 4.13, 0.172, 0.181, brass],
      [2.78, 4.077, 0.067, 0.192, m.lit],
    ]) {
      const [u, wz] = ray(a, r * cos)
      B(u, h, wz, r * span + 0.053, w, depth, c, a)
    }
    for (let j = -4; j <= 4; j++) {
      const t = a + (j * PI) / 80
      const [u, wz] = ray(t, 3.401)
      B(u, 3.852, wz, 0.063, 0.144, 1.282, walnut, t)
    }
  }
  C(0, 4.198, z, 1.903, 1.938, 0.08, walnut, 32)
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.441,
      v = z + 0.32 * Math.sin(i * 2.83),
      h = 3.073 + 0.184 * Math.cos(i * 1.623)
    C(x, (4.18 + h) / 2, v, 0.018, 0.018, 4.18 - h, brass, 8)
    C(x, h, v, 0.155, 0.155, 0.535, 0xffdb8b, 16)
    B(x, h, v, 0.242, 0.495, 0.223, m.lit, i * 0.7)
    for (const sign of sides) C(x, h + 0.278 * sign, v, 0.159, 0.159, 0.054, brass, 16)
  }
  plaque(k, 0, 2.984, -6.479, 2.721, 0.563, 0, '海韵书亭　·　二楼大堂', 'MARITIME LOUNGE     /     2F')
  for (const s of sides) {
    B(0.819 * s, 3.38, -6.479, 0.025, 0.32, 0.02, brass)
    sofa(k, s * 2.403, z, (-s * PI) / 2, 3.911, jade)
    sofa(k, s * 8.143, z, (-s * PI) / 2, 3.291, sage)
    C(s * 6.748, 0.223, z, 0.161, 0.327, 0.431, walnut)
    C(s * 6.748, 0.478, z, 0.618, 0.665, 0.079, oak)
    for (let i = 0; i < 3; i++) B(s * 6.748, 0.531 + i * 0.041, z, 0.328, 0.038, 0.274, spines[i + 4], i * 0.27)
    k.obstacle(s * 6.748, z, 1.21, 1.21, 0, 0.568)
    display(k, m, s * 4.632)
    planter(k, s * 7.961, -6.791)
    planter(k, s * 2.287, -17.155)
    shelves(k, s * 6.691, -17.997, 0, 4.335, 3, s + 1)
    B(s * 6.691, 2.514, -18.454, 5.652, 1.875, 0.178, brass)
    k.poster(s * 6.691, 2.514, -18.35, 5.54, 1.76, 0, seascape)
    B(s * 1.555, 1.627, -18.188, 0.291, 3.247, 0.548, walnut)
    B(s * 1.551, 1.597, -17.903, 0.147, 3.122, 0.039, brass)
    B(s * 0.686, 1.431, -18.125, 1.35, 2.849, 0.076, slate)
    B(s * 0.683, 1.492, -18.078, 1.263, 2.597, 0.046, m.skyPanel)
    B(s * 0.07, 1.32, -18.019, 0.044, 0.662, 0.059, brass)
    B(s * 0.686, 1.125, -18.049, 1.345, 0.106, 0.023, teal)
    k.obstacle(s * 1.555, -18.188, 0.29, 0.584, 0, 3.2)
  }
  k.obstacle(0, -18.189, 2.903, 0.154, 0, 3.374)
  plaque(k, 0, 3.257, -18.078, 3.447, 0.729, 0, '↑　海创空间 · 知味馆', 'SKYWALK      /      CANTEEN')
}

function carrel(k, m, index) {
  const [x, z, a] = librarySeats[index]
  const tone = index === 4 ? red : index % 2 ? slate : jade
  const b = (u, h, v, w, height, d, c, rot = 0) => {
    const [X, Z] = local(x, z, a, u, v)
    k.box(X, h, Z, w, height, d, c, a + rot)
  }
  const cyl = (u, h, v, t, r, l, c, n = 18) => {
    const [X, Z] = local(x, z, a, u, v)
    k.cylinder(X, h, Z, t, r, l, c, n)
  }
  for (const s of sides) {
    for (const o of sides) b(s * 0.195, 0.241, o * 0.184, 0.042, 0.449, 0.048, ink)
    b(s * 0.215, 0.723, -0.212, 0.035, 0.528, 0.049, walnut)
    b(s * 0.224, 0.727, -0.059, 0.043, 0.049, 0.427, oak)
    b(s * 1.164, 0.402, 0.872, 0.089, 0.756, 0.873, walnut)
    b(s * 1.182, 0.247, 0.872, 0.126, 0.22, 0.902, tone)
    b(s * 1.21, 0.957, 0.886, 0.073, 0.289, 0.882, sage)
  }
  b(0, 0.445, 0, 0.543, 0.151, 0.491, tone)
  b(0, 0.881, -0.219, 0.519, 0.337, 0.081, tone)
  b(0, 0.936, -0.269, 0.49, 0.051, 0.039, brass)
  k.poster(x, 0.839, z + 0.264, 0.166, 0.102, 0, (g, w, h) => {
    g.fillStyle = '#193e43'
    g.fillRect(0, 0, w, h)
    text(g, '0' + (index + 1), w * 0.5, h * 0.52, h * 0.76, w * 0.87, '#faf0c7')
  })
  b(0, 0.765, 0.864, 2.571, 0.091, 1.017, m.wood)
  b(0, 0.688, 0.864, 2.414, 0.069, 0.885, walnut)
  b(0, 0.722, 0.349, 2.481, 0.034, 0.035, brass)
  b(0, 0.99, 1.358, 2.511, 0.369, 0.063, tone)
  b(0, 1.181, 1.358, 2.511, 0.031, 0.083, brass)
  b(0.084, 0.934, 1.314, 0.413, 0.141, 0.026, cream)
  for (let i = -1; i <= 1; i++)
    for (const s of sides) b(0.08 + i * 0.126 + s * 0.018, 0.933, 1.295, 0.009, 0.037, 0.008, ink)
  // Sewn notebook, ruled pages, fold, sticky tabs, pen, and a desk calendar.
  b(0, 0.821, 0.613, 0.488, 0.018, 0.312, teal)
  for (const s of sides) {
    b(s * 0.118, 0.839, 0.612, 0.229, 0.023, 0.294, cream)
    for (let i = 0; i < 9; i++) b(s * 0.118, 0.852, 0.489 + i * 0.03, 0.184, 0.0014, 0.0045, slate)
  }
  b(0.24, 0.844, 0.694, 0.037, 0.005, 0.044, brass)
  b(0.346, 0.825, 0.572, 0.03, 0.026, 0.182, ink, 0.21)
  b(0.358, 0.83, 0.646, 0.034, 0.027, 0.032, brass, 0.21)
  b(-0.686, 0.928, 1.151, 0.327, 0.229, 0.033, cream)
  b(-0.686, 1.031, 1.135, 0.32, 0.031, 0.021, tone)
  for (let j = 0; j < 4; j++)
    for (let i = -3; i <= 3; i++)
      b(-0.686 + i * 0.034, 0.86 + j * 0.039, 1.13, 0.023, 0.016, 0.011, i === -3 ? red : slate)
  // Keep lamps to the side opposite the oblique camera.
  const sign = index % 2 === 0 ? 1 : -1
  cyl(-sign * 0.89, 0.839, 0.889, 0.13, 0.148, 0.041, ink)
  cyl(-sign * 0.89, 1.106, 0.889, 0.018, 0.018, 0.512, brass, 12)
  b(-sign * 0.762, 1.361, 0.889, 0.296, 0.037, 0.045, brass)
  b(-sign * 0.632, 1.34, 0.889, 0.402, 0.066, 0.14, tone)
  b(-sign * 0.632, 1.302, 0.889, 0.387, 0.02, 0.13, m.lit)
  const u = sign * 0.681
  for (let i = 0; i < 3; i++) b(u, 0.837 + 0.045 * i, 1.121, 0.323, 0.042, 0.254, spines[(index + i) % 9], 0.123 * i)
  cyl(-sign * 0.482, 0.915, 0.616, 0.074, 0.051, 0.202, cream)
  cyl(-sign * 0.482, 1.017, 0.616, 0.063, 0.063, 0.004, walnut)
  cyl(-sign * 0.482, 0.952, 0.616, 0.073, 0.072, 0.031, tone)
  k.obstacle(x, z, 0.552, 0.556, a, 1.072)
  const [u1, v1] = local(x, z, a, 0, 0.87)
  k.obstacle(u1, v1, 2.57, 1.043, a, 1.2)
}

function reading(k, m) {
  const B = k.box
  for (const s of sides) {
    shelves(k, s * 9.938, -8.959, (-s * PI) / 2, 4.254, 5, s + 1)
    shelves(k, s * 9.938, -14.407, (-s * PI) / 2, 4.254, 5, s + 3)
    planter(k, s * 8.962, -5.754)
    planter(k, s * 8.877, -17.74)
    planter(k, s * 2.935, -16.275)
    B(s * 4.838, 0.009, -8.61, 6.225, 0.014, 3.658, 0x677c76)
    B(s * 4.838, 3.165, -8.756, 5.72, 0.103, 0.206, teal)
    B(s * 4.838, 3.103, -8.756, 5.608, 0.027, 0.186, m.lit)
    for (const side of sides) B(s * 4.838 + side * 1.95, 3.738, -8.756, 0.022, 1.113, 0.022, brass)
    // Window seats and a matching pair of periodical cabinets.
    sofa(k, s * 5.712, -17.267, 0, 3.712, sage)
    B(s * 5.721, 2.46, -18.362, 5.086, 2.338, 0.097, brass)
    k.poster(s * 5.721, 2.46, -18.302, 4.984, 2.244, 0, seascape)
    shelves(k, s * 4.984, -13.174, 0, 3.537, 2, s + 5)
    B(s * 4.984, 1.022, -13.174, 3.604, 0.047, 0.634, m.wood)
    for (let i = 0; i < 6; i++) {
      const x = s * 4.984 + (i - 2.5) * 0.544
      B(x, 1.256, -13.164, 0.384, 0.428, 0.057, spines[i])
      B(x, 1.388, -13.13, 0.34, 0.036, 0.024, cream)
      for (let j = 0; j < 3; j++) B(x, 1.132 + j * 0.053, -13.13, 0.235 + j * 0.028, 0.014, 0.027, cream)
    }
  }
  B(0, 0.009, -16.089, 3.438, 0.014, 3.522, 0x5e736c)
  for (let j = -6; j <= 6; j++) B(j * 0.176, 4.132, -9.884, 0.063, 0.198, 9.552, oak)
  plaque(k, 0, 2.733, -18.325, 4.421, 1.124, 0, '四楼  ·  静心自习室', 'QUIET STUDY      /      4F')
  plaque(k, 0, 2.905, -7.062, 3.872, 0.604, 0, '01　02　←　座位　→　03　04', 'QUIET STUDY      /      05   ↑')
  for (const s of sides) B(1.271 * s, 3.7, -7.062, 0.022, 1.073, 0.031, brass)
  librarySeats.forEach((_, i) => carrel(k, m, i))
}

export function fitLibraryLevel(k, n, m) {
  shell(k, m, n)
  if (n === 2) pavilion(k, m)
  else reading(k, m)
}
