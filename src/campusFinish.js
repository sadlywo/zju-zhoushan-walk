import * as T from 'three'
import { local, random } from './kit.js'
import { streetFixtures } from './streetFixtures.js'

const sides = [-1, 1]
const halfPi = Math.PI / 2
const pitch = 0.32

// The seven Blender layers already provide balcony compressors, copper pipes
// on the court wings, screened end bays and covered walkways. Fill open
// spandrels and eye-level reveals without duplicating those assets.
function fitFronts(fronts, add) {
  for (const f of fronts) {
    const { x, z, a, level, h, width, floors, floor, windows, name, mode, side, entrance } = f
    if (!windows.length || h < 6 || mode === 'link') continue
    function place(type, u, y, v, sx = 1, sy = 1, sz = 1) {
      const [px, pz] = local(x, z, a, u, v)
      add(type, px, y + level, pz, a, sx, sy, sz)
    }
    const library = mode === 'library'
    const courtyard = /^(教学楼|海工楼|港工楼|海科楼)/.test(name)
    const living = mode === 'dorm' || name === '知味馆' || name === '医务楼'
    const tank = ['水声馆', '圆池馆', '近海馆'].includes(name)
    for (const [u, w, y, height, v] of windows) {
      if (!tank && !library) place('frame', u, y, v + 0.162, w, height)
    }
    // The property of having an actual ground-floor bay at the same offset
    // keeps machinery away from canopies, signs and covered passageways.
    if (!library && !tank && mode !== 'dorm' && name !== '体育馆') {
      windows.forEach(([u], index) => {
        if (index % 3 !== 1 || Math.abs(u) > width / 2 - 4.8 || (entrance && Math.abs(u) < 13)) return
        for (let j = 2; j < floors; j++) place('ac', u - 0.62, j * floor + 0.21, 0.348)
      })
    }
    if (library || width < 13) continue
    if (!courtyard && !living && !tank) {
      for (const side of sides) place('rainPipe', side * (width * 0.5 - 1.22), 0.025, 0.22, 1, (h - 0.04) / 16, 1)
    }
    if (entrance || side === 1) place('fire', -(width * 0.5 - 0.52), 1.25, 0.388)
    for (let i = 0; i < windows.length; i++) {
      const [u] = windows[i]
      if (i % 3 !== 0) continue
      place('sconce', u, 4.156, 0.36)
      place('light', u, 4.156, 0.507)
    }
  }
}

// Offset the same cross section that grounds.strip uses, including at bends.
function parallel(points, offset) {
  return points.map(([x, z], i) => {
    const [x0, z0] = points[Math.max(0, i - 1)]
    const [x1, z1] = points[Math.min(i + 1, points.length - 1)]
    return local(x, z, Math.atan2(x1 - x0, z1 - z0), offset, 0)
  })
}

function streetObjects(roads, colliders, height, add) {
  const rand = random(187420)
  const placeLeaf = (x, y, z) => {
    const size = 0.56 + rand() * 0.82
    const c = [0x95743e, 0x7e6836, 0xa65224, 0xb98b3a, 0x929042][Math.floor(rand() * 5)]
    add('leaf', x, y + 0.004, z, rand() * Math.PI * 2, size, size, size, c)
  }
  // Split the guide at kerbs, junctions, stretches crossing the hill, and
  // planters. Terminal tiles use a raised dot pattern instead of bars.
  function guide(points, valid) {
    let run = []
    function finish() {
      if (run.length >= 7) {
        for (let i = 0; i < run.length; i++) {
          const [x, y, z, a, scale] = run[i]
          add(i === 0 || i === run.length - 1 ? 'attention' : 'guide', x, y + 0.002, z, a, 1, 1, scale)
        }
      }
      run = []
    }
    for (let k = 1; k < points.length; k++) {
      const [x0, z0] = points[k - 1],
        [x1, z1] = points[k]
      const length = Math.hypot(x1 - x0, z1 - z0)
      const n = Math.round(length / pitch),
        a = Math.atan2(x1 - x0, z1 - z0)
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n
        const x = x0 + (x1 - x0) * t,
          z = z0 + (z1 - z0) * t
        const y = height(x, z)
        if (valid(y, x, z)) run.push([x, y, z, a, length / (pitch * n)])
        else finish()
      }
    }
    finish()
  }
  const fixed = new Set()
  const cell = (x, z) => Math.round(x * 5) * 8192 + Math.round(z * 5)
  for (const b of colliders) {
    if (b.roadside?.kind === 'tree') {
      for (let i = 0; i < 12; i++) {
        const angle = rand() * Math.PI * 2,
          dist = 0.45 + 2.86 * rand()
        const x = b.x + Math.cos(angle) * dist,
          z = b.z + Math.sin(angle) * dist
        const y = height(x, z)
        if (y > 0 && y < 0.08) placeLeaf(x, y, z)
      }
    }
    if (b.w > 3 || b.d > 3 || b.h < 0.28) continue
    const reach = Math.max(1, Math.ceil(2.5 * Math.max(b.w, b.d) + 0.3))
    for (let i = -reach; i <= reach; i++)
      for (let j = -reach; j <= reach; j++) {
        const [x, z] = local(0, 0, -b.rot, i * 0.2, j * 0.2)
        if (Math.abs(x) <= b.w * 0.5 + 0.19 && Math.abs(z) <= b.d * 0.5 + 0.19)
          fixed.add(cell(b.x + i * 0.2, b.z + j * 0.2))
      }
  }
  const sidewalk = (y, x, z) => Math.abs(y - 0.017) < 0.0001 && !fixed.has(cell(x, z))
  for (const { role, points, width } of roads) {
    if (role !== 'main' && role !== 'local') continue
    const half = role === 'main' ? 4.8 : width * 0.5
    for (const s of sides) guide(parallel(points, s * (half + 1.04)), sidewalk)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i]
      const length = Math.hypot(x - u, z - v),
        angle = Math.atan2(u - x, v - z)
      for (let j = 9; j < length - 7; j += 28) {
        const [cx, cz] = local(x, z, angle, 1.07, j)
        const y = height(cx, cz)
        if (Math.abs(y - 0.034) < 0.0001) add('access', cx, y, cz, angle)
        for (const s of sides) {
          const [sx, sz] = local(x, z, angle, s * (half - 0.54), j + 2.16)
          if (Math.abs(height(sx, sz) - 0.034) < 0.0001) add('grate', sx, 0.034, sz, angle)
        }
      }
    }
  }
  // Forecourts and tactile warnings at each approach to the library.
  const plaza = (y, x, z) => y > 0 && y < 0.028 && !fixed.has(cell(x, z))
  // Join the doors at a studded intersection in front of the first riser.
  guide(
    [
      [51.35, 4.5],
      [122.12, 4.5],
    ],
    plaza,
  )
  guide(
    [
      [33.15, -8.62],
      [51.19, -8.62],
      [51.19, 4.34],
    ],
    plaza,
  )
  guide(
    [
      [51.19, 4.66],
      [51.19, 22.8],
      [33.15, 22.8],
    ],
    plaza,
  )
  add('attention', 51.19, height(51.19, 4.5) + 0.002, 4.5, 0)
  for (const x of [50.53, 50.86]) add('guide', x, height(x, 4.5) + 0.002, 4.5, halfPi)
  guide(
    [
      [-34.6, 52.35],
      [31, 52.35],
    ],
    plaza,
  )
  for (const s of sides)
    guide(
      [
        [-3 + s * 31.66, 278],
        [-3 + s * 31.66, 323.5],
      ],
      (y) => Math.abs(y - 0.043) < 0.001,
    )
  for (let j = -11; j <= 11; j++) {
    const offset = j * pitch
    for (const [x, z, a] of [
      [50.14, 4.5 + offset, halfPi],
      [offset, 51.83, 0],
      [offset, -51.83, Math.PI],
    ]) {
      const y = height(x, z)
      if (y > 0 && y < 0.038) add('attention', x, y + 0.002, z, a)
    }
  }
}

const lod = {
  ac: 0.8,
  rainPipe: 1,
  frame: 0.53,
  fire: 0.54,
  light: 1.2,
  sconce: 1.2,
  access: 0.47,
  grate: 0.58,
  guide: 0.7,
  attention: 0.7,
  leaf: 0.46,
}

// Persistent type batches: upload a new prefix only after travelling several
// metres. In particular, driving past a block allocates no new geometries.
export function createCampusFinish(scene, kit, data, surfaceHeight) {
  const templates = streetFixtures()
  const groups = new Map()
  function add(type, x, y, z, a, w = 1, h = 1, d = 1, color = 0xffffff) {
    if (!groups.has(type)) groups.set(type, [])
    groups.get(type).push({ x, y, z, a, w, h, d, color })
  }
  fitFronts(kit.streetFronts || [], add)
  streetObjects(data.roads, kit.colliders, surfaceHeight, add)
  const center = new T.Vector3(Infinity, Infinity, Infinity)
  const scratch = new T.Matrix4(),
    scale = new T.Vector3(),
    tint = new T.Color()
  const look = new T.Quaternion(),
    frustum = new T.Frustum(),
    sphere = new T.Sphere()
  let previous = 0,
    aspect,
    fov
  const batches = []
  const district = new T.Group()
  district.name = '舟山 / 街道与立面'
  for (const [type, items] of groups) {
    const [geometry, material] = templates[type]
    const mesh = new T.InstancedMesh(geometry, material, items.length)
    mesh.name = 'street/' + type
    mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.visible = false
    mesh.frustumCulled = false
    district.add(mesh)
    batches.push({ type, mesh, items })
  }
  scene.add(district)
  function update(view, night = false, dusk = false, radius = 94, wetness = 0) {
    kit.streetWeather?.(scene, wetness)
    templates.light[1].emissiveIntensity = night ? 2.7 : dusk ? 0.85 : 0
    const camera = view.isCamera ? view : null
    const position = camera ? camera.position : view
    if (
      radius === previous &&
      center.distanceToSquared(position) < 4 &&
      aspect === camera?.aspect &&
      fov === camera?.fov &&
      (!camera || Math.abs(look.dot(camera.quaternion)) > 0.99955)
    )
      return
    center.copy(position)
    previous = radius
    aspect = camera?.aspect
    fov = camera?.fov
    if (camera) {
      camera.updateMatrixWorld()
      look.copy(camera.quaternion)
      frustum.setFromProjectionMatrix(scratch.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    }
    for (const { mesh, type, items } of batches) {
      const limit = (radius * lod[type]) ** 2
      let count = 0
      for (const p of items) {
        const r = (p.x - center.x) ** 2 + (p.y - center.y) ** 2 + (p.z - center.z) ** 2
        if (r >= limit) continue
        if (camera) {
          // Grow the bounds by the travel and rotation allowed between uploads.
          const rise = type === 'rainPipe' ? p.h * 8 : 0
          sphere.center.set(p.x, p.y + rise, p.z)
          sphere.radius = 2.1 + 0.067 * Math.sqrt(r) + (rise || Math.max(p.w, p.h, p.d))
          if (!frustum.intersectsSphere(sphere)) continue
        }
        scratch
          .makeRotationY(p.a)
          .scale(scale.set(p.w, p.h, p.d))
          .setPosition(p.x, p.y, p.z)
        mesh.setMatrixAt(count, scratch)
        if (type === 'leaf') mesh.setColorAt(count, tint.set(p.color))
        count++
      }
      mesh.count = count
      mesh.visible = count > 0
      if (count) {
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0, count * 16)
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
  }
  return { update }
}
