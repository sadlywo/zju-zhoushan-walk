import * as THREE from 'three'
import { climate } from './nature.js'
import { broadleafFamilies, leafCycle, meadow } from './seasonNature.js'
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
  if (kind === 'ginkgo') {
    // Each leaf is a split fan attached by a petiole. Follow the main limbs
    // with short stalks so the sky still reads through the foliage.
    twig(.5,1,.5,.08,.014)
    for (let i=0; i<19; i++) {
      const side = i%2 ? -1 : 1
      const y0 = .96-i*.041
      const dx = side * rand(.24,.42) * Math.sin(.57 + .116*i)
      const dy = -Math.min(y0-.093,rand(.16,.31))
      twig(.5,y0,.5+dx,y0+dy,.005)
      for(let k=0;k<16;k++){
        const t = k/16, a = Math.atan2(dy,dx) + rand(.32,1.24)*(k%2 ? -1 : 1)
        const size=rand(.034,.066)
        const x=.5+t*dx, y=y0+t*dy
        const light=Math.round(rand(145,251))
        ctx.save()
        ctx.translate(x,y)
        ctx.rotate(a)
        ctx.scale(size,size)
        twig(0,0,.51,0,.027)
        ctx.fillStyle='rgb('+light+','+light+',164)'
        ctx.beginPath()
        ctx.moveTo(.40,0)
        ctx.quadraticCurveTo(.68,-.15,.84,-.58)
        ctx.quadraticCurveTo(1.23,-.30,1.2,-.06)
        ctx.lineTo(.99,0)
        ctx.lineTo(1.2,.06)
        ctx.quadraticCurveTo(1.23,.36,.84,.58)
        ctx.quadraticCurveTo(.68,.11,.40,0)
        ctx.fill()
        ctx.restore()
      }
    }
  } else if (kind === 'willow') {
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
    // Tapered twigs fan out from a fork, leaving openings between sprays.
    // Paint the two halves of each leaf separately along its raised midrib.
    const leaves = []
    twig(0.5, 0.91, 0.48, 0.35, 0.012)
    for (let i = 0; i < 17; i++) {
      const a = 2.4 * i, span = rand(0.29, 0.425)
      const x = 0.5 + Math.cos(a) * span, y = 0.47 + Math.sin(a) * span
      const rootY = 0.36 + (y - 0.05) * 0.54
      twig(0.49, rootY, x, y, 0.005)
      const light = rand(164, 228) - 34 * (y - 0.45)
      for (let j = 0; j < 8; j++) {
        const k = j / 8, u = 0.49 + (x - 0.49) * k, v = rootY + (y - rootY) * k
        const dir = a + (j % 2 ? 1 : -1) * rand(0.47, 1.3)
        const dx = Math.cos(dir) * 0.079, dy = Math.sin(dir) * 0.079
        if (Math.min(u + dx, 1 - u - dx, v + dy, 1 - v - dy) < 0.035) continue
        twig(u, v, u + dx, v + dy, 0.0026)
        for (let n = 0; n < 6; n++) {
          const theta = dir + (n % 2 ? 1 : -1) * rand(0.23, 1.61)
          const length = rand(0.034, 0.072)
          const px = u + dx * n / 6, py = v + dy * n / 6
          if (Math.min(px, 1 - px, py, 1 - py) < length) continue
          leaves.push([px, py, theta, length, light + rand(-29, 34)])
        }
      }
    }
    leaves.sort((a, b) => a[4] - b[4])
    for (const [x, y, a, length, light] of leaves) {
      const dx = Math.cos(a) * length, dy = Math.sin(a) * length
      const width = rand(0.21, 0.49)
      for (const side of [-1, 1]) {
        const n = Math.min(255, Math.round(light * (side === -1 ? 0.84 : 1.06)))
        ctx.fillStyle = `rgb(${Math.round(n * rand(0.88, 1.08))},${n},${Math.round(n * rand(0.69, 1.12))})`
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + dx * 0.43 - dy * side * width, y + dy * 0.43 + dx * side * width, x + dx, y + dy)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + dx * 0.87, y + dy * 0.87)
      ctx.strokeStyle = 'rgba(255,250,189,0.42)'
      ctx.lineWidth = 0.00125
      ctx.stroke()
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
  ctx.fillStyle = '#e6dfd4'
  ctx.fillRect(0, 0, 256, 512)
  // Linked furrows with one chipped light edge, broken by lichen and knots.
  for (let i = 0; i < 450; i++) {
    const x = rand(0, 256), y = rand(-80, 512), h = rand(12, 93)
    const points = Array.from({ length: 7 }, (_, j) => [x + rand(-3, 3) + 4 * Math.sin(j * 0.9), y + h * j / 6])
    const w = rand(0.4, 3)
    for (const offset of [-w, 0]) {
      ctx.beginPath()
      for (const [u, v] of points) ctx.lineTo(u + offset, v)
      ctx.lineWidth = w
      ctx.strokeStyle = offset ? 'rgba(255,243,207,0.49)' : 'rgba(42,32,30,0.45)'
      ctx.stroke()
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = rand(0, 256), y = rand(0, 512)
    for (let j = 0; j < 24; j++) {
      ctx.beginPath()
      ctx.ellipse(x + rand(-5, 5), y + rand(-9, 9), rand(0.3, 2), rand(0.6, 4), 0, 0, TAU)
      ctx.fillStyle = i % 4 ? 'rgba(245,255,224,0.33)' : 'rgba(74,90,32,0.39)'
      ctx.fill()
    }
  }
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
  ages = []
  age = 0
  point(p, tint, u = 0, v = 0) {
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(tint.r, tint.g, tint.b)
    this.uvs.push(u, v)
    this.ages.push(this.age)
  }
  strip(start, count) {
    for (let n = 0; n < count; n++) {
      const i = start + n * 2
      this.indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    }
  }
  stem(a, b, r, r2, sides = 5, color = 0x927e68) {
    const dir = b.clone().sub(a).normalize()
    const basis = dir
      .clone()
      .cross(vec(1, 0, 0))
      .normalize()
    const first = this.positions.length / 3
    for (let i = 0; i <= sides; i++) {
      const offset = basis.clone().applyAxisAngle(dir, (-TAU * i) / sides)
      const tone = new THREE.Color(color).multiplyScalar(i % 2 ? 0.9 : 1)
      this.point(a.clone().addScaledVector(offset, r), tone, i / sides, a.y * 5)
      this.point(b.clone().addScaledVector(offset, r2), tone, i / sides, (a.y + a.distanceTo(b)) * 5)
    }
    this.strip(first, sides)
    if (a.lengthSq() === 0) {
      // The underside of a trunk becomes visible when it breaks free.
      // Duplicate the rim so the cut face keeps a sharp edge against the bark.
      const center = this.positions.length / 3
      this.point(a, new THREE.Color(0xe8b57e), 0.5, 0.5)
      const wood = new THREE.Color(0xc78d54)
      for (let i = 0; i <= sides; i++) {
        const p = new THREE.Vector3().fromArray(this.positions, (first + i * 2) * 3)
        this.point(p, wood, 0.5 + p.x * 3, 0.5 + p.z * 3)
        if (i > 0) this.indices.push(center, center + i, center + i + 1)
      }
    }
  }
  // A bowed strip of foliage. Curvature keeps crowns visible from above.
  spray(origin, bearing, width, length, pitch, bend, light, steps = 2) {
    const first = this.positions.length / 3
    this.age = (this.age + .618034) % 1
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
    this.age = (this.age + .618034) % 1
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
    geometry.setAttribute('branchAge', new THREE.Float32BufferAttribute(this.ages, 1))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }
}

function treeModel(kind) {
  const wood = new Surface(),
    crown = new Surface(),
    fine = new Surface(),
    twigs = new Surface(),
    fringe = new Surface()
  const rand = randomStream(912)
  const willow = kind === 'willow'
  const base = vec(0, 0, 0)
  if (kind === 'shrub') {
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4,
        inner = i >= 7
      crown.tuft(
        radial(a, inner ? 0.16 : rand(0.33, 0.52), inner ? 0.637 : rand(0.22, 0.43)),
        a,
        1.04,
        inner ? 0.89 : 0.959,
        inner ? 1.21 : rand(0.04, 0.52),
        inner ? 1.48 : rand(0.71, 1.01),
      )
      const y = rand(0.31, 0.67)
      fine.tuft(radial(a, 0.572, y), a, 0.523, 0.58, rand(0.12, 0.78), rand(1.07, 1.61), a)
      fine.tuft(radial(a, 0.34, y + 0.184), a + 0.7, 0.515, 0.49, 1.13, rand(1.19, 1.72), a)
    }
  } else if (kind === 'ginkgo') {
    // Upright leader and ascending branches form a narrower, tiered crown.
    wood.stem(base,vec(.01,.36,.004),.025,.016,9)
    wood.stem(vec(.01,.35,.004),vec(-.008,.96,0),.017,.003,7)
    for(let k=0;k<18;k++){
      const a=k*2.4+rand(-.28,.28), t=k/18, y=.31+.52*t
      const reach=rand(.124,.20)*(1-.62*t)
      const origin=vec(.01-.016*t,y,.004)
      const shoulder=radial(a,reach*.58,y+.077)
      const tip=radial(a,reach,y+.14+rand(.0,.05))
      wood.stem(origin,shoulder,.009-.005*t,.004,4)
      twigs.stem(shoulder,tip,.004,.0016,4)
      crown.tuft(tip,a,.245-.102*t,.211-.055*t,.23,rand(.91,1.51),a)
      crown.spray(shoulder,a+.29,.268-.115*t,.213-.04*t,.86,.26,rand(.88,1.38))
      for(const side of [-1,1]){
        const fork=tip.clone().add(radial(a+side*1.33,rand(.035,.092),-.023))
        twigs.stem(shoulder,fork,.003,.001,4)
        fine.tuft(fork,a+side*.77,.126,.144,.88,1.36,a)
      }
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
    // Place supporting limbs first. Each fork carries an irregular spray of
    // leaves, with smaller sunlit clusters on the outer tips. Keep the same
    // silhouette at distance and add finer branches only as we get closer.
    const amber = kind === 'autumn'
    const bend = vec(-0.008, 0.175, 0.006)
    const fork = vec(0.005, willow ? 0.38 : amber ? 0.34 : 0.294, 0.004)
    const trunk = vec(-0.035, 0.765, 0.012)
    const flare = vec(-0.002, 0.041, 0.001)
    wood.stem(base, flare.clone().setY(0.043), 0.041, 0.026, 8)
    wood.stem(flare, bend.clone().setY(bend.y + 0.005), 0.026, 0.021, 8)
    wood.stem(bend, fork.clone().setY(fork.y + 0.007), 0.0215, 0.017, 8)
    wood.stem(fork, trunk, 0.017, 0.0045, 6)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4
      twigs.stem(radial(a, 0.014, 0.049), radial(a + 0.2, rand(0.039, 0.058), -0.009), 0.012, 0.005, 5, 0x75624f)
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + rand(-0.25, 0.25)
      const root = fork.clone().lerp(trunk, i / 11)
      const span = (amber ? 0.865 : 1) * rand(0.18, 0.265) * (1 - (i / 12) ** 2)
      const y = (willow ? 0.676 + i * 0.022 : 0.512 + i * 0.043) + rand(-0.034, 0.04)
      const tip = radial(a, span, y)
      const elbow = radial(a + rand(-0.29, 0.29), span * 0.53, root.y + (y - root.y) * rand(0.35, 0.66))
      const r = 0.012 - i * 0.00075
      wood.stem(root, elbow, r, r * 0.65, 4)
      twigs.stem(elbow, tip, r * 0.79, 0.002, 5)
      const width = rand(0.315, 0.394) * (amber ? 0.92 : 1)
      const height = width * (willow ? 0.68 : 0.9)
      // A pair of intersecting, folded branches gives a canopy volume both
      // from the ground and from the drone, without concentric rings.
      crown.tuft(tip, a, width, height, rand(-0.19, 0.48), 0.96 + i * 0.058, rand(-0.6, 0.6))
      crown.tuft(tip.clone().add(radial(a, -0.056, 0.026)), a + 1.4, width * 1.25,
        height * 1.19, rand(0.92, 1.36), 0.83 + i * 0.063, rand(-0.5, 0.5))
      for (const s of [-1, 1]) {
        const end = tip.clone().add(radial(a + s * 1.52, rand(0.06, 0.119), rand(-0.055, 0.086)))
        const reach = rand(0.182, 0.261)
        twigs.stem(elbow, end, r * 0.45, 0.0015, 4)
        fine.tuft(end, a + 0.89 * s, reach, reach * 0.89, rand(-0.28, 0.77), rand(1, 1.56), s * 0.61)
        fine.tuft(end.clone().add(radial(a, 0.053, rand(-0.047, 0.04))), a + s * 0.21,
          reach * 0.74, reach * 0.68, rand(-0.35, 0.82), rand(1.23, 1.7), s * 0.47)
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4
      crown.tuft(radial(a, 0.071, rand(0.768, 0.858)), a, 0.348, 0.319, 0.91, 1.46, a)
      crown.tuft(radial(a, 0.057, rand(0.53, 0.66)), a, 0.392, 0.395, 0.38, 0.81, a)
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
  return { wood, crown, fringe, twigs, fine }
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
  const tube = (top, bottom, h, rows = 1) => new THREE.CylinderGeometry(top, bottom, h, 12, rows)
  if (kind === 'lamp') {
    part(tube(0.154, 0.175, 0.132), steel, 0, 0.066, 0)
    part(tube(0.086, 0.11, 0.65), steel, 0, 0.426, 0)
    part(tube(0.089, 0.089, 0.062), trim, 0, 0.76, 0)
    part(tube(0.043, 0.072, 4.23), steel, 0, 2.89, 0)
    part(tube(0.038, 0.042, 0.83), steel, 0, 4.96, 0.375, 1.42)
    board(0.36, 0.093, 0.756, steel, 0, 5.02, 0.895)
    board(0.313, 0.039, 0.637, 0xfff5d5, 0, 4.961, 0.908)
  } else if (kind === 'pole') {
    // Tapered cast concrete, with weathering baked into the shared mesh.
    const shaft = tube(0.104, 0.19, 8.34, 72)
    part(shaft, 0xb8b6aa, 0, 4.17, 0)
    const grain = randomStream(1682)
    const colors = shaft.getAttribute('color')
    for (let i = 0; i < colors.count; i++) {
      const shade = grain(0.79, 1.13)
      colors.setXYZ(i, colors.getX(i) * shade, colors.getY(i) * shade, colors.getZ(i) * shade)
    }
    part(tube(0.105, 0.114, 0.08), trim, 0, 8.36, 0)
    for (let i = 0; i < 7; i++) {
      const r = 0.191 - i * 0.0014
      part(tube(r, r + 0.0014, 0.14), i % 2 ? 0xf7b92d : 0x2d3030, 0, 0.29 + i * 0.14, 0)
    }
    // Paired steel channels, diagonals, pins and glazed porcelain skirts.
    for (const y of [6.91, 7.73]) part(tube(0.135, 0.135, 0.107), steel, 0, y, 0)
    for (const side of [-1, 1]) {
      board(2.5, 0.115, 0.063, trim, 0, 7.73, side * 0.139)
      board(2.5, 0.029, 0.102, steel, 0, 7.68, side * 0.15)
      part(new THREE.BoxGeometry(0.055, 1.17, 0.047).rotateZ(-side * 0.8), trim, side * 0.465, 7.3, 0.139)
    }
    for (const x of [-1.06, -0.49, 0.49, 1.06]) {
      board(0.16, 0.032, 0.388, steel, x, 7.8, 0)
      part(tube(0.024, 0.035, 0.424), trim, x, 8, 0)
      part(tube(0.064, 0.048, 0.25), 0x335e68, x, 8.01, 0)
      for (let i = 0; i < 3; i++) part(tube(0.058, 0.114, 0.057), 0x7ab2b4, x, 7.914 + 0.082 * i, 0)
      part(tube(0.064, 0.06, 0.043), steel, x, 8.176, 0)
    }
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
  ginkgo: [0xdac059, 0xcbb541, 0xe4be55, 0xe0cc69],
  camphor: [0x83ae59, 0x739e5e, 0x618c57, 0x8eab54, 0x78a66a],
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

function meadowClump() {
  const rand = randomStream(4539)
  const blades = new Surface()
  const root = new THREE.Color(0x95967d)
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, p = radial(a, rand(0.014, 0.4), -0.012)
    const side = radial(rand(0, TAU), rand(0.009, 0.021), 0)
    const tip = p.clone().add(radial(a, rand(0.018, 0.12), rand(0.33, 0.92)))
    const light = new THREE.Color(0xfff6d3).multiplyScalar(rand(1.25, 2.16))
    blades.point(p.clone().sub(side), root)
    blades.point(p.clone().add(side), root)
    blades.point(tip, light, 0.5, 1)
    blades.indices.push(3 * i, 3 * i + 1, 3 * i + 2)
  }
  return blades.build()
}

// Curved blades with pale seed panicles stand above the lower mown tufts.
// All attributes and normals are baked once for the whole instanced layer.
function meadowSeeds(){
  const rand=randomStream(845), blades = new Surface()
  const dark = new THREE.Color(0x828967), light = new THREE.Color(0xfff8b6).multiplyScalar(1.31)
  function strip(start, dir, reach, w, h, curl, tint) {
    const base = blades.positions.length / 3
    const side = radial(dir+Math.PI/2,w,0)
    for(let j=0;j<4;j++){
      const t=j/3
      const mid=start.clone().add(radial(dir,reach*t*t,h*t-curl*t*t))
      const factor=j===3?.08:1-.1*j
      const color=dark.clone().lerp(tint,t)
      for(const s of [-1,1]) blades.point(mid.clone().addScaledVector(side,factor*s),color,(s+1)/2,t)
    }
    blades.strip(base,3)
  }
  for(let i=0;i<12;i++){
    const a=i*2.4
    const start=radial(a,rand(0,.24),-.025)
    strip(start,a,rand(.12,.43),rand(.012,.024),rand(.35,.82),rand(.12,.34),light)
    if(i%3)continue
    const h=rand(.56,.92), reach=rand(.09,.21)
    const seed=new THREE.Color(0xffda81).multiplyScalar(1.72)
    strip(start,a,reach,.006,h,0,light)
    const head=start.clone().add(radial(a,reach,h))
    for(const angle of [a,a+1.57]){
      const side=radial(angle,.022,0)
      const base=blades.positions.length/3
      for(const [dy,f] of [[0,.22],[.049,1],[.11,.82],[.183,.01]]){
        const p=head.clone().add(radial(a,dy*.46,dy))
        for(const s of [-1,1])blades.point(p.clone().addScaledVector(side,f*s),seed,(s+1)/2,1)
      }
      blades.strip(base,3)
    }
  }
  return blades.build()
}

function leafMaterial(kind, map, clock, wind) {
  const cycle=leafCycle(kind)
  const material = new THREE.MeshLambertMaterial({
    map,
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaTest: kind === 'grass' ? 0 : 0.27,
    alphaToCoverage: kind !== 'grass',
  })
  // Keep the shadow term from Three's light loop. A small part of the
  // backlight passes through the leaf, strongest looking towards the sun.
  const lighting = THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
    'vec3 irradiance = dotNL * directLight.color;',
    `float back = max(0., -dot(geometryNormal, directLight.direction));
     float forward = max(0., -dot(geometryViewDir, directLight.direction));
     vec3 through = vec3(.47, .52, .24) * back * (.52 + forward * forward);
     vec3 irradiance = (vec3(dotNL) + through) * directLight.color;`,
  )
  function bend(shader) {
    shader.uniforms.foliageTime = clock
    Object.assign(shader.uniforms,wind)
    shader.vertexShader = 'attribute float branchAge;uniform float foliageTime, breeze, breezeTime, detailTier, seasonTurn, snow;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec2 p = (instanceMatrix * vec4(position, 1.)).xz;
       float phase = dot(p, vec2(.38,.15)) - foliageTime *.62 - breezeTime;
       float gust = .52 + .27*sin(phase) + .21*sin(phase*1.49+p.y);
       float flex = breeze*gust + .042*sin(phase*2.45+p.y);
       if(detailTier>1.5) flex += .06*breeze*sin(phase*3.2+dot(p,vec2(1.43,2.08)));
       // Transform the wind to the instance's frame. All trees bend in the
       // same world direction even if the planted yaw and scale differ.
       vec3 air = vec3(.88,0.,.48) * mat3(instanceMatrix);
       vec2 lean = air.xz / max(.01,length(air));
       float leverage = uv.y * position.y;
       transformed.xz += lean*flex*leverage*${kind === 'grass' ? '.38' : kind === 'willow' ? '.125' : '.062'};
       ${cycle.drop}`,
    )
    if (kind==='broadleaf') shader.vertexShader = 'attribute float crownType;\n'+shader.vertexShader
  }
  material.onBeforeCompile = (shader) => {
    bend(shader)
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n'+cycle.tint)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', lighting)
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb /= max(.59, diffuseColor.a);')
  }
  if (map) {
    const depth = new THREE.MeshDepthMaterial({
      map, depthPacking: THREE.RGBADepthPacking, alphaTest: .31, side: THREE.DoubleSide,
    })
    depth.onBeforeCompile = bend
    depth.customProgramCacheKey = () => 'campus-leaf-depth-' + kind
    material.leafDepth = depth
  }
  material.customProgramCacheKey = () => 'campus-leaves-' + kind
  return material
}

export function createLandscape(scene, seed = 42) {
  const random = randomStream(seed)
  const groups = new Map()
  const contacts = []
  const closeups = []
  const clock = { value: 0 }, wind=climate(scene)
  let quality=-1, drifting=false
  const last = vec(Infinity, 0, 0)
  const axis = new THREE.Vector3()
  const bounds = new THREE.Sphere()
  let built = false

  // Fine branches use compact, camera-dependent slots. A moving tree must
  // also update those slots between camera moves, including when parked.
  function redraw({ draws, matrix }) {
    for (const { mesh, index, slots } of draws) {
      const slot = slots ? slots[index] : index
      if (slot < 0) continue
      mesh.setMatrixAt(slot, matrix)
      mesh.instanceMatrix.addUpdateRange(slot * 16, 16)
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.frustumCulled && mesh.boundingSphere) {
        // Preserve culling for both the main camera and the shadow camera.
        mesh.boundingSphere.union(bounds.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix))
      }
    }
  }
  function movable(entry, height) {
    const { matrix, contact } = entry
    const x = matrix.elements[12], y = matrix.elements[13], z = matrix.elements[14]
    entry.draws = []
    if (contact) contact.draws = []
    let upright, footprint
    function pose(angle, dx = 0, dz = 1, lift = 0) {
      upright ??= matrix.clone()
      // Apply a world-space rotation about the root, retaining scale and yaw.
      if (angle === 0) matrix.copy(upright)
      else matrix.makeRotationAxis(axis.set(dz, 0, -dx), angle).multiply(upright)
      matrix.setPosition(x, y + lift, z)
      redraw(entry)
      if (!contact) return
      footprint ??= contact.matrix.clone()
      const reach = height * Math.sin(angle)
      if (reach === 0) contact.matrix.copy(footprint)
      else {
        const width = axis.setFromMatrixColumn(footprint, 0).length()
        contact.matrix.makeRotationY(Math.atan2(dx, dz))
          .scale(axis.set(width, 1, width + 1.24 * Math.abs(reach)))
          .setPosition(x + dx * reach * 0.5, 0.029, z + dz * reach * 0.5)
      }
      redraw(contact)
    }
    return { pose }
  }
  function place(kind, x, z, rot, sx, sy, sz, shadeW, shadeD = shadeW, y = 0) {
    const rotation = new THREE.Quaternion().setFromAxisAngle(up, rot)
    const matrix = new THREE.Matrix4().compose(vec(x, y, z), rotation, vec(sx, sy, sz))
    const palette = palettes[kind]
    const color =
      palette &&
      new THREE.Color(palette[Math.floor(random(0, palette.length))]).multiplyScalar(random(0.88, 1.13))
    if (!groups.has(kind)) groups.set(kind, [])
    const entry = { matrix, color }
    groups.get(kind).push(entry)
    if (y === 0) {
      entry.contact = {
        matrix: new THREE.Matrix4().compose(vec(x, 0.029, z), rotation, vec(shadeW, 1, shadeD)),
      }
      contacts.push(entry.contact)
    }
    return entry
  }
  function tree(x, z, height = 7, type = 'camphor', y = 0) {
    let kind = Object.hasOwn(palettes, type) ? type : 'camphor'
    if(seed===76 && (type==='autumn' || (type==='camphor' && x>133 && x<391 && Math.abs(z-5)<10 && Math.floor(x/11)%3===0))) {
      kind = type==='autumn' && x<-34 ? 'autumn' : 'ginkgo'
    }
    const width = height * random(0.88, 1.08)
    const entry = place(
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
    return movable(entry, height)
  }
  function shrub(x, z, size = 1, y = 0) {
    place('shrub', x, z, random(0, TAU), size, size * random(0.68, 0.95), size, size * 1.94, size * 1.94, y)
  }
  function lamp(x, z, rot = 0, y = 0) {
    return movable(place('lamp', x, z, rot, 1, 1, 1, 0.93, 0.93, y), 5.07)
  }
  function pole(x, z, rot = 0) {
    return movable(place('pole', x, z, rot, 1, 1, 1, 1.06), 8.4)
  }
  function bench(x, z, rot = 0, y = 0) {
    place('bench', x, z, rot, 1, 1, 1, 2.65, 1.3, y)
  }
  function batch(name, entries, geometry, material, tinted = false, shadow = true, slots = null) {
    // One strip of trees runs from campus to the wharf. A single bound for
    // such a strip would submit every crown even from a cabin on the ship.
    // Only split dense permanent batches. The close-up slot lists rely on
    // one mesh per species and already have their own distance filter.
    if (shadow && !slots && entries.length>85) {
      const cells = new Map()
      for (const entry of entries) {
        const p=entry.matrix.elements
        const key=Math.floor((p[12]+80)/185)+','+Math.floor((p[14]+80)/185)
        if (!cells.has(key)) cells.set(key,[])
        cells.get(key).push(entry)
      }
      if (cells.size>1) {
        for (const cell of cells.values()) batch(name,cell,geometry,material,tinted)
        return
      }
    }
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length)
    mesh.name = 'landscape/' + name
    entries.forEach((entry, index) => {
      mesh.setMatrixAt(index, entry.matrix)
      if (tinted) mesh.setColorAt(index, entry.color)
      entry.draws?.push({ mesh, index, slots })
    })
    if (slots || entries.some((entry) => entry.draws)) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = shadow
    if(shadow && material.leafDepth)mesh.customDepthMaterial = material.leafDepth
    scene.add(mesh)
    return mesh
  }
  // All trees retain their base crown. Branch tips, roots and grass are
  // additional instanced meshes that need only the closest transforms.
  function detail(name, entries, geometry, material, radius, tinted = false) {
    const slots = entries.some((entry) => entry.draws) ? new Int32Array(entries.length).fill(-1) : null
    const mesh = batch(name, entries, geometry, material, tinted, false, slots)
    mesh.receiveShadow = true
    mesh.visible = false
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    if (tinted) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
    closeups.push({ mesh, entries, slots, range: radius * radius })
  }
  function update(time, camera) {
    clock.value = time
    const p = camera.position
    const leaves = wind.detailTier.value>0 && (wind.seasonTurn.value===0 || wind.seasonTurn.value===2 || (wind.seasonTurn.value===1 && wind.twilight.value>.02))
    if (quality===wind.detailTier.value && last.distanceToSquared(p) < 4 && leaves===drifting) return
    drifting=leaves
    quality=wind.detailTier.value
    const radiusFactor = (wind.handheld.value ? [.23,.44,.68,.87] : [.35, .66, 1, 1.30])[quality]
    last.copy(p)
    for (const { mesh, entries, slots, range } of closeups) {
      const range2=range*radiusFactor*radiusFactor
      if(mesh.name==='landscape/season' && !leaves){mesh.visible=false;continue}
      let n = 0
      slots?.fill(-1)
      for (let i = 0; i < entries.length; i++) {
        const { matrix, color } = entries[i]
        const m = matrix.elements
        if ((p.x - m[12]) ** 2 + (p.y - m[13]) ** 2 + (p.z - m[14]) ** 2 > range2) continue
        if (slots) slots[i] = n
        mesh.setMatrixAt(n, matrix)
        if (mesh.instanceColor) mesh.setColorAt(n, color)
        n++
      }
      mesh.count = n
      mesh.visible = n > 0
      if (!n) continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, n * 16)
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges()
        mesh.instanceColor.addUpdateRange(0, n * 3)
        mesh.instanceColor.needsUpdate = true
      }
    }
  }
  function finish(heightAt, promenade = true) {
    if (built || !groups.size) return
    built = true
    const solid = new THREE.MeshLambertMaterial({ vertexColors: true })
    const bark = new THREE.MeshLambertMaterial({ vertexColors: true, map: barkMap() })
    const leaves = new Map(), falling=[]
    function foliage(kind) {
      if (!leaves.has(kind)) leaves.set(kind, leafMaterial(kind, kind==='grass' ? null : branchMap(kind), clock, wind))
      return leaves.get(kind)
    }
    for (const [kind, entries] of groups) {
      if (kind === 'lamp' || kind === 'bench' || kind === 'pole') {
        batch(kind, entries, furniture(kind), solid)
        continue
      }
      const { wood, crown, fringe, fine, twigs } = treeModel(kind)
      if (wood.indices.length) batch(kind + '/stem', entries, wood.build(), bark)
      // Keep one shared atlas and program for all broadleaf crowns. The
      // species lives on the geometry, never in mutable per-draw uniforms.
      const crownType = broadleafFamilies.indexOf(kind)
      const mapKind = crownType>=0 ? 'broadleaf' : kind
      function canopy(surface) {
        const geo=surface.build()
        if(crownType>=0)geo.setAttribute('crownType',new THREE.BufferAttribute(
          new Uint8Array(geo.attributes.position.count).fill(crownType),1))
        return geo
      }
      if(['ginkgo','camphor','autumn','willow'].includes(kind)) falling.push(...entries)
      batch(kind + '/leaves', entries, canopy(crown), foliage(mapKind), true)
      if (twigs.indices.length) detail(kind + '/branches', entries, twigs.build(), bark, 95)
      if (fine.indices.length)
        detail(kind + '/tips', entries, canopy(fine), foliage(mapKind), kind === 'shrub' ? 47 : 95, true)
      if (fringe.indices.length) {
        batch(kind + '/fringe', entries, fringe.build(), foliage('willow'), true)
      }
    }
    if (seed===76 && falling.length) {
      const {geo,mat}=meadow(wind)
      detail('season',falling,geo,mat,34)
    }
    if (heightAt) {
      const patches = [], seeds=[]
      const scatter = randomStream(1176)
      const tint = new THREE.Color(0x97b850)
      function plant(x, z, width, height) {
        // Only grow on exposed turf. Paved surfaces, athletics fields and
        // ramps use the same height index as the walking controller.
        const y = heightAt(x, z)
        if (y >= 0 || y < -0.01) return
        const rotation = new THREE.Quaternion().setFromAxisAngle(up, scatter(0, TAU))
        const matrix = new THREE.Matrix4().compose(vec(x, -0.01, z), rotation,
          vec(width, height, width))
        const color = tint.clone().multiplyScalar(scatter(0.87, 1.42))
        patches.push({ matrix, color })
        if (height>.29 && patches.length%3===0) {
          seeds.push({matrix:matrix.clone().scale(vec(.88,1.4,.88)),color:new THREE.Color(0xc2c66e)})
        }
      }
      for (const kind of Object.keys(palettes)) {
        for (const { matrix } of groups.get(kind) || []) {
          const m = matrix.elements
          if (m[13] !== 0) continue
          for (let i = 0; i < 6; i++) {
            const a = i * 2.4, r = scatter(0.32, 0.92)
            plant(m[12] + r * Math.cos(a), m[14] + r * Math.sin(a), scatter(0.43, 0.82), scatter(0.31, 0.73))
          }
        }
      }
      // Low grass across the lawn of the central promenade.
      if (promenade) for (let i = 0; i < 2750; i++) {
        const x = scatter(-12, 4), z = scatter(61, 267)
        const height = 0.065 + 0.062 * Math.abs(Math.sin(x * 0.9 + z * 0.34) * Math.sin(z * 0.6))
        for (let j = 0; j < 3; j++) {
          plant(x + scatter(-0.32, 0.32), z + scatter(-0.29, 0.29), scatter(0.27, 0.59), height * scatter(0.75, 1.35))
        }
      }
      if(seeds.length) detail('seed-heads', seeds, meadowSeeds(), foliage('grass'), 39, true)
      if (patches.length) detail('meadow', patches, meadowClump(), foliage('grass'), 22, true)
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
  return { tree, shrub, lamp, pole, bench, finish, update }
}
