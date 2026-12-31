import * as T from 'three'
import { buildChannel } from './channel.js'
import { worldPoint, quayAngle as angle, quays, coastlineAt } from './harbor.js'

export function buildHarbor({ scene, kit, plane, asphalt, paving, stripe, flora, bench, lamp }) {
  const { box, cylinder, obstacle, poster, grouped } = kit
  const navy = 0x18415a,
    blue = 0x18638a,
    steel = 0x7e929d,
    cream = 0xf2efe1,
    amber = 0xffb72d,
    iron = 0x29353b
  function block(u, y, v, w, h, d, c, turn = 0) {
    const [x, z] = worldPoint(u, v)
    box(x, y, z, w, h, d, c, angle + turn)
  }
  function post(u, y, v, r, h, c) {
    const [x, z] = worldPoint(u, v)
    cylinder(x, y, z, r, r, h, c, 12)
  }
  function solid(u, v, w, d, h) {
    obstacle(...worldPoint(u, v), w, d, angle, h)
  }
  function mark(u, y, v, w, d, c) {
    plane(...worldPoint(u, v), w, d, y, c, angle)
  }
  function board(u, y, v, w, h, name, small) {
    block(u, y, v, w + 0.12, h + 0.12, 0.18, navy)
    const [x, z] = worldPoint(u, v - 0.093)
    poster(x, y, z, w, h, angle + Math.PI, (g, w, h) => {
      g.fillStyle = '#103a51'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#ffb433'
      g.fillRect(w * 0.027, h * 0.16, w * 0.016, h * 0.68)
      g.textAlign = 'center'
      g.fillStyle = '#fff'
      g.font = 'bold ' + h * 0.43 + 'px Microsoft YaHei,sans-serif'
      g.fillText(name, w * 0.505, h * 0.57, w * 0.85)
      g.font = 'bold ' + h * 0.162 + 'px Arial,sans-serif'
      g.fillStyle = '#ace4eb'
      g.fillText(small, w * 0.505, h * 0.839, w * 0.84)
    })
  }
  mark(0, 0.055, -51.6, 74, 55.2, asphalt)
  mark(0, 0.061, -28, 74, 8, paving)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) mark(s * (8 + i * 2.9), 0.064, -36, 0.09, 6, stripe)
    for (let i = 0; i < 7; i++) {
      const u = s * (9.45 + i * 2.9)
      block(u, 0.14, -34, 1.8, 0.16, 0.16, iron)
      for (const t of [-1, 1]) block(u + t * 0.58, 0.225, -34, 0.29, 0.025, 0.18, amber)
    }
    for (const u of [5, 7.2, 9.4, 11.6, 13.8]) {
      post(s * u, 0.55, -31.6, 0.119, 0.95, steel)
      post(s * u, 0.85, -31.6, 0.123, 0.1, amber)
      solid(s * u, -31.6, 0.24, 0.24, 1)
    }
    for (const v of [-72, -44, -26]) lamp(...worldPoint(s * 33, v), angle + s * 1.57)
    for (const u of [13, 23]) bench(...worldPoint(s * u, -27), angle)
    for (const v of [-68, -54, -40]) flora.tree(...worldPoint(s * 35, v), 7, 'camphor')
    for (const v of [-70, -60, -50]) block(s * 36.8, 0.5, v, 0.24, 0.96, 10, 0xb2ac93)
    solid(36.8 * s, -60, 0.24, 30, 1)
  }
  for (let i = -5; i <= 5; i++) mark(i * 0.72, 0.069, -32.1, 0.36, 2.25, stripe)

  // Port offices and equipment depot with clerestories, louvres and rolling shutters.
  for (const s of [-1, 1]) {
    const u = s * 22,
      h = s < 0 ? 6.6 : 9.1
    block(u, h / 2, -62, 22, h, 23, 0xe2e0cf)
    solid(u, -62, 22, 23, h)
    for (let i = -11; i <= 11; i++) block(u + i, h + 0.21, -62, 0.967, 0.42, 24, s > 0 ? 0x467591 : 0x884c45)
    for (const y of [2.8, h - 1.3])
      for (let i = -3; i <= 3; i++) {
        block(u + i * 3, y, -50.44, 2.7, 1.7, 0.16, navy)
        block(u + i * 3, y + 0.86, -50.31, 2.9, 0.13, 0.47, steel)
        block(u + i * 3, y, -50.34, 0.092, 1.71, 0.08, cream)
      }
    for (let i = -2; i <= 2; i++) {
      block(u - s * 11.06, h - 1.29, -62 + i * 4.3, 0.13, 1.46, 3.7, navy)
      block(u - s * 11.11, h - 2.17, -62 + i * 4.3, 0.5, 0.12, 4.1, steel)
    }
    for (let i = -1; i <= 1; i++) {
      block(u - s * 11.06, 2.03, -62 + i * 6.6, 0.18, 4, 5.2, steel)
      for (let n = 0; n < 18; n++) block(u - s * 11.17, 0.21 + n * 0.21, -62 + i * 6.6, 0.083, 0.029, 5.12, iron)
    }
    block(u - s * 11.7, 4.25, -62, 1.62, 0.15, 19.8, blue)
    for (const v of [-69, -58]) block(u, h + 0.86, v, 3.2, 1.09, 2.6, steel)
  }
  // A sheltered waiting area, leaving the car lane and the gangway clear.
  for (const s of [-1, 1]) {
    block(3.9 * s, 2.21, -29, 0.24, 4.36, 0.3, navy)
    solid(3.9 * s, -29, 0.3, 0.3, 4.46)
    block(3.9 * s, 0.4, -29, 0.5, 0.8, 0.55, steel)
  }
  board(0, 3.89, -29, 8.08, 1.38, '惠 民 桥 码 头', 'HUIMINQIAO    /    ZHEJIANG UNIVERSITY')
  const [px, pz] = worldPoint(0, -28.9)
  kit.sign('惠民桥码头', px, 3.89, pz, 5.8, 0.86, angle, 'white')
  block(0, 4.68, -29, 8.41, 0.16, 1.28, blue)
  block(0, 4.566, -29.57, 7.9, 0.08, 0.07, cream)
  for (const [index, [u, v, w, d]] of quays.entries()) {
    if (index > 5) continue // Last two footprints are occupied by the east workboats.
    const isPier = index === 0,
      h = index < 2 ? 0.065 : 0.13
    block(u, -0.564, v, w, 1.16, d, 0x4e575a)
    block(u, -0.043, v, w + 0.02, 0.178, d + 0.02, steel)
    if (index < 2) mark(u, h, v, w, d, paving)
    else block(u, 0.054, v, w, 0.16, d, 0xaaa99c)
    if (isPier) {
      for (let i = -22; i <= 22; i++) {
        block(i, 0.072, 4.17, 0.991, 0.028, 0.52, i % 2 ? iron : amber)
        block(i, 0.072, -4.17, 0.991, 0.028, 0.52, i % 2 ? iron : amber)
      }
      for (const a of [-18, -10, 9, 18]) {
        block(a, 0.121, 3.64, 0.94, 0.11, 0.46, iron)
        for (const b of [-0.23, 0.23]) {
          post(a + b, 0.29, 3.64, 0.114, 0.36, iron)
          post(a + b, 0.46, 3.64, 0.15, 0.066, amber)
        }
        solid(a, 3.64, 0.94, 0.46, 0.49)
      }
    }
  }
  const rubber = new T.MeshLambertMaterial({ color: 0x1e262a })
  const ring = new T.MeshLambertMaterial({ color: 0xf1541c })
  function torus(u, y, v, r, t, mat) {
    const [x, z] = worldPoint(u, v)
    grouped(new T.TorusGeometry(r, t, 7, 24).rotateY(angle).translate(x, y, z), mat)
  }
  for (let u = -21; u <= 21; u += 3) {
    torus(u, -0.45, 4.55, 0.343, 0.125, rubber)
    for (const s of [-1, 1]) block(u + s * 0.17, -0.09, 4.525, 0.055, 0.35, 0.059, iron)
  }
  for (const s of [-1, 1]) {
    for (const v of [-4.34, -24.32]) {
      const w = v === -4.34 ? 20 : 34,
        mid = s * (2.83 + w / 2)
      for (let i = 0; i <= w / 2; i++) post(s * (i * 2 + 2.83), 0.604, v, 0.047, 1.11, cream)
      for (const y of [0.54, 1.12]) block(mid, y, v, w, 0.062, 0.066, cream)
      solid(mid, v, w, 0.11, 1.17)
    }
    for (const y of [0.56, 1.14]) block(2.6 * s, y, -14.3, 0.091, 0.082, 20.08, blue)
    solid(2.6 * s, -14.4, 0.11, 20, 1.17)
    for (let i = 0; i <= 10; i++) post(s * 2.6, 0.61, -24.4 + i * 2, 0.061, 1.12, cream)
    for (const a of [-19, 19]) {
      post(a, 0.97, s * 3.56, 0.094, 1.89, navy)
      post(a, 1.91, s * 3.56, 0.133, 0.25, cream)
      torus(a, 1.24, s * 3.56 - 0.11, 0.302, 0.072, ring)
      for (const j of [-1, 1]) block(a, 1.24 + j * 0.306, s * 3.56 - 0.11, 0.122, 0.152, 0.15, cream)
      solid(a, s * 3.56, 0.45, 0.22, 2.1)
    }
    for (const a of [-20.7, 20.7]) {
      post(a, 0.56, s * 2.9, 0.3, 3.82, iron)
      post(a, 2.46, s * 2.9, 0.314, 0.42, amber)
      solid(a, s * 2.9, 0.65, 0.65, 2.74)
    }
  }
  for (let i = 0; i < 20; i++) block(0, 0.068, -23.9 + i, 5.27, 0.016, 0.054, steel)
  for (const u of [-2.7, 5.2]) {
    post(u, 0.52, 3.58, 0.073, 1, amber)
    solid(u, 3.58, 0.17, 0.17, 1.07)
  }
  block(1.25, 0.074, 3.56, 4.8, 0.024, 0.076, amber)
  for (const u of [0.3, 2.2]) mark(u, 0.085, 3.72, 0.1, 1.11, stripe)
  board(-5.58, 1.43, -4.33, 4.93, 0.84, '紫金港号   →', 'ZI JIN GANG    /    01')
  for (const u of [-7.55, -3.65]) post(u, 0.87, -4.33, 0.049, 1.55, navy)

  // Neighbouring workboats and cargo-handling equipment.
  for (const [u, v, w, color] of [
    [-141, 0.72, 30, blue],
    [101, -9, 54, 0xc36b36],
    [196, -8, 36, navy],
  ]) {
    const b = w / 2
    const shell = new T.Shape()
    shell.moveTo(-b, 0)
    shell.quadraticCurveTo(-b + 1, 4.5, -b + 9, 4.5)
    shell.lineTo(b - 1, 4.5)
    shell.lineTo(b, 3.7)
    shell.lineTo(b, -3.7)
    shell.lineTo(b - 1, -4.5)
    shell.lineTo(-b + 9, -4.5)
    shell.quadraticCurveTo(-b + 1, -4.5, -b, 0)
    const [cx, cz] = worldPoint(u, v)
    for (const [y, depth, paint] of [
      [-1.5, 2.1, color],
      [0.6, 0.16, iron],
      [0.76, 0.1, 0x427263],
    ]) {
      const geo = new T.ExtrudeGeometry(shell, { depth, bevelEnabled: false, curveSegments: 7 })
      geo
        .rotateX(-Math.PI / 2)
        .rotateY(angle)
        .translate(cx, y, cz)
      grouped(geo, new T.MeshLambertMaterial({ color: paint }))
    }
    for (let j = 0; j < 2; j++) {
      const x = u - w * 0.245,
        y = 2.18 + j * 2.52
      block(x, y, v, 7.62, 2.58, 6.38, cream)
      block(x, y + 0.35, v, 7.71, 0.94, 6.52, 0x284451)
      block(x, y + 1.28, v, 8.1, 0.16, 7.02, cream)
      for (const s of [-1, 1]) {
        for (let a = -3.7; a < 3.86; a += 1.24) block(x + a, y + 0.35, v + s * 3.27, 0.127, 0.99, 0.07, cream)
        for (let a = -3.12; a < 3.24; a += 1.28) block(x + s * 3.87, y + 0.35, v + a, 0.062, 0.98, 0.12, cream)
      }
    }
    post(u - w * 0.245, 8.02, v, 0.1, 4.3, cream)
    for (const y of [7.44, 9.2]) block(u - w * 0.245, y, v, 3.54, 0.09, 0.14, steel)
    for (const s of [-1, 1]) post(u - w * 0.245, 7.86, v + s * 1.61, 0.042, 1.76, steel)
    post(u - w * 0.18, 6.32, v, 0.38, 0.68, cream)
    post(u + w * 0.18, 2.6, v, 0.52, 3.44, amber)
    block(u + w * 0.26, 4.38, v, 7.1, 0.5, 0.62, amber)
    post(u + w * 0.26 + 3.18, 3.1, v, 0.046, 2.34, iron)
    post(u + w * 0.26 + 3.18, 2, v, 0.15, 0.33, iron)
    for (let a = 0; a < 3; a++) block(u + a * 3.06, 1.57, v + 2, 2.92, 1.46, 2.36, [0xad522f, 0x617787, 0x21596b][a])
    for (const s of [-1, 1]) {
      block(u + 3, 1.9, v + s * 4.4, w - 8, 0.068, 0.068, cream)
      for (let j = 7; j < w; j += 2) block(u + j - b, 1.29, v + s * 4.4, 0.061, 1.22, 0.066, cream)
      for (let j = 7; j < w; j += 4) torus(u + j - b, 0.26, v + s * 4.58, 0.41, 0.137, rubber)
    }
  }
  // Storage and repair sheds on the east side of the basin.
  for (const u of [77, 128, 181, 235, 294, 352, 413, 478, 544, 643, 736, 819, 897, 976, 1052]) {
    const v = coastlineAt(u) - 49,
      h = u < 240 ? 9 : 13
    mark(u, 0.026, v, 50, 50, paving)
    block(u, h / 2, v - 6, 37, h, 23, 0xc8c8ba)
    block(u, h + 0.11, v - 6, 38, 0.34, 24, u % 2 === 0 ? 0x3d6679 : 0x8f5748)
    for (let i = -3; i <= 3; i++) {
      block(u + i * 5, h - 1.8, v + 5.57, 4.5, 1.41, 0.18, 0x3d5862)
      block(u + i * 5, 2.4, v + 5.61, 4.4, 4.8, 0.26, steel)
      block(u + i * 5, 5.02, v + 6.27, 4.61, 0.12, 1.56, blue)
    }
    for (let i = -2; i <= 2; i++) flora.tree(...worldPoint(u + i * 8, v + 23), 6 + Math.abs(i), 'camphor')
  }
  return buildChannel(scene, kit)
}
