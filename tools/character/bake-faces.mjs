// Rebuild just the heads from MakeHuman hm08 CC0 data (see character/CREDITS.md).
// Arguments: makehuman/data, system assets, extra-targets/assets/faceunits01
import fs from 'node:fs'
import { join, basename } from 'node:path'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

const [, , data, extras, expressionsDir = data] = process.argv
const output = 'public/character'
const lines = (path) => fs.readFileSync(path, 'utf8').trim().split(/\r?\n/)
const average = (points) => points[0].map((_, k) => points.reduce((a, p) => a + p[k], 0) / points.length)

function obj(path, bodyOnly = false) {
  const pos = [],
    tex = [],
    faces = []
  let take = !bodyOnly
  for (const row of lines(path)) {
    const [key, ...p] = row.trim().split(/\s+/)
    if (key === 'v') pos.push(p.map(Number))
    if (key === 'vt') tex.push(p.map(Number))
    if (key === 'g') take = !bodyOnly || p[0] === 'body'
    if (key === 'f' && take) faces.push(p.map((point) => point.split('/').map((x) => Number(x) - 1)))
  }
  return { pos, tex, faces }
}

const base = obj(join(data, '3dobjs/base.obj'), true)
const changes = new Map()
function blend(current, targets) {
  const p = current.map((v) => v.slice())
  for (const [name, weight] of Object.entries(targets)) {
    if (!changes.has(name)) {
      const folder = name.startsWith('faceunits/') ? expressionsDir : data
      const rows = lines(join(folder, 'targets', name + '.target')).filter((r) => /^\d/.test(r))
      changes.set(
        name,
        rows.map((l) => l.split(/\s+/).map(Number)),
      )
    }
    for (const [i, x, y, z] of changes.get(name)) {
      p[i][0] += x * weight
      p[i][1] += y * weight
      p[i][2] += z * weight
    }
  }
  return p
}

// Apply the original proxy barycentric weights before fitting to the game rig.
function proxy(folder, poses) {
  const path = join(extras, folder, basename(folder))
  const spec = lines(path + '.mhclo')
  const scale = ['x', 'y', 'z'].map((axis, k) => {
    const line = spec.find((l) => l.startsWith(axis + '_scale'))
    if (!line) return 1
    const [, a, b, size] = line.split(/\s+/)
    return Math.abs(poses[0][a][k] - poses[0][b][k]) / size
  })
  const proxy = obj(path + '.obj')
  const refs = spec
    .slice(spec.findIndex((l) => l.startsWith('verts ')) + 1)
    .filter((l) => /^\s*\d/.test(l))
    .slice(0, proxy.pos.length)
    .map((l) => l.trim().split(/\s+/).map(Number))
  const positions = poses.map((vertices) =>
    refs.map((r) =>
      r.length === 1
        ? vertices[r[0]]
        : scale.map(
            (s, k) =>
              r[3] * vertices[r[0]][k] + r[4] * vertices[r[1]][k] + r[5] * vertices[r[2]][k] + s * r[6 + k],
          ),
    ),
  )
  return { ...proxy, positions }
}

// Catmull-Clark, sharing positions across UV seams. All expressions go through
// the same stencil so every eyelid and eyelash retains its vertex order.
function refine(points, quads) {
  const out = [],
    edges = new Map(),
    stars = new Map()
  const add = (p) => out.push(p) - 1
  function star(i) {
    if (!stars.has(i)) stars.set(i, { faces: [], edges: new Set() })
    return stars.get(i)
  }
  const records = quads.map((q) => {
    const center = average(q.map(([i]) => points[i]))
    const mid = add(center)
    const sides = q.map(([i], k) => {
      const j = q[(k + 1) % q.length][0]
      const id = i < j ? i + ':' + j : j + ':' + i
      if (!edges.has(id)) edges.set(id, { a: points[i], b: points[j], centers: [] })
      const edge = edges.get(id)
      edge.centers.push(center)
      star(i).faces.push(center)
      star(i).edges.add(edge)
      star(j).edges.add(edge)
      return edge
    })
    return { q, mid, sides }
  })
  for (const edge of edges.values()) {
    edge.mid = average([edge.a, edge.b])
    edge.index = add(edge.centers.length === 2 ? average([edge.a, edge.b, ...edge.centers]) : edge.mid)
  }
  for (const [i, s] of stars) {
    const ring = [...s.edges],
      n = ring.length
    const border = ring.filter((e) => e.centers.length === 1)
    if (border.length) s.index = add(average([points[i], points[i], ...border.map((e) => e.mid)]))
    else {
      const F = average(s.faces),
        R = average(ring.map((e) => e.mid))
      s.index = add(points[i].map((x, k) => (F[k] + 2 * R[k] + (n - 3) * x) / n))
    }
  }
  const faces = []
  for (const { q, mid, sides } of records) {
    const center = average(q.map(([, uv]) => uv))
    const tex = q.map(([, uv], k) => average([uv, q[(k + 1) % q.length][1]]))
    q.forEach(([i, uv], k) => {
      const prev = (k + q.length - 1) % q.length
      faces.push([
        [star(i).index, uv],
        [sides[k].index, tex[k]],
        [mid, center],
        [sides[prev].index, tex[prev]],
      ])
    })
  }
  return { points: out, faces }
}

// Bake local horizon occlusion in the creases of the lips, ears and nose.
// Neighbour buckets keep the cost offline and independent of the WebGL renderer.
function complexion(g) {
  const { position, normal, uv } = g.attributes
  const [blink] = g.morphAttributes.position
  const vertices = Array.from({ length: position.count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(position, i),
  )
  const buckets = new Map()
  const address = (x, y, z) => Math.floor(x / 18) * 4096 + Math.floor(y / 18) * 64 + Math.floor(z / 18)
  for (const p of vertices) {
    const key = address(p.x, p.y, p.z)
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(p)
  }
  const colors = new Uint8Array(position.count * 4)
  const n = new T.Vector3(),
    d = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3()
  const bins = new Float64Array(12)
  for (const [i, p] of vertices.entries()) {
    const base = address(p.x, p.y, p.z)
    n.fromBufferAttribute(normal, i)
    u.set(0, 1, 0)
    if (Math.abs(n.y) > 0.9) u.set(1, 0, 0)
    u.cross(n).normalize()
    v.crossVectors(u, n)
    bins.fill(0)
    for (const x of [-4096, 0, 4096])
      for (const y of [-64, 0, 64])
        for (const z of [-1, 0, 1]) {
          const bucket = buckets.get(base + x + y + z)
          if (!bucket) continue
          for (const q of bucket) {
            d.subVectors(q, p)
            const r = d.lengthSq(),
              h = d.dot(n)
            if (r > 324 || r < 0.04 || h < 0.08) continue
            const b = Math.floor((6 * Math.atan2(d.dot(v), d.dot(u))) / Math.PI + 6) % 12
            bins[b] = Math.max(bins[b], ((h * h) / r) * (1 - r / 324))
          }
        }
    const cavity = bins.reduce((a, b) => a + b, 0) / bins.length
    const lashLine = T.MathUtils.smoothstep(-blink.getY(i), 2.7, 7.5)
    const skin =
      (1 - Math.min(0.74, cavity * 1.14) - 0.13 * T.MathUtils.smoothstep(p.y, 72, 118)) * (1 - 0.66 * lashLine)
    const cheek =
      Math.exp(-(((Math.abs(p.x) - 42) / 21) ** 2 + ((p.y - 22) / 16) ** 2)) *
      T.MathUtils.smoothstep(p.z, 45, 75)
    const nose = Math.exp(-((p.x / 16) ** 2 + ((p.y - 12) / 13) ** 2)) * T.MathUtils.smoothstep(p.z, 90, 106)
    const ears = T.MathUtils.smoothstep(Math.abs(p.x), 70, 83)
    const tint = cheek * 0.145 + nose * 0.08 + ears * 0.1
    colors.set([skin * 255, skin * (1 - tint) * 255, skin * (1 - tint * 0.78) * 255, 255], i * 4)
    // Oral cavity and nostril linings are outside the face UV crop. Avoid
    // sampling a bright patch of forehead between the lips.
    if (p.z > 60 && Math.abs(uv.getX(i) - 0.39) < 1e-5 && Math.abs(uv.getY(i) - 0.5) < 1e-5) {
      colors.set([19, 8, 8, 255], i * 4)
    }
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 4, true))
}
const scene = new T.Scene()
const flat = new T.MeshStandardMaterial()
const expressions = ['blink', 'smile']
function piece(label, src, fit, subdivide, shapes = []) {
  let points = src.positions[0].map((_, i) => src.positions.flatMap((p, j) => fit(p[i], j)))
  let faces = src.faces.map((face) => face.map(([i, j]) => [i, src.tex[j]]))
  if (subdivide) ({ points, faces } = refine(points, faces))
  const positions = [],
    uv = [],
    index = [],
    table = new Map()
  for (const face of faces) {
    const idx = face.map(([i, tex]) => {
      const key = [i, ...tex.map((x) => Math.round(x * 1e7))].join()
      if (!table.has(key)) {
        table.set(key, positions.length)
        positions.push(points[i])
        uv.push(...tex)
      }
      return table.get(key)
    })
    for (let j = 1; j < idx.length - 1; j++) index.push(idx[0], idx[j], idx[j + 1])
  }
  const g = new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      positions.flatMap((p) => p.slice(0, 3)),
      3,
    ),
  )
  g.computeVertexNormals()
  if (label.startsWith('Brows')) {
    const colors = new Uint8Array(positions.length * 4)
    // Soften the inner edge of the brow where individual hairs become sparse.
    for (const [i, [x]] of positions.entries()) {
      const opacity = 0.33 + 0.67 * T.MathUtils.smoothstep(Math.abs(x), 10, 22)
      colors.set([255, 255, 255, 255 * opacity], i * 4)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 4, true))
  }
  if (shapes.length) {
    g.morphTargetsRelative = true
    g.morphAttributes.position = shapes.map((name, j) => {
      const attr = new T.Float32BufferAttribute(
        positions.flatMap((p) => [0, 1, 2].map((k) => p[3 + 3 * j + k] - p[k])),
        3,
      )
      attr.name = name
      return attr
    })
  }
  if (label.startsWith('Skin')) complexion(g)
  for (const attr of [...Object.values(g.attributes), ...(g.morphAttributes.position || [])]) {
    if (!attr.array.every(Number.isFinite)) throw Error('Bad geometry ' + label)
  }
  const mesh = new T.Mesh(g, flat)
  mesh.name = label
  scene.add(mesh)
}

// Only keep the head island, lining of the mouth, eye sockets and first neck rings.
// Source coordinates are in decimetres. The fit below uses head-local millimetres.
const male = blend(base.pos, { 'macrodetails/asian-male-young': 1 })
const skinFaces = base.faces.filter((face) => face.every(([i]) => male[i][1] > 5.62))
const skinTex = base.tex.map(([u, v]) =>
  u > 0.63 && v > 0.14 ? [(u - 0.625) / 0.375, (v - 0.125) / 0.75] : [0.39, 0.5],
)
// At the nape the UV switches to the body texture. Extend the head's last
// texels down the first neck rings, sharing vertex normals at the join.
const neck = skinFaces.flat().filter(([i]) => male[i][1] < 6.36)
const rim = new Map(neck.filter(([, j]) => skinTex[j][0] !== 0.39))
for (const [i, j] of neck) {
  if (skinTex[j][0] !== 0.39) continue
  let distance = Infinity
  for (const [k, t] of rim) {
    const d = male[k].reduce((sum, n, axis) => sum + (n - male[i][axis]) ** 2, 0)
    if (d < distance) {
      distance = d
      skinTex[j] = skinTex[t]
    }
  }
}

// Meet the two inner lip rolls in the resting pose. The UV split follows
// the lip contour even when a particular face has a shorter chin or philtrum.
const lipOffsets = new Map()
for (const [i, j] of skinFaces.flat()) {
  const [u, v] = skinTex[j]
  if (u < 0.732 || u > 0.782 || Math.abs(v - 0.478) > 0.038) continue
  const lift =
    u < 0.757
      ? -0.41 * T.MathUtils.smoothstep(u, 0.732, 0.747)
      : 0.71 * (1 - T.MathUtils.smoothstep(u, 0.769, 0.782))
  lipOffsets.set(i, lift)
}
// The paired MakeHuman controls are independent. A slight difference in
// lid height and cheek volume breaks the perfect mirror across the nose.
function paired(folder, feature, left, right = left) {
  return { [folder + '/l-' + feature]: left, [folder + '/r-' + feature]: right }
}

const profiles = [
  [
    'male',
    0.78,
    0.22,
    101,
    89,
    100,
    {
      'head/head-oval': 0.25,
      'chin/chin-width-decr': 0.19,
      'chin/chin-prominent-incr': 0.31,
      'chin/chin-height-incr': 0.09,
      ...paired('cheek', 'cheek-bones-incr', 0.16),
      ...paired('cheek', 'cheek-volume-incr', 0.16, 0.13),
      'eyebrows/eyebrows-angle-up': 0.15,
      ...paired('eyes', 'eye-eyefold-up', 0.27, 0.23),
      ...paired('eyes', 'eye-epicanthus-in', 0.13),
      'nose/nose-scale-horiz-decr': 0.29,
      'nose/nose-point-width-decr': 0.33,
      'nose/nose-greek-incr': 0.29,
      'nose/nose-width2-decr': 0.16,
      'mouth/mouth-scale-horiz-decr': 0.31,
      'mouth/mouth-cupidsbow-incr': 0.21,
      'mouth/mouth-upperlip-volume-incr': 0.14,
    },
  ],
  [
    'male',
    0.52,
    0.12,
    105,
    92,
    103,
    {
      'head/head-square': 0.32,
      'chin/chin-width-incr': 0.31,
      'chin/chin-prominent-incr': 0.22,
      'chin/chin-cleft-incr': 0.38,
      'chin/chin-bones-incr': 0.17,
      ...paired('cheek', 'cheek-bones-incr', 0.23, 0.2),
      ...paired('eyes', 'eye-eyefold-angle-up', 0.17, 0.23),
      ...paired('eyes', 'eye-epicanthus-out', 0.25),
      'nose/nose-point-width-decr': 0.38,
      'nose/nose-nostrils-width-decr': 0.22,
      'nose/nose-scale-depth-incr': 0.13,
      'nose/nose-greek-incr': 0.15,
      'mouth/mouth-upperlip-height-decr': 0.11,
      'mouth/mouth-lowerlip-height-decr': 0.08,
      'mouth/mouth-dimples-in': 0.22,
      'mouth/mouth-scale-horiz-decr': 0.18,
      'mouth/mouth-trans-up': 0.15,
    },
  ],
  [
    'female',
    0.69,
    0.26,
    101,
    93,
    99,
    {
      'head/head-invertedtriangular': 0.13,
      'chin/chin-width-decr': 0.16,
      'chin/chin-triangle': 0.08,
      'chin/chin-height-decr': 0.12,
      'chin/chin-jaw-drop-decr': 0.11,
      ...paired('cheek', 'cheek-trans-up', 0.22),
      ...paired('cheek', 'cheek-volume-incr', 0.12, 0.15),
      ...paired('eyes', 'eye-eyefold-concave', 0.22),
      ...paired('eyes', 'eye-eyefold-up', 0.3, 0.25),
      'eyebrows/eyebrows-trans-up': 0.12,
      'nose/nose-scale-horiz-decr': 0.28,
      'nose/nose-point-width-decr': 0.24,
      'nose/nose-curve-concave': 0.14,
      'nose/nose-scale-vert-decr': 0.11,
      'mouth/mouth-scale-horiz-decr': 0.28,
      'mouth/mouth-cupidsbow-incr': 0.36,
      'mouth/mouth-lowerlip-volume-incr': 0.12,
      'mouth/mouth-upperlip-volume-incr': 0.1,
    },
  ],
  [
    'female',
    0.92,
    0.32,
    104,
    91,
    99,
    {
      'head/head-round': 0.22,
      'chin/chin-height-decr': 0.11,
      'chin/chin-width-decr': 0.2,
      ...paired('cheek', 'cheek-volume-incr', 0.25, 0.2),
      ...paired('cheek', 'cheek-bones-decr', 0.18),
      ...paired('eyes', 'eye-epicanthus-in', 0.17),
      ...paired('eyes', 'eye-eyefold-up', 0.11, 0.14),
      'eyebrows/eyebrows-angle-up': 0.18,
      'nose/nose-width3-decr': 0.21,
      'nose/nose-point-up': 0.12,
      'nose/nose-flaring-decr': 0.25,
      'nose/nose-point-width-decr': 0.26,
      'mouth/mouth-angles-up': 0.05,
      'mouth/mouth-dimples-in': 0.17,
      'mouth/mouth-scale-horiz-decr': 0.19,
      'mouth/mouth-upperlip-volume-incr': 0.22,
    },
  ],
  [
    'female', 0.84, 0.18, 98, 95, 101,
    {
      'head/head-oval': 0.33,
      'chin/chin-width-decr': 0.25,
      'chin/chin-prominent-incr': 0.13,
      ...paired('cheek', 'cheek-volume-incr', 0.14, 0.1),
      ...paired('cheek', 'cheek-bones-incr', 0.11),
      ...paired('eyes', 'eye-epicanthus-in', 0.18),
      ...paired('eyes', 'eye-eyefold-angle-up', 0.21, 0.25),
      ...paired('eyes', 'eye-corner2-up', 0.12),
      ...paired('eyes', 'eye-eyefold-up', 0.23, 0.27),
      'eyebrows/eyebrows-trans-up': 0.09,
      'nose/nose-width2-decr': 0.28,
      'nose/nose-width3-decr': 0.19,
      'nose/nose-point-width-decr': 0.33,
      'nose/nose-greek-incr': 0.22,
      'mouth/mouth-cupidsbow-incr': 0.23,
      'mouth/mouth-scale-horiz-decr': 0.13,
      'mouth/mouth-upperlip-height-decr': 0.07,
      'mouth/mouth-dimples-in': 0.16,
    },
  ],
]
const browNames = ['004', '008', '002', '001', '004']
// Fit each style once on its representative head. All five heads share the
// same eye plane and crown, so visitors can share the hair meshes as well.
const styles = ['short02', 'short01', 'ponytail01', 'bob02', 'long01']
for (const [i, [gender, asian, eye, sx, sy, sz, details]] of profiles.entries()) {
  const neutral = blend(base.pos, {
    ['macrodetails/asian-' + gender + '-young']: asian,
    ['macrodetails/caucasian-' + gender + '-young']: 1 - asian,
    ...paired('eyes', 'eye-scale-incr', eye),
    ...paired('eyes', 'eye-bag-decr', 0.23),
    ...paired('eyes', 'eye-height2-incr', 0.28, 0.27),
    'expression/units/asian/mouth-corner-puller': [0.065, 0.05, 0.1, 0.15, 0.095][i],
    'expression/units/asian/mouth-compression': 0.1,
    ...details,
  })
  const poses = [
    neutral,
    blend(neutral, {
      'expression/units/asian/eye-left-closure': 1,
      'expression/units/asian/eye-right-closure': 1,
    }),
    blend(neutral, {
      // The smile lifts the cheeks, narrows the lower lids and tugs each
      // mouth corner independently. Keep some asymmetry even at full weight.
      'faceunits/mouthSmileLeft': [0.48, 0.55, 0.58, 0.46, 0.65][i],
      'faceunits/mouthSmileRight': [0.53, 0.49, 0.51, 0.52, 0.59][i],
      'faceunits/cheekSquintLeft': 0.29,
      'faceunits/cheekSquintRight': 0.26,
      'faceunits/mouthDimpleLeft': 0.15,
      'faceunits/mouthDimpleRight': 0.21,
      'faceunits/browOuterUpLeft': 0.13,
      'faceunits/browOuterUpRight': 0.16,
      ...paired('cheek', 'cheek-trans-up', 0.13),
    }),
  ]
  const [, eyeY, eyeZ] = average(neutral.slice(13606, 13614))
  const fit = ([x, y, z]) => {
    const Y = (y - eyeY) * sy + 47
    const Z = (z - eyeZ) * sz + 76
    const scalp = T.MathUtils.smoothstep(Y, 75, 155)
    // Tuck the cut edge inside the animated neck. Leave the front of the jaw intact.
    const nape = T.MathUtils.smoothstep(-Y, 2, 56) * (1 - T.MathUtils.smoothstep(Z, 30, 71))
    const r = Math.hypot((x * sx) / 77, (Z + 4) / 104, (Y - 86) / 106)
    const k = 1 - scalp * Math.max(0, 1 - 1 / r)
    return [
      x * sx * k * (1 - (0.32 + 0.2 * T.MathUtils.smoothstep(-Y, 23, 54)) * nape),
      86 + (Y - 86) * k,
      T.MathUtils.lerp(-4 + (Z + 4) * k, 9, nape * 0.63),
    ]
  }
  for (const pose of poses) {
    for (const [j, delta] of lipOffsets) pose[j][1] += delta / sy
  }
  piece('Skin' + i, { positions: poses, faces: skinFaces, tex: skinTex }, fit, true, expressions)
  const style = styles[i]
  const hair = proxy('hair/' + style, [neutral])
  // Unlike the scalp, the hair has free ends. Keep the proxy's own volume
  // and clear the collar rather than applying the neck crop to the tips.
  piece(style, hair, ([x, y, z]) => {
    const Y = (y - eyeY) * sy + 47
    const Z = (z - eyeZ) * sz + 76
    const tail = T.MathUtils.smoothstep(-Y, 0, 135)
    const crown = T.MathUtils.smoothstep(Y, 50, 150)
    const tie = T.MathUtils.smoothstep(-Z, 78, 126)
    const X = x * sx * 1.018
    const lift = i === 2 ? 32 * tie + 7 * crown : i === 3 ? 10 * crown : 3 * crown
    if (i === 3) {
      // Comb the asymmetric bob over the temple, leaving both eyes clear.
      // Work around the skull so the ends stay the same distance from the face.
      const ease = T.MathUtils.smoothstep
      const sweep = .88 * ease(Y, -42, 30) * (1 - ease(Y, 47, 105))
      const az = Math.atan2(X / .88, Z)
      const turn = sweep * ease(az, -1.61, .03) * (1 - ease(az, .32, .60))
      const radius = Math.hypot(X / .88, Z)
      return [.88 * radius * Math.sin(az - turn), Y + 2 + lift + 13 * turn, radius * Math.cos(az - turn)]
    }
    const length = i === 4 ? 1 - .37 * tail : 1
    return [X, Y * length + 2 + lift, Z - (i === 2 || i === 4 ? tail * 38 : 0)]
  }, true)
  // Drop the clear outer cornea. Its UV patch is opaque in a JPEG and would hide the iris.
  const eyes = proxy('eyes/high-poly', [neutral])
  eyes.faces = eyes.faces.filter((q) => q.every(([, j]) => eyes.tex[j][1] > 0.16 || eyes.tex[j][0] < 0.84))
  // Derive the orbital pivots from the fitted mesh, then rotate both eyes
  // together. Small-angle tangent vectors work for either sign of the gaze.
  const orbit = eyes.positions[0].map(([x]) => Math.abs(x * sx))
  const eyeX = (Math.min(...orbit) + Math.max(...orbit)) * 0.5
  eyes.positions = Array(3).fill(eyes.positions[0])
  piece(
    'Eyes' + i,
    eyes,
    (p, pose) => {
      const [x, y, z] = fit(p)
      const dx = x - Math.sign(x) * eyeX
      const yaw = (pose === 1 ? 0.085 : 0) - Math.sign(x) * 0.017
      const pitch = pose === 2 ? 0.042 : 0
      return [x + yaw * (z - 76), y + pitch * (z - 76), z + 1.7 - yaw * dx - pitch * (y - 47)]
    },
    true,
    ['gazeX', 'gazeY'],
  )
  piece(
    'Brows' + i,
    proxy('eyebrows/eyebrow' + browNames[i], poses),
    (p) => {
      const v = fit(p)
      const arch = Math.exp(-(((Math.abs(v[0]) - 37) / 12) ** 2))
      v[1] += (v[1] - 57) * [0.38, 0.12, 0.16, 0.17, 0.08][i]
      v[1] += [2.75, 1.5, 3.4, 2.55, 2.3][i] * (1 - T.MathUtils.smoothstep(Math.abs(v[0]), 10, 40))
      v[1] += arch * [1.3, 0.4, 1.1, 1.3, 0.9][i]
      v[2] += 0.62
      return v
    },
    true,
    expressions,
  )
  piece('Lashes' + i, proxy('eyelashes/eyelashes01', poses), fit, false, expressions)
}
for (const id of browNames)
  fs.copyFileSync(
    join(extras, 'eyebrows/eyebrow' + id, 'eyebrow' + id + '.png'),
    join(output, 'brow' + id + '.png'),
  )
fs.copyFileSync(join(extras, 'eyelashes/eyelashes01/eyelashes01.png'), join(output, 'lashes.png'))

// GLTFExporter only needs the array-buffer path for this texture-free geometry.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const out = await new GLTFExporter().parseAsync(scene, { binary: true })
fs.writeFileSync(join(output, 'heads.glb'), new Uint8Array(out))
console.log(
  scene.children.map((m) => m.name + ' ' + m.geometry.attributes.position.count).join(', '),
  out.byteLength,
)
