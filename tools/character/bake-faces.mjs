// Rebuild just the heads from MakeHuman hm08 CC0 data (see character/CREDITS.md).
// node tools/character/bake-faces.mjs path/to/makehuman/data path/to/system-assets
import fs from 'node:fs'
import { join, basename } from 'node:path'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

const [, , data, extras] = process.argv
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
      const rows = lines(join(data, 'targets', name + '.target')).filter((r) => /^\d/.test(r))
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
  const { position, normal } = g.attributes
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
    const skin = 1 - Math.min(0.74, cavity * 1.14) - 0.13 * T.MathUtils.smoothstep(p.y, 72, 118)
    const cheek =
      Math.exp(-(((Math.abs(p.x) - 42) / 21) ** 2 + ((p.y - 22) / 16) ** 2)) *
      T.MathUtils.smoothstep(p.z, 45, 75)
    const tint = cheek * 0.085
    colors.set([skin * 255, skin * (1 - tint) * 255, skin * (1 - tint * 0.78) * 255, 255], i * 4)
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 4, true))
}
const scene = new T.Scene()
const flat = new T.MeshStandardMaterial()
function piece(label, src, fit, subdivide, expressions = false) {
  let points = src.positions[0].map((_, i) => src.positions.flatMap((p) => fit(p[i])))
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
  if (label.startsWith('Skin')) complexion(g)
  if (expressions) {
    g.morphTargetsRelative = true
    g.morphAttributes.position = ['blink', 'smile'].map((name, j) => {
      const attr = new T.Float32BufferAttribute(
        positions.flatMap((p) => [0, 1, 2].map((k) => p[3 + 3 * j + k] - p[k])),
        3,
      )
      attr.name = name
      return attr
    })
  }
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
const profiles = [
  [
    'male',
    0.78,
    0.15,
    101,
    89,
    100,
    {
      'chin/chin-width-decr': 0.25,
      'head/head-oval': 0.18,
      'mouth/mouth-scale-horiz-decr': 0.16,
      'nose/nose-scale-horiz-decr': 0.25,
      'nose/nose-scale-depth-incr': 0.17,
    },
  ],
  [
    'male',
    0.52,
    0.04,
    105,
    92,
    103,
    {
      'head/head-square': 0.29,
      'chin/chin-width-incr': 0.32,
      'nose/nose-scale-depth-incr': 0.24,
      'mouth/mouth-upperlip-height-decr': 0.15,
      'mouth/mouth-lowerlip-height-decr': 0.12,
    },
  ],
  [
    'female',
    0.69,
    0.29,
    100,
    91,
    99,
    {
      'head/head-invertedtriangular': 0.13,
      'chin/chin-width-decr': 0.27,
      'chin/chin-triangle': 0.19,
      'nose/nose-scale-horiz-decr': 0.33,
      'nose/nose-point-up': 0.09,
      'mouth/mouth-scale-horiz-decr': 0.21,
    },
  ],
  [
    'female',
    0.92,
    0.41,
    104,
    87,
    99,
    {
      'head/head-round': 0.39,
      'chin/chin-height-decr': 0.23,
      'nose/nose-width3-decr': 0.11,
      'nose/nose-point-up': 0.16,
      'mouth/mouth-angles-up': 0.2,
    },
  ],
]
const browNames = ['004', '008', '002', '001']
for (const [i, [gender, asian, eye, sx, sy, sz, details]] of profiles.entries()) {
  const neutral = blend(base.pos, {
    ['macrodetails/asian-' + gender + '-young']: asian,
    ['macrodetails/caucasian-' + gender + '-young']: 1 - asian,
    'eyes/l-eye-scale-incr': eye,
    'eyes/r-eye-scale-incr': eye,
    'eyes/l-eye-height2-incr': 0.31,
    'eyes/r-eye-height2-incr': 0.31,
    'expression/units/asian/mouth-corner-puller': [0.39, 0.25, 0.33, 0.44][i],
    ...details,
  })
  const poses = [
    neutral,
    blend(neutral, {
      'expression/units/asian/eye-left-closure': 1,
      'expression/units/asian/eye-right-closure': 1,
    }),
    blend(neutral, { 'expression/units/asian/mouth-corner-puller': 0.45 }),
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
      x * sx * k * (1 - 0.32 * nape),
      86 + (Y - 86) * k,
      T.MathUtils.lerp(-4 + (Z + 4) * k, 9, nape * 0.63),
    ]
  }
  piece('Skin' + i, { positions: poses, faces: skinFaces, tex: skinTex }, fit, true, true)
  // Drop the clear outer cornea. Its UV patch is opaque in a JPEG and would hide the iris.
  const eyes = proxy('eyes/high-poly', [neutral])
  eyes.faces = eyes.faces.filter((q) => q.every(([, j]) => eyes.tex[j][1] > 0.16 || eyes.tex[j][0] < 0.84))
  piece(
    'Eyes' + i,
    eyes,
    (p) => {
      const placed = fit(p)
      placed[2] += 1.7
      return placed
    },
    true,
  )
  piece(
    'Brows' + i,
    proxy('eyebrows/eyebrow' + browNames[i], [neutral]),
    (p) => {
      const v = fit(p)
      v[1] += [3.25, 1.8, 3.4, 2.55][i] * (1 - T.MathUtils.smoothstep(Math.abs(v[0]), 10, 40))
      v[2] += 0.35
      return v
    },
    true,
  )
  piece('Lashes' + i, proxy('eyelashes/eyelashes01', poses), fit, false, true)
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
