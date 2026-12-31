import * as T from 'three'
import { random } from './kit.js'

const { cos, sin, PI, hypot } = Math
const { smoothstep, lerp, damp } = T.MathUtils
// Clear strips of lawn, surveyed against the trees, paths and lake edge.
// The offset is a bearing around Y, in radians from local +X.
export const snakeSites = [
  [33, 141, 0],
  [34, 165, 0.1],
  [146, 222, 0],
  [205, 123, PI / 2],
  [269, 184, 1.52],
  [192, 10, 0],
  [243, 0, 0],
  [319, 10, 0],
  [374, 0, 0],
]
export const snakeStart = [snakeSites[0][0], snakeSites[0][1] + 2.65, 0]
const length = 1.08
// More rings at the front let the snout turn under without a pointed tip.
const rings = 160
const along = (i) => (i < 24 ? 0.0025 * i : 0.06 + ((length - 0.06) * (i - 24)) / (rings - 24))
const sides = 32
const stride = sides + 1
const snout = 0.025

// A single tile along the whole animal. Dorsal scales interlock in staggered
// rows, the belly has one broad plate per row and larger shields cover the head.
function scales() {
  const ivory = [244, 215, 151], bronze = [171, 125, 54], gold = [255, 218, 106], olive = [119, 143, 63]
  const w = 1536,
    h = 224,
    rand = random(41112)
  const color = new Uint8Array(w * h * 4)
  const relief = new Uint8Array(color.length)
  for (let j = 0; j < h; j++) {
    const v = (j + 0.5) / h,
      side = Math.abs(2 * v - 1)
    const belly = side > 0.735
    for (let i = 0; i < w; i++) {
      const t = i / (w - 1)
      const head = t < 0.057
      const row = (head ? 9 : 17) * (v - 0.5)
      const band = Math.floor(row + 0.5)
      const slope = Math.abs(row - band)
      const tile = t * (head ? 99 : 198) + (belly ? 0 : 0.5 * band + 0.75 * slope * slope)
      const f = tile - Math.floor(tile)
      const ridge = (1 - smoothstep(f, 0.69, 1)) * (belly ? 1 : 1 - smoothstep(slope, 0.25, 0.51))
      const spot = sin(t * 103 + 3.6 * side) + 0.31 * sin(t * 301 - 5 * side)
      const blotch = smoothstep(spot, 0.3, 0.67) * (1 - smoothstep(side, 0.19, 0.39))
      const stripe = Math.abs(side - 0.43 - 0.022 * sin(t * 63))
      const dark = head
        ? t > 0.014 && Math.abs(side - 0.388) < 0.048
          ? 0.67
          : 0.06
        : 0.63 * blotch + (stripe < 0.054 ? 0.72 : 0.11)
      const lip = head && side > 0.5
      const base = belly || lip ? ivory : side > 0.5 ? bronze :
        !head && stripe >= 0.054 && stripe < 0.116 ? gold : olive
      const grain = rand()
      const shade = (1 - dark) * (0.78 + 0.24 * ridge + 0.11 * grain)
      const id = (j * w + i) * 4
      for (let k = 0; k < 3; k++) {
        color[id + k] = Math.min(255, base[k] * shade + 7)
        relief[id + k] = Math.floor(28 + 190 * ridge + 30 * grain)
      }
      color[id + 3] = relief[id + 3] = 255
    }
  }
  function map(bytes) {
    const tex = new T.DataTexture(bytes, w, h)
    tex.generateMipmaps = true
    tex.magFilter = T.LinearFilter
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 4
    tex.needsUpdate = true
    return tex
  }
  const pattern = map(color)
  pattern.colorSpace = T.SRGBColorSpace
  return new T.MeshStandardMaterial({
    map: pattern,
    bumpMap: map(relief),
    bumpScale: 0.00042,
    roughness: 0.48,
  })
}

function features() {
  const skull = new T.Group()
  const orb = new T.SphereGeometry(1, 20, 12)
  const amber = new T.MeshStandardMaterial({ color: 0xedaa32, roughness: 0.23 })
  const pupil = new T.MeshStandardMaterial({ color: 0x1b140f, roughness: 0.17 })
  const glint = new T.MeshBasicMaterial({ color: 0xfffaec })
  const tongue = new T.Group()
  tongue.position.set(snout - 0.006, -0.0042, 0)
  const red = new T.MeshStandardMaterial({ color: 0xa62b33 })
  const part = (x, y, z, w, h, d, m) => {
    const mesh = new T.Mesh(orb, m)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    skull.add(mesh)
    return mesh
  }
  function fibre(points, size, material, parent) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    parent.add(new T.Mesh(new T.TubeGeometry(curve, 10, size, 6, false), material))
  }
  fibre(
    [
      [0, 0, 0],
      [0.013, -0.001, 0],
      [0.025, -0.004, 0],
    ],
    0.0011,
    red,
    tongue,
  )
  for (const s of [-1, 1]) {
    part(0.003, 0.006, s * 0.017, 0.0054, 0.005, 0.0035, pupil)
    part(0.004, 0.0064, s * 0.0173, 0.00465, 0.0042, 0.0034, amber)
    part(0.005, 0.0068, s * 0.0184, 0.0033, 0.0036, 0.0031, pupil)
    part(0.0061, 0.0088, s * 0.0205, 0.001, 0.001, 0.00062, glint)
    part(0.0193, 0.0062, s * 0.0086, 0.0014, 0.00078, 0.00135, pupil)
    fibre(
      [
        [0.024, -0.004, 0],
        [0.032, -0.005, s * 0.002],
        [0.043, -0.002, s * 0.0065],
      ],
      0.00064,
      red,
      tongue,
    )
    fibre(
      [
        [0.023, -0.004, 0],
        [0.0223, -0.004, s * 0.007],
        [0.018, -0.005, s * 0.0116],
        [0.002, -0.006, s * 0.018],
        [-0.01, -0.006, s * 0.019],
        [-0.024, -0.005, s * 0.016],
      ],
      0.00054,
      pupil,
      skull,
    )
  }
  skull.add(tongue)
  skull.name = '蛇首'
  tongue.name = '分叉舌'
  return { skull, tongue }
}

// radius in metres by distance behind the snout, with a narrow neck,
// gently flattened belly and progressively thinner tail.
const profile = [
  [0, 0.001, 0.001],
  [0.0025, 0.009, 0.007],
  [0.006, 0.012, 0.009],
  [0.02, 0.0195, 0.014],
  [0.032, 0.021, 0.0148],
  [0.047, 0.0186, 0.013],
  [0.067, 0.013, 0.011],
  [0.12, 0.015, 0.013],
  [0.33, 0.019, 0.0164],
  [0.53, 0.0187, 0.016],
  [0.74, 0.015, 0.013],
  [0.84, 0.0105, 0.009],
  [1, 0.004, 0.0035],
  [length, 0.00055, 0.00055],
]
function radius(s) {
  let j = 1
  while (j < profile.length - 1 && profile[j][0] < s) ++j
  const [a, u, v] = profile[j - 1],
    [b, x, y] = profile[j]
  return [lerp(u, x, (s - a) / (b - a)), lerp(v, y, (s - a) / (b - a))]
}

function ribbon(rows, columns, shadow) {
  const geo = new T.BufferGeometry()
  const uv = [],
    indices = [],
    tint = []
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= columns; j++) {
      const k = i * (columns + 1) + j
      uv.push(along(i) / length, j / columns)
      if (shadow) tint.push(0.024, 0.017, 0.008, j === 1 ? 0.64 * smoothstep(along(i), 0, 0.1) : 0)
      if (i && j) indices.push(k - columns - 2, k - 1, k, k - columns - 2, k, k - columns - 1)
    }
  }
  geo.setIndex(indices)
  const pos = new T.BufferAttribute(new Float32Array((rows + 1) * (columns + 1) * 3), 3)
  geo.setAttribute('position', pos.setUsage(T.DynamicDrawUsage))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (shadow) geo.setAttribute('color', new T.Float32BufferAttribute(tint, 4))
  else geo.setAttribute('normal', pos.clone())
  return geo
}

// Walk a sampled arc by physical distance. Every cross-section follows the
// head's track at a fixed offset even at a turn or when the animal speeds up.
function path(seed) {
  const phase = seed * 2 * PI
  const wave = (u) => 0.103 * sin(9.55 * u + phase) + 0.082 * cos(3.7 * u - phase)
  const arc = [0],
    offset = [wave(-6)]
  for (let i = 1; i <= 2400; i++) {
    offset[i] = wave(i * 0.005 - 6)
    arc[i] = arc[i - 1] + hypot(0.005, offset[i] - offset[i - 1])
  }
  function at(d, point) {
    const target = arc[1200] + d
    let a = 0,
      b = arc.length - 1
    while (b > a + 1) {
      const mid = (a + b) >> 1
      if (arc[mid] < target) a = mid
      else b = mid
    }
    const t = (target - arc[a]) / (arc[b] - arc[a])
    return point.set((a + t) * 0.005 - 6, 0, lerp(offset[a], offset[b], t))
  }
  return at
}

function snake(scene, surfaceHeight) {
  const group = new T.Group()
  group.name = '草丛中的小蛇'
  const body = new T.Mesh(ribbon(rings, sides, false), scales())
  body.castShadow = body.receiveShadow = true
  body.name = '腹鳞与背鳞'
  const shade = new T.Mesh(
    ribbon(rings, 2, true),
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  // Bounds move over the entire 9 m strip. Distance culling is done below.
  body.frustumCulled = shade.frustumCulled = false
  const { skull, tongue } = features()
  group.add(body, skull, shade)
  scene.add(group)
  const pos = body.geometry.attributes.position
  const normal = body.geometry.attributes.normal
  const shadow = shade.geometry.attributes.position
  const cross = Array.from({ length: rings + 1 }, (_, i) => radius(along(i)))
  const taper = cross.map((_, i) => {
    const a = Math.max(0, i - 1),
      b = Math.min(rings, i + 1)
    return cross[b].map((r, j) => (r - cross[a][j]) / (along(b) - along(a)))
  })
  const floor = new Float32Array(rings + 1)
  const back = new T.Vector3(),
    front = new T.Vector3()
  const line = Array.from({ length: rings + 1 }, () => new T.Vector3())
  const ring = Array.from({ length: stride }, (_, i) => [
    sin((i * 2 * PI) / sides - PI),
    cos((i * 2 * PI) / sides - PI),
  ])
  let sample, cosine, sine
  function reset([x, z, angle], flip, seed) {
    group.position.set(x, 0, z)
    group.rotation.y = angle + (flip ? PI : 0)
    cosine = cos(group.rotation.y)
    sine = sin(group.rotation.y)
    sample = path(seed)
    group.visible = true
  }
  function pose(s, time, lift) {
    const tonguePhase = Math.max(0, sin(time * 3.47))
    tongue.scale.x = 0.01 + 0.99 * tonguePhase ** 6
    tongue.visible = tongue.scale.x > 0.09
    tongue.rotation.set(0.18 * cos(time * 64), 0.16 * sin(time * 25), 0.14 * cos(time * 55))
    for (let i = 0; i <= rings; i++) {
      const d = along(i)
      const p = sample(s - d, line[i])
      const h = surfaceHeight(
        group.position.x + cosine * p.x + sine * p.z,
        group.position.z - sine * p.x + cosine * p.z,
      )
      floor[i] = h + 0.002
      p.y =
        h +
        Math.max(cross[i][1], 0.014 * (1 - smoothstep(d, 0.05, 0.07))) * 0.87 +
        0.001 +
        (0.016 + 0.035 * lift + 0.005 * sin(time * 4.4)) * (1 - smoothstep(d, 0, 0.21))
    }
    // Use a single local frame for the head to keep the eyes and tongue
    // attached even at the tightest bends.
    const dir = front.subVectors(line[0], line[20]).normalize()
    const head = line[0]
    skull.position.copy(head).addScaledVector(dir, -snout)
    skull.rotation.set(0, -Math.atan2(dir.z, dir.x), Math.asin(dir.y), 'YXZ')
    for (let i = 1; i < 27; i++) {
      const d = along(i)
      line[i].lerp(back.copy(head).addScaledVector(dir, -d), 1 - smoothstep(d, 0.038, 0.074))
    }
    for (let i = 0; i <= rings; i++) {
      const p = line[i],
        [rx, ry] = cross[i]
      const [du, dv] = taper[i]
      const dir = back.subVectors(line[Math.max(0, i - 1)], line[Math.min(rings, i + 1)]).normalize()
      const h = hypot(dir.x, dir.z),
        dx = dir.x / h,
        dz = dir.z / h
      for (let j = 0; j < stride; j++) {
        const [u, v] = ring[j],
          idx = i * stride + j
        const r = v < 0 ? v * (1 - 0.16 * v * v) : v
        pos.setXYZ(
          idx,
          p.x - u * rx * dz - r * ry * dir.y * dx,
          p.y + r * ry * h,
          p.z + u * rx * dx - r * ry * dir.y * dz,
        )
        const tangent = du * u * u + dv * v * v
        const k = 1 / Math.sqrt(1 + tangent * tangent)
        normal.setXYZ(
          idx,
          k * (-u * dz - v * dir.y * dx + tangent * dir.x),
          k * (v * h + tangent * dir.y),
          k * (u * dx - v * dir.y * dz + tangent * dir.z),
        )
      }
      for (let j = 0; j < 3; j++) {
        const w = (j - 1) * rx * 2.15
        shadow.setXYZ(i * 3 + j, p.x - dz * w, floor[i], p.z + dx * w)
      }
    }
    pos.needsUpdate = normal.needsUpdate = shadow.needsUpdate = true
  }
  return { group, reset, pose }
}

export function createSnakes(
  scene,
  surfaceHeight,
  rng = Math.random,
  direct = new URLSearchParams(globalThis.location?.search).get('start') === 'snake',
) {
  let animal, site, progress, age, speed, lift, previous
  let cooldown = 0
  function start(place, close) {
    animal ??= snake(scene, surfaceHeight)
    site = place
    animal.reset(place, !close && rng() < 0.5, close ? 0.21 : rng())
    progress = close ? -0.14 : -3.85
    age = speed = lift = 0
    direct = false
  }
  function update(dt, pos) {
    const distance = ([x, z]) => hypot(x - pos.x, z - pos.z)
    if (!site) {
      cooldown -= dt
      if (cooldown > 0) return
      if (direct) {
        if (distance(snakeSites[0]) > 5) return
        start(snakeSites[0], true)
      } else {
        cooldown = 5 + rng() * 7
        const nearby = snakeSites.filter((s) => s !== previous && distance(s) > 6 && distance(s) < 24)
        if (!nearby.length || rng() > 0.42) return
        start(nearby[Math.floor(rng() * nearby.length)], false)
      }
    }
    const p = animal.group
    age += dt
    const near = distance(site)
    if (progress >= 4.8 || near > 35) {
      p.visible = false
      previous = site
      site = null
      cooldown = 35 + rng() * 56
      return
    }
    const alarm =
      hypot(
        pos.x - p.position.x - cos(p.rotation.y) * progress * 0.83,
        pos.z - p.position.z + sin(p.rotation.y) * progress * 0.83,
      ) < 1.26
    const looking = !alarm && age > 2.6 && age < 5.5
    speed = damp(speed, alarm ? 0.96 : looking ? 0.015 : 0.205 + 0.064 * sin(age * 1.37), 5, dt)
    lift = damp(lift, looking ? 1 : 0, 4, dt)
    progress += dt * speed
    animal.pose(progress, age, lift)
    // Emerge and withdraw progressively at the edges of a grass strip.
    p.position.y =
      -0.11 * Math.max(1 - smoothstep(progress, -3.85, -3.49), smoothstep(progress, 4.35, 4.78))
  }
  return {
    update,
    get active() {
      return !!site
    },
  }
}
