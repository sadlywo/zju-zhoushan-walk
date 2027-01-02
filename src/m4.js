import { makeWorkshop } from './motorClub.js'
import { grade } from './garage.js'
import { gearFor, tune } from './drivetrain.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { canvasMap } from './kit.js'

// G82 Competition, metres. Local +Z is forward, +X is the left side of the car.
export const m4Dimensions = { w: 1.887, d: 4.801, h: 1.397, axle: 1.4285, wheel: 0.346 }
const { PI, sin, cos, abs, sqrt, max, min, exp } = Math
const { lerp, smoothstep } = T.MathUtils
const V = (a) => new T.Vector3(...a)
const pair = [-1, 1]
const black = 0x10161d,
  graphite = 0x303744,
  silver = 0xbfcad4,
  rubber = 0x18191d
const red = 0xdc172a,
  ivory = 0xd0b48d,
  blue = 0x119dee
const axis = new T.Vector3(0, 1, 0)

// Merge the small pieces by finish, retaining smooth normals on the panels.
// Wheels, brake lamps and the steering wheel have their own transform groups.
export { tools as carTools }
function tools() {
  const parts = new Map()
  function add(m, geometry, color) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.deleteAttribute('uv')
    const a = new Float32Array(g.attributes.position.count * 3)
    const tint = new T.Color(color)
    for (let i = 0; i < a.length; i += 3) tint.toArray(a, i)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    if (!parts.has(m)) parts.set(m, [])
    parts.get(m).push(g)
  }
  function flush(group) {
    for (const [material, gs] of parts) {
      const mesh = new T.Mesh(mergeGeometries(gs), material)
      mesh.castShadow = mesh.receiveShadow = !material.transparent && !material.isMeshBasicMaterial
      group.add(mesh)
    }
    parts.clear()
  }
  function panel(m, color, cols, rows, sample) {
    const p = [],
      idx = []
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        p.push(...sample(i / cols, j / rows))
        if (i && j) {
          const d = j * (cols + 1) + i,
            a = d - cols - 2
          idx.push(a, a + 1, d, d, d - 1, a)
        }
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    add(m, g, color)
  }
  function box(m, color, x, y, z, w, h, d, bevel = 0, rx = 0, ry = 0, rz = 0) {
    const g = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w, h, d)
    add(m, g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), color)
  }
  function rod(m, color, a, b, r, segments = 10) {
    const p = V(a),
      q = V(b),
      dir = q.clone().sub(p)
    const g = new T.CylinderGeometry(r, r, dir.length(), segments)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis, dir.normalize()))
    add(m, g.translate(...p.lerp(q, 0.5).toArray()), color)
  }
  function line(m, color, r, pts, closed = false) {
    const curve = new T.CatmullRomCurve3(pts.map(V), closed)
    add(m, new T.TubeGeometry(curve, max(10, pts.length * 2), r, 6, closed), color)
  }
  function patch(m, color, points, fn) {
    const xy = points.map(([a, b]) => new T.Vector2(a, b))
    // Project the fine triangles onto the curved bumper instead of letting
    // a single planar polygon disappear behind it near the headlights.
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(xy, [])) {
      panel(m, color, 7, 6, (u, v) => {
        const p = xy[a].clone().lerp(xy[b], u).lerp(xy[c], v)
        return fn(p.x, p.y)
      })
    }
  }
  return { flush, box, line, rod, panel, patch, add }
}

// Hermite interpolation keeps the shoulder and roof lines smooth at each station.
function spline(rows, z) {
  const i = max(
    1,
    rows.findIndex((r) => r[0] >= z),
  )
  const b = rows[i - 1],
    c = rows[i],
    a = rows[i - 2] || b,
    d = rows[i + 1] || c
  const w = c[0] - b[0],
    t = (z - b[0]) / w
  return b.slice(1).map((v, j) => {
    const k = j + 1
    const u = ((c[k] - a[k]) * w) / (c[0] - a[0]),
      r = ((d[k] - b[k]) * w) / (d[0] - b[0])
    return lerp(v, c[k], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * u - t * r)
  })
}

// Axial distance, half-width, shoulder height, bonnet/trunk centre height.
const sections = [
  [-2.4, 0.898, 0.774, 0.901],
  [-2.13, 0.924, 0.851, 0.931],
  [-1.48, 0.945, 0.897, 0.961],
  [-0.91, 0.91, 0.881, 0.948],
  [-0.21, 0.887, 0.848, 0.917],
  [0.87, 0.904, 0.817, 0.888],
  [1.38, 0.939, 0.803, 0.848],
  [1.72, 0.931, 0.777, 0.812],
  [2.16, 0.918, 0.727, 0.756],
  [2.4, 0.888, 0.688, 0.708],
]
const roof = [
  [-1.83, 0.761, 0.952],
  [-1.47, 0.712, 1.08],
  [-0.83, 0.617, 1.31],
  [-0.47, 0.607, 1.38],
  [-0.13, 0.612, 1.391],
  [0.195, 0.63, 1.337],
  [0.61, 0.699, 1.105],
  [0.89, 0.766, 0.89],
]
const fender = (z) => abs(abs(z) - m4Dimensions.axle)
function endZ(x, y, z) {
  const side = abs(x) / 0.94
  return z - Math.sign(z) * smoothstep(abs(z), 1.84, 2.4) * (0.256 * side ** 3.4 + 0.042 * (y - 0.5) ** 2)
}
function sideX(z, t) {
  const [w] = spline(sections, z)
  return (
    w -
    0.053 * (1 - t) ** 2 -
    0.032 * exp(-(((t - 0.46) / 0.26) ** 2)) +
    0.009 * exp(-(((t - 0.85) / 0.08) ** 2))
  )
}
function deck(z, u) {
  const [w, h, y] = spline(sections, z)
  const x = w * u
  const rise = 0.044 * exp(-(((abs(u) - 0.74) / 0.213) ** 2)) + 0.014 * exp(-(((abs(u) - 0.41) / 0.08) ** 2))
  const top = lerp(y, h, abs(u) ** 3) + rise * smoothstep(z, 0.65, 1.31) * (1 - smoothstep(z, 2.13, 2.4))
  return [x, top, endZ(x, top, z)]
}
function glass(z, u) {
  const [w, h] = spline(roof, z)
  return [w * u, h - 0.035 * u * u, z]
}
function windowAt(s, z, t) {
  const [, y] = deck(z, 0.88)
  const [x, high] = glass(z, 1)
  return [s * lerp(0.812, x, t), lerp(y, high, t), z]
}
function bodywork(b, car, m) {
  const { panel, line, box, rod, patch } = b
  const { paint, trim, glass: windows } = m
  const base = car.paint
  const samples = (a, b, n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(lerp(a, b, i / n)))
  for (const s of pair) {
    panel(paint, base, 168, 14, (u, v) => {
      const z = lerp(-2.4, 2.4, u),
        [, h] = spline(sections, z),
        d = fender(z)
      const bottom = 0.149 + smoothstep(0.414 - d, 0.001, 0.041) * (0.197 + sqrt(max(0, 0.389 ** 2 - d * d)))
      const t = lerp((bottom - 0.149) / (h - 0.149), 1, v)
      const x = s * sideX(z, t),
        y = lerp(bottom, h, v)
      return [x, y, endZ(x, y, z)]
    })
    // A recessed lip follows the front and rear wheel cut-outs.
    for (const f of pair) {
      const arch = (a, r) => {
        const z = f * m4Dimensions.axle + r * cos(a),
          y = 0.346 + r * sin(a)
        const [, h] = spline(sections, z)
        return [s * (sideX(z, (y - 0.149) / (h - 0.149)) + 0.004), y, z]
      }
      panel(trim, black, 44, 1, (u, v) => {
        const [x, y, z] = arch(u * PI, 0.388)
        return [x - s * (1 - v) * 0.275, y, z]
      })
      line(
        paint,
        base,
        0.009,
        samples(0.01, PI - 0.01, 25, (a) => arch(a, 0.396)),
      )
      box(trim, black, s * 0.615, 0.342, f * 1.43, 0.045, 0.54, 0.73)
    }
    box(trim, black, s * 0.873, 0.139, 0, 0.108, 0.074, 2.085, 0.023)
    line(paint, base, 0.019, [
      [s * 0.895, 0.172, -1.012],
      [s * 0.86, 0.192, -0.15],
      [s * 0.884, 0.186, 1.014],
    ])
    line(paint, base, 0.009, [
      [s * 0.904, 0.829, -1.4],
      [s * 0.908, 0.817, -0.88],
      [s * 0.893, 0.765, 0.16],
      [s * 0.899, 0.715, 0.99],
    ])
    const door = (z, t) => [s * (sideX(z, t) + 0.004), lerp(0.149, spline(sections, z)[1], t), z]
    line(
      trim,
      black,
      0.0045,
      [
        [0.797, 0.995],
        [0.829, 0.68],
        [0.867, 0.25],
        [0.819, 0.145],
        [-0.57, 0.136],
        [-0.714, 0.205],
        [-0.802, 0.68],
        [-0.843, 0.995],
      ].map((p) => door(...p)),
    )
    box(trim, black, s * 0.91, 0.768, -0.563, 0.017, 0.05, 0.197, 0.008)
    box(paint, base, s * 0.924, 0.778, -0.563, 0.03, 0.031, 0.18, 0.014)
    patch(
      trim,
      black,
      [
        [0.865, 0.651],
        [0.967, 0.671],
        [0.918, 0.393],
        [0.869, 0.367],
      ],
      (z, y) => [s * 0.907, y, z],
    )
    rod(trim, silver, [s * 0.913, 0.625, 0.866], [s * 0.913, 0.649, 0.99], 0.008)
    // Windshield pillars and the rear-quarter window between B and C pillars.
    panel(windows, 0xe5f7ff, 44, 6, (u, v) => windowAt(s, lerp(lerp(-1.327, -0.927, v), 0.86, u), v))
    panel(paint, base, 16, 6, (u, v) => windowAt(s, lerp(-1.83, lerp(-1.327, -0.927, v), u), v))
    const frame = (z, t) => windowAt(s, z, t)
    for (const t of [0, 1])
      line(
        trim,
        black,
        0.016,
        samples(-1.41, 0.88, 30, (z) => frame(z, t)),
      )
    for (const z of [-0.691, -0.652]) rod(trim, black, frame(z, 0), frame(z - 0.034, 1), 0.024)
    line(
      paint,
      base,
      0.039,
      samples(0.125, 0.898, 16, (z) => glass(min(0.89, z), s)),
    )
    line(
      paint,
      base,
      0.044,
      samples(-1.826, 0.158, 24, (z) => glass(z, s)),
    )
    line(
      trim,
      graphite,
      0.012,
      samples(-1.29, 0.848, 18, (z) => windowAt(s, z, 0.016)),
    )
    // Mirror stem and the M double-blade caps.
    rod(trim, black, [s * 0.81, 0.87, 0.644], [s * 0.979, 0.933, 0.547], 0.024)
    box(trim, black, s * 0.965, 0.972, 0.55, 0.229, 0.121, 0.143, 0.055, 0, -s * 0.25)
    box(trim, 0x8aadb7, s * 0.971, 0.974, 0.483, 0.178, 0.083, 0.018, 0.009, 0, -s * 0.25)
    line(trim, black, 0.012, [
      [s * 1.048, 1.01, 0.567],
      [s * 0.936, 1.054, 0.59],
      [s * 0.83, 1.058, 0.628],
    ])
    rod(m.led, 0xd8efff, [s * 0.942, 0.976, 0.621], [s * 1.057, 0.977, 0.643], 0.005)
  }
  for (const [a, b] of [
    [-2.4, -1.822],
    [0.88, 2.4],
  ])
    panel(paint, base, 48, 44, (u, v) => deck(lerp(a, b, u), 2 * v - 1))
  for (const s of pair) {
    panel(paint, base, 42, 10, (u, v) => deck(lerp(-1.827, 0.895, u), s * lerp(0.872, 1, v)))
    line(
      trim,
      black,
      0.0045,
      samples(0.89, 2.33, 26, (z) => deck(z, s * lerp(0.84, 0.459, (z - 0.89) / 1.44))),
    )
    line(
      paint,
      base,
      0.007,
      samples(0.915, 2.206, 22, (z) => deck(z, s * lerp(0.591, 0.302, (z - 0.9) / 1.35))),
    )
    line(
      trim,
      black,
      0.011,
      samples(-1.82, 0.877, 21, (z) => glass(z, s * 0.967)),
    )
  }
  panel(trim, black, 38, 18, (u, v) => glass(lerp(-0.854, 0.187, u), v * 2 - 1))
  line(
    paint,
    base,
    0.021,
    samples(-1, 1, 18, (u) => glass(0.188, u)),
  )
  line(
    trim,
    black,
    0.024,
    samples(-1, 1, 18, (u) => glass(0.153, u)),
  )
  line(
    trim,
    black,
    0.023,
    samples(-1, 1, 18, (u) => glass(-0.86, u)),
  )
  for (const [a, b] of [
    [-1.83, -0.85],
    [0.184, 0.89],
  ]) {
    panel(windows, 0xffffff, 22, 22, (u, v) => glass(lerp(a, b, u), v * 2 - 1))
    for (const z of [a, b])
      line(
        trim,
        black,
        0.016,
        samples(-1, 1, 18, (u) => glass(z, u)),
      )
  }
  for (const s of pair) {
    line(trim, black, 0.008, [
      [0.288 * s, 0.905, 0.862],
      [0.123 * s, 0.909, 0.861],
      [-0.19 * s, 0.907, 0.849],
    ])
  }
  box(trim, black, 0, 0.175, 0, 1.558, 0.102, 4.428, 0.019)
  // Ducktail spoiler with upturned outer edges.
  panel(trim, black, 40, 3, (u, v) => {
    const x = u * 2 - 1
    return [0.841 * x, 0.911 + 0.022 * cos(x * PI) + 0.044 * v, -2.292 + 0.145 * x * x - 0.119 * v]
  })
  line(
    trim,
    black,
    0.014,
    samples(-1, 1, 25, (x) => [0.841 * x, 0.955 + 0.022 * cos(x * PI), -2.411 + 0.145 * x * x]),
  )
}

// Raised enamel roundels. Basis vectors specify the plane for hood, wheel and wheel boss.
function roundel(b, m, o, u, v, r) {
  const normal = V(u).cross(V(v))
  const at = (theta, k, h) =>
    V(o)
      .addScaledVector(V(u), r * k * cos(theta))
      .addScaledVector(V(v), r * k * sin(theta))
      .addScaledVector(normal, r * h)
      .toArray()
  b.rod(m.trim, silver, at(0, 0, -0.065), at(0, 0, 0.05), r, 36)
  b.rod(m.trim, black, at(0, 0, 0.05), at(0, 0, 0.077), r * 0.914, 36)
  for (let i = 0; i < 4; i++)
    b.panel(m.led, i % 2 ? 0x0581d3 : 0xe8f5ff, 9, 1, (a, k) => at((i + a) * PI * 0.5, 0.637 * k, 0.093))
}
function fascia(b, car, m) {
  const { panel, line, rod, patch, box } = b
  const { paint, trim, led, stop } = m
  const surface = (f, x, y, lift) => [x, y, endZ(x, y, 2.4 * f) + f * lift]
  for (const f of pair) {
    const [, h] = spline(sections, 2.4 * f)
    panel(paint, car.paint, 64, 16, (u, v) => {
      const x = 2 * u - 1,
        t = 2.4 * f
      const [width] = spline(sections, t)
      const y = lerp(0.149, deck(t, x)[1], v)
      return surface(f, x * sideX(t, min(1, (y - 0.149) / (h - 0.149))), y, 0)
    })
    panel(trim, black, 42, 4, (u, v) => surface(f, (u * 2 - 1) * 0.897, 0.111 + 0.061 * v, 0.035))
  }
  roundel(b, m, [0, 0.737, 2.302], [1, 0, 0], [0, 0.212, -0.977], 0.052)
  roundel(b, m, [0, 0.745, -2.407], [-1, 0, 0], [0, 1, 0], 0.049)
  for (const s of pair) {
    const front = (x, y, d = 0.01) => surface(1, s * x, y, d)
    const rear = (x, y, d = 0.01) => surface(-1, s * x, y, d)
    const contour = (mat, tint, r, coords, fn, lift, loop = false) =>
      line(
        mat,
        tint,
        r,
        coords.map(([x, y]) => fn(x, y, lift)),
        loop,
      )
    // Full-height kidneys with floating twin horizontal slats.
    const grille = [
      [0.032, 0.61],
      [0.059, 0.662],
      [0.243, 0.663],
      [0.33, 0.633],
      [0.364, 0.566],
      [0.343, 0.347],
      [0.31, 0.212],
      [0.265, 0.181],
      [0.076, 0.181],
      [0.033, 0.227],
    ]
    patch(trim, 0x05080b, grille, front)
    contour(trim, 0x191d23, 0.026, grille, front, 0.019, true)
    contour(trim, 0x4d555f, 0.006, grille, front, 0.044, true)
    for (let j = 0; j < 6; j++) {
      const y = 0.233 + j * 0.071
      for (const h of [y, y + 0.014])
        contour(
          trim,
          0x353d43,
          0.006,
          [
            [0.046, h],
            [0.18, h + 0.002],
            [0.294 + j * 0.008, h],
          ],
          front,
          0.027,
        )
    }
    const intake = [
      [0.402, 0.184],
      [0.462, 0.42],
      [0.646, 0.482],
      [0.83, 0.459],
      [0.843, 0.317],
      [0.771, 0.187],
    ]
    patch(trim, black, intake, front)
    contour(trim, graphite, 0.012, intake, front, 0.023, true)
    for (let i = 0; i < 5; i++) {
      const y = 0.22 + 0.046 * i
      contour(
        trim,
        0x262e33,
        0.007,
        [
          [0.431 + 0.012 * i, y],
          [0.64, y],
          [0.79 + 0.009 * i, y],
        ],
        front,
        0.032,
      )
    }
    contour(
      trim,
      black,
      0.019,
      [
        [0.817, 0.21],
        [0.857, 0.349],
        [0.847, 0.51],
      ],
      front,
      0.028,
    )
    const lamp = [
      [0.373, 0.611],
      [0.606, 0.659],
      [0.845, 0.693],
      [0.835, 0.595],
      [0.757, 0.527],
      [0.497, 0.519],
    ]
    patch(trim, 0x101923, lamp, front)
    contour(trim, graphite, 0.012, lamp, front, 0.018, true)
    for (const x of [0.54, 0.702]) {
      const y = x > 0.6 ? 0.607 : 0.581
      rod(trim, 0x5c7586, front(x, y, 0.025), front(x, y, 0.031), 0.035, 16)
      rod(led, 0xd0edff, front(x, y, 0.033), front(x, y, 0.038), 0.018, 16)
      contour(
        led,
        0xe6fbff,
        0.011,
        [
          [x - 0.087, y + 0.018],
          [x - 0.062, y - 0.032],
          [x - 0.012, y - 0.045],
          [x + 0.048, y - 0.04],
          [x + 0.078, y + 0.011],
        ],
        front,
        0.048,
      )
    }
    contour(
      m.turn[s],
      0xffffff,
      0.009,
      [
        [0.498, 0.624],
        [0.668, 0.651],
        [0.821, 0.675],
      ],
      front,
      0.038,
    )
    // Rear light guides wind back toward the middle in two nested loops.
    const taillamp = [
      [0.246, 0.698],
      [0.433, 0.781],
      [0.693, 0.798],
      [0.872, 0.76],
      [0.855, 0.612],
      [0.536, 0.601],
      [0.304, 0.631],
    ]
    patch(trim, 0x4a0b18, taillamp, rear)
    contour(trim, black, 0.01, taillamp, rear, 0.019, true)
    contour(
      stop,
      0xffffff,
      0.016,
      [
        [0.272, 0.698],
        [0.449, 0.743],
        [0.643, 0.756],
        [0.807, 0.738],
        [0.787, 0.663],
        [0.655, 0.649],
        [0.495, 0.662],
      ],
      rear,
      0.031,
    )
    contour(
      stop,
      0xffffff,
      0.009,
      [
        [0.388, 0.68],
        [0.556, 0.714],
        [0.713, 0.716],
        [0.733, 0.681],
        [0.62, 0.676],
      ],
      rear,
      0.034,
    )
    contour(
      stop,
      0xef7379,
      0.009,
      [
        [0.483, 0.629],
        [0.641, 0.622],
        [0.827, 0.636],
      ],
      rear,
      0.033,
    )
    contour(
      stop,
      red,
      0.012,
      [
        [0.682, 0.349],
        [0.752, 0.368],
        [0.823, 0.413],
      ],
      rear,
      0.021,
    )
    patch(
      trim,
      black,
      [
        [0.0, 0.315],
        [0.596, 0.313],
        [0.822, 0.211],
        [0.834, 0.126],
        [0.0, 0.126],
      ],
      rear,
    )
    for (const x of [0.254, 0.387]) {
      rod(trim, silver, rear(x, 0.214, 0.005), rear(x, 0.214, 0.074), 0.059, 24)
      rod(trim, 0x070a0c, rear(x, 0.214, 0.075), rear(x, 0.214, 0.078), 0.05, 24)
    }
    for (const x of [0.083, 0.514, 0.594])
      box(trim, black, s * x, 0.168, -2.375 + x * x * 0.22, 0.027, 0.164, 0.168, 0.009)
  }
  for (const [i, tint] of [0x14bbef, 0x2855cc, red].entries()) {
    box(led, tint, -0.194 + i * 0.019, 0.536, 2.448, 0.018, 0.048, 0.009, 0, 0, 0, -0.34)
    box(led, tint, -0.559 + i * 0.02, 0.835, -2.364, 0.019, 0.044, 0.009, 0, 0, 0, 0.34)
  }
}
function roadWheel(b, m, steering, side, front) {
  const { rod, add, flush, box } = b,
    { trim } = m
  const hub = new T.Group(),
    rim = new T.Group()
  const radius = front ? 0.248 : 0.259
  const profile = [
    [radius, -0.123],
    [0.316, -0.136],
    [0.342, -0.117],
    [0.346, -0.082],
    [0.346, 0.085],
    [0.34, 0.119],
    [0.318, 0.135],
    [0.276, 0.143],
    [radius, 0.135],
    [radius, -0.123],
  ]
  add(
    trim,
    new T.LatheGeometry(
      profile.map(([r, k]) => new T.Vector2(r, k * side)),
      52,
    ).rotateZ(-PI / 2),
    rubber,
  )
  const axle = (a, d, r, col) => rod(trim, col, [side * a, 0, 0], [side * d, 0, 0], r, 40)
  axle(-0.096, 0.062, radius, black)
  axle(0.062, 0.074, 0.199, 0x6b7479)
  box(trim, 0xe32028, side * 0.089, 0.01, -0.165, 0.044, 0.209, 0.087, 0.02)
  flush(hub)
  const polar = (r, a, t) => [t * side, r * cos(a), r * sin(a)]
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5
    for (const delta of [-1, 1]) {
      const from = polar(0.073, a, 0.138),
        to = polar(radius, a + delta * 0.16, 0.139)
      rod(trim, 0x313944, from, to, 0.014, 6)
      rod(trim, 0xb3b8be, polar(0.074, a, 0.152), polar(radius, a + delta * 0.16, 0.152), 0.004, 5)
    }
    rod(trim, graphite, polar(0.039, a, 0.127), polar(0.081, a, 0.143), 0.018, 6)
    if (i % 2) rod(trim, silver, polar(0.051, a, 0.145), polar(0.051, a, 0.156), 0.008)
  }
  for (const [r, w, t, tint] of [
    [radius, 0.012, 0.136, graphite],
    [radius + 0.004, 0.004, 0.148, silver],
    [0.304, 0.003, 0.14, 0x333338],
  ])
    add(trim, new T.TorusGeometry(r, w, 6, 48).rotateY(PI / 2).translate(t * side, 0, 0), tint)
  axle(0.073, 0.147, 0.064, graphite)
  roundel(b, m, [side * 0.152, 0, 0], [0, 0, -side], [0, 1, 0], 0.032)
  flush(rim)
  steering.add(hub)
  hub.add(rim)
  hub.position.set(0.791 * side, m4Dimensions.wheel, front ? m4Dimensions.axle : -m4Dimensions.axle)
  return { hub, rim, front }
}

function cabin(b, m, root) {
  const { box, rod, line, flush } = b
  const { trim, led } = m
  box(trim, black, 0, 0.256, 0, 1.551, 0.121, 2.404, 0.032)
  for (const s of pair) {
    const x = 0.37 * s
    box(trim, graphite, x, 0.467, -0.159, 0.533, 0.139, 0.554, 0.063)
    box(trim, ivory, x, 0.532, -0.16, 0.39, 0.096, 0.478, 0.04)
    box(trim, black, x, 0.782, -0.503, 0.478, 0.659, 0.123, 0.055, -0.172)
    box(trim, ivory, x, 0.767, -0.445, 0.369, 0.503, 0.104, 0.043, -0.172)
    for (const d of pair) {
      box(trim, ivory, x + 0.201 * d, 0.738, -0.393, 0.091, 0.492, 0.208, 0.041, -0.19, d * 0.24)
      box(trim, black, x + 0.122 * d, 0.943, -0.381, 0.081, 0.054, 0.031, 0.015)
      line(trim, ivory, 0.009, [
        [x + d * 0.14, 0.55, -0.312],
        [x + d * 0.135, 0.67, -0.34],
        [x + d * 0.146, 0.92, -0.393],
      ])
    }
    box(trim, ivory, x, 1.083, -0.514, 0.293, 0.195, 0.138, 0.051, -0.17)
    box(trim, graphite, x, 0.677, -1.098, 0.532, 0.401, 0.231, 0.057)
    box(trim, graphite, s * 0.773, 0.607, 0.032, 0.093, 0.52, 1.426, 0.024)
    line(led, blue, 0.005, [
      [s * 0.724, 0.798, -0.55],
      [s * 0.724, 0.785, 0.25],
      [s * 0.707, 0.758, 0.606],
    ])
    rod(trim, silver, [0.718 * s, 0.716, 0.231], [0.718 * s, 0.679, 0.379], 0.012)
  }
  box(trim, black, 0, 0.682, 0.731, 1.591, 0.292, 0.403, 0.07)
  box(trim, graphite, 0, 0.743, 0.561, 1.519, 0.129, 0.106, 0.03)
  box(trim, black, 0.22, 0.837, 0.558, 0.891, 0.213, 0.066, 0.023, 0.12)
  box(trim, black, 0, 0.484, 0.845, 1.572, 0.54, 0.154, 0.015)
  for (const x of [-0.673, -0.522, -0.144, 0.005, 0.648]) {
    box(trim, black, x, 0.697, 0.481, 0.129, 0.079, 0.048, 0.014)
    for (let j = 0; j < 4; j++) box(trim, 0x505963, x, 0.664 + 0.017 * j, 0.453, 0.11, 0.005, 0.013)
  }
  line(led, blue, 0.005, [
    [-0.741, 0.788, 0.507],
    [-0.342, 0.788, 0.477],
    [0.185, 0.745, 0.471],
    [0.585, 0.741, 0.472],
  ])
  box(trim, black, 0, 0.491, 0.084, 0.248, 0.22, 0.825, 0.033)
  box(trim, silver, 0, 0.609, 0.249, 0.159, 0.043, 0.26, 0.02)
  box(trim, black, 0.012, 0.646, 0.239, 0.089, 0.117, 0.123, 0.034)
  box(trim, black, 0, 1.195, 0.301, 0.254, 0.076, 0.036, 0.017)
  box(trim, 0x526477, 0, 1.195, 0.28, 0.232, 0.058, 0.009)
  rod(trim, black, [0, 1.213, 0.323], [0, 1.254, 0.328], 0.01)
  rod(trim, black, [0.37, 0.743, 0.269], [0.37, 0.633, 0.591], 0.056)
  flush(root)
  const wheel = new T.Group()
  wheel.name = 'Steering'
  wheel.position.set(0.37, 0.846, 0.223)
  wheel.rotation.order = 'XYZ'
  wheel.rotation.x = 0.235
  // A flat-bottomed rim, thumb rests and two red M buttons.
  const curve = Array.from({ length: 32 }, (_, i) => {
    const a = (i * PI) / 16
    return [0.171 * cos(a), max(-0.159, 0.171 * sin(a)), 0]
  })
  line(trim, black, 0.021, curve, true)
  line(trim, red, 0.022, [
    [-0.01, 0.17, 0],
    [0, 0.171, 0],
    [0.01, 0.17, 0],
  ])
  for (const s of pair) {
    rod(trim, graphite, [s * 0.046, 0, 0], [s * 0.168, -0.003, 0], 0.028)
    box(trim, black, s * 0.105, 0.002, -0.011, 0.062, 0.056, 0.033, 0.012)
    for (let j = 0; j < 3; j++) box(led, 0xabbbd2, s * 0.108, j * 0.012 - 0.011, -0.029, 0.022, 0.004, 0.003)
    box(trim, red, s * 0.094, 0.044, 0, 0.043, 0.027, 0.022, 0.008)
    rod(trim, silver, [s * 0.062, -0.036, 0], [s * 0.03, -0.156, 0.001], 0.014)
  }
  box(trim, black, 0, -0.016, -0.014, 0.155, 0.121, 0.069, 0.034)
  roundel(b, m, [0, -0.003, -0.051], [-1, 0, 0], [0, 1, 0], 0.029)
  flush(wheel)
  return wheel
}

// A seated silhouette is visible through the tinted glass only in exterior views.
function seatedDriver(b, m) {
  const driver = new T.Group()
  driver.name = 'Driver'
  const skin = 0xc18162,
    shirt = 0x273852
  const oval = (color, x, y, z, w, h, d) => {
    b.add(m.trim, new T.SphereGeometry(1, 16, 12).scale(w, h, d).translate(x, y, z), color)
  }
  oval(shirt, 0.37, 0.763, -0.236, 0.209, 0.249, 0.134)
  b.rod(m.trim, skin, [0.37, 0.929, -0.241], [0.37, 1.067, -0.259], 0.062)
  oval(skin, 0.37, 1.106, -0.247, 0.084, 0.114, 0.105)
  oval(0x211e24, 0.37, 1.16, -0.276, 0.098, 0.084, 0.116)
  oval(0x211e24, 0.37, 1.106, -0.304, 0.097, 0.086, 0.086)
  for (const s of pair) {
    const shoulder = [0.37 + s * 0.189, 0.889, -0.225],
      elbow = [0.37 + s * 0.217, 0.711, -0.034]
    const hand = [0.37 + s * 0.158, 0.889, 0.213]
    b.rod(m.trim, shirt, shoulder, elbow, 0.053)
    b.rod(m.trim, shirt, elbow, hand, 0.045)
    oval(skin, ...hand, 0.037, 0.047, 0.049)
    oval(black, 0.37 + s * 0.038, 1.115, -0.15, 0.014, 0.005, 0.008)
  }
  b.flush(driver)
  return driver
}

function signage(root) {
  if (typeof document === 'undefined') return () => {}
  function card(map, x, y, z, w, h, rot) {
    const face = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }))
    face.rotation.y = rot
    face.position.set(x, y, z)
    root.add(face)
    return face
  }
  const plate = canvasMap(640, 160, (ctx) => {
    ctx.fillStyle = '#e0edf8'
    ctx.fillRect(0, 0, 640, 160)
    ctx.fillStyle = '#194388'
    ctx.fillRect(6, 6, 628, 148)
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 106px Microsoft YaHei, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('郭 少 · M 4', 320, 87)
  })
  card(plate, 0, 0.363, 2.461, 0.433, 0.116, 0)
  card(plate, 0, 0.465, -2.414, 0.45, 0.124, PI)
  const badge = canvasMap(260, 130, (ctx) => {
    ctx.fillStyle = '#121925'
    ctx.fillRect(0, 0, 260, 130)
    ctx.font = 'italic 900 121px Arial'
    ctx.fillStyle = '#f4f8ff'
    ctx.fillText('M4', 18, 111)
  })
  card(badge, -0.116, 0.536, 2.449, 0.083, 0.047, 0)
  card(badge, -0.634, 0.836, -2.351, 0.1, 0.05, PI).rotation.y = PI + 0.32
  const screen = canvasMap(1024, 212, () => {})
  card(screen, 0.216, 0.837, 0.491, 0.865, 0.179, PI).rotation.x = 0.117
  let previous = ''
  return (car) => {
    const speed = Math.round(Math.abs(car.speed) * 3.6)
    const mode = gearFor(car)
    const state = speed + mode
    if (previous === state) return
    previous = state
    const c = screen.image.getContext('2d')
    const grad = c.createLinearGradient(0, 0, 0, 212)
    grad.addColorStop(0, '#122035')
    grad.addColorStop(1, '#05070e')
    c.fillStyle = grad
    c.fillRect(0, 0, 1024, 212)
    c.textAlign = 'center'
    for (const [x, k] of [
      [206, speed / tune(car.type).limit],
      [438, mode.startsWith('D') ? Number(mode[1]) / tune(car.type).gears : 0],
    ]) {
      for (let i = 0; i < 47; i++) {
        const a = PI * (0.75 + (1.5 * i) / 46)
        c.fillStyle = i / 46 > k ? '#374b68' : i > 32 ? '#f62843' : '#33bdff'
        c.fillRect(x + 83 * cos(a), 106 + 83 * sin(a), 7, 8)
      }
    }
    c.fillStyle = '#effaff'
    c.font = 'bold 67px Arial'
    c.fillText(speed, 206, 125)
    c.fillText(mode, 438, 125)
    c.fillStyle = '#c0d4ee'
    c.font = '22px Arial'
    c.fillText('km/h', 206, 154)
    c.fillText('SPORT', 438, 154)
    c.font = 'italic 900 66px Arial'
    c.fillText('M4', 796, 110)
    c.fillStyle = '#31bbff'
    c.font = 'bold 23px Arial'
    c.fillText('ZJU   /   ZHOUSHAN', 792, 153)
    for (const [i, cx] of ['#2ed5fe', '#2672d9', '#ed2449'].entries()) {
      c.strokeStyle = cx
      c.lineWidth = 13
      c.beginPath()
      c.moveTo(690 + i * 19, 111)
      c.lineTo(706 + i * 19, 65)
      c.stroke()
    }
    screen.needsUpdate = true
  }
}

export function createM4(scene, kit, car) {
  const root = new T.Group()
  root.name = 'traffic/M4'
  scene.add(root)
  const tint = () => new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
  const finish = (shininess, specular, reflectivity) =>
    new T.MeshPhongMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      shininess,
      specular,
      envMap: kit.glass?.envMap ?? null,
      combine: T.MixOperation,
      reflectivity,
    })
  const m = {
    paint: finish(99, 0x78a5dd, 0.116),
    trim: finish(58, 0x474e58, 0.049),
    glass: finish(127, 0x394450, 0.095),
    led: tint(),
    stop: tint(),
    turn: { '-1': tint(), 1: tint() },
  }
  Object.assign(m.glass, {
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    color: new T.Color(0x435367),
  })
  m.glass.forceSinglePass = true
  const b = tools()
  bodywork(b, car, m)
  fascia(b, car, m)
  b.flush(root)
  const wheels = []
  for (const side of pair) for (const front of [true, false]) wheels.push(roadWheel(b, m, root, side, front))
  const wheel = cabin(b, m, root)
  // Cabin shell and wheel are separate to keep the seats fixed while steering.
  const driver = seatedDriver(b, m)
  root.add(wheel, driver)
  const updateScreen = signage(root)
  car.workshop=makeWorkshop(root,car,m,wheels)
  return (time, camera) => {
    const cockpit = car.body.driven && camera?.position?.distanceToSquared(car.position) < 2.25
    driver.visible = !!car.body.driven && !cockpit
    m.glass.opacity = cockpit ? 0.037 : 0.472
    root.position.copy(car.position)
    const tilt = grade(car.body.x, car.body.z)
    root.rotation.set(-tilt * Math.cos(car.body.rot), car.body.rot, tilt * Math.sin(car.body.rot), 'YXZ')
    for (const { hub, rim, front } of wheels) {
      hub.rotation.y = front ? car.steer : 0
      rim.rotation.x = car.spin
    }
    wheel.rotation.z = car.steer * 2.18
    for (const s of pair) m.turn[s].color.set(car.signal === s && time % 1 < 0.5 ? 0xff9815 : 0xcfeaff)
    m.stop.color.set(car.brake ? 0xff3943 : 0xaf0924)
    if (kit.glass) for (const material of [m.trim, m.glass, m.paint]) material.envMap = kit.glass.envMap
    if (!camera?.position || camera.position.distanceToSquared(car.position) < 40 ** 2) updateScreen(car)
  }
}
