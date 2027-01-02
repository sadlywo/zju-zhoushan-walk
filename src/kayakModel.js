import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { climate } from './nature.js'
import { paddleTip } from './paddling.js'
import { inside } from './grounds.js'
import campus from './osm.json' with { type: 'json' }

const { abs, cos, sin, PI, sqrt } = Math
const { lerp, smoothstep } = T.MathUtils
const sides = [-1, 1]
const navy = 0x102839,
  rubber = 0x11191f,
  slate = 0x344851,
  silver = 0xacbec0,
  cream = 0xfff4d9
const stern = -2.13,
  bow = 2.23
const station = (z) => abs(z / (z < 0 ? stern : bow))
const width = (z) => 0.39 * (1 - station(z) ** 2.35)
const shoulder = (z) => 0.157 + 0.098 * station(z) ** 3
const deck = (u, z) => shoulder(z) + (0.064 - 0.055 * u * u - 0.009 * u ** 8) * (1 - station(z) ** 4)
const opening = (z) => 0.29 * sqrt(Math.max(0, 1 - ((z - 0.33) / 0.69) ** 6))

// Define stations once for the outer skin, recessed cockpit and coaming.
// Extra samples around the ends of the opening keep the lip rounded.
const stations = [],
  cockpit = []
for (let i = 0; i < 36; i++) stations.push(lerp(stern, -0.36, i / 36))
for (let i = 0; i <= 52; i++) cockpit.push(0.33 - 0.69 * cos((i * PI) / 52))
stations.push(...cockpit)
for (let i = 1; i <= 32; i++) stations.push(lerp(1.02, bow, i / 32))

function buildHull(color, number) {
  const parts = []
  const paint = new T.Color(color)
  const tip = paint.clone().offsetHSL(-0.026, 0.09, -0.063)
  const sun = paint.clone().offsetHSL(0.045, 0.08, 0.095)
  const shade = new T.Color()
  const tint = (z) =>
    shade
      .copy(paint)
      .lerp(tip, smoothstep(abs(z), 0.95, 2.1))
      .lerp(sun, 0.76 * Math.exp(-3 * (z + 0.22) ** 2))
  function add(g, ink) {
    g.deleteAttribute('uv')
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    if (ink !== undefined) {
      const tint = new T.Color(ink)
      const colors = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
      g.setAttribute('color', new T.BufferAttribute(colors, 3))
    }
    parts.push(g)
  }
  function grid(rows, columns, sample) {
    const coords = [],
      indices = [],
      colors = []
    const c = new T.Color()
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < columns; i++) {
        const [x, y, z, ink] = sample(rows[j], i)
        coords.push(x, y, z)
        c.set(ink).toArray(colors, colors.length)
        if (i && j) {
          const b = j * columns + i,
            a = b - columns - 1
          indices.push(a, a + 1, b, a, b, b - 1)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g)
  }
  function tube(ink, points, r, loop = false) {
    const spline = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      loop,
    )
    add(new T.TubeGeometry(spline, Math.max(8, points.length + 6), r, 6, loop), ink)
  }
  function pad(ink, x, y, z, w, h, d, angle = 0) {
    const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.33)
    add(g.rotateX(angle).translate(x, y, z), ink)
  }
  function disk(ink, x, y, z, r, h, segments = 32) {
    add(new T.CylinderGeometry(r, r, h, segments).translate(x, y, z), ink)
  }
  for (const sign of sides) {
    // The curved stripe follows the shoulder, broadening near the stern.
    const section = [
      [0, 0.281, navy],
      [0.37, 0.27, navy],
      [0.69, 0.23, navy],
      [0.88, 0.18, navy],
      [0.948, 0.138, navy],
      [0.959, 0.128, cream],
      [0.969, 0.118, cream],
      [0.974, 0.112, navy],
      [0.995, 0.066, navy],
      [0.998, 0.061],
      [1, 0.049],
      [0.997, 0.028],
      [0.978, 0.011],
      [0.957, 0],
    ]
    grid(stations, section.length, (z, i) => {
      const [x, depth, ink] = section[i]
      const lift = 1 - station(z) ** 4
      const bend = i >= 4 && i <= 9 ? 0.011 * sin(2.8 * z + 0.55) : 0
      return [sign * x * width(z), shoulder(z) - (depth + bend) * lift, z, ink ?? tint(z)]
    })
    grid(stations, 9, (z, i) => {
      const u = lerp(0.957, opening(z) / (width(z) || 1), i / 8)
      return [
        sign * width(z) * u,
        i === 0 ? shoulder(z) : deck(u, z),
        z,
        tint(z).multiplyScalar(1 + 0.16 * (1 - u)),
      ]
    })
    grid(cockpit, 4, (z, i) => {
      const x = opening(z)
      const y = deck(x / width(z), z)
      return [sign * x * [1, 0.964, 0.82, 0][i], [y, 0.116, 0.069, 0.069][i], z, i > 1 ? rubber : slate]
    })
    const rim = cockpit.map((z) => [sign * opening(z), deck(opening(z) / width(z), z), z])
    tube(rubber, rim, 0.023)
    tube(
      slate,
      rim.map(([x, y, z]) => [x, y + 0.019, z]),
      0.007,
    )
    for (const z of [-0.18, 0.17, 0.54, 0.77]) {
      disk(silver, sign * opening(z), deck(opening(z) / width(z), z) + 0.025, z, 0.009, 0.004, 8)
    }
  }

  // Moulded seat, bolster pads, backrest, straps and heel blocks.
  pad(rubber, 0, 0.096, 0, 0.43, 0.074, 0.438)
  pad(rubber, 0, 0.249, -0.227, 0.431, 0.275, 0.066, -0.16)
  for (let j = -3; j <= 3; j++) {
    pad(slate, j * 0.049, 0.247, -0.192, 0.039, 0.204, 0.015, -0.16)
    pad(slate, j * 0.049, 0.131, 0.022, 0.039, 0.008, 0.329)
  }
  for (const s of sides) {
    pad(slate, s * 0.216, 0.152, 0.022, 0.052, 0.096, 0.375)
    pad(rubber, s * 0.131, 0.086, 0.768, 0.115, 0.033, 0.275)
    pad(slate, s * 0.129, 0.137, 0.9, 0.118, 0.124, 0.034, -0.26)
    tube(
      navy,
      [
        [s * 0.184, 0.323, -0.218],
        [s * 0.255, 0.211, 0.107],
      ],
      0.011,
    )
  }
  // Watertight hatches, locking rings and an inset fleet badge.
  for (const [z, r] of [
    [-0.725, 0.209],
    [1.196, 0.127],
  ]) {
    const y = deck(0, z)
    disk(rubber, 0, y - 0.004, z, r, 0.063, 48)
    disk(slate, 0, y + 0.026, z, r * 0.91, 0.019, 48)
    disk(navy, 0, y + 0.036, z, r * 0.828, 0.014, 48)
    for (let i = 0; i < 8; i++) {
      const t = (i * PI) / 4
      disk(silver, sin(t) * r * 0.953, y + 0.028, z + cos(t) * r * 0.953, 0.006, 0.005, 7)
    }
  }
  // Raised lettering faces the trailing camera; no extra material or canvas.
  function stroke(path, x, z, height, scale, ink) {
    for (let i = 1; i < path.length; i++) {
      const [u, v] = path[i - 1],
        [a, b] = path[i]
      const midX = x + ((u + a) * scale) / 2,
        midZ = z + ((v + b) * scale) / 2
      const bar = new T.BoxGeometry(scale * Math.hypot(a - u, b - v) + scale * 0.07, 0.004, scale * 0.177)
      add(bar.rotateY(Math.atan2(v - b, u - a)).translate(-midX, height, midZ), ink)
    }
  }
  const letters = [
    [
      [0, 1],
      [0.73, 1],
      [0, 0],
      [0.73, 0],
    ],
    [
      [0, 0.29],
      [0.06, 0.09],
      [0.22, 0],
      [0.5, 0],
      [0.65, 0.12],
      [0.65, 1],
    ],
    [
      [0, 1],
      [0, 0.27],
      [0.07, 0.08],
      [0.23, 0],
      [0.52, 0],
      [0.68, 0.1],
      [0.72, 0.28],
      [0.72, 1],
    ],
  ]
  letters.forEach((path, i) =>
    stroke(path, -0.119 + i * 0.087, -0.767, deck(0, -0.725) + 0.044, 0.086, cream),
  )
  for (const z of [-0.806, -0.644]) pad(paint, 0, deck(0, -0.725) + 0.043, z, 0.158, 0.004, 0.008)
  const segments = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abcdfg']
  const lines = [
    [
      [0, 1],
      [0.59, 1],
    ],
    [
      [0.59, 1],
      [0.59, 0.5],
    ],
    [
      [0.59, 0.5],
      [0.59, 0],
    ],
    [
      [0.59, 0],
      [0, 0],
    ],
    [
      [0, 0],
      [0, 0.5],
    ],
    [
      [0, 0.5],
      [0, 1],
    ],
    [
      [0, 0.5],
      [0.59, 0.5],
    ],
  ]
  for (const [i, digit] of [...String(number).padStart(2, '0')].entries()) {
    for (const bar of segments[Number(digit)])
      stroke(lines[bar.charCodeAt(0) - 97], -0.066 + i * 0.082, 1.149, deck(0, 1.196) + 0.044, 0.094, cream)
  }

  // Routed perimeter lines, cross-laced shock cords and carrying toggles.
  for (const end of sides) {
    const first = end === 1 ? 1.385 : 1.04
    const last = end === 1 ? 1.879 : 1.736
    const railStart = end === 1 ? 1.096 : 0.438
    const stop = end === 1 ? 2.035 : 1.941
    for (const s of sides) {
      const path = []
      for (let k = 0; k <= 16; k++) {
        const z = lerp(railStart, stop, k / 16) * end
        const x = s * width(z) * 0.836
        const y = deck(0.836, z)
        path.push([x, y + 0.013, z])
        if (k % 4 === 0) disk(rubber, x, y + 0.007, z, 0.014, 0.024, 9)
      }
      tube(cream, path, 0.005)
    }
    for (let i = 0; i < 4; i++) {
      const z = lerp(first, last, i / 3) * end
      for (const s of sides) {
        disk(rubber, s * width(z) * 0.67, deck(0.67, z) + 0.004, z, 0.022, 0.029, 12)
        disk(silver, s * width(z) * 0.67, deck(0.67, z) + 0.021, z, 0.007, 0.007, 8)
        if (i === 3) continue
        const next = lerp(first, last, (i + 1) / 3) * end
        const path = []
        for (let j = 0; j <= 6; j++) {
          const u = lerp(-0.67, 0.67, j / 6) * s
          const v = lerp(next, z, j / 6)
          path.push([width(v) * u, deck(u, v) + 0.009 + 0.004 * s, v])
        }
        tube(rubber, path, 0.007)
      }
    }
    const z = stop * end,
      y = deck(0, z)
    tube(
      rubber,
      [
        [-0.046, y - 0.011, z],
        [-0.062, y + 0.041, z],
        [0.062, y + 0.041, z],
        [0.046, y - 0.011, z],
      ],
      0.009,
    )
    pad(navy, 0, y + 0.048, z, 0.11, 0.028, 0.028)
  }
  const mesh = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      shininess: 44,
      specular: 0x4a525b,
    }),
  )
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

// One transparent batch for the spray and the soft edges of the wake. Old
// samples remain in world space as the kayak turns or changes direction.
function waterEffects(scene) {
  const lake = campus.water[0].points
  const u = climate(scene)
  const level = 0.078
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(4096 * 3), 3).setUsage(T.DynamicDrawUsage)
  const colors = new T.BufferAttribute(new Float32Array(4096 * 4).fill(1), 4).setUsage(T.DynamicDrawUsage)
  const indices = new T.BufferAttribute(new Uint16Array(16384), 1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colors)
  geometry.setIndex(indices)
  const foam = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: 0xd1fcff,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  foam.name = '皮划艇 · 双侧水花与尾波'
  foam.material.forceSinglePass = true
  foam.frustumCulled = false
  foam.visible = false
  scene.add(foam)
  const trail = [],
    splashes = []
  const wet = [false, false]
  const tip = new T.Vector3(),
    last = new T.Vector3()
  let vertices = 0,
    count = 0
  function point(x, y, z, opacity) {
    positions.setXYZ(vertices, x, y, z)
    colors.setW(vertices++, opacity*(1-u.twilight.value*.77))
  }
  function triangle(a, b, c) {
    indices.array[count++] = a
    indices.array[count++] = b
    indices.array[count++] = c
  }
  function crest(x, z, dx, dz, opacity, connect) {
    if (!inside(x, z, lake)) opacity = 0
    const i = vertices
    point(x - dx, level, z - dz, 0)
    point(x, level, z, opacity)
    point(x + dx, level, z + dz, 0)
    if (connect) {
      triangle(i - 3, i - 2, i)
      triangle(i - 2, i, i + 1)
      triangle(i - 2, i - 1, i + 1)
      triangle(i - 1, i + 1, i + 2)
    }
  }
  function splash({ x, z, age, seed, strength }) {
    const t = age / 1.26
    for (let ring=0;ring<(u.detailTier.value<1?1:2);ring++) {
      const radius = 0.052 + (0.74 - 0.19 * ring) * sqrt(t)
      const width = (0.051 - 0.02 * ring) * (1 - 0.55 * t)
      for (let j = 0; j <= 24; j++) {
        const a = (j * PI) / 12,
          u = cos(a),
          v = sin(a)
        const r = radius * (1 + 0.036 * sin(a * 5 + seed))
        crest(
          x + u * r,
          z + v * r,
          width * u,
          width * v,
          strength * (1 - t) * (0.46 + 0.22 * sin(a * 3 + seed + age * 5)),
          j > 0,
        )
      }
    }
    if (age > 0.36) return
    for (let j = 0; j < [3,6,9,12][u.detailTier.value]; j++) {
      const a = j * 2.4 + seed
      const d = age * (0.22 + 0.64 * abs(sin(a * 5)))
      const height = age * (1.27 + 0.49 * sin(4 * a) - 4.9 * age)
      if (height <= 0) continue
      const px = x + d * cos(a)+u.breeze.value*age*age,
        py = level + height,
        pz = z + d * sin(a)
      const r = 0.009 + 0.004 * cos(2 * a),
        i = vertices
      point(px - r, py, pz, strength)
      point(px + r, py, pz, strength)
      point(px, py + r * 2, pz, strength)
      point(px, py, pz + r * 1.5, strength)
      triangle(i, i + 1, i + 2)
      triangle(i + 1, i + 2, i + 3)
      triangle(i, i + 2, i + 3)
    }
  }
  return (boat, dt, time) => {
    if (last.distanceToSquared(boat.position) > 2.25) {
      trail.length = splashes.length = 0
      wet.fill(false)
    }
    last.copy(boat.position)
    const speed = abs(boat.speed)
    const strength = smoothstep(speed, 0.1, 2.9)
    const s = sin(boat.yaw),
      c = cos(boat.yaw)
    // Dissipate the last ripples within two seconds once propulsion stops.
    for (const sample of trail) sample.age += dt * (speed <= .13 ? 1.32 : 1)
    const tier=u.detailTier.value
    const lifetime=[1.25,1.82,2.22,2.52][tier]
    while (trail.length && trail[0].age > lifetime) trail.shift()
    const latest = trail[trail.length - 1]
    const direction = Math.sign(boat.speed)
    if (speed > 0.13 && (!latest || latest.age > [.089,.062,.055,.044][tier])) {
      if (latest && latest.direction !== direction) trail.length = 0
      trail.push({ x: last.x, z: last.z, s, c, strength, age: 0, direction })
    }

    // Sample the same blade endpoints that drive the hand IK.
    for (let i = 0; i < 2; i++) {
      if (!boat.effort) {
        wet[i] = false
        continue
      }
      paddleTip(tip, boat, sides[i])
      const submerged = last.y + tip.y < 0.072
      if (!wet[i] && submerged && splashes.length < 8) {
        const x = last.x - c * tip.x + s * tip.z,
          z = last.z - s * tip.x - c * tip.z
        if (inside(x, z, lake)) splashes.push({ x, z, seed: time * 7, age: 0, strength: boat.effort })
      }
      wet[i] = submerged
    }
    if (!trail.length && !splashes.length) {
      foam.visible = false
      return
    }
    vertices = count = 0
    for (const side of sides) {
      for (let line=0;line<(tier>1 ? 3 : 2);line++) {
        for (let i = 0; i < trail.length; i++) {
          const a = trail[i],
            t = a.age / lifetime
          const wave = sin(7 * t - 3 * time + side) + 0.4 * sin(37 * t + 2 * time)
          const forkWidth = (.58+.52*a.strength)*(.65+.31*tier)
          const reach = side * (0.354 + forkWidth*(1-.37*line)*t + 0.029*wave*(1+u.breeze.value))
          const along = a.direction * (.94-.67*line)
          const thickness = (0.038 + 0.09 * t) * (0.88 + 0.21 * wave)
          const opacity = a.strength * (1 - t) * (0.48 + 0.21 * wave) * smoothstep(trail.length - i, 1, 4)
          crest(
            a.x + a.c * reach + a.s * along + u.breeze.value*t*.18,
            a.z + a.s * reach - a.c * along,
            a.c * thickness,
            a.s * thickness,
            opacity,
            i > 0,
          )
        }
      }
    }
    for (const event of splashes) {
      splash(event)
      event.age += dt
    }
    while (splashes.length && splashes[0].age >= 1.26) splashes.shift()
    foam.visible = count > 0
    geometry.setDrawRange(0, count)
    for (const attr of [positions, colors, indices]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, attr === indices ? count : vertices * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}

export function createKayakModel(scene, color = 0xf57919, number = 1) {
  const root = new T.Group()
  root.name = '舟山校区 · 皮划艇 ' + number
  const hull = buildHull(color, number)
  root.add(hull)
  scene.add(root)
  const updateWater = waterEffects(scene)
  const wind = climate(scene)
  function update(boat, dt, time) {
    root.position.copy(boat.position)
    root.rotation.y = PI - boat.yaw
    const roll=wind.breeze.value
    hull.rotation.x = (0.005 + .009*roll) * sin(1.8 * time + number) + 0.006 * boat.effort * sin(boat.phase * 2)
    hull.rotation.z =
      (0.012 + .022*roll) * sin(2.15 * time + number) - 0.023 * boat.effort * sin(boat.phase) - 0.021 * boat.steer
    updateWater(boat, dt, time)
  }
  return { root, update }
}
