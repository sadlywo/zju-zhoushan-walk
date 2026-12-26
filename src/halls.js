import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
const pi = Math.PI

// Local metres relative to each entrance. The tank footprints follow the ZJU
// equipment catalogue. Galleries and service equipment are illustrative.
export const hallViews = {
  round: [
    [0, -7, 0.04],
    [15, -55, -2.52],
  ],
  coastal: [
    [-19, -12, 0.96],
    [14, -5, 0],
  ],
  acoustic: [
    [-22, -4, 1.16],
    [22, -26, -2.12],
  ],
}
export function buildHall(k, e, m) {
  const { box: B, obstacle: hit, cylinder: C, poster } = k
  const { d, half: h, kind } = e
  const round = kind === 'round',
    coast = kind === 'coastal'
  const blue = round ? 0x18618a : coast ? 0x12736e : 0x284267
  const steel = 0x435560,
    pale = 0xcfd8da,
    white = 0xf3f2e8,
    yellow = 0xea9722,
    black = 0x203239
  const wall = 0xc5c9c5
  const u = -d / 2

  const sign = round ? '船舶操纵性水池' : coast ? '近海工程 · 大型断面水槽' : '水声实验 · 消声水池'
  const sub = round
    ? 'MANOEUVRING BASIN     /     Ø 45 m'
    : coast
      ? 'WAVE FLUME     /     75 m'
      : 'ANECHOIC TANK     /     50 × 15 m'
  const beamMat = new T.MeshLambertMaterial({ color: steel })
  function diagonal(x1, y1, z1, x2, y2, z2, size, material = beamMat) {
    if (!k.grouped) return
    const delta = new T.Vector3(x2 - x1, y2 - y1, z2 - z1)
    const geo = new T.BoxGeometry(size, delta.length(), size)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()))
    geo.translate((x2 + x1) / 2, (y2 + y1) / 2, (z2 + z1) / 2)
    k.grouped(geo, material, false)
  }
  function label(x, y, z, w, H, name, meta, rot = 0) {
    B(x, y, z, w + 0.16, H + 0.15, 0.1, steel, rot)
    poster(x + Math.sin(rot) * 0.06, y, z + Math.cos(rot) * 0.06, w, H, rot, (g, W, L) => {
      g.fillStyle = '#123a52'
      g.fillRect(0, 0, W, L)
      g.fillStyle = '#f4b948'
      g.fillRect(0, 0, W * 0.018, L)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = 'white'
      g.font = 'bold ' + Math.min(L * 0.442, (W * 0.9) / name.length) + 'px Microsoft YaHei'
      g.fillText(name, W / 2, L * 0.37)
      g.font = 'bold ' + Math.min(L * 0.188, (W * 1.46) / meta.length) + 'px Arial'
      g.fillStyle = '#a0dbe0'
      g.fillText(meta, W / 2, L * 0.777)
    })
  }
  // Short entrance lintel, clear-span roof, clerestories and service galleries.
  B(0, -0.054, u, 2 * h + 0.15, 0.108, d, m.tile)
  B(0, 11.91, u, 2 * h + 0.2, 0.44, d, pale)
  B(0, 7.75, -0.56, 2 * h, 7.8, 0.11, wall)
  B(0, 5.82, -d + 0.566, 2 * h, 11.64, 0.11, wall)
  for (const s of [-1, 1]) {
    B(s * h, 5.82, u, 0.13, 11.64, d - 1, wall)
    B((s * (h + 10.6)) / 2, 1.945, -0.56, h - 10.6, 3.89, 0.11, wall)
    for (const [y, H] of [
      [1.08, 2.16],
      [6.62, 0.42],
      [9.88, 0.21],
    ]) {
      B(s * (h - 0.08), y, u, 0.16, H, d - 1, blue)
      if (y > 4) B(0, y, s < 0 ? -d + 0.666 : -0.694, 2 * h, H, 0.13, blue)
    }
    for (let j = 1; j < Math.floor(d / 5); j++) {
      const z = (-d * j) / Math.floor(d / 5)
      B(s * (h - 0.173), 8.31, z, 0.12, 2.55, 4.4, steel)
      for (let i = -2; i <= 2; i++) B(s * (h - 0.25), 8.34, z + i * 0.855, 0.054, 2.31, 0.77, m.skyPanel)
      B(s * (h - 0.293), 8.22, z, 0.055, 0.067, 4.4, steel)
    }
  }
  const trusses = Math.round(d / 6)
  for (let i = 0; i <= trusses; i++) {
    const z = -1 - (i * (d - 2)) / trusses
    for (const s of [-1, 1]) {
      B(s * (h - 0.26), 5.62, z, 0.53, 11.25, 0.44, pale)
      B(s * (h - 0.26), 1.16, z, 0.59, 2.32, 0.53, blue)
      hit(s * (h - 0.26), z, 0.55, 0.49, 0, 11)
      B(s * (h - 0.54), 6.37, z, 0.9, 0.44, 0.34, steel)
      if (i === 0) B(s * (h - 0.82), 6.82, u, 0.296, 0.47, d - 1, yellow)
    }
    for (const y of [10.02, 11.48]) B(0, y, z, 2 * h, 0.184, 0.23, steel)
    const count = Math.ceil(h / 1.37)
    for (let j = 0; j < count; j++) {
      const x = -h + (j * 2 * h) / count
      diagonal(x, j % 2 ? 11.48 : 10.02, z, x + (2 * h) / count, j % 2 ? 10.02 : 11.48, z, 0.116)
    }
    for (let j = -3; j <= 3; j++) {
      const x = (j * (h - 3.3)) / 3
      B(x, 9.8, z, 2.83, 0.24, 0.8, steel)
      B(x, 9.65, z, 2.68, 0.09, 0.742, m.lit)
    }
  }
  for (let i = -8; i <= 8; i++) B((i * h) / 9, 11.55, u, 0.11, 0.22, d - 1, steel)
  label(0, 5.1, -d + 0.879, 17, 2.48, sign, sub)
  label(0, 5.38, -0.815, 9.7, 1.56, e.name + '   /   出口', 'EXIT', pi)
  for (const side of [-1, 1]) label(side * (h - 0.41), 4.6, u, 9.6, 1.45, sign, sub, (-side * pi) / 2)
  function consoleDesk(x, z, rot = 0) {
    function piece(dx, y, dz, w, H, D, c) {
      B(
        x + Math.cos(rot) * dx + Math.sin(rot) * dz,
        y,
        z - Math.sin(rot) * dx + Math.cos(rot) * dz,
        w,
        H,
        D,
        c,
        rot,
      )
    }
    piece(0, 0.52, 0, 2.62, 1.04, 0.79, blue)
    hit(x, z, 2.67, 0.86, rot, 1.67)
    piece(0, 1.04, 0, 2.72, 0.107, 0.84, pale)
    for (let s of [-1, 1]) {
      piece(s * 0.63, 1.28, 0, 0.08, 0.39, 0.065, steel)
      piece(s * 0.63, 1.524, 0, 1.05, 0.629, 0.09, black)
      piece(s * 0.63, 1.524, 0.049, 0.96, 0.547, 0.017, 0x123d5d)
      for (let i = -11; i <= 11; i++)
        piece(s * 0.63 + i * 0.039, 1.49 + 0.178 * Math.sin(i * 0.61 + s), 0.062, 0.025, 0.038, 0.008, m.lit)
      piece(s * 0.63, 1.11, 0.249, 0.69, 0.043, 0.185, black)
    }
  }
  const tankZ = u
  function rail(x, z, length, rot) {
    const steps = Math.ceil(length / 1.95)
    for (const y of [0.69, 1.054]) B(x, y, z, length, 0.052, 0.045, y > 0.8 ? yellow : steel, rot)
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps - 0.5) * length
      B(x + t * Math.cos(rot), 0.524, z - t * Math.sin(rot), 0.059, 1.05, 0.059, steel)
    }
  }
  if (round) {
    C(0, 0.18, u, 22.94, 22.94, 0.36, 0x447785, 128)
    for (let j = 0; j < 112; j++) {
      const a = (2 * pi * j) / 112
      function ring(r, y, H, D, c) {
        B(Math.sin(a) * r, y, u + Math.cos(a) * r, r * 0.05623, H, D, c, a)
      }
      ring(22.73, 0.24, 0.48, 0.46, 0x9bacae)
      ring(23.13, 0.04, 0.08, 0.28, steel)
      ring(23.54, 0.03, 0.036, 0.116, yellow)
      ring(22.9, 1.011, 0.062, 0.05, yellow)
      ring(22.9, 0.701, 0.043, 0.041, pale)
      B(Math.sin(a) * 22.9, 0.693, u + Math.cos(a) * 22.9, 0.052, 0.66, 0.052, steel)
      hit(Math.sin(a) * 22.94, u + Math.cos(a) * 22.94, 1.31, 0.21, a, 1.05)
      if (j % 7 === 0) {
        const r = 23.32
        B(r * Math.sin(a), 0.14, u + r * Math.cos(a), 0.42, 0.28, 0.41, blue, a)
      }
    }
    for (const s of [-1, 1]) {
      consoleDesk(6 * s, -4.4, pi)
      consoleDesk(6 * s, -d + 4.4)
      for (let i = 0; i < 8; i++) {
        const z = -9 - i * 6.46
        B(s * (h - 1.01), 1.15, z, 1.5, 2.3, 2.19, 0x637884)
        for (let j = 0; j < 5; j++) B(s * (h - 1.79), 0.5 + j * 0.19, z, 0.06, 0.064, 1.88, black)
        hit(s * (h - 1.01), z, 1.57, 2.19, 0, 2.3)
      }
    }
    C(0, 1.34, u, 1.065, 1.23, 2.68, pale, 48)
    C(0, 2.77, u, 1.55, 1.55, 0.24, blue, 48)
    C(0, 3.615, u, 0.185, 0.2, 1.7, yellow)
    // Crane supported by the two longitudinal rails.
    B(0, 7.39, -d + 6, 2 * h - 1.44, 0.66, 1.08, yellow)
    B(-8, 6.91, -d + 6, 1.85, 0.56, 1.24, steel)
    C(-8, 5.6, -d + 6, 0.052, 0.052, 2.57, black)
    B(-8, 4.24, -d + 6, 0.55, 0.55, 0.27, yellow)
  } else if (!coast) {
    B(0, 0.159, tankZ, 50, 0.317, 15, 0x184969)
    hit(0, tankZ, 51, 16, 0, 1)
    for (const s of [-1, 1]) {
      B(0, 0.268, tankZ + s * 7.736, 51, 0.536, 0.48, pale)
      B(25.246 * s, 0.268, tankZ, 0.489, 0.536, 15, pale)
      B(0, 0.036, tankZ + s * 8.386, 52, 0.07, 0.14, yellow)
      rail(0, tankZ + s * 7.9, 50.6, 0)
      rail(25.32 * s, tankZ, 15.81, pi / 2)
      B(0, 0.559, tankZ + s * 7.614, 50, 0.09, 0.132, steel)
      for (let j = 0; j < 82; j++) {
        const x = -24.75 + j * 0.61
        B(x, 0.488, tankZ + s * 7.42, 0.26, 0.26, 0.21, black, pi / 4)
      }
    }
    for (const [x, z] of [
      [-13, -1.3],
      [8, 2.4],
    ]) {
      B(x, 2.56, tankZ, 1.85, 0.36, 16.8, blue)
      for (let s of [-1, 1]) {
        B(x, 1.41, tankZ + s * 7.738, 1.73, 2.16, 0.59, blue)
        B(x + s * 0.84, 3.6, tankZ, 0.052, 0.065, 16.64, yellow)
        for (let i = -7; i <= 7; i += 2) B(x + s * 0.84, 3.15, tankZ + i, 0.05, 0.94, 0.048, steel)
      }
      B(x, 2.18, tankZ + z, 1.13, 0.52, 1.4, yellow)
      for (let i = -2; i <= 2; i++) {
        C(x, 0.963, tankZ + z + i * 0.273, 0.021, 0.021, 2.12, black)
        C(x, 0.532, tankZ + z + i * 0.273, 0.066, 0.063, 0.18, yellow)
      }
    }
    for (const s of [-1, 1]) {
      consoleDesk(s * 29, u + 4, s > 0 ? -pi / 2 : pi / 2)
      label(s * 35, 3, u - 4, 5.84, 0.95, '吸声锥阵列', 'ABSORBER ARRAY')
      for (let i = -4; i <= 4; i++)
        for (let n = -2; n <= 2; n++)
          C(s * 35 + i * 0.485, 1.2, u - 4 + n * 0.48, 0.022, 0.213, 1.6, black, 10)
      hit(s * 35, u - 4, 4.5, 2.4, 0, 2.1)
    }
  } else {
    // Parallel glass flumes and one circular channel.
    for (const [x, z, len, w, H] of [
      [0, -18, 75, 1.8, 2],
      [-16, -8, 25, 0.6, 0.5],
    ]) {
      B(x, 0.45, z, len, 0.9, w + 0.12, blue)
      hit(x, z, len + 0.28, w + 0.35, 0, 0.9 + H)
      for (let s of [-1, 1]) {
        B(x, 0.9 + H / 2, z + (s * w) / 2, len, H, 0.043, m.window)
        B(x, 0.94 + H, z + (s * w) / 2, len, 0.093, 0.125, steel)
        for (let j = -len / 2; j <= len / 2; j += 2.5) {
          B(x + j, 0.47 + H / 2, z + (s * w) / 2, 0.119, 0.94 + H, 0.142, pale)
          B(x + j, 0.18, z + (s * w) / 2, 0.48, 0.36, 0.41, steel)
        }
      }
      B(x, 0.9 + H * 0.299, z, len, H * 0.593, w - 0.1, m.aqua)
      B(x - len / 2, 1 + H / 2, z, 0.62, H + 0.36, w + 0.24, yellow)
      for (const p of [-0.32, -0.09, 0.19, 0.36]) {
        B(x + p * len, 1.28 + H, z, 0.145, 0.81, 0.15, blue)
        B(x + p * len, 1.64 + H, z, 0.278, 0.24, 0.29, black)
      }
    }
    for (const x of [15, 23]) {
      const z = -8.7
      C(x, 0.49, z, 1.85, 1.86, 0.986, steel, 72)
      C(x, 1.14, z, 1.8, 1.8, 0.47, 0x3fa7b2, 72)
      C(x, 1.19, z, 1.49, 1.49, 0.61, pale, 72)
      C(x, 1.66, z, 0.28, 0.39, 0.67, blue)
      for (let j = 0; j < 24; j++) {
        const a = (j * pi) / 12
        B(x + 1.821 * Math.sin(a), 1.22, z + 1.821 * Math.cos(a), 0.11, 0.65, 0.093, blue, a)
      }
      B(x, 1.85, z, 3.9, 0.16, 0.17, yellow)
      hit(x, z, 3.9, 3.88, 0, 1.92)
    }
    label(19, 3.44, -12.2, 8, 1.12, '环形水槽', 'ANNULAR FLUME   /   Ø 3.6 m')
    for (const x of [16, 22]) {
      B(x, 1.46, -12.26, 0.129, 2.97, 0.129, steel)
      hit(x, -12.26, 0.16, 0.16, 0, 3)
    }
    for (const x of [-25, 6, 29]) consoleDesk(x, -14)
  }
  return (group) => animateHall(group, e)
}

function animateHall(group, e) {
  const round = e.kind === 'round',
    coast = e.kind === 'coastal'
  if (coast) return null
  const z = -e.d / 2
  const geo = round ? new T.CircleGeometry(22.51, 128) : new T.PlaneGeometry(50, 15)
  const water = new Reflector(geo, { textureWidth: 768, textureHeight: 512, multisample: 0, clipBias: 0.001 })
  water.position.set(0, 0.38, z)
  water.rotation.x = -Math.PI / 2
  const mat = water.material
  mat.uniforms.clock = { value: 0 }
  mat.fragmentShader =
    'uniform float clock;\n' +
    mat.fragmentShader
      .replace(
        'vec4 base = texture2DProj( tDiffuse, vUv );',
        `vec2 q=vUv.xy/vUv.w;
     float ripples=sin(385.*q.y+3.*sin(87.*q.x+clock*.72)+clock*1.2)*sin(q.y*213.+q.x*59.-clock);
     vec4 base=texture2D(tDiffuse,q+vec2(.0015,.004)*ripples);`,
      )
      .replace(
        'blendOverlay( base.rgb, color )',
        'base.rgb*vec3(.36,.53,.55)+vec3(.011,.13,.18)+ripples*.016',
      )
  group.add(water)
  const bridge = new T.Group()
  if (round) {
    group.add(bridge)
    bridge.position.set(0, 0, z)
    bridge.rotation.y = 0.34
    const parts = []
    const segment = (a, b, w, h = w, c = 0xe09628) => {
      const start = new T.Vector3(...a),
        end = new T.Vector3(...b)
      const geo = new T.BoxGeometry(w, h, start.distanceTo(end)).toNonIndexed()
      const mid = start.clone().lerp(end, 0.5)
      geo.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), end.sub(start).normalize()),
      )
      geo.translate(mid.x, mid.y, mid.z)
      const color = new T.Color(c),
        colors = []
      for (let i = 0; i < geo.attributes.position.count; i++) colors.push(color.r, color.g, color.b)
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      parts.push(geo)
    }
    segment([0, 2.93, 0], [23.26, 2.93, 0], 1.66, 0.148, 0x485763)
    for (const s of [-1, 1]) {
      for (let y of [2.9, 4.41]) segment([0, y, s * 0.83], [23.18, y, s * 0.83], 0.12, 0.136)
      for (let i = 0; i < 16; i++)
        segment(
          [i * 1.44, i % 2 ? 4.41 : 2.9, s * 0.83],
          [(i + 1) * 1.44, i % 2 ? 2.9 : 4.41, s * 0.83],
          0.117,
        )
      segment([22.88, 0.53, s * 0.62], [22.88, 3.02, s * 0.62], 0.336, 0.317, 0x156590)
    }
    segment([12, 2.6, 0], [14, 2.6, 0], 1.57, 0.66, 0x166883)
    segment([13, 2.54, 0], [13, 0.64, 0], 0.18, 0.18, 0xb4bfbe)
    segment([11.56, 0.53, 0], [14.57, 0.53, 0], 0.69, 0.318, 0xf0e9dd)
    segment([12.4, 0.82, 0], [13.34, 0.82, 0], 0.48, 0.272, 0xc44524)
    const truss = new T.Mesh(mergeGeometries(parts), new T.MeshLambertMaterial({ vertexColors: true }))
    truss.castShadow = true
    bridge.add(truss)
  }
  return (dt, active) => {
    water.visible = active
    if (!active) return
    mat.uniforms.clock.value += dt
    bridge.rotation.y = (bridge.rotation.y + dt * 0.06) % (Math.PI * 2)
  }
}
