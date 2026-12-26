import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const TAU = Math.PI * 2
const vec = (x, y, z) => new THREE.Vector3(x, y, z)
const radial = (a, r, y) => vec(Math.cos(a) * r, y, Math.sin(a) * r)
const up = vec(0, 1, 0)
function randomStream(seed) {
  let state = seed >>> 0
  return (min = 0, max = 1) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return min + (max - min) * (state / 4294967296)
  }
}

// Paint one set of cutout branch textures, including the individual leaflets.
// Unit square coordinates, (0.5, 1) at the stem and (0.5, 0) at the tip.
function branchMap(kind) {
  const rand = randomStream(1023)
  const surface = document.createElement('canvas')
  surface.width = surface.height = 512
  const ctx = surface.getContext('2d')
  ctx.scale(512, 512)
  ctx.lineCap = 'round'
  function twig(x, y, x2, y2, width) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x2, y2)
    ctx.lineWidth = width
    ctx.strokeStyle = '#89765e'
    ctx.stroke()
  }
  function leaf(x, y, angle, length, width, light) {
    const lum = Math.min(255, Math.round(light * rand(0.74, 1.12)))
    ctx.fillStyle = `rgb(${lum},${lum},${Math.round(lum * rand(0.74, 1))})`
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const cx = x + dx * length * 0.48,
      cy = y + dy * length * 0.48
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(cx - width * dy, cy + width * dx, x + dx * length, y + dy * length)
    ctx.quadraticCurveTo(cx + width * dy, cy - width * dx, x, y)
    ctx.fill()
  }
  if (kind === 'willow') {
    for (let i = 0; i < 23; i++) {
      const startX = rand(0.09, 0.91),
        drift = rand(-0.08, 0.08)
      const phase = rand(0, TAU),
        len = rand(0.62, 0.99)
      let x = 0.5,
        y = 1
      for (let j = 1; j < 70; j++) {
        const t = j / 70,
          fall = Math.min(1, t * 5)
        const nx = 0.5 + fall * (startX - 0.5) + Math.sin(phase + t * 8) * 0.022 + t * drift
        const ny = 1 - len * t
        twig(x, y, nx, ny, 0.0025)
        x = nx
        y = ny
        leaf(
          x,
          y,
          -Math.PI / 2 + (j % 2 ? 1 : -1) * rand(0.25, 1.1),
          rand(0.032, 0.067),
          rand(0.006, 0.013),
          174 + t * 74,
        )
      }
    }
  } else if (kind === 'palm') {
    twig(0.5, 1, 0.5, 0.015, 0.015)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 51; i++) {
        const t = i / 52,
          y = 0.94 - 0.89 * t
        const w = Math.pow(Math.sin(Math.PI * t), 0.6) * rand(0.38, 0.49)
        const dx = w * side,
          dy = -Math.min(y - 0.01, rand(0.1, 0.25))
        leaf(0.5, y, Math.atan2(dy, dx), Math.hypot(dx, dy), rand(0.015, 0.028), 237)
      }
    }
  } else if (kind === 'pine') {
    twig(0.5, 1, 0.5, 0.02, 0.012)
    for (let i = 0; i < 34; i++) {
      const t = i / 34,
        y = 0.96 - t * 0.85
      const dx = (i % 2 ? -1 : 1) * (1 - t ** 1.6) * rand(0.28, 0.45)
      const dy = -Math.min(y * 0.62, rand(0.15, 0.34))
      twig(0.5, y, 0.5 + dx, y + dy, 0.005)
      for (let j = 0; j < 72; j++) {
        const k = j / 72
        leaf(
          0.5 + dx * k,
          y + dy * k,
          Math.atan2(dy, dx) + rand(-1.5, 1.5),
          rand(0.04, 0.092),
          rand(0.004, 0.014),
          154 + 88 * k,
        )
      }
    }
  } else {
    // Dense center fading to parted twigs along an uneven silhouette.
    twig(0.5, 0.79, 0.48, 0.38, 0.011)
    for (let i = 0; i < 48; i++) {
      const a = i * 2.4,
        spread = Math.sqrt(rand()) * (0.82 + Math.sin(a * 5) * 0.084)
      const x = 0.5 + Math.cos(a) * spread * 0.469
      const y = 0.45 + Math.sin(a) * spread * 0.446
      twig(0.5, 0.62 + (y - 0.45) * 0.72, x, y, 0.004)
      const tone = rand(177, 254)
      for (let j = 0; j < 22; j++) {
        const theta = rand(0, TAU),
          r = rand(0, 0.074)
        leaf(
          x + Math.cos(theta) * r,
          y + Math.sin(theta) * r,
          theta + rand(-0.7, 0.7),
          rand(0.024, 0.059),
          rand(0.014, 0.029),
          tone,
        )
      }
    }
  }
  const map = new THREE.CanvasTexture(surface)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function barkMap() {
  const surface = document.createElement('canvas')
  surface.width = 256
  surface.height = 512
  const ctx = surface.getContext('2d')
  const rand = randomStream(5126)
  ctx.fillStyle = '#e0ddd8'
  ctx.fillRect(0, 0, 256, 512)
  for (let i = 0; i < 4200; i++) {
    const x = rand(0, 256),
      y = rand(-80, 512)
    const length = rand(5, 68),
      width = rand(0.6, 5)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + rand(-4, 4), y + length * 0.5)
    ctx.lineTo(x + rand(-1, 1), y + length)
    ctx.lineWidth = width
    ctx.strokeStyle = rand() < 0.47 ? 'rgba(94,91,85,0.26)' : 'rgba(255,255,245,0.31)'
    ctx.stroke()
  }
  const map = new THREE.CanvasTexture(surface)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

// An entire species shares one mesh per material. Positions are in tree heights.
class Surface {
  positions = []
  colors = []
  uvs = []
  indices = []
  point(p, tint, u = 0, v = 0) {
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(tint.r, tint.g, tint.b)
    this.uvs.push(u, v)
  }
  strip(start, count) {
    for (let n = 0; n < count; n++) {
      const i = start + n * 2
      this.indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    }
  }
  stem(a, b, r, r2, sides = 5, color = 0x776249) {
    const dir = b.clone().sub(a).normalize()
    const basis = dir
      .clone()
      .cross(vec(1, 0, 0))
      .normalize()
    const first = this.positions.length / 3
    for (let i = 0; i <= sides; i++) {
      const offset = basis.clone().applyAxisAngle(dir, (-TAU * i) / sides)
      const tone = new THREE.Color(color).multiplyScalar(i % 2 ? 0.81 : 1)
      this.point(a.clone().addScaledVector(offset, r), tone, i / sides, a.y * 4)
      this.point(b.clone().addScaledVector(offset, r2), tone, i / sides, b.y * 4)
    }
    this.strip(first, sides)
  }
  // A bowed strip of foliage. Curvature keeps crowns visible from above.
  spray(origin, bearing, width, length, pitch, bend, light, steps = 2) {
    const first = this.positions.length / 3
    const side = radial(bearing + Math.PI / 2, width / 2, 0)
    const p = origin.clone()
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      if (i) {
        const tilt = pitch + (bend * (i - 0.5)) / steps
        p.addScaledVector(radial(bearing, Math.cos(tilt), Math.sin(tilt)), length / steps)
      }
      const tone = new THREE.Color(1, 1, 1).multiplyScalar(light * (0.61 + t * 0.47))
      this.point(p.clone().sub(side), tone, 0, t)
      this.point(p.clone().add(side), tone, 1, t)
    }
    this.strip(first, steps)
  }
  // Fold each leaf cluster around its center. The outside surface faces
  // the sun while the lower edge curls under the branch.
  tuft(center, angle, width, height, tilt, light, roll = 0) {
    const i = this.positions.length / 3
    const tangent = radial(angle - Math.PI / 2, width * 0.5, 0)
    const vertical = radial(angle, -Math.sin(tilt), Math.cos(tilt)).multiplyScalar(height * 0.5)
    const normal = radial(angle, Math.cos(tilt), Math.sin(tilt))
    tangent.applyAxisAngle(normal, roll)
    vertical.applyAxisAngle(normal, roll)
    const tint = new THREE.Color(1, 1, 1).multiplyScalar(light)
    const shade = tint.clone().multiplyScalar(0.61)
    this.point(center.clone().sub(tangent).sub(vertical), shade, 0, 0)
    this.point(center.clone().add(tangent).sub(vertical), shade, 1, 0)
    this.point(center.clone().add(tangent).add(vertical), tint, 1, 1)
    this.point(center.clone().sub(tangent).add(vertical), tint, 0, 1)
    this.point(center.clone().addScaledVector(normal, width * 0.215), tint, 0.5, 0.5)
    this.indices.push(i, i + 1, i + 4, i + 1, i + 2, i + 4, i + 2, i + 3, i + 4, i + 3, i, i + 4)
  }
  build() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }
}

function treeModel(kind) {
  const wood = new Surface(),
    crown = new Surface(),
    fringe = new Surface()
  const rand = randomStream(912)
  const willow = kind === 'willow'
  const base = vec(0, 0, 0)
  if (kind === 'shrub') {
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4,
        inner = i >= 7
      crown.tuft(
        radial(a, inner ? 0.16 : 0.49, inner ? 0.724 : rand(0.22, 0.4)),
        a,
        0.872,
        inner ? 0.82 : 0.989,
        inner ? 1.21 : rand(0.04, 0.52),
        rand(0.95, 1.3),
      )
    }
  } else if (kind === 'pine') {
    wood.stem(base, vec(0, 0.974, 0), 0.019, 0.002, 8)
    for (let k = 0; k < 8; k++) {
      const size = 0.32 - k * 0.029,
        y = 0.203 + k * 0.094
      for (let j = 0; j < 6; j++) {
        const bearing = (TAU * j) / 6 + k * 2.4
        crown.spray(
          vec(0, y + rand(0, 0.039), 0),
          bearing,
          size * 1.14,
          size * rand(0.74, 0.94),
          rand(-0.45, 0.19) + 0.082 * k,
          0.63,
          rand(1, 1.37),
        )
        if (j % 2 === 0 && k < 7) {
          crown.tuft(
            radial(bearing, size * 0.38, y + 0.05),
            bearing,
            size * 1.49,
            size * 0.82 + 0.084,
            rand(0.11, 0.54),
            rand(0.86, 1.24),
          )
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      crown.spray(vec(0, 0.82, 0), (TAU * i) / 3, 0.12, 0.19, 1.48, 0, 1.42, 1)
    }
  } else if (kind === 'palm') {
    const head = vec(0.019, 0.79, 0.012)
    for (let i = 0; i < 11; i++) {
      wood.stem(
        head.clone().multiplyScalar(i / 11),
        head.clone().multiplyScalar((i + 1) / 11),
        0.021 + 0.003 * Math.abs(i / 5 - 1),
        0.026,
        7,
        i % 2 ? 0x836345 : 0x8f7150,
      )
    }
    for (let i = 0; i < 17; i++) {
      const elevation = i / 17
      crown.spray(
        head,
        i * 2.4,
        rand(0.115, 0.176),
        rand(0.29, 0.425) - elevation * 0.04,
        0.06 + elevation * 1.51,
        -1.61,
        0.88 + elevation * 0.72,
        5,
      )
    }
  } else {
    const fork = vec(-0.011, willow ? 0.37 : 0.287, 0.01)
    const trunk = vec(0.019, 0.725, -0.013)
    const ankle = vec(0, 0.045, 0)
    wood.stem(base, ankle.clone().setY(0.049), 0.036, 0.024, 9)
    wood.stem(ankle, fork.clone().setY(fork.y + 0.004), 0.024, 0.017, 9)
    wood.stem(fork.clone().setY(fork.y - 0.006), trunk, 0.018, 0.006, 7)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4
      const elbow = radial(a, 0.098, fork.y + rand(0.08, 0.18))
      const tip = radial(a + rand(-0.26, 0.26), 0.199, rand(willow ? 0.7 : 0.54, 0.75))
      wood.stem(fork.clone().lerp(trunk, i * 0.045), elbow.clone().setY(elbow.y + 0.004), 0.012, 0.008)
      wood.stem(elbow.clone().setY(elbow.y - 0.005), tip, 0.0085, 0.003)
      wood.stem(elbow, radial(a + 0.65, 0.153, tip.y + 0.03), 0.005, 0.002, 4)
    }
    // Lower branches, rounded sides and an overlapping cap.
    for (let band = 0; band < 3; band++) {
      const count = [10, 8, 6][band]
      for (let i = 0; i < count; i++) {
        const a = (i * TAU) / count + band * 2.4
        const y = [willow ? 0.662 : 0.555, willow ? 0.761 : 0.716, 0.833][band]
        const length = [willow ? 0.247 : 0.414, willow ? 0.296 : 0.394, 0.317][band]
        const radius = [0.237, 0.228, 0.136][band] + rand(-0.027, 0.031)
        crown.tuft(
          radial(a, radius, y + rand(-0.041, 0.042)),
          a + rand(-0.37, 0.37),
          rand(0.3, 0.403),
          length * rand(0.91, 1.06),
          -0.077 + band * 0.41 + rand(-0.17, 0.17),
          rand(1.03, 1.33),
          rand(-1.03, 1.03),
        )
        if (!willow && band < 2) {
          crown.tuft(
            radial(a + 0.28, radius + 0.058, y + rand(-0.086, 0.073)),
            a + rand(-0.27, 1.07),
            rand(0.164, 0.218),
            0.196,
            rand(-0.12, 0.66),
            rand(1.16, 1.46),
            rand(-0.94, 0.94),
          )
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3
      crown.tuft(radial(a, 0.042, 0.913), a, 0.322, 0.318, 1.37, 1.33)
      crown.spray(radial(a, -0.245, 0.646), a, 0.54, 0.551, 0.61, -1.13, 1.03)
      crown.spray(radial(a, -0.032, 0.417), a, 0.556, 0.564, 1.32, 0.15, 1.08)
    }
    if (willow) {
      for (let i = 0; i < 19; i++) {
        const a = (i * TAU) / 19
        fringe.spray(
          radial(a, rand(0.11, 0.25), rand(0.742, 0.854)),
          a,
          rand(0.16, 0.26),
          rand(0.47, 0.685),
          -0.78,
          -1.28,
          rand(1, 1.53),
          3,
        )
      }
    }
  }
  return { wood, crown, fringe }
}

function furniture(kind) {
  const parts = []
  function part(geometry, color, x, y, z, tilt = 0) {
    geometry.rotateX(tilt).translate(x, y, z)
    const vertices = geometry.getAttribute('position').count
    const rgb = new THREE.Color(color)
    const colors = new Float32Array(vertices * 3)
    for (let i = 0; i < vertices; i++) rgb.toArray(colors, i * 3)
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    parts.push(geometry)
  }
  const steel = 0x34434b,
    trim = 0x9aa9a9
  const board = (w, h, d, ...args) => part(new THREE.BoxGeometry(w, h, d), ...args)
  if (kind === 'lamp') {
    const tube = (top, bottom, h) => new THREE.CylinderGeometry(top, bottom, h, 12)
    part(tube(0.154, 0.175, 0.132), steel, 0, 0.066, 0)
    part(tube(0.086, 0.11, 0.65), steel, 0, 0.426, 0)
    part(tube(0.089, 0.089, 0.062), trim, 0, 0.76, 0)
    part(tube(0.043, 0.072, 4.23), steel, 0, 2.89, 0)
    part(tube(0.038, 0.042, 0.83), steel, 0, 4.96, 0.375, 1.42)
    board(0.36, 0.093, 0.756, steel, 0, 5.02, 0.895)
    board(0.313, 0.039, 0.637, 0xfff5d5, 0, 4.961, 0.908)
  } else {
    const wood = [0x955b33, 0xb37441, 0x9b6138, 0xa46d42, 0xaa693b]
    for (const side of [-0.672, 0.672]) {
      for (const z of [-0.176, 0.176]) {
        board(0.072, 0.418, 0.067, steel, side, 0.202, z)
        board(0.103, 0.022, 0.11, steel, side, 0.011, z)
      }
      board(0.075, 0.067, 0.55, steel, side, 0.399, -0.012)
      board(0.056, 0.543, 0.059, steel, side, 0.628, -0.289, -0.189)
      board(0.043, 0.203, 0.045, steel, side, 0.543, 0.173)
      board(0.056, 0.042, 0.472, steel, side, 0.646, -0.038)
    }
    for (let i = 0; i < 5; i++) {
      board(1.8, 0.042, 0.088, wood[i], 0, 0.449, 0.208 - i * 0.104)
      if (i < 4) board(1.8, 0.08, 0.038, wood[4 - i], 0, 0.568 + i * 0.096, -0.224 - i * 0.018, -0.189)
    }
  }
  return mergeGeometries(parts)
}

const palettes = {
  camphor: [0x82ab58, 0x739e55, 0x6e995c, 0x90ae57, 0x729c47],
  willow: [0xadca5e, 0xa6bd57, 0x9fbf61],
  pine: [0x538965, 0x608e64, 0x58825a],
  autumn: [0xe79b42, 0xe27837, 0xeebb46, 0xd76131],
  palm: [0x81af52, 0x6fa449, 0x8db24c],
  shrub: [0x779e46, 0x698f49, 0x94b343, 0x588642],
}

function contactMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(10,15,8,0.56)')
  gradient.addColorStop(0.25, 'rgba(10,15,8,0.25)')
  gradient.addColorStop(1, 'rgba(10,15,8,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

export function createLandscape(scene, seed = 42) {
  const random = randomStream(seed)
  const groups = new Map()
  const contacts = []
  let built = false

  function place(kind, x, z, rot, sx, sy, sz, shadeW, shadeD = shadeW, y = 0) {
    const rotation = new THREE.Quaternion().setFromAxisAngle(up, rot)
    const matrix = new THREE.Matrix4().compose(vec(x, y, z), rotation, vec(sx, sy, sz))
    const palette = palettes[kind]
    const color =
      palette &&
      new THREE.Color(palette[Math.floor(random(0, palette.length))]).multiplyScalar(random(0.88, 1.13))
    if (!groups.has(kind)) groups.set(kind, [])
    groups.get(kind).push({ matrix, color })
    if (y === 0)
      contacts.push({
        matrix: new THREE.Matrix4().compose(vec(x, 0.029, z), rotation, vec(shadeW, 1, shadeD)),
      })
  }
  function tree(x, z, height = 7, type = 'camphor', y = 0) {
    const kind = Object.hasOwn(palettes, type) ? type : 'camphor'
    const width = height * random(0.88, 1.08)
    place(
      kind,
      x,
      z,
      random(0, TAU),
      width,
      height,
      width * random(0.93, 1.08),
      width * 0.71,
      width * 0.71,
      y,
    )
  }
  function shrub(x, z, size = 1, y = 0) {
    place('shrub', x, z, random(0, TAU), size, size * random(0.68, 0.95), size, size * 1.94, size * 1.94, y)
  }
  function lamp(x, z, rot = 0) {
    place('lamp', x, z, rot, 1, 1, 1, 0.93)
  }
  function bench(x, z, rot = 0) {
    place('bench', x, z, rot, 1, 1, 1, 2.65, 1.3)
  }
  function batch(name, entries, geometry, material, tinted = false, shadow = true) {
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length)
    mesh.name = 'landscape/' + name
    entries.forEach((entry, index) => {
      mesh.setMatrixAt(index, entry.matrix)
      if (tinted) mesh.setColorAt(index, entry.color)
    })
    mesh.castShadow = mesh.receiveShadow = shadow
    scene.add(mesh)
  }
  function finish() {
    if (built || !groups.size) return
    built = true
    const solid = new THREE.MeshLambertMaterial({ vertexColors: true })
    const bark = new THREE.MeshLambertMaterial({ vertexColors: true, map: barkMap() })
    const leaves = new Map()
    function foliage(kind) {
      if (!leaves.has(kind)) {
        leaves.set(
          kind,
          new THREE.MeshLambertMaterial({
            map: branchMap(kind),
            vertexColors: true,
            side: THREE.DoubleSide,
            alphaTest: 0.36,
          }),
        )
      }
      return leaves.get(kind)
    }
    for (const [kind, entries] of groups) {
      if (kind === 'lamp' || kind === 'bench') {
        batch(kind, entries, furniture(kind), solid)
        continue
      }
      const { wood, crown, fringe } = treeModel(kind)
      if (wood.indices.length) batch(kind + '/stem', entries, wood.build(), bark)
      const mapKind = kind === 'palm' || kind === 'pine' ? kind : 'broadleaf'
      batch(kind + '/leaves', entries, crown.build(), foliage(mapKind), true)
      if (fringe.indices.length) {
        batch(kind + '/fringe', entries, fringe.build(), foliage('willow'), true)
      }
    }
    if (contacts.length)
      batch(
        'contacts',
        contacts,
        new THREE.PlaneGeometry().rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: contactMap(), transparent: true, depthWrite: false }),
        false,
        false,
      )
    groups.clear()
    contacts.length = 0
  }
  return { tree, shrub, lamp, bench, finish }
}
