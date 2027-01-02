import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { texture, random, PI, local, canvasMap } from './kit.js'
import { seasonalGround } from './seasonNature.js'
import { createForest } from './forest.js'
import { createLandscape } from './landscape.js'
import { placeLake, shadeLake } from './qizhenLake.js'
import { CHOIR } from './locations.js'
import sites from './lakeSites.json' with { type: 'json' }
import { buildGarage, rampHole, garageHeight } from './garage.js'
import { donghaiGround, plantDonghai } from './donghai.js'
import { buildPier } from './kayakPier.js'
import { terrace } from './facades.js'
import { buildLibrarySteps, libraryHeight, LIBRARY_RISE } from './librarySteps.js'
import { pavilionHeight, underLibrary } from './libraryBase.js'
import { inNorthPlaza, northSquare } from './northGate.js'
import { buildPerimeter, eastGate, zhoushanPerimeter } from './perimeter.js'
import { buildStadium, insideStadium, stadiumApron, stadiumHeight, stadiumTerrain } from './stadium.js'
import { buildTowerTrail, trailPath } from './towerTrail.js'
import { seaOpening } from './harbor.js'
import { buildHarbor } from './harborScene.js'
import { buildPortRoad } from './portRoad.js'
import { streetMaterials } from './streetSurface.js'

export function ground(x, z, altitude = 0) {
  const garage = garageHeight(x, z, altitude)
  if (garage !== undefined) return garage
  const stadium = stadiumHeight(x, z)
  if (stadium !== undefined) return stadium
  const r = Math.hypot((x - 128.27) / 77, (z - 144.76) / 68)
  if (r >= 1) return 0
  return 30 * (1 - T.MathUtils.smoothstep(r, 0.105, 1))
}
export function inside(x, z, points) {
  let yes = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j]
    if (b > z != d > z && x < ((c - a) * (z - b)) / (d - b) + a) yes = !yes
  }
  return yes
}
// The imported centreline hugs the east wall of the clinic, then passes
// through the north dorm canopy. Keep the map, paving and tree clearance on
// the same rounded loop, without changing the source survey points.
export function northCampusRoutes(data) {
  const roads = data.roads.map((road) => {
    if (road.id !== 543898188) return road
    return {
      ...road,
      surveyPoints: road.points,
      points: [
        ...road.points.slice(0, 5),
        [-35.86, -459.78],
        [-32.96, -461.75],
        [-29.52, -462.47],
        [-26.07, -461.82],
        [-23.13, -459.9],
        [2.71, -434.55],
        [5.02, -431.16],
        [5.85, -427.15],
        [5.09, -423.13],
        [2.85, -419.7],
        [-43.06, -372.92],
      ],
    }
  })
  return { ...data, roads }
}

function distanceToSegmentSquared(x, z, [a, b], [c, d]) {
  const u = c - a,
    v = d - b
  const k = T.MathUtils.clamp(((x - a) * u + (z - b) * v) / (u * u + v * v || 1), 0, 1)
  return (x - a - u * k) ** 2 + (z - b - v * k) ** 2
}

// Retain the actual walking surfaces in small horizontal cells. Sampling
// rendered triangles also works on curved paths on the slope below the tower.
export function makeSurfaceIndex(terrainHeight = ground) {
  const cells = new Map()
  const cell = (n) => Math.floor(n / 12)
  function add(geometry) {
    const vertices = geometry.attributes.position,
      ids = geometry.index
    const vertex = (i) => new T.Vector3().fromBufferAttribute(vertices, ids ? ids.getX(i) : i)
    const count = ids ? ids.count : vertices.count
    for (let i = 0; i < count; i += 3) {
      const a = vertex(i),
        b = vertex(i + 1),
        c = vertex(i + 2)
      const ab = b.sub(a),
        ac = c.sub(a)
      const determinant = ab.x * ac.z - ab.z * ac.x
      if (Math.abs(determinant) < 1e-8) continue
      const t = { a, ab, ac, determinant }
      const lowX = cell(a.x + Math.min(0, ab.x, ac.x)),
        highX = cell(a.x + Math.max(0, ab.x, ac.x))
      const lowZ = cell(a.z + Math.min(0, ab.z, ac.z)),
        highZ = cell(a.z + Math.max(0, ab.z, ac.z))
      for (let i = lowX; i <= highX; i++)
        for (let j = lowZ; j <= highZ; j++) {
          const hash = i * 1024 + j
          if (!cells.has(hash)) cells.set(hash, [])
          cells.get(hash).push(t)
        }
    }
  }
  function height(x, z, altitude = 0) {
    const terrain = terrainHeight(x, z, altitude)
    if (terrain < 0) return terrain
    let y = Math.max(-0.008, terrain - 0.01)
    const bucket = cells.get(cell(x) * 1024 + cell(z))
    if (!bucket) return y
    for (const { a, ab, ac, determinant } of bucket) {
      const u = ((x - a.x) * ac.z - (z - a.z) * ac.x) / determinant
      const v = (ab.x * (z - a.z) - ab.z * (x - a.x)) / determinant
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) y = Math.max(y, a.y + u * ab.y + v * ac.y)
    }
    return y
  }
  return { add, height }
}
export function grounds(scene, kit, data, model = null) {
  const surfaces = makeSurfaceIndex()
  const perimeter = zhoushanPerimeter(data.boundary)
  const nearEdge = buildPerimeter(kit, perimeter.paths, perimeter.gates, perimeter.rails)
  const { mesh, box, grouped, obstacle, cylinder } = kit
  const rand = random(107)
  const flora = createLandscape(scene, 76)
  function roadside(kind, actor, x, z, rot, w, height, base = 0) {
    kit.colliders.push({ x, z, rot, w, d: w, h: height + base, roadside: { kind, actor, height, base } })
  }
  function lamp(x, z, rot) {
    roadside('lamp', flora.lamp(x, z, rot), x, z, rot, 0.16, 5.07)
  }
  function pole(x, z, rot) {
    roadside('pole', flora.pole(x, z, rot), x, z, rot, 0.38, 8.4)
  }
  function bench(x, z, rot) {
    flora.bench(x, z, rot)
    obstacle(x, z, 1.82, 0.59, rot, 0.91)
  }
  const flat = (color, map = null) => new T.MeshLambertMaterial({ color, map, side: T.DoubleSide })
  const lawn = texture('leafy_grass', 5.8)
  const grass = seasonalGround(scene, flat(new T.Color(0.49, 0.95, 0.38), lawn))
  const paving = flat(new T.Color(1.68, 1.83, 2), texture('pavement_01', 3.1))
  const sidewalk = flat(0xd98877, texture('pavement_01', 2.7))
  const asphalt = flat(0x85858a, texture('asphalt_04', 6))
  kit.streetWeather = streetMaterials(paving, sidewalk, asphalt)
  const stripe = flat(0xeeeae2),
    sand = flat(0xeed8ad, texture('pavement_01', 3.5))
  const curb = flat(0xbab9ae)
  function plane(x, z, w, d, y, mat, rot = 0) {
    const g = new T.PlaneGeometry(w, d)
      .rotateX(-PI / 2)
      .rotateY(rot)
      .translate(x, y, z)
    worldUV(g)
    if (mat !== grass && mat !== stripe) surfaces.add(g)
    grouped(g, mat, false)
  }
  function worldUV(g) {
    const { position: p, uv } = g.attributes
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i))
  }
  const field = stadiumTerrain(6800, [rampHole, seaOpening])
  worldUV(field)
  grouped(field, grass, false)
  const apron = stadiumApron()
  worldUV(apron)
  grouped(apron, paving, false)
  buildStadium(kit)
  buildLibrarySteps(kit)
  buildGarage(kit)
  donghaiGround(kit, surfaces)
  const hill = new T.PlaneGeometry(156, 138, 156, 138).rotateX(-PI / 2).translate(128.27, 0, 144.76)
  const hp = hill.attributes.position
  for (let i = 0; i < hp.count; i++) hp.setY(i, ground(hp.getX(i), hp.getZ(i)) - 0.01)
  hill.computeVertexNormals()
  worldUV(hill)
  mesh(hill, grass)
  mountains(scene, kit, lawn, data.boundary)
  // Continuous strips are sampled against the same height function as the avatar.
  function strip(points, width, y, mat, offset = 0, curve = false) {
    const line = curve
      ? new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)))
          .getSpacedPoints(points.length * 13)
          .map((p) => [p.x, p.z])
      : points
    const vs = [],
      uv = [],
      indices = []
    let dist = 0
    for (let i = 0; i < line.length; i++) {
      const [x, z] = line[i],
        a = line[Math.max(0, i - 1)],
        b = line[Math.min(line.length - 1, i + 1)]
      const angle = Math.atan2(b[0] - a[0], b[1] - a[1])
      if (i) dist += Math.hypot(x - a[0], z - a[1])
      for (let dir of [-1, 1]) {
        const n = (dir * width) / 2 + offset
        const X = x + n * Math.cos(angle),
          Z = z - n * Math.sin(angle)
        vs.push(X, ground(X, Z) + y, Z)
        uv.push(n, dist)
      }
      if (i) {
        const k = i * 2
        indices.push(k - 2, k, k - 1, k, k + 1, k - 1)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    surfaces.add(g)
    if (!curve) worldUV(g)
    grouped(g, mat, false)
  }
  for (let { points: p, role, width: w, id, name } of data.roads) {
    if (role === 'city' && !name && p.length < 3) continue
    if (role === 'walk') {
      if (id === 543898950) {
        // The tower steps replace only the shared stretch of this switchback.
        strip(p.slice(0, 12), w, 0.095, sand, 0, true)
        strip(p.slice(15), w, 0.095, sand, 0, true)
      } else strip(p, w, 0.095, sand, 0, true)
      continue
    }
    if (role === 'main') w = 9.6
    strip(p, w + 4.6, 0.017, sidewalk)
    strip(p, w + 0.65, 0.026, curb)
    strip(p, w, 0.034, asphalt)
    for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1],
        [u, v] = p[i]
      const length = Math.hypot(u - x, v - z),
        angle = Math.atan2(u - x, v - z)
      const loc = (dx, dz) => local(x, z, angle, dx, dz)
      if ((role === 'main' || role === 'city') && Math.min(z, v) < 298) {
        for (let j = 4; j < length - 3; j += 7.5) plane(...loc(0, j), 0.17, 3.7, 0.047, stripe, angle)
        if (length > 14)
          for (let s of [-1, 1])
            plane(...loc(s * (w / 2 - 0.27), length / 2), 0.125, length - 5, 0.046, stripe, angle)
      }
      if (role === 'city') continue
      if (length > 20) {
        for (let j = 12; j < length - 5; j += 27) {
          const [lx, lz] = loc(w / 2 + 1.44, j)
          if (
            lz < 277 &&
            ground(lx, lz) === 0 &&
            !blocked(lx, lz, 1) &&
            !insideStadium(lx, lz, 5.5) &&
            !(Math.abs(lx) < 12 && Math.abs(Math.abs(lz) - 51.4) < 2.5) &&
            Math.hypot(lx - 52, lz + 280) > 10 &&
            !(lx > -32 && lx < 28 && lz > 60)
          )
            lamp(lx, lz, angle - PI / 2)
        }
      }
    }
  }
  buildTowerTrail(kit, ground, surfaces, paving.map)
  northSquare({ plane, asphalt, paving, sidewalk, stripe, curb, flora, tree, bench, lamp })
  eastGate(kit)
  plane(437, 9, 21.4, 39.8, 0.043, paving)
  plane(437, 9, 21.4, 34, 0.046, asphalt)
  for (const z of [-3, 21]) {
    for (let i = -5; i <= 5; i++) plane(435, z + i * 0.83, 3.5, 0.42, 0.055, stripe)
    plane(446.6, z, 0.13, 8, 0.055, stripe)
  }
  plane(-3, 302, 61, 48, 0.042, asphalt)
  plane(-3, 279, 57, 8, 0.038, asphalt)
  plane(-4, 245, 32, 7, 0.039, asphalt)
  plane(-3, 47, 79, 26, 0.023, paving)
  plane(0, -45, 30, 22, 0.023, paving)
  plane(0, -1, 32, 30, LIBRARY_RISE + 0.002, paving)
  plane(79, 5, 96, 42, 0.009, paving)
  plane(127, 5, 8, 35, 0.04, asphalt)
  plane(-4, 215, 16, 19, 0.05, paving)
  plane(-4, 126, 18, 9, 0.05, paving)
  plane(225, 115, 29, 25, 0.02, paving)
  plane(226, 122, 28, 8, 0.067, paving)
  for (let i = 0; i < 6; i++) box(226, 0.05 + i * 0.06, 126 - 0.54 * i, 26, 0.1 + i * 0.12, 0.61, 0xbab6ae)
  terrace(kit)
  for (let side of [-1, 1]) {
    const x = side * 16.3 - 3.9
    for (const z of [270, 251, 202, 69])
      for (let j = -5; j <= 5; j++) plane(x + j * 0.78, z, 0.39, 3.52, 0.054, stripe)
    for (let i = 0; i < 3; i++) plane(x + side * (i - 1) * 0.86, 292, 0.28, 4.42, 0.053, stripe)
    for (let z of [82, 151, 226]) {
      const rx = x + side * 2.33
      plane(rx, z, 0.24, 3.4, 0.055, stripe)
      for (let s of [-1, 1]) plane(rx + s * 0.35, z - 1.15, 0.24, 1.45, 0.055, stripe, -s * 0.55)
    }
  }
  for (let i = -22; i <= 22; i++) plane(-3 + i * 1.05, 326.8, 0.57, 4.7, 0.062, stripe)
  for (const s of [-1, 1]) {
    plane(-3 + s * 31.6, 301.5, 2.34, 47, 0.043, sidewalk)
    plane(-3 + s * 30.56, 301.5, 0.24, 47, 0.053, curb)
    for (let i = 0; i < 9; i++)
      tree(-3 + s * (34 + rand() * 10), 311 + rand() * 11, 7.3 + rand() * 4, 'camphor')
    for (let i = 0; i < 18; i++) flora.shrub(-3 + s * (33 + rand() * 2), 304 + i, 1 + rand() * 0.68)
  }
  for (let b of data.buildings) {
    if (b.id % 100000 === 96215) continue
    for (let s of [-1, 1])
      plane(
        ...local(b.x, b.z, b.angle, 0, s * (b.d / 2 + 2.8)),
        Math.min(16, b.w),
        6.3,
        0.021,
        paving,
        b.angle,
      )
  }
  // The two doors face the same street, offset along it by about 8.5 m.
  const clinic = data.buildings.find((b) => b.name === '医务楼')
  if (clinic) {
    const { x, z, angle, d } = clinic
    for (const offset of [-8.55, 0])
      for (let i = -2; i <= 2; i++)
        plane(...local(x, z, angle, offset + i * 0.71, d / 2 + 9), 0.36, 5.54, 0.047, stripe, angle)
  }
  // Paths through the library and the four teaching courtyards.
  for (const b of data.buildings) {
    if (![96216, 98182, 99774, 96210, 84013].includes(b.id % 100000)) continue
    plane(b.x, b.z, 5, b.d, 0.027, paving)
    plane(b.x, b.z, b.w - 8, 4, 0.028, paving)
    for (let s of [-1, 1])
      for (let j of [-1, 1]) {
        const px = b.x + (b.w / 2 - 24) * s,
          pz = b.z + Math.min(9, b.d / 2 - 23) * j
        if (b.x !== 0) tree(px, pz, 5.4 + rand() * 2, 'camphor')
        flora.shrub(px + 0.79, pz + 1.18, 1.3, b.x === 0 ? LIBRARY_RISE : 0)
      }
  }
  // Waterside walk.
  strip(
    [
      [264, 116],
      [262, 147],
      [256, 162],
      [263, 191],
      [263, 213],
      [255, 229],
      [245, 233],
      [222, 236],
      [216, 253],
      [208, 265],
      [185, 265],
      [174, 252],
      [171, 233],
      [176, 214],
    ],
    3,
    0.051,
    sand,
    0,
    true,
  )
  const lake = data.water[0].points
  const water = createWater(scene, kit, lake, { surface: placeLake(scene, kit, surfaces, model) })
  buildPier(kit, surfaces)
  function blocked(x, z, padding) {
    if (insideStadium(x, z, padding + 2) || inNorthPlaza(x, z)) return true
    for (const b of data.buildings) {
      if (Math.abs(x - b.x) + Math.abs(z - b.z) > b.w + b.d + padding * 2) continue
      const [u, v] = local(0, 0, -b.angle, x - b.x, z - b.z)
      if (Math.abs(u) < b.w / 2 + padding && Math.abs(v) < b.d / 2 + padding) return true
    }
    return false
  }
  function tree(x, z, h, kind) {
    if (nearEdge(x, z, 0.78)) return
    const y = ground(x, z)
    roadside('tree', flora.tree(x, z, h, kind, y), x, z, 0, 0.34, h, y)
  }
  // Set utility posts outside the shuttle loop and the two main traffic lanes.
  for (const z of [81, 116, 164, 211, 255, 288]) {
    pole(-26, z, 0)
    pole(19, z, 0)
  }
  pole(-29, 313, 0)
  pole(23.9, 313, 0)
  for (const x of [147, 189, 225, 258, 313, 352, 389]) pole(x, 27.7, PI / 2)
  for (const x of [-142, -104, -68, -34]) pole(x, 284, PI / 2)
  // Frame the approach while preserving the open sight line along the main axis.
  for (let s of [-1, 1]) {
    for (let j = 0; j < 19; j++) {
      const z = 64 + 11.6 * j
      if (Math.abs(z - 194) < 6 || Math.abs(z - 246) < 5) continue
      const treeX = j === 0 && s === 1 ? 7.05 : -4 + s * 9.35
      tree(treeX, z, 6.1 + rand() * 2.7, j % 6 === 2 ? 'autumn' : 'camphor')
      if (j % 3 === 0) bench(-4 + s * 7.4, z + 4, (-s * PI) / 2)
      if (j % 2 === 0) lamp(-4 + s * 10.6, z + 4, (s * PI) / 2)
      if (Math.abs(z - 96) > 5 && z < 270) {
        // Leave an opening in the east avenue for the trailhead.
        const treeZ = s === 1 && j === 8 ? z + 3.8 : z
        tree(-4 + s * 24.45, treeZ, 7 + rand() * 3.5, 'camphor')
      }
    }
    for (let j = 0; j < 5; j++) {
      const x = -3 + s * (32 + j * 7.7)
      tree(x, 293 + rand() * 5, 7.8 + rand() * 2.6, j === 2 ? 'autumn' : 'camphor')
      tree(x, 305 + rand() * 3, 8 + rand() * 4, 'camphor')
      for (let k = 0; k < 7; k++) flora.shrub(x + s * k * 0.98, 299 + rand(), 0.84 + rand() * 0.65)
    }
    for (let j = 0; j < 18; j++)
      flora.shrub(-3 + s * (31.9 + rand() * 1.6), 281 + j * 1.42, 0.92 + rand() * 0.8)
    for (let j = 0; j < 24; j++) {
      const x = 133 + j * 11
      if (Math.abs(x - 277) < 10) continue
      tree(x, 5 + s * 8, 6 + rand() * 3.5, j % 7 === 0 ? 'autumn' : 'camphor')
      if (j % 4 === 0) bench(x + 4, 5 + s * 6.5, s < 0 ? 0 : PI)
    }
  }
  for (let i = 0; i < 38; i++) flora.shrub(-15.3 + i * 0.67, 290.75, 0.63 + rand() * 0.26)
  for (let i = 0; i < 74; i++) flora.shrub(-15.6 + rand() * 25, 287.25, 0.87 + rand() * 0.79)
  for (let i = 0; i < 16; i++) {
    tree(-35.8, -60 + i * 7, 6 + rand() * 2, 'camphor')
    if (i < 12) {
      const z=-60+i*7, h=7+rand()*2.5
      if(Math.abs(z-4.5)>6.9) tree(41, z, h, 'camphor')
    }
  }
  for (let [x, z] of [
    [197, 150],
    [197, 171],
    [190, 193],
    [184, 222],
    [176, 249],
    [225, 240],
    [254, 173],
    [263, 154],
    [212, 123],
    [268, 225],
  ]) {
    tree(x, z, 7 + rand() * 3, 'willow')
  }
  function nearRoad(x, z, roads = data.roads) {
    for (const r of roads) {
      const w = r.width / 2 + (r.role === 'walk' ? 1.24 : 3)
      for (let i = 1; i < r.points.length; i++)
        if (distanceToSegmentSquared(x, z, r.points[i - 1], r.points[i]) < w * w) return true
    }
    return false
  }
  function nearTrail(x, z) {
    if (x < 14 || x > 134 || z < 144 || z > 168) return false
    return trailPath.some((p, i) => i > 0 && distanceToSegmentSquared(x, z, trailPath[i - 1], p) < 4.2 ** 2)
  }
  // Preserve seeded placements elsewhere when the clinic loop changes.
  // Draw the same candidates, then omit trees on the revised carriageway.
  const survey = data.roads.map((r) => (r.surveyPoints ? { ...r, points: r.surveyPoints } : r))
  const revised = data.roads.filter((r) => r.surveyPoints)
  for (let i = 0; i < 1950; i++) {
    const x = -280 + rand() * 720,
      z = -472 + rand() * 762
    if (
      !inside(x, z, data.boundary) ||
      (x > -37 && x < 42 && z > 32) ||
      (x > 27 && Math.abs(z - 4) < 25) ||
      (x > 165 && x < 277 && z > 107 && z < 268) ||
      (x > 110 && x < 175 && z > 210 && z < 280) ||
      Math.hypot(x - 50, z + 280) < 12 ||
      (z < -80 && x > 83 && z > -271) ||
      (x > 20 && x < 131 && Math.abs(z) < 42)
    )
      continue
    if (blocked(x, z, 5) || nearRoad(x, z, survey) || ground(x, z) > 0) continue
    const h = 5 + rand() * 6,
      kind = rand() < 0.08 ? 'autumn' : rand() < 0.18 ? 'pine' : 'camphor',
      shrubSize = i % 3 === 0 ? 1 + rand() * 1.2 : 0
    if ((Math.abs(x - 127.4) < 18 && Math.abs(z - 257.52) < 15) || nearRoad(x, z, revised) || nearTrail(x, z)) continue
    tree(x, z, h, kind)
    if (shrubSize) flora.shrub(x + 0.87, z + 1.6, shrubSize)
  }
  for (let i = 0; i < 660; i++) {
    const x = 52 + rand() * 148,
      z = 80 + rand() * 131,
      y = ground(x, z)
    if (
      y < 0.65 ||
      y > 28.9 ||
      nearRoad(x, z) ||
      Math.hypot(x - 128, z - 145) < 15 ||
      (z > 125 && z < 176 && x > 94 && x < 122)
    )
      continue
    const h = 5 + rand() * 5.7, kind = rand() < 0.24 ? 'pine' : 'camphor', size = 2.35 + rand()
    if (nearTrail(x, z)) continue
    tree(x, z, h, kind)
    flora.shrub(x, z, size, y)
  }
  for (let i = 0; i < 31; i++) {
    const x = 310 + (i % 6) * 12 + rand() * 2,
      z = 186 + Math.floor(i / 6) * 13
    tree(x, z, 7 + rand() * 3, 'camphor')
  }
  for (let i = 0; i < 8; i++) bench(269, 134 + i * 14, -PI / 2)
  for (let i = 0; i < 56; i++) {
    const x = -286 + i * 13
    if (Math.abs(x) < 40) continue
    tree(x, 312 + Math.sin(x * 0.004) * 5, 7 + rand() * 4, 'camphor')
  }
  for (let i = 0; i < 36; i++) {
    const z = 35 + i * 7.5
    tree(445, z, 6 + rand() * 3, 'camphor')
    tree(477, z, 6 + rand() * 4, 'camphor')
  }
  // Fade the model into a planted street grid past the eastern campus boundary.
  for (let i = 0; i < 5; i++) {
    const x = 479.5 + i * 45
    plane(x, -66, 6, 702, 0.012, asphalt)
    for (let j = 0; j < 43; j++) flora.tree(x + 5.4, -399 + j * 16, 6 + rand() * 5, 'camphor')
  }
  for (let i = 0; i < 6; i++) plane(560, -387 + i * 126, 197, 7, 0.013, asphalt)
  buildPortRoad({kit,plane,strip,tree,lamp,bench,flora,asphalt,paving,sidewalk,stripe,curb,grass})
  const sea = buildHarbor({scene,kit,plane,asphalt,paving,stripe,flora,bench,lamp})
  // Parking bays beside the administration building.
  plane(127.4, 257.52, 32.86, 25.37, 0.018, asphalt)
  plane(127.4, 274.4, 8.25, 11, 0.019, asphalt)
  for (let s of [-1, 1])
    for (let i = 0; i <= 10; i++) {
      const x = 113.4 + 2.8 * i,
        z = 257.52 + s * 8
      plane(x, z, 0.09, 5.6, 0.053, stripe)
      if (i === 10 || rand() < 0.46) continue
      const color = [0xe4e4e2, 0x6c7781, 0x345270, 0x272d30, 0x9c3026][Math.floor(rand() * 5)]
      // Leave every third bay to the driveable fleet, preserving the other
      // cars' original positions and paint colours from the seeded sequence.
      if (i % 3 === 0) continue
      box(x + 1.4, 0.65, z, 1.78, 0.7, 4.36, color)
      box(x + 1.4, 1.17, z, 1.56, 0.54, 2.41, 0x34454f)
      box(x + 1.4, 1.48, z, 1.58, 0.095, 2.19, color)
      for (let k of [-1, 1])
        for (let j of [-1, 1]) {
          box(x + 1.4 + k * 0.82, 0.31, z + j * 1.4, 0.28, 0.59, 0.62, 0x202326)
          box(x + 1.4 + k * 0.61, 0.77, z + j * 2.19, 0.39, 0.21, 0.045, j === s ? 0xaa2221 : 0xeceae1)
        }
      obstacle(x + 1.4, z, 1.83, 4.38, 0, 1.53)
    }
  plantDonghai(flora)
  flora.finish(surfaces.height)
  flowers(scene, lake)
  for (const site of data.sports) {
    if (site.kind === 'soccer') continue
    const g = new T.PlaneGeometry(site.w, site.d)
      .rotateX(-PI / 2)
      .rotateY(site.angle)
      .translate(site.x, 0.06, site.z)
    surfaces.add(g)
  }
  function surfaceHeight(x, z, altitude) {
    if (Math.abs(x) <= 50 && Math.abs(z) <= 51.5 && !underLibrary(x, z)) {
      const deck = libraryHeight(x, z)
      if (deck !== undefined) return deck + pavilionHeight(x, z)
    }
    return surfaces.height(x, z, altitude)
  }
  function waterUpdate(time, camera) {
    flora.update(time, camera)
    water(time, camera)
    sea(time,camera)
  }
  return { waterUpdate, surfaceHeight, nearEdge, perimeter, wash:sea.wash }
}

// A ridge triangle can extend a full grid diagonal beyond its nearest
// vertex. Keep that margin clear and grow the slope only outside campus.
const ridgeWidth = 3800,
  ridgeSteps = 300,
  ridgeMargin = (Math.SQRT2 * ridgeWidth) / ridgeSteps + 0.1
function ridgeClearance(x, z, boundary) {
  if (inside(x, z, boundary)) return 0
  let nearest = Infinity
  for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++)
    nearest = Math.min(nearest, distanceToSegmentSquared(x, z, boundary[i], boundary[j]))
  return T.MathUtils.smoothstep(Math.sqrt(nearest), ridgeMargin, ridgeMargin + 54)
}

function mountains(scene, kit, map, boundary) {
  // Distant ridges surround the bowl, leaving the southern view open.
  const geo = new T.PlaneGeometry(ridgeWidth, ridgeWidth, ridgeSteps, ridgeSteps).rotateX(-PI / 2)
  const { position: p, uv } = geo.attributes
  const colors = [],
    rand = random(2077)
  function heightAt(x, z) {
    // This distant mesh runs underneath campus on a 12.67 m grid. Lower all
    // corners of any possible intersecting triangle, not just its centroid.
    if (z>520 || x+z>788 || insideStadium(x, z, 19) || (x > 80 && x < 206 && z > 182 && z < 301)) return -8
    const distance = Math.hypot(x, z)
    const edge = T.MathUtils.smoothstep(distance, 748, 1230)
    const slope =
      Math.sin(0.014 * x + 0.003 * z) +
      Math.sin(0.015 * z - 0.006 * x) +
      Math.cos(0.035 * x + 0.041 * z) * 0.22
    const peak = (x0, z0, rx, rz) => Math.max(0, 1 - ((x - x0) / rx) ** 2 - ((z - z0) / rz) ** 2) ** 1.6
    let y =
      edge *
      (144 + 38 * slope + 8 * Math.cos(0.05 * x - 0.078 * z)) *
      (z > 0 ? 1 - 0.8 * T.MathUtils.smoothstep(z, 90, 500) : 1)
    y += peak(-213, -103, 152, 166) * (93 + 9 * slope + 4 * Math.sin(0.066 * x + 0.043 * z))
    y += peak(-151, -268, 163, 195) * (122 + 11 * slope + 6 * Math.cos(0.06 * x - 0.07 * z))
    y += peak(-396, 35, 121, 269) * (82 + 4 * Math.sin(0.05 * x + 0.06 * z))
    if (y > 0 && distance < 748) y *= ridgeClearance(x, z, boundary)
    return y - 1.15
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = heightAt(x, z)
    p.setY(i, y)
    uv.setXY(i, x / 4, z / 4)
    const c = new T.Color(0x507e77).multiplyScalar(0.68 + rand() * 0.68 + Math.min(1, y / 122) * 0.33)
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  createForest(scene, heightAt)
  kit.mesh(geo, seasonalGround(scene, new T.MeshLambertMaterial({ map, vertexColors: true }), true), false)
  // Low-contrast urban edge beyond the perimeter roads.
  for (let i = 0; i < 68; i++) {
    let x = 502 + Math.floor(i / 17) * 45,
      z = -408 + (i % 17) * 42
    if (rand() < 0.24 || Math.hypot(x, z) > 708 || (x > 490 && z > -98 && z < -48)) continue
    const h = 9 + rand() ** 2 * 36,
      w = 19 + rand() * 12,
      d = 14 + rand() * 9
    if (x > -90 && x < 140 && z > 350 && z < 514) continue
    kit.box(x, 0.03, z, w + 8, 0.1, d + 8, 0xacaeac, 0, undefined, false)
    kit.box(x, h / 2, z, w, h, d, 0xc6cbc6, 0, undefined, false)
    kit.box(x, h + 0.5, z, w * 0.29, 1.8, d * 0.55, 0xa4a7a6, 0, undefined, false)
    for (let j = 0; j < h - 3; j += 3.5)
      kit.box(x, j + 1.87, z, w + 0.13, 1.55, d + 0.13, 0x778591, 0, undefined, false)
  }
}

export function createWater(scene, kit, outline, options = {}) {
  const { elevation = 0.072, shores = [outline], close } = options
  const shapes = shores.map(ring => new T.Shape(ring.map(([x, z]) => new T.Vector2(x, -z))))
  const geo = options.surface || new T.ShapeGeometry(shapes)
  const lake = new Reflector(geo, { textureWidth: 726, textureHeight: 456, multisample: 0, clipBias: 0.001 })
  lake.rotation.x = -PI / 2
  lake.position.y = elevation
  lake.material.uniforms.t = { value: 0 }
  lake.material.uniforms.isNight = kit.waterNight ??= { value: 0 }
  lake.material.fragmentShader = 'uniform float t;\nuniform float isNight;\n' + lake.material.fragmentShader
  if (options.surface) shadeLake(lake)
  else lake.material.fragmentShader = lake.material.fragmentShader
      .replace(
        'vec4 base = texture2DProj( tDiffuse, vUv );',
        `
      vec2 p=vUv.xy/vUv.w;
      float waves=sin(p.y*402.+sin(p.x*42.+t)*2.+t*1.7)*sin(715.*p.y-t*1.5);
      p+=vec2(.0018,.005)*waves;
      vec4 base = texture2D(tDiffuse,p);`,
      )
      .replace(
        'blendOverlay( base.rgb, color )',
        'base.rgb*vec3(.37,.53,.50)+mix(vec3(.028,.068,.049)+waves*.013,vec3(.002,.007,.019)+waves*.003,isNight)',
      )
  scene.add(lake)
  const far = new T.Mesh(geo, new T.MeshPhongMaterial({ color: 0x327577, shininess: 76 }))
  far.rotation.x = -PI / 2
  far.position.y = elevation - 0.002
  scene.add(far)
  for (const points of shores) for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i],
      [u, v] = points[(i + 1) % points.length]
    const a = Math.atan2(x - u, z - v),
      length = Math.hypot(u - x, v - z)
    if (!options.surface) kit.box((x + u) / 2, elevation - 0.01, (z + v) / 2, 0.26, 0.21, length + 0.13, 0x837865, a)
    if (!options.openBank) kit.obstacle((x + u) / 2, (z + v) / 2, 0.21, length + 0.17, a, 0.2)
  }
  return (time, camera) => {
    lake.visible = close ? close(camera.position) : Math.hypot(camera.position.x - 218, camera.position.z - 193, camera.position.y) < 156
    far.visible = !lake.visible
    lake.material.uniforms.t.value = time
  }
}

function flowers(scene, lake) {
  const rand = random(151)
  const map = canvasMap(128, 128, (g) => {
    for (let i = 0; i < 15; i++) {
      const x = rand() * 116 + 6,
        y = rand() * 62 + 9
      g.strokeStyle = '#3d681f'
      g.lineWidth = 2.4
      g.beginPath()
      g.moveTo(64, 132)
      g.lineTo(x, y)
      g.stroke()
      g.fillStyle = '#fff8d1'
      for (let j = 0; j < 6; j++) {
        g.beginPath()
        g.arc(x + 4 * Math.sin((j * PI) / 3), y + 4 * Math.cos((j * PI) / 3), 3, 0, PI * 2)
        g.fill()
      }
      g.fillStyle = '#ffb212'
      g.beginPath()
      g.arc(x, y, 3, 0, PI * 2)
      g.fill()
    }
  })
  const geo = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0)
  const flowers = new T.InstancedMesh(
    geo,
    new T.MeshLambertMaterial({ map, alphaTest: 0.48, side: T.DoubleSide }),
    1100,
  )
  const dummy = new T.Object3D()
  for (let i = 0; i < 1100; i++) {
    const gate = i < 460
    const x = gate ? -15 + rand() * 24 : 186 + rand() * 44
    let z = gate ? 290.29 + rand() * 1.84 : 217 + rand() * 47
    if (!gate && inside(x, z, lake)) z = 261 + rand() * 2
    if (!gate && Math.abs(x - CHOIR.x)<3.4 && z > CHOIR.z-4.4 && z < CHOIR.z+.7)
      z = CHOIR.z - 4.55 - (z%1)*.4
    if (!gate && sites.some(s => Math.hypot(x-s.x,z-s.z) < 3.65)) z += 6.2
    dummy.position.set(x, gate ? 0.31 : 0, z)
    dummy.rotation.y = rand() * PI
    const scale = 0.34 + rand() * 0.35
    dummy.scale.setScalar(gate ? scale * (0.92 - (z - 290.29) * 0.16) : scale)
    dummy.updateMatrix()
    flowers.setMatrixAt(i, dummy.matrix)
    const band = z + 0.14 * Math.cos(x * 0.9)
    const color = band < 290.97 ? 0xff3e23 : band < 291.61 ? 0xfff9ef : 0xffd443
    flowers.setColorAt(i, new T.Color(gate ? color : 0xffc025))
  }
  flowers.receiveShadow = true
  scene.add(flowers)
}
