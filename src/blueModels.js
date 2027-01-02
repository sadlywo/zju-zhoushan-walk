import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random } from './kit.js'

const { sin, cos, PI } = Math
const turn = PI * 2
const amber = 0xf9ac21,
  black = 0x132333,
  ink = 0x102229,
  metal = 0xb7cbd0,
  foam = 0xe8f5ec,
  orange = 0xff692a
const V = (...p) => new T.Vector3(...p)
const form = {
  sphere: new T.SphereGeometry(1, 16, 10),
  detail: new T.SphereGeometry(1, 8, 5),
  box: new T.BoxGeometry(),
  tube: new T.CylinderGeometry(1, 1, 1, 14),
  cone: new T.CylinderGeometry(0.1, 1, 1, 7),
}
const up = V(0, 1, 0)

// Merge all rigid details of each moving part. No repeated material or
// per-segment draw calls on articulated arms, specimen stand or the reefs.
export function parts(group, material) {
  const geometries = []
  function piece(color, g, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, a = 0, b = 0, c = 0, q) {
    const geo = g.index ? g.toNonIndexed() : g.clone()
    geo.deleteAttribute('uv')
    if (!geo.attributes.normal) geo.computeVertexNormals()
    geo.scale(w, h, d)
    if (q) geo.applyQuaternion(q)
    else if (a || b || c) geo.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(a, b, c, 'YXZ')))
    geo.translate(x, y, z)
    const n = geo.attributes.position.count
    const rgb = new T.Color(color),
      buf = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) rgb.toArray(buf, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(buf, 3))
    geometries.push(geo)
  }
  function rod(color, r, a, b, point = false) {
    const direction = V(...b).sub(V(...a))
    const d = direction.length()
    if (!d) return
    const mid = V(...a).lerp(V(...b), 0.5)
    const q = new T.Quaternion().setFromUnitVectors(up, direction.normalize())
    piece(color, point ? form.cone : form.tube, mid.x, mid.y, mid.z, r, d, r, 0, 0, 0, q)
  }
  function tube(color, r, path, n = 15, sides = 6) {
    piece(color, new T.TubeGeometry(new T.CatmullRomCurve3(path.map((p) => V(...p))), n, r, sides))
  }
  const box = (color, ...p) => piece(color, form.box, ...p)
  const oval = (color, ...p) => piece(color, form.sphere, ...p)
  const small = (color, x, y, z, r, h = r, d = r, ...e) => piece(color, form.detail, x, y, z, r, h, d, ...e)
  const ring = (color, x, y, z, r, w, ...e) => piece(color, new T.TorusGeometry(r, w, 6, 28), x, y, z, 1, 1, 1, ...e)
  function finish() {
    if (!geometries.length) return
    const mesh = new T.Mesh(mergeGeometries(geometries), material)
    group.add(mesh)
    geometries.length = 0
    return mesh
  }
  return { box, oval, rod, small, piece, tube, ring, finish }
}

function shell(k) {
  // Model both fluted halves of the scallop with concentric growth bands.
  for (const s of [-1, 1]) {
    const vertices = [],
      triangles = []
    const m = 112,
      n = 18
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= m; i++) {
        const theta = (i / m - 0.5) * 2.31,
          t = 0.045 + (0.955 * j) / n
        const r = (1.51 - 0.17 * theta * theta) * t
        const h = 0.23 + s * (0.18 * sin(t * PI) + 0.036 * cos(theta * 47) * Math.sqrt(t) + 0.041) * cos(theta * 0.92)
        vertices.push(r * sin(theta), h, r * cos(theta) - 0.68)
        const a = vertices.length / 3 - 1
        if (i && j) triangles.push(a - m - 2, a - 1, a, a - m - 2, a, a - m - 1)
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setIndex(triangles)
    g.computeVertexNormals()
    k.piece(s > 0 ? 0xea9d68 : 0xffdbc3, g)
  }
  for (let i = -7; i <= 7; i++) {
    const a = (i * turn) / 47
    const path = []
    for (let j = 1; j <= 8; j++) {
      const t = j / 8,
        r = (1.51 - 0.17 * a * a) * t
      path.push([
        r * sin(a),
        0.233 + (0.18 * sin(PI * t) + 0.036 * Math.sqrt(t) + 0.041) * cos(a * 0.92),
        r * cos(a) - 0.68,
      ])
    }
    k.tube(i % 3 ? 0xf3c590 : 0xad5c45, 0.016, path, 9)
  }
  k.oval(0xb26b5a, 0, 0.24, -0.606, 0.36, 0.079, 0.094)
}

export function specimen(id, material) {
  const root = new T.Group()
  const k = parts(root, material)
  const { box, rod, small, oval, tube, ring } = k
  const side = [-1, 1]
  const rng = random(529)
  if (id === 'scallop') shell(k)
  if (id === 'star') {
    oval(0xd96328, 0, 0.19, 0, 0.39, 0.142, 0.39)
    for (let j = 0; j < 5; j++) {
      const a = (j * turn) / 5
      oval(0xee7934, 0.45 * sin(a), 0.157, 0.45 * cos(a), 0.199, 0.132, 0.553, 0.132, a)
      for (let b = 0; b < 9; b++) {
        const r = 0.22 + b * 0.087
        for (const s of [-1, 0, 1]) {
          const theta = a + s * (0.23 - (0.172 * b) / 9)
          small(
            s ? 0xf69b45 : 0xffddac,
            r * sin(theta),
            0.305 - 0.12 * r * r - 0.027 * Math.abs(s),
            r * cos(theta),
            0.034 - b * 0.0014,
          )
        }
      }
    }
  }
  if (id === 'whelk') {
    for (let i = 0; i < 102; i++) {
      const t = i / 102,
        a = t * turn * 3.84,
        r = 0.037 + 0.39 * t
      small(
        i % 8 < 3 ? 0x8f583a : 0xe9bd7b,
        -0.94 + 1.31 * t,
        0.602 + r * 0.88 * sin(a),
        r * cos(a),
        0.043 + t * 0.315,
        0.052 + t * 0.246,
        0.055 + t * 0.29,
      )
    }
    oval(0xffd6a9, 0.358, 0.51, 0.357, 0.443, 0.475, 0.283)
    oval(0x733733, 0.384, 0.489, 0.506, 0.333, 0.354, 0.154)
    for (let i = 0; i < 6; i++) small(0xf1c093, 0.161 + i * 0.05, 0.307, 0.585, 0.021, 0.062, 0.04)
    rod(0xd99761, 0.112, [0.61, 0.19, 0.278], [0.957, 0.092, 0.153], true)
  }
  if (id === 'crab') {
    oval(0xc8522b, 0, 0.315, 0, 0.52, 0.247, 0.357)
    oval(0xee8d38, 0, 0.212, 0.061, 0.438, 0.177, 0.346)
    for (let j = 0; j < 15; j++) small(0xfbc667, 0.39 * sin(j * 2.39), 0.47, 0.199 * cos(j * 2.39), 0.031)
    for (const s of side) {
      rod(0xb34a2d, 0.046, [s * 0.133, 0.41, 0.239], [s * 0.194, 0.76, 0.246])
      small(0x182531, 0.194 * s, 0.78, 0.244, 0.075, 0.107, 0.069)
      small(0xe2ebf1, 0.185 * s, 0.822, 0.302, 0.025)
      for (let j = 0; j < 4; j++) {
        const p = [(0.74 + 0.062 * sin(j)) * s, 0.48 - j * 0.023, 0.172 - 0.193 * j]
        const q = [(0.99 - 0.061 * j) * s, 0.19, 0.242 - 0.309 * j]
        rod(0x9d3a20, 0.055, [0.327 * s, 0.265, 0.154 - j * 0.103], p)
        rod(0xf37529, 0.047, p, q)
        rod(0xe8bc88, 0.034, q, [q[0] + 0.056 * s, 0.012, q[2]], true)
      }
      const arm = new T.Group()
      root.add(arm)
      arm.name = 'pincer'
      arm.position.set(s * 0.338, 0.29, 0.146)
      const m = parts(arm, material)
      m.rod(0xa33925, 0.084, [0, 0, 0], [0.34 * s, 0.082, 0.31])
      m.oval(0xe68c41, 0.32 * s, 0.24, 0.45, 0.173, 0.208, 0.223)
      m.tube(0xffedb9, 0.069, [
        [0.24 * s, 0.31, 0.48],
        [0.05 * s, 0.436, 0.665],
        [-0.179 * s, 0.293, 0.747],
      ])
      m.tube(0xf2c279, 0.054, [
        [0.212 * s, 0.219, 0.514],
        [0.023 * s, 0.16, 0.686],
        [-0.159 * s, 0.243, 0.773],
      ])
      m.finish()
      if (s < 0) arm.scale.setScalar(0.58)
    }
  }
  if (id === 'urchin') {
    oval(0x4f3764, 0, 0.51, 0, 0.544, 0.441, 0.544)
    for (let i = 0; i < 220; i++) {
      const y = (i / 219) * 1.49 - 0.49,
        a = i * 2.4,
        r = Math.sqrt(1 - y * y)
      const p = (t) => [r * t * cos(a), 0.48 + t * y * 0.84, r * t * sin(a)]
      rod(i % 4 ? 0x402951 : 0xc39999, 0.031, p(0.456), p(0.69 + rng() * 0.33), true)
    }
  }
  if (id === 'anemone') {
    oval(0xc35c37, 0, 0.38, 0, 0.48, 0.477, 0.49)
    oval(0xff9752, 0, 0.67, 0, 0.609, 0.177, 0.614)
    oval(0x963530, 0, 0.816, 0, 0.142, 0.05, 0.121)
    for (let i = 0; i < 68; i++) {
      const a = i * 2.4,
        r = 0.1 + 0.45 * rng()
      const v = (u, y, b) => [u * sin(a + b), y, u * cos(a + b)]
      const tip = v(r * 1.61, 1.028 + rng() * 0.53, -0.24)
      tube(i % 2 ? 0xe6aa67 : 0xf27958, 0.034, [v(r, 0.74, 0), v(r * 1.46, 1.081, 0.12), tip], 7)
      small(0xeef09a, ...tip, 0.055)
    }
  }
  if (id === 'octopus') {
    oval(0xa04b3f, 0, 0.524, -0.04, 0.48, 0.491, 0.372)
    oval(0x954938, 0, 0.318, 0.13, 0.402, 0.273, 0.34)
    for (const s of side) {
      oval(0xedaf5a, 0.298 * s, 0.479, 0.33, 0.097, 0.109, 0.046)
      small(ink, 0.298 * s, 0.488, 0.372, 0.063, 0.021, 0.014)
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * turn) / 8
      const p = (r, b, y) => [r * sin(a + b), y, r * cos(a + b)]
      const path = [
        p(0.228, 0, 0.275),
        p(0.553, 0.12, 0.173),
        p(0.73, -0.07, 0.096),
        p(0.874, 0.083, 0.113),
        p(0.94, 0.245, 0.09),
        p(0.797, 0.33, 0.062),
      ]
      for (let n = 1; n < path.length; n++) {
        const r = 0.127 - 0.015 * n
        rod(n % 2 ? 0xa64f39 : 0xbc6742, r, path[n - 1], path[n])
        small(0xbc6742, ...path[n], r)
        for (const s of side) small(0xf2b479, path[n][0] + s * 0.05, path[n][1] - 0.012, path[n][2] + r * 0.89, 0.026)
      }
    }
  }
  if (id === 'cucumber') {
    oval(0x636040, 0, 0.284, 0, 0.96, 0.279, 0.345)
    for (let i = 0; i < 70; i++) {
      const x = -0.811 + (i % 14) * 0.125,
        a = 0.34 + Math.floor(i / 14) * 0.614
      const r = Math.sqrt(1 - x * x)
      const p = (h) => [x, 0.28 + h * r * sin(a), h * r * cos(a)]
      rod(i % 3 ? 0x7d7b4e : 0xd4a761, 0.055, p(0.238), p(rng() * 0.17 + 0.375), true)
    }
  }
  if (['bottle', 'core', 'logger'].includes(id)) {
    for (const s of side) {
      box(ink, s * 0.39, 0.076, 0, 0.11, 0.152, 0.89)
      rod(metal, 0.036, [s * 0.39, 0.07, 0], [s * 0.39, 1.44, 0])
      box(amber, 0, 0.745 + s * 0.615, 0, 0.814, 0.087, 0.143)
    }
    rod(ink, 0.037, [-0.22, 1.433, 0], [0.22, 1.433, 0])
    ring(foam, 0, 1.496, 0, 0.118, 0.024)
    if (id === 'bottle') {
      for (const s of side) {
        const x = s * 0.169
        rod(0x3f728a, 0.114, [x, 0.186, 0.12], [x, 1.315, 0.12])
        for (const y of [0.208, 0.292, 1.123, 1.262]) rod(foam, 0.125, [x, y, 0.12], [x, y + 0.037, 0.12])
        tube(orange, 0.013, [
          [x, 0.183, 0.12],
          [x * 1.82, 0.813, 0.128],
          [x, 1.331, 0.12],
        ])
      }
    } else if (id === 'core') {
      for (let i = 0; i < 10; i++) {
        const y = 0.147 + i * 0.109
        rod([0x604838, 0x925332, 0xda9459, 0x706051, 0xe7b47d][Math.floor(i / 2)], 0.206, [0, y, 0], [0, y + 0.112, 0])
        box(foam, 0.109, y, 0.179, i % 2 ? 0.069 : 0.121, 0.018, 0.022)
      }
      for (const y of [0.184, 1.223]) rod(metal, 0.235, [0, y, 0], [0, y + 0.073, 0])
    } else {
      box(0x0c6d81, 0, 0.667, 0.059, 0.597, 0.746, 0.418)
      box(ink, 0, 0.841, 0.272, 0.414, 0.219, 0.06)
      for (let i = 0; i < 3; i++) small([0x56ffab, 0xd9f3c6, orange][i], -0.13 + i * 0.131, 0.857, 0.31, 0.042)
      for (const x of [-0.19, 0.19]) rod(metal, 0.043, [x, 1.04, 0.094], [x, 1.333, 0.094])
      for (let i = 0; i < 3; i++) box(black, 0, 0.426 + i * 0.063, 0.274, 0.397, 0.038, 0.022)
    }
  }
  if (id === 'net') {
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.176
      tube(
        i % 2 ? 0x4cb5a9 : 0x3d9088,
        0.027,
        [
          [x, 0.135, -0.64],
          [x * 0.62, 0.345, 0.037],
          [x + 0.085, 0.114, 0.65],
        ],
        5,
      )
      tube(
        0x598f87,
        0.019,
        [
          [-0.595, 0.174, x],
          [0.076, 0.415 - x * x * 0.53, x],
          [0.654, 0.135, x],
        ],
        5,
      )
    }
    for (let i = 0; i < 5; i++) small(i % 2 ? foam : orange, -0.704 + i * 0.336, 0.165, 0.664, 0.143, 0.139, 0.122)
    for (let i = 0; i < 6; i++) ring(0xf4af47, -0.476, 0.125 + i * 0.042, -0.344, 0.28, 0.026, PI / 2)
  }
  k.finish()
  root.name = id
  return root
}
