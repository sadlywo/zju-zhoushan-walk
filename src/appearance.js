import * as T from 'three'
import { faces, defaultFace, wearFace } from './faces.js'

export const looks = [
  { name: '晴海', color: '#3982b9' },
  { name: '松风', color: '#39746a' },
  { name: '落樱', color: '#dc8f96' },
]

const styles = [
  {
    shirt: '#e8eeec',
    trim: '#2a5781',
    pants: '#293c54',
    hair: '#23212a',
    pack: ['#20344d', '#35618e', '#182537', '#467eaa', '#e9ad5e'],
  },
  {
    shirt: '#35695f',
    trim: '#d4dbb1',
    pants: '#41434a',
    hair: '#372722',
    pack: ['#343538', '#484e50', '#1c2226', '#657069', '#ef983d'],
  },
  {
    shirt: '#e19498',
    trim: '#fff7e0',
    pants: '#5b5e79',
    hair: '#482e2a',
    pack: ['#866152', '#d2b597', '#563c35', '#e2c8ac', '#b74456'],
  },
]
const color = (hex) => new T.Color(hex)
const vec = (x, y, z) => new T.Vector3(x, y, z)
const { PI, sin, cos, abs, exp } = Math
const { smoothstep, lerp, clamp } = T.MathUtils
const bell = (x) => exp(-x * x)

// The GLB uses a single skinned mesh, with duplicate positions at UV seams.
// Label connected pieces once in bind space. Keep all skin/sole vertex indices.
function components({ attributes: { position }, index }) {
  const ids = Uint16Array.from({ length: position.count }, (_, i) => i)
  function find(i) {
    while (i !== ids[i]) {
      ids[i] = ids[ids[i]]
      i = ids[i]
    }
    return i
  }
  function join(a, b) {
    a = find(a)
    b = find(b)
    ids[Math.max(a, b)] = Math.min(a, b)
  }
  const positions = new Map()
  for (let i = 0; i < ids.length; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].join(',')
    if (positions.has(key)) join(i, positions.get(key))
    else positions.set(key, i)
  }
  const triangles = index.array
  for (let i = 0; i < triangles.length; i += 3) {
    join(triangles[i], triangles[i + 1])
    join(triangles[i], triangles[i + 2])
  }
  return ids.map((_, i) => find(i))
}

const parts = {
  head: 120,
  hands: [1996, 2838],
  shoes: [4309, 5258],
  trousers: 6197,
  sweater: 10278,
  hood: 15848,
  cords: [16410, 16573],
  hair: 16761,
  eyes: [19059, 19267],
}
const originals = new WeakMap()
const uniforms = new WeakMap()

function tailor(body) {
  const { geometry, material } = body
  // SkeletonUtils.clone shares attributes, even when the cloned visitor is
  // already wearing a different outfit. Cache both the source and fitted bone attributes.
  const key = geometry.attributes.skinIndex
  if (originals.has(key)) return originals.get(key)
  const labels = components(geometry)
  const removed = new Set([0, parts.head, parts.hair, ...parts.eyes])
  const index = new T.BufferAttribute(
    geometry.index.array.filter((i) => !removed.has(labels[i])),
    1,
  )
  const cloth = material.clone()
  cloth.color.setScalar(1)
  cloth.roughness = 0.88
  const attributes = fitInseam(geometry.attributes, index, labels)
  const source = { labels, index, cloth, attributes, fits: [] }
  originals.set(attributes.skinIndex, source)
  originals.set(key, source)
  return source
}

// Smooth the denim gusset across duplicate UV vertices. Otherwise neighbouring
// triangles pull apart as the two knees swing in opposite directions.
function fitInseam(attributes, index, labels) {
  const lookup = new Map(),
    nodes = []
  const p = attributes.position
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] !== parts.trousers) continue
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    if (abs(x) > 0.15 || y < -0.4 || y > 0.08) continue
    const key = [x, y, z].join(',')
    if (!lookup.has(key)) {
      const a =
        smoothstep(-y, 0.01, 0.1) * (1 - smoothstep(-y, 0.26, 0.36)) * (1 - smoothstep(abs(x), 0.04, 0.126))
      lookup.set(key, { v: [x, y, z, 0, 0], a, near: new Set() })
    }
    const node = lookup.get(key)
    for (let j = 0; j < 4; j++) {
      const id = attributes.skinIndex.getComponent(i, j)
      if (id === 47 || id === 51) node.v[id === 47 ? 3 : 4] = attributes.skinWeight.getComponent(i, j)
    }
    nodes[i] = node
  }
  for (let j = 0; j < index.count; j += 3) {
    for (let k = 0; k < 3; k++) {
      const a = nodes[index.array[j + k]],
        b = nodes[index.array[j + ((k + 1) % 3)]]
      if (a && b) {
        a.near.add(b)
        b.near.add(a)
      }
    }
  }
  const inner = [...lookup.values()].filter((n) => n.a > 0 && n.near.size)
  for (let pass = 0; pass < 16; pass++) {
    for (const n of inner) {
      n.next = n.v.map((v, k) => {
        let sum = 0
        for (const other of n.near) sum += other.v[k]
        return lerp(v, sum / n.near.size, n.a * (k > 2 ? 0.7 : 0.36))
      })
    }
    for (const n of inner) n.v = n.next
  }
  const position = new T.BufferAttribute(new Float32Array(labels.length * 3), 3)
  const skinIndex = new T.BufferAttribute(new Uint8Array(labels.length * 4), 4)
  const skinWeight = new T.BufferAttribute(new Float32Array(labels.length * 4), 4)
  for (let i = 0; i < labels.length; i++) {
    if (nodes[i]?.a > 0) {
      const [x, y, z, l, r] = nodes[i].v
      position.setXYZ(i, x, y, z)
      skinIndex.setXYZW(i, 47, 51, 0, 0)
      skinWeight.setXYZW(i, l, r, 1 - l - r, 0)
    } else {
      position.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i))
      for (let j = 0; j < 4; j++) {
        skinIndex.setComponent(i, j, attributes.skinIndex.getComponent(i, j))
        skinWeight.setComponent(i, j, attributes.skinWeight.getComponent(i, j))
      }
    }
  }
  // Keep brightly coloured seam allowances in the albedo atlas from
  // bleeding through between the legs at grazing angles.
  const uv = new T.BufferAttribute(new Float32Array(labels.length * 2), 2)
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] === parts.trousers) uv.setXY(i, 0.121 + 0.074 * p.getX(i), 0.7 + 0.212 * p.getY(i))
    else uv.setXY(i, attributes.uv.getX(i), attributes.uv.getY(i))
  }
  return { ...attributes, position, skinIndex, skinWeight, uv }
}

function fit({ labels, attributes }, look) {
  const pos = new T.Float32BufferAttribute(new Float32Array(labels.length * 3), 3)

  const slim = look === 2
  for (let i = 0; i < labels.length; i++) {
    const part = labels[i]
    const src = attributes.position
    const x = src.getX(i),
      y = src.getY(i),
      z = src.getZ(i),
      side = Math.sign(x),
      a = abs(x)
    pos.setXYZ(i, x, y, z)
    if (part === parts.sweater) {
      // Project onto the diagonal centreline of each sleeve in the A pose.
      const arm = smoothstep(a, 0.18, 0.29),
        along = (a - y + 0.812) / 2
      const width = (a + y - 0.81) * 0.5,
        radius = arm * (slim ? 0.28 : 0.18) * bell((along - 0.285) / 0.19)
      const chest = (slim ? -0.052 : 0.078) * bell((y - 0.24) / 0.155)
      pos.setXYZ(
        i,
        x * (1 + chest * (1 - arm)) - side * width * radius,
        y - width * radius - 0.017 * arm * bell((along - 0.245) / 0.085),
        z - (z + 0.038) * radius,
      )
    } else if (part === parts.trousers) {
      // Straight leg and elastic cuff above the sneaker, retaining the UV seams.
      const ankle = smoothstep(-y, 0.48, 0.89)
      const cut = (slim ? 0.08 : 0.02) * smoothstep(-y, 0.17, 0.44) - 0.11 * bell((y + 0.73) / 0.18)
      pos.setXYZ(i, x - cut * (x - side * 0.106), y + 0.057 * ankle, z - cut * (z + 0.038))
    }
  }
  return pos
}

function outfit(body, look, shirt, tone) {
  const source = tailor(body)
  const { labels, cloth, fits } = source
  let geometry = uniforms.get(body)
  if (!geometry) {
    geometry = new T.BufferGeometry()
    Object.assign(geometry.attributes, source.attributes)
    geometry.setIndex(source.index)
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(labels.length * 3), 3))
    uniforms.set(body, geometry)
  }
  geometry.setAttribute('position', (fits[look] ??= fit(source, look)))
  const data = geometry.attributes.color
  const style = styles[look]
  const jacket = (shirt?.clone() ?? color(style.shirt)).multiplyScalar(4.85)
  const trim = color(style.trim).multiplyScalar(4.85)
  const pants = color(style.pants).multiply(new T.Color(38, 19.5, 7))
  const skin = color(tone).multiply(new T.Color(1.18, 1.75, 2.15))
  const white = color('#ffffff')
  const tint = color('#ffffff')
  const old = source.attributes.position
  for (let i = 0; i < labels.length; i++) {
    const part = labels[i],
      x = abs(old.getX(i)),
      y = old.getY(i),
      z = old.getZ(i)
    tint.copy(white)
    if (part === parts.sweater || part === parts.hood) {
      tint.copy(jacket)
      const wrist = (x - y + 0.812) / 2
      const cuff = x > 0.28 && wrist > 0.577
      if (cuff || (x < 0.26 && y < 0.021)) tint.multiplyScalar(0.86)
      if (part === parts.hood) tint.multiplyScalar(0.87)
    } else if (part === parts.trousers) tint.copy(pants)
    else if (parts.cords.includes(part)) tint.copy(y < 0.506 ? color(style.trim) : color('#f9f0da'))
    else if (parts.hands.includes(part)) tint.copy(skin)
    else if (
      parts.shoes.includes(part) &&
      y > -0.96 &&
      (z < -0.083 || (z > 0.013 && z < 0.061 && y < -0.922))
    )
      tint.copy(look === 2 ? jacket : trim).multiplyScalar(0.23)
    data.setXYZ(i, tint.r, tint.g, tint.b)
  }
  data.needsUpdate = true
  body.geometry = geometry
  body.material = cloth
  embroidery(body, source, look)
}

// Additional meshes use millimetres in head/bag local coordinates. Swap their
// shared geometry without attaching duplicate children to cloned skeletons.
function attach(bone, name, geometry, material) {
  let node = bone.children.find((child) => child.name === name)
  if (!node) {
    node = new T.Mesh(geometry, material)
    node.name = name
    node.scale.setScalar(0.001)
    node.castShadow = node.receiveShadow = true
    bone.add(node)
  }
  node.geometry = geometry
  node.material = material
  return node
}

const collections = new Map()
export function dress(root, index, options = {}) {
  const body = root.getObjectByName('casual-walker')
  if (!body) return
  const look = styles[index] ? index : 0
  const hat = options.npc && ['cap', 'both'].includes(options.gear)
  const cap = root.getObjectByName('Baseball_cap')
  const bag = root.getObjectByName('Daypack')
  cap.visible = !!hat
  bag.visible = !options.npc || ['bag', 'both'].includes(options.gear)
  const face = Number.isInteger(options.face) && faces[options.face] ? options.face : defaultFace(look)
  const tone = faces[face].tone
  outfit(body, look, options.shirt, tone)
  const key = look + ':' + face
  let set = collections.get(key)
  if (!set) {
    set = collection(look, tone)
    collections.set(key, set)
  }
  const head = root.getObjectByName('head')
  wearFace(root, head, face)
  attach(root.getObjectByName('neck'), 'Collar', set.neck, set.solid)
  const hairKey = look + (hat ? 3 : 0)
  attach(head, 'Hair', (haircuts[hairKey] ??= hairstyle(look, hat)), hairMaterial())
  attach(head, 'Jewellery', set.detail, set.solid).visible = look !== 0
  luggage(bag, cap, look)
}

// Parametric surfaces share one draw call per opaque accessory group.
class Surface {
  p = []
  c = []
  uv = []
  indices = []
  grid(cols, rows, sample) {
    const start = this.p.length / 3
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const [p, col, u = 0, v = 0] = sample(i / cols, j / rows)
        this.p.push(p.x, p.y, p.z)
        this.c.push(col.r, col.g, col.b)
        this.uv.push(u, v)
        if (i && j) {
          const b = start + j * (cols + 1) + i,
            a = b - cols - 1
          this.indices.push(a - 1, a, b, b, b - 1, a - 1)
        }
      }
    }
    return this
  }

  oval(hex, x, y, z, rx, ry, rz) {
    const base = color(hex)
    this.grid(16, 10, (u, v) => {
      const a = u * PI * 2,
        b = (v - 0.5) * PI
      return [vec(x + rx * sin(a) * cos(b), y + ry * sin(b), z + rz * cos(a) * cos(b)), base]
    })
  }

  stroke(hex, r, points, steps = 20) {
    const line = new T.CatmullRomCurve3(points.map((p) => vec(...p)))
    const { normals, binormals } = line.computeFrenetFrames(steps, false)
    const base = color(hex)
    this.grid(7, steps, (u, v) => {
      const a = u * PI * 2,
        i = Math.round(v * steps)
      return [
        line
          .getPointAt(v)
          .addScaledVector(normals[i], r * cos(a))
          .addScaledVector(binormals[i], r * sin(a)),
        base,
      ]
    })
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

// Interpolate the neck profile from the collar to the jaw.
function section(rows, y) {
  const i = Math.max(
    1,
    rows.findIndex((row) => row[0] >= y),
  )
  const b = rows[i - 1],
    c = rows[i],
    a = rows[i - 2] || b,
    d = rows[i + 1] || c
  const t = (y - b[0]) / (c[0] - b[0])
  return b.slice(1).map((v, j) => {
    const k = j + 1
    const m = ((c[k] - a[k]) / (c[0] - a[0])) * (c[0] - b[0])
    const n = ((d[k] - b[k]) / (d[0] - b[0])) * (c[0] - b[0])
    return lerp(v, c[k], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m - t * n)
  })
}

const haircuts = []
const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 })
function collection(look, tone) {
  const neck = new Surface()
  const profile = [
    [-19, 124, 3, 75],
    [16, 108, 8, 77],
    [49, 77, 11, 69],
    [82, 51, 10, 53],
    [125, 46, 8, 49],
    [179, 48, 8, 48],
  ]
  const skin = color(tone)
  neck.grid(36, 24, (u, v) => {
    const y = lerp(-19, 179, v),
      a = PI * 2 * (u - 0.5)
    const [r, c, d] = section(profile, y)
    const occlusion = 0.37 * bell((y - 119) / 41) + 0.2 * bell((y - 52) / 18)
    const tint = skin.clone().multiplyScalar(0.67 + 0.14 * cos(a) - occlusion + 0.042 * cos(5 * a))
    return [vec(r * sin(a) * (look === 2 ? 0.92 : 1), y, c + d * cos(a)), tint]
  })
  const detail = new Surface()
  for (const s of [-1, 1]) {
    const mirror = (pts) => pts.map(([x, y, z]) => [s * x, y, z])
    if (look === 2) {
      detail.oval('#f9edd3', 79 * s, 16, 14, 3.2, 3.5, 3.4)
      detail.oval('#dab77b', 79 * s, 10, 15, 1.9, 4, 1.8)
    }
    if (look === 1) {
      const frame = []
      for (let j = 0; j <= 28; j++) {
        const t = (j * PI) / 14,
          x = 33 + 24 * cos(t) * (1 + 0.1 * sin(t))
        frame.push([x * s, 47 + 20 * sin(t), 111 - 0.17 * (x - 35)])
      }
      detail.stroke('#342c2b', 1.5, frame, 36)
      detail.stroke(
        '#4c4131',
        1.4,
        mirror([
          [56, 52, 107],
          [65, 52, 99],
          [76, 53, 40],
          [78, 57, 6],
          [78, 43, -8],
        ]),
      )
      detail.oval('#cba974', 58 * s, 52, 106, 3.2, 1.7, 1.8)
    }
  }
  if (look === 1)
    detail.stroke('#674e34', 1.3, [
      [-10, 51, 115],
      [0, 55, 117],
      [10, 51, 115],
    ])
  return {
    neck: neck.geometry(),
    detail: detail.geometry(),
    solid,
  }
}

// Fine strands follow the UV direction of each swept lock. Keep the noise
// stable as the head rotates, and use mipmaps at normal walking distances.
let fibers
function hairMaterial() {
  if (fibers) return fibers
  const width = 256,
    height = 128
  const data = new Uint8Array(width * height * 4)
  let seed = 2437
  const grain = Array.from({ length: width }, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = y / height
      const p = x + 3 * sin(0.124 * x + 5 * t) + 1.3 * cos(0.28 * x - 4 * t) + width
      const sample = Math.floor(p),
        f = p - sample
      const strand = lerp(grain[sample % width], grain[(sample + 1) % width], f)
      const value = 65 + 152 * strand + 32 * sin(10 * t + cos(p * 0.22))
      data.set([value, value, value, 255], (y * width + x) * 4)
    }
  }
  const map = new T.DataTexture(data, width, height)
  map.wrapS = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  fibers = new T.MeshStandardMaterial({
    color: new T.Color(1.7, 1.65, 1.59),
    map,
    vertexColors: true,
    roughness: 0.62,
  })
  return fibers
}

function hairstyle(look, cap) {
  const base = color(styles[look].hair)
  const hair = new Surface()
  const waves = (a, t) => sin(a * 21 + 3 * t) + 0.4 * cos(a * 32 - t)
  function crown(a, t) {
    const front = smoothstep(cos(a), 0.23, 0.86)
    const hem = lerp(41 + 49 * cos(a), cap ? 106 : look === 1 ? 117 : 107, front)
    const phi = Math.acos((hem + 4 * waves(a, 1) - 86) / 117) * t
    const r = sin(phi) * (1 + 0.011 * waves(a, t))
    return vec(
      (cap ? 82 : 88) * r * sin(a),
      86 + (cap ? 109 : 117) * cos(phi),
      -4 + (cos(a) > 0 ? 112 : cap ? 111 : 121) * r * cos(a),
    )
  }
  hair.grid(82, 26, (u, v) => {
    const a = (u - 0.5) * PI * 2
    return [crown(a, 1 - v), base.clone().multiplyScalar(0.68 + 0.09 * waves(a, 1 - v)), u * 6, v]
  })
  // Tapered locks follow the curvature of the head. The section's short axis
  // stays normal to the scalp while its long axis fans out along the part.
  function lock(points, w, d, shade = 1, outward = null, steps = 13) {
    const curve = new T.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : vec(...p))))
    const centre = vec(0, 86, 0)
    let p, normal, side
    const frames = []
    hair.grid(13, steps, (u, t) => {
      if (u === 0) {
        p = curve.getPoint(t)
        const tangent = curve.getTangent(t)
        side = vec()
          .crossVectors(tangent, outward || p.clone().sub(centre))
          .normalize()
        normal = vec().crossVectors(side, tangent).normalize()
        frames.push({ p, side, normal })
      }
      const a = u * PI * 2
      const size = (0.52 + 0.65 * sin(t * PI)) * (1 - t ** 3)
      const q = p
        .clone()
        .addScaledVector(side, w * size * sin(a))
        .addScaledVector(normal, d * size * cos(a))
      const light = 0.81 + 0.24 * sin(PI * t) + 0.18 * cos(a) + 0.08 * sin(a * 5 + t)
      return [q, base.clone().multiplyScalar(shade * light), u, t]
    })
    if (cap || w < 4) return
    // Vary the tips of the fine outer strands to break up the silhouette.
    for (let j = 0; j < 6; j++) {
      const sign = j % 2 ? 1 : -1
      const bend = sin(2.3 * j + w)
      hair.grid(2, steps, (u, t) => {
        const { p, side, normal } = frames[Math.round(t * steps)]
        const theta = sign * (0.16 + j * 0.25 + 0.24 * sin(4 * t + j + w))
        const taper = (0.52 + 0.65 * sin(t * PI)) * (1 - t ** 3)
        const tip = (0.65 - u) * 1.8 * (1 - t * t)
        const q = p
          .clone()
          .addScaledVector(side, sin(theta) * (w * taper + (2.8 + bend) * t) + tip)
          .addScaledVector(normal, cos(theta) * (d * taper + 1.6 * t) + (0.62 - u) * tip)
          .addScaledVector(vec(0, -1, 0), (2 + 3 * bend) * t ** 5)
        return [q, base.clone().multiplyScalar(shade * (0.92 + 0.25 * bend)), 0.03 * u + j * 0.11, t]
      })
    }
  }
  // Around the nape and ears. Shorter sideburns tuck below the brim.
  const step = cap ? 0.275 : 0.19
  for (let a = 1.08; a <= 2 * PI - 0.97; a += step) {
    const drift = 0.09 * sin(6 * a)
    const end = crown(a, 1)
    end.x *= 0.87
    end.z *= 0.82
    end.y -= 4 + 8 * sin(21 * a)
    lock(
      [crown(a + drift, 0.14), crown(a + drift, 0.44), crown(a, 0.72), crown(a - drift * 0.5, 0.88), end],
      15,
      cap ? 3 : 8,
      0.74 + 0.16 * cos(15 * a),
    )
  }
  for (const s of [-1, 1]) {
    lock(
      [
        [61 * s, 138, 20],
        [79 * s, 96, 40],
        [76 * s, 58, 34],
        [72 * s, 27, 29],
      ],
      13,
      7,
      0.91,
    )
    lock(
      [
        [70 * s, 133, 9],
        [80 * s, 81, 11],
        [78 * s, 58, 28],
        [75 * s, 29, 21],
      ],
      10,
      5,
      0.72,
    )
    if (!cap) {
      lock(
        [
          [28 * s, 184, 14],
          [75 * s, 153, 41],
          [87 * s, 100, 37],
          [80 * s, 57, 6],
        ],
        19,
        10,
        0.89,
      )
      lock(
        [
          [49 * s, 159, 72],
          [75 * s, 132, 73],
          [83 * s, 95, 45],
          [79 * s, 55, 27],
        ],
        16,
        11,
        0.99,
      )
    }
  }
  if (cap) {
    lock(
      [
        [-65, 119, 57],
        [-65, 94, 67],
        [-44, 70, 85],
      ],
      14,
      4,
    )
    lock(
      [
        [42, 116, 93],
        [58, 80, 77],
        [68, 58, 49],
      ],
      12,
      4,
    )
  } else if (look === 1) {
    // Raised side part swept from the right.
    for (let j = 0; j < 7; j++) {
      const t = j / 6
      lock(
        [
          [22, 194 - 41 * t, 29 + 55 * t],
          [0, 200 - 83 * t, 55 + 59 * t],
          [-53, 168 - 83 * t, 66 + 36 * t],
          [-81 + 19 * t, 111 - 44 * t, 25 + 41 * t],
          [-81 + 9 * t, 84 - 26 * t, 4 + 43 * t],
        ],
        20 - 7 * t,
        14 - 4 * t,
        0.82 + 0.11 * sin(j * 2),
      )
    }
    lock(
      [
        [25, 175, 71],
        [18, 121, 118],
        [-26, 86, 114],
        [-56, 66, 81],
      ],
      12,
      8,
      1.06,
    )
    lock(
      [
        [25, 148, 99],
        [21, 121, 113],
        [3, 94, 113],
        [-29, 75, 104],
      ],
      6,
      5,
      1.1,
    )
    lock(
      [
        [20, 182, 24],
        [60, 174, 40],
        [79, 122, 42],
        [73, 62, 30],
      ],
      24,
      12,
    )
    lock(
      [
        [25, 169, 60],
        [54, 155, 87],
        [78, 110, 61],
        [79, 64, 28],
      ],
      20,
      14,
    )
    lock(
      [
        [26, 143, 84],
        [54, 119, 99],
        [65, 95, 74],
        [72, 55, 42],
      ],
      16,
      9,
    )
  } else {
    // Wispy asymmetric curtains. The ponytail has a lighter, narrower fringe.
    const split = look === 2 ? 0 : -9
    for (const s of [-1, 1]) {
      const flip = (pts) => pts.map(([x, y, z]) => [split + x * s, y, z])
      lock(
        flip([
          [34, 150, 72],
          [61, 126, 82],
          [73, 92, 71],
          [69, 68, 51],
        ]),
        17,
        11,
        0.92,
      )
      const shift = s === 1 ? 8 : 0
      lock(
        flip([
          [0, 182, 38],
          [31, 190, 65],
          [65, 158, 69],
          [80, 101, 61],
          [73, 53, 44],
        ]),
        21,
        13,
        0.87,
      )
      lock(
        flip([
          [3, 175, 44],
          [31, 167, 91],
          [63, 123, 92],
          [72, 84, 57],
          [75, 49, 30],
        ]),
        22,
        13,
        0.93,
      )
      lock(
        flip([
          [0, 162, 64],
          [18, 153, 106],
          [53, 113, 103],
          [65, 82, 77],
          [67, 58, 50],
        ]),
        17,
        10,
        1.02,
      )
      lock(
        flip([
          [0, 159, 71],
          [18, 126, 113],
          [46, 93, 104],
          [63, 64, 72],
        ]),
        14,
        9,
        0.94,
      )
      if (look === 2) {
        lock(
          flip([
            [6, 170, 55],
            [5, 138, 105],
            [21, 99, 113],
            [38, 71, 95],
          ]),
          8,
          6,
          1.08,
        )
        lock(
          flip([
            [12, 146, 84],
            [12, 116, 111],
            [24, 75, 109],
            [37, 55, 92],
          ]),
          4,
          3,
          0.87,
        )
        lock(
          flip([
            [58, 126, 68],
            [76, 74, 49],
            [64, 22, 66],
            [71, -40, 27],
          ]),
          8,
          5,
          1.02,
        )
        lock(
          flip([
            [61, 100, 57],
            [73, 65, 59],
            [62, 21, 63],
            [66, -17, 41],
          ]),
          3,
          3,
          1.15,
        )
      } else {
        lock(
          flip([
            [0, 177, 51],
            [9, 154, 106],
            [32, 122, 116],
            [51, 86 - shift, 98],
            [49, 66 - shift, 86],
          ]),
          15,
          12,
          1.08,
        )
        lock(
          flip([
            [-1, 146, 87],
            [10, 115, 117],
            [29, 85 - shift, 113],
            [41, 65 - shift, 96],
          ]),
          11,
          7,
          0.95,
        )
        lock(
          flip([
            [1, 130, 93],
            [7, 107, 119],
            [19, 82 - shift, 116],
            [16, 64 - shift, 105],
          ]),
          8,
          5,
          1.15,
        )
        lock(
          flip([
            [8, 190, 10],
            [35, 188, 76],
            [78, 139, 71],
            [90, 86, 34],
            [89, 74, 23],
          ]),
          11,
          8,
          1.01,
        )
        lock(
          flip([
            [25, 145, 106],
            [43, 106, 114],
            [55, 75, 95],
            [53, 54, 80],
          ]),
          5,
          4,
          0.83,
        )
      }
    }
    if (look === 2) {
      hair.oval(styles[look].hair, 0, 142, -110, 34, 31, 36)
      hair.oval('#b55360', 0, 141, -130, 29, 31, 16)
      for (let j = -3; j <= 3; j++) {
        const t = j / 3
        lock(
          [
            [0, 141, -128],
            [26 * t, 145, -150 + 8 * t * t],
            [38 * t, 104, -183 + 25 * t * t],
            [31 * t, 24, -168 + 17 * t * t],
            [33 * t, -55, -195 + 23 * t * t],
            [13 + 38 * t, -95 + 21 * t, -181 + 15 * t * t],
          ],
          15,
          17,
          0.88 + 0.1 * cos(j * 3),
          vec(0, 0, -1),
          22,
        )
      }
    }
  }
  return hair.geometry()
}

function graphic(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  paint(ctx)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.92,
    alphaTest: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
}

function waveMark(ctx, x, y, k) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  for (let j = 0; j < 3; j++) {
    ctx.fill(new Path2D('M-38 3 Q-24 -12 0 -3 T38 -5 Q25 13 0 5 T-38 3'))
    ctx.translate(0, 13)
  }
  ctx.restore()
}

// A skinned screen-print follows the chest and upper sleeves. Sharing the
// original joint influences makes it lie flat through all gait transitions.
function embroidery(body, source, look) {
  const patches = (source.patches ??= [])
  if (!patches[look]) {
    const geometry = new T.BufferGeometry()
    const { labels, attributes, index } = source
    const style = styles[look]
    const map = new T.BufferAttribute(new Float32Array(labels.length * 2), 2)
    const p = attributes.position
    for (let i = 0; i < labels.length; i++) {
      const x = p.getX(i),
        y = p.getY(i)
      if (abs(x) < 0.2) map.setXY(i, 0.25 + x * 1.98, (y - 0.26) * 3.52)
      else map.setXY(i, 0.75, 0.5 - ((abs(x) - y + 0.812) / 2 - 0.319) * 6)
    }
    const triangles = []
    for (let j = 0; j < index.count; j += 3) {
      const [a, b, c] = index.array.subarray(j, j + 3)
      if (labels[a] !== parts.sweater) continue
      const sleeve = abs(p.getX(a)) > 0.2
      if (
        [a, b, c].some((i) => (sleeve ? abs(p.getX(i)) <= 0.2 : abs(p.getX(i)) > 0.154 || p.getZ(i) < 0.01))
      )
        continue
      if ([a, b, c].every((i) => map.getY(i) < 0) || [a, b, c].every((i) => map.getY(i) > 1)) continue
      triangles.push(a, b, c)
    }
    geometry.setIndex(triangles)
    for (const key of ['normal', 'skinIndex', 'skinWeight']) geometry.setAttribute(key, attributes[key])
    geometry.setAttribute('position', source.fits[look])
    geometry.setAttribute('uv', map)
    const material = graphic(1024, 512, (c) => {
      c.fillStyle = style.trim
      c.textAlign = 'center'
      c.font = 'italic 900 112px Georgia, serif'
      c.fillText(['ZJU', '1897', 'ZJU'][look], 256, 221)
      waveMark(c, 256, 260, 1.18)
      c.font = 'bold 23px Arial, sans-serif'
      c.fillText(['ZHOUSHAN', 'ZHEJIANG', 'OCEAN'][look], 256, 339)
      c.fillRect(573, 197, 360, 78)
      c.fillStyle = look === 0 ? '#5c9baf' : style.trim
      c.fillRect(573, 286, 360, 19)
    })
    patches[look] = { geometry, material }
  }
  const { geometry, material } = patches[look]
  let decal = body.children.find((c) => c.name === 'Varsity')
  if (!decal) {
    decal = new T.SkinnedMesh(geometry, material)
    decal.name = 'Varsity'
    decal.frustumCulled = false
    decal.receiveShadow = true
    decal.bind(body.skeleton, body.bindMatrix)
    body.add(decal)
  }
  decal.geometry = geometry
  decal.material = material
}

const bags = new WeakMap()
function luggage(bag, cap, look) {
  const key = bag.geometry.attributes.normal
  if (!bags.has(key)) bags.set(key, { bag: bag.geometry, cap: cap.geometry, variants: [] })
  const original = bags.get(key)
  const style = styles[look]
  const [strap, body, seam, pocket, tag] = style.pack
  if (!original.variants[look]) {
    const swatches = [
      '#162638',
      '#234573',
      '#101929',
      '#2c5a8b',
      '#f6b65b',
      '#e4d4ae',
      '#bdae8c',
      '#baac8a',
    ].map(color)
    const palette = [strap, body, seam, pocket, tag, body, pocket, seam].map(color)
    function dye(source, isBag) {
      const g = new T.BufferGeometry()
      Object.assign(g.attributes, source.attributes)
      g.setIndex(source.index)
      const p = source.attributes.position
      const rgb = source.attributes.color
      const pos = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
      const attr = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
      const v = new T.Color()
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(rgb, i)
        const match = swatches.findIndex((c) => abs(c.r - v.r) + abs(c.g - v.g) + abs(c.b - v.b) < 0.006)
        if (match >= 0) v.copy(palette[match])
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i)
        const lift = isBag ? 0.0015 * smoothstep(y, 0.177, 0.25) * smoothstep(abs(x), 0.062, 0.097) : 0
        pos.setXYZ(i, x, y + lift, z)
        if (isBag) v.multiplyScalar(0.91 + 0.13 * smoothstep(y, -0.18, 0.19))
        attr.setXYZ(i, v.r, v.g, v.b)
      }
      g.setAttribute('position', pos)
      g.setAttribute('color', attr)
      return g
    }
    const label = graphic(512, 240, (c) => {
      c.fillStyle = seam
      c.fillRect(0, 0, 512, 240)
      c.fillStyle = look === 2 ? '#fff4de' : '#f0ead6'
      c.fillRect(13, 12, 486, 216)
      c.strokeStyle = strap
      c.lineWidth = 2
      c.setLineDash([11, 6])
      c.strokeRect(25, 24, 462, 192)
      c.fillStyle = body
      waveMark(c, 116, 96, 1.68)
      c.fillStyle = seam
      c.textAlign = 'center'
      c.font = '900 106px Georgia, serif'
      c.fillText('ZJU', 325, 137)
      c.font = 'bold 26px Arial, sans-serif'
      c.fillText('O C E A N   •   1 8 9 7', 318, 178)
    })
    const detail = new Surface()
    // Edge binding, zipper pulls and a small enamel pin on the outer pocket.
    for (const s of [-1, 1]) {
      detail.stroke(seam, 1.5, [
        [136 * s, -166, -270],
        [134 * s, -54, -268],
        [112 * s, -34, -275],
        [0, -35, -279],
      ])
      detail.stroke(strap, 2.2, [
        [93 * s, 151, -262],
        [102 * s, 88, -266],
        [102 * s, -32, -266],
      ])
      detail.stroke('#baad92', 1.2, [
        [28 * s, -181, -310],
        [83 * s, -181, -310],
        [100 * s, -170, -309],
        [100 * s, -103, -309],
      ])
    }
    detail.oval('#dcd4bd', -72, -129, -310, 20, 20, 3)
    detail.oval(tag, -72, -129, -313, 16, 16, 2)
    detail.oval('#fff2c6', -72, -127, -315, 8, 8, 1.5)
    detail.stroke(strap, 2.3, [
      [102, -102, -312],
      [57, -102, -312],
      [51, -93, -312],
    ])
    detail.stroke('#caa269', 2.3, [
      [82, -70, -317],
      [84, -90, -321],
      [78, -101, -318],
      [78, -87, -318],
    ])
    original.variants[look] = {
      bag: dye(original.bag, true),
      cap: dye(original.cap, false),
      label,
      patch: new T.PlaneGeometry(133, 61).rotateY(PI).translate(0, 81, -289),
      detail: detail.geometry(),
    }
  }
  const set = original.variants[look]
  bag.geometry = set.bag
  cap.geometry = set.cap
  attach(bag, 'Canvas label', set.patch, set.label).castShadow = false
  attach(bag, 'Binding', set.detail, solid)
}
