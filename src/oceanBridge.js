import * as T from 'three'
import { makeKit } from './kit.js'
const blue = 0x114d62,
  dark = 0x243c4a,
  brass = 0xeab45a,
  white = 0xebe7d9,
  wood = 0xb5764f
export const bridgeEntry = {
  kind: 'makers',
  name: '海创空间 · 图书馆连廊',
  id: 'makers',
  x: 23.12,
  z: -34.2,
  d: 55.52,
  rot: 0,
  base: 9.114,
  half: 4.2,
  passage: true,
}
export const bridgePoints = {
  south: [0, -3, 0],
  north: [0, -52.4, Math.PI],
  center: [0.15, -23.6, -0.28],
  food: [10.03, -1.77, Math.PI],
}
export const booth = { x: 29.35, z: -38.91 }
export function bridgeRoom(e, p) {
  if (!e || !Number.isFinite(p.x+p.y+p.z) || Math.abs(p.y - e.base) > 0.26 || Math.abs(p.x - e.x) > e.half || p.z > e.z || p.z < e.z - e.d) return
  return { e, x: p.x - e.x, z: p.z - e.z }
}
export function bridgeSpot(room, pos) {
  if (!room) {
    if (Math.abs(pos.y) < 1 && Math.abs(pos.x - booth.x - 1.55) < 1.56 && Math.abs(pos.z - booth.z) < 2.52)
      return { id: 'toBridge', name: '乘梯 · 海创空间' }
    return
  }
  const { e, x, z } = room
  if (e.kind === 'canteen' && x > 7.8 && x < 12.65 && z > -2.89) return { id: 'toBridge', name: '图书馆连廊 · 上楼' }
  if (e.kind === 'student' && x > 2.22 && z > -3.72) return { id: 'toBridge', name: '图书馆连廊 · 上楼' }
  if (e.kind !== 'makers') return
  if (z > -5.7 && x > 2.27) return { id: 'toStreet', name: '下到图书馆北侧' }
  if (z > -6.5) return { id: 'toLibrary', name: '图书馆二楼大堂' }
  if (z < -49.1) return { id: 'toFood', name: '知味馆一楼' }
  if (z < -18.5 && z > -37) return { id: 'windLab', name: '海创空间 · 调节风机' }
  return { id: 'showLab', name: '参观海创空间' }
}
function plaque(k, x, y, z, w, h, a, name, legend, bg = '#104659') {
  const s = Math.sin(a),
    c = Math.cos(a)
  k.box(x, y, z, w + 0.068, h + 0.069, 0.071, dark, a)
  k.poster(x + s * 0.041, y, z + c * 0.041, w, h, a, (g, W, H) => {
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#f3bd60'
    g.fillRect(0, 0, W * 0.024, H)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#fff'
    g.font = 'bold ' + H * 0.432 + 'px Microsoft YaHei'
    g.fillText(name, W / 2, H * 0.361, W * 0.907)
    g.font = 'bold ' + H * 0.195 + 'px Arial'
    g.fillStyle = '#ffd79d'
    g.fillText(legend, W / 2, H * 0.751, W * 0.92)
  })
}
export function bridgeLift(k, food) {
  const x = food ? 10.1 : 5.22
  const B = k.box
  B(x, 1.572, -0.296, 2.972, 3.144, 0.211, dark)
  k.obstacle(x, -0.301, 2.978, 0.252, 0, 3.127)
  for (const s of [-1, 1]) {
    B(x + 0.601 * s, 1.28, -0.414, 1.174, 2.524, 0.035, 0x8b999d)
    B(x + 0.538 * s, 1.67, -0.442, 0.236, 1.155, 0.035, blue)
    B(x + s * 1.305, 1.285, -0.432, 0.026, 2.568, 0.043, brass)
  }
  B(x + 1.328, 1.198, -0.487, 0.163, 0.252, 0.074, blue)
  k.cylinder(x + 1.328, 1.268, -0.53, 0.041, 0.042, 0.079, brass)
  plaque(k, x, 2.861, -0.465, 2.843, 0.519, Math.PI, '海创空间 · 连廊', 'SKYWALK    /    2F')
}
export function createBridge(scene, kit) {
  const e = { ...bridgeEntry, floorWalls: [] }
  const { half: W, base: H, d: D } = e
  const root = new T.Group()
  root.name = '海创空间 / 图书馆—知味馆'
  root.position.set(e.x, H, e.z)
  scene.add(root)
  const k = makeKit(root, null, kit)
  const B = k.box,
    C = k.cylinder
  const glow = new T.MeshBasicMaterial({ color: 0xfff2c8 })
  const pane = new T.MeshPhongMaterial({
    color: 0x96dbeb,
    transparent: true,
    opacity: 0.156,
    depthWrite: false,
    shininess: 95,
  })
  function hit(x, z, w, d, h = 3.75) {
    e.floorWalls.push({ x: x + e.x, z: z + e.z, w, d, rot: 0, h: H + h })
  }
  B(0, -0.238, -D / 2, W * 2 + 0.32, 0.45, D + 0.9, 0x647c80)
  B(0, -0.047, -D / 2, W * 2, 0.095, D, kit.stone)
  B(0, 4.018, -D / 2, W * 2 + 0.42, 0.193, D + 0.88, 0x466677)
  for (const sign of [-1, 1]) {
    const x = sign * (W - 0.06)
    hit(x, -D / 2, 0.146, D)
    B(x, 1.984, -D / 2, 0.022, 3.77, D, pane)
    for (const [y, h, c] of [
      [0.205, 0.417, blue],
      [0.583, 0.045, brass],
      [1.163, 0.065, white],
      [3.674, 0.52, blue],
      [3.96, 0.062, brass],
      [-0.355, 0.124, white],
    ])
      B(x, y, -D / 2, 0.235, h, D, c)
    B(sign * 1.36, 0.005, -D / 2, 0.062, 0.008, D, brass)
    for (let i = 0; i < 29; i++) {
      const z = -0.175 - (i * (D - 0.35)) / 28
      B(x, 1.981, z, 0.162, 3.977, 0.086, dark)
      B(x - sign * 0.209, 2.04, z, 0.227, 4.082, 0.164, white)
      if (i % 2 === 0) {
        B(x + sign * 0.162, 1.958, z, 0.246, 4.172, 0.239, blue)
        if (i < 10 || i > 18) B(sign * 2.667, 0.009, z, 2.297, 0.016, 1.89, 0x9daea8)
      }
      if (sign > 0) {
        B(0, 3.821, z, 8.18, 0.185, 0.098, wood)
        if (i % 2 === 1) B(0, 3.704, z, 3.822, 0.05, 0.177, glow)
      }
    }
    for (let i = -3; i <= 3; i++) B(sign * 2.92 + i * 0.285, 3.825, -D * 0.5, 0.05, 0.186, D - 0.3, wood)
    for (let i = 0; i < 3; i++) {
      const z = -9 - i * 4
      for (const zz of [z, -D - z]) {
        B(sign * 3.325, 0.29, zz, 0.971, 0.523, 2.572, blue)
        B(sign * 3.325, 0.584, zz, 1.017, 0.084, 2.618, wood)
        for (const o of [-1, 1]) B(sign * 3.286, 0.664, zz + o * 0.633, 1.017, 0.086, 1.193, 0x589b9e)
        B(sign * 3.734, 0.883, zz, 0.171, 0.627, 2.517, 0x347778)
        hit(sign * 3.325, zz, 1.08, 2.6, 1.18)
      }
    }
    plaque(
      k,
      sign * 4.396,
      3.437,
      -27.76,
      8.64,
      1.015,
      (sign * Math.PI) / 2,
      '海 创 空 间',
      'OCEAN  MAKERSPACE   /   ZJU',
    )
  }
  for (const side of [1, -1]) {
    const facing = (side * Math.PI) / 2
    const z = side === 1 ? -D + 0.2 : -0.2
    hit(0, z, 2 * W, 0.323)
    B(0, 1.926, z, 8.4, 3.852, 0.173, blue)
    for (const s of [-1, 1]) {
      B(s * 0.75, 1.364, z + side * 0.105, 1.474, 2.728, 0.049, 0x8f9b9a)
      B(s * 0.665, 1.689, z + side * 0.139, 0.287, 1.358, 0.023, dark)
      B(s * 1.559, 1.459, z + side * 0.152, 0.051, 2.918, 0.069, glow)
    }
    plaque(
      k,
      0,
      3.174,
      z + side * 0.135,
      3.809,
      0.745,
      Math.PI / 2 - facing,
      side > 0 ? '知味馆  ·  下行' : '图书馆  ·  二楼',
      side > 0 ? 'CANTEEN   /   1F' : 'LIBRARY   /   2F',
    )
    plaque(k, 0, 3.134, -D / 2 - 10 * side, 3.76, 0.757, Math.PI / 2 + facing, '海创空间', 'OCEAN MAKERSPACE')
    plaque(
      k,
      0,
      3.134,
      -D / 2 - 9.925 * side,
      3.76,
      0.757,
      Math.PI / 2 - facing,
      side > 0 ? '知味馆  ↑' : '图书馆  ↑',
      side > 0 ? 'CANTEEN  /  NORTH' : 'LIBRARY  /  SOUTH',
    )
  }
  // Exhibition benches. A working wind farm faces a small instrument workshop.
  for (const side of [-1, 1]) {
    const x = side * 2.749
    B(x, 0.452, -27.77, 1.89, 0.894, 12.62, blue)
    B(x, 0.931, -27.77, 1.953, 0.083, 12.72, wood)
    hit(x, -27.77, 2.01, 12.75, 2.65)
    for (const z of [-23.75, -27.8, -31.82]) {
      B(x, 0.994, z, 1.755, 0.052, 3.84, side < 0 ? 0x397596 : 0xefe1c1)
      for (let j = -6; j <= 6; j++) B(x, 1.023, z + j * 0.282, 1.61, 0.009, 0.009, 0x85b5bc)
      plaque(
        k,
        x - side * 0.961,
        0.568,
        z,
        2.141,
        0.452,
        (-side * Math.PI) / 2,
        side < 0 ? '海上风电 · 缩比试验' : 'ROV · 结构实验',
        side < 0 ? 'WIND TURBINE' : 'ROBOTICS LAB',
      )
    }
  }
  const moving = []
  const steel = new T.MeshStandardMaterial({ color: 0xbfcac9, metalness: 0.55, roughness: 0.36 })
  const rubber = new T.MeshLambertMaterial({ color: 0x152631 })
  const lens = new T.MeshPhongMaterial({ color: 0x226191, shininess: 93 })
  function optic(x, y, z, r, mat) {
    k.grouped(new T.CylinderGeometry(r, r, 0.048, 24).rotateZ(Math.PI / 2).translate(x, y, z), mat)
  }
  function duct(x, z) {
    // Horizontal thrusters have a protective shroud and a four-bladed propeller.
    k.grouped(new T.TorusGeometry(0.144, 0.022, 8, 32).rotateY(Math.PI / 2).translate(x, 1.344, z), steel)
    k.grouped(new T.TorusGeometry(0.14, 0.017, 8, 32).rotateY(Math.PI / 2).translate(x + 0.07, 1.344, z), rubber)
    for (let n = 0; n < 4; n++) {
      const vane = new T.BoxGeometry(0.018, 0.044, 0.105)
        .rotateZ(0.47)
        .translate(0, 0, 0.072)
        .rotateX((n * Math.PI) / 2)
      k.grouped(vane.translate(x + 0.022, 1.344, z), rubber)
    }
    optic(x, 1.344, z, 0.036, steel)
  }
  const blades = new T.MeshLambertMaterial({ color: 0xfcf4cf })
  for (let i = 0; i < 5; i++) {
    const z = -22.98 - i * 2.376,
      x = -2.79 + (i % 2) * 0.326
    C(x, 1.303, z, 0.124, 0.179, 0.558, brass)
    C(x, 1.992, z, 0.056, 0.123, 1.797, white)
    C(x, 1.569, z, 0.16, 0.16, 0.032, dark)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      C(x + 0.147 * Math.sin(a), 1.62, z + 0.147 * Math.cos(a), 0.007, 0.007, 0.085, brass, 6)
    }
    k.grouped(new T.TorusGeometry(0.147, 0.008, 6, 24).rotateX(Math.PI / 2).translate(x, 1.663, z), steel)
    B(x - 0.13, 2.848, z, 0.024, 0.062, 0.024, dark)
    C(x - 0.13, 2.893, z, 0.017, 0.017, 0.056, 0xeb5140, 12)
    B(x, 2.742, z, 0.528, 0.167, 0.167, white)
    const rotor = new T.Group()
    rotor.position.set(x + 0.29, 2.742, z)
    root.add(rotor)
    const hub = new T.Mesh(new T.SphereGeometry(0.107, 14, 10), blades)
    rotor.add(hub)
    for (let j = 0; j < 3; j++) {
      const a = (j * Math.PI * 2) / 3
      const blade = new T.Mesh(
        new T.CylinderGeometry(0.012, 0.082, 0.956, 8).scale(0.35, 1, 1).translate(0, 0.493, 0),
        blades,
      )
      blade.rotation.x = a
      rotor.add(blade)
    }
    moving.push(rotor)
    for (const s of [-1, 1]) {
      for (const off of [-0.536, 0.536]) B(2.78 + s * 0.343, 1.348, z + off, 0.066, 0.568, 0.066, dark)
      B(2.78 + s * 0.343, 1.087, z, 0.09, 0.11, 1.237, dark)
      duct(2.305, z + s * 0.351)
      optic(2.327, 1.565, z + s * 0.176, 0.058, steel)
      optic(2.301, 1.565, z + s * 0.176, 0.042, glow)
      for (let n = 0; n < 2; n++) B(2.784, 1.807, z + s * (0.233 + n * 0.077), 0.688, 0.026, 0.021, dark)
      B(2.78 + s * 0.343, 1.647, z, 0.116, 0.092, 1.214, brass)
      B(2.78, 1.544, z + s * 0.517, 0.795, 0.138, 0.094, brass)
      C(2.794, 1.318, z + s * 0.325, 0.142, 0.142, 0.487, inkColor(i))
      C(2.794, 1.588, z + s * 0.325, 0.122, 0.146, 0.059, 0x8b9899)
    }
    B(2.784, 1.737, z, 0.682, 0.129, 0.864, i % 2 ? 0xca7441 : 0xd8ae47)
    B(2.648, 1.342, z, 0.49, 0.213, 0.221, inkColor(i))
    optic(2.405, 1.342, z, 0.096, steel)
    optic(2.377, 1.342, z, 0.078, rubber)
    optic(2.357, 1.342, z, 0.052, lens)
    const tether = new T.CatmullRomCurve3([
      new T.Vector3(2.911, 1.797, z),
      new T.Vector3(3.04, 1.945, z - 0.11),
      new T.Vector3(3.25, 1.736, z - 0.208),
      new T.Vector3(3.316, 1.125, z - 0.336),
      new T.Vector3(3.132, 1.04, z - 0.78),
    ])
    k.grouped(new T.TubeGeometry(tether, 16, 0.016, 6), rubber)
    for (let n = 0; n < 3; n++)
      k.grouped(
        new T.TorusGeometry(0.168, 0.015, 6, 26).rotateX(Math.PI / 2).translate(2.967, 1.042 + n * 0.03, z - 0.811),
        rubber,
      )
    plaque(k, 2.433, 1.74, z, 0.419, 0.1, -Math.PI / 2, '海创  0' + (i + 1), 'ROV    /    ZJU')
  }
  function inkColor(i) {
    return i % 2 ? 0x34516b : 0x347273
  }
  for (const x of [-2.96, 2.96])
    for (const z of [-6, -48]) {
      B(x, -H / 2, z, 0.672, H, 0.783, 0xb6b8b3)
      B(x, -1.11, z, 0.98, 1.376, 1.18, blue)
      kit.obstacle(e.x + x, e.z + z, 0.742, 0.846, 0, H)
    }
  const liftX = 5.226
  B(liftX, -2.46, -4.71, 2.042, 13.42, 3.038, dark)
  kit.obstacle(e.x + liftX, e.z - 4.71, 2.05, 3.05, 0, 13.4)
  for (const s of [-1, 1]) B(6.257, -7.662, -4.71 + s * 0.561, 0.041, 2.869, 1.093, 0x889da1)
  plaque(k, 6.281, -5.88, -4.71, 2.911, 0.561, Math.PI / 2, '海创空间', 'SKYWALK  /  2F')
  plaque(k, 3.86, 2.43, -4.71, 2.2, 0.582, -Math.PI / 2, '下至地面', 'GROUND')
  k.finish()
  let active = 1
  return {
    e,
    operate() {
      active = (active + 1) % 4
      return ['停机检修', '低风速 · 6 m/s', '额定功率 · 12 m/s', '大风变桨限速 · 20 m/s'][active]
    },
    update(dt, pos) {
      root.visible = Math.hypot(pos.x - e.x, pos.z - e.z + D / 2) < 360
      if (root.visible) for (const rotor of moving) rotor.rotation.x += dt * [0, 1.23, 3.14, 3.14][active]
    },
  }
}
