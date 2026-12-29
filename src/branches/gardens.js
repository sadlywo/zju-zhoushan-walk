import * as T from 'three'
import { canvasMap, local, masonry, random, texture } from '../kit.js'
import { createWater, inside, makeSurfaceIndex } from '../grounds.js'
import surroundings from './surroundings.json' with { type: 'json' }
import { forestMaterial } from '../forest.js'
import { createLandscape } from '../landscape.js'
import { edgeDistance, segmentDistance } from './campus.js'
import { fallenGinkgo, libraryRoses, watersideIrises } from './gardenDetails.js'

const PI = Math.PI
const sides = [-1, 1]

// A low-cost, non-navigable skyline behind the actual campus. Window
// spacing stays constant in metres even on differently scaled blocks.
function skyline(scene, campus) {
  const roll = random(893)
  const map = canvasMap(512, 512, (g) => {
    g.fillStyle = '#bebeba'
    g.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y += 64)
      for (let x = 0; x < 512; x += 64) {
        g.fillStyle = '#6b747a'
        g.fillRect(x + 6, y + 7, 52, 41)
        g.fillStyle = ['#748690', '#616f7a', '#8698a2', '#a7b5b6'][Math.floor(roll() * 4)]
        g.fillRect(x + 8, y + 10, 48, 36)
        g.fillStyle = '#d0d4d0'
        g.fillRect(x + 30, y + 8, 2, 39)
        g.fillRect(x, y + 52, 64, 2)
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(1 / 27, 1 / 28)
  const mat = masonry(map, 0xffffff)
  const { blocks, roads, water } = surroundings[campus.id]
  const volume = new T.InstancedMesh(new T.BoxGeometry(), mat, blocks.length)
  const crowns = new T.InstancedMesh(new T.PlaneGeometry(), forestMaterial(), 9000)
  const matrix = new T.Matrix4()
  const treeColor = new T.Color()
  let count = 0
  function tree(x, z) {
    if (count >= 9000 || inside(x, z, campus.data.boundary) || campus.wet(x, z)) return
    const h = 6 + roll() * 7
    matrix.makeScale(h, h * 1.12, h).setPosition(x, h * 0.47, z)
    crowns.setMatrixAt(count, matrix)
    crowns.setColorAt(count++, treeColor.setHex(roll() < 0.5 ? 0x658855 : 0x497958))
  }
  const roof = new T.MeshLambertMaterial()
  const tops = new T.InstancedMesh(new T.BoxGeometry(), roof, blocks.length * 2)
  // Paint the area beyond the playable boundary once. Roads, shadows and
  // tree beds share this aerial texture. The navigable roads stay 3D.
  const atlas = canvasMap(2048, 2048, (g) => {
    g.translate(1024, 1024)
    g.fillStyle = '#91a272'
    g.fillRect(-1024, -1024, 2048, 2048)
    blocks.forEach(([x, z, w, d, a, n], i) => {
      const h = n * 3.23
      const tint = [0xc7d6de, 0xf9efdc, 0xd4d7db, 0xf6e5da][Math.floor(roll() * 4)]
      function block(mesh, j, y, w, h, d, color) {
        matrix
          .makeRotationY(a)
          .scale(new T.Vector3(w, h, d))
          .setPosition(x, y, z)
        mesh.setMatrixAt(j, matrix)
        mesh.setColorAt(j, new T.Color(color))
      }
      block(volume, i, h / 2, w, h, d, tint)
      block(tops, 2 * i, h + 0.22, w + 0.32, 0.5, d + 0.32, roll() < 0.3 ? 0x82695c : 0x919491)
      block(tops, 2 * i + 1, h + 1.35, w * 0.4, 2.3, d * 0.47, 0xa09d94)
      g.save()
      g.translate(x, z)
      g.rotate(-a)
      g.fillStyle = '#b1af9d'
      g.fillRect(-w / 2 - 6, -d / 2 - 7, w + 12, d + 14)
      g.fillStyle = '#18293559'
      g.fillRect(-w / 2 - h * 0.32, -d / 2 - h * 0.26, w + h * 0.32, d + h * 0.26)
      g.restore()
    })
    for (const polygon of water) {
      g.beginPath()
      for (const [x, z] of polygon) g.lineTo(x, z)
      g.fillStyle = '#387378'
      g.fill()
    }
    g.lineCap = 'round'
    for (const [w, x, z, u, v] of roads) {
      g.beginPath()
      g.moveTo(x, z)
      g.lineTo(u, v)
      g.lineWidth = Math.abs(w)
      g.strokeStyle = w < 0 ? '#387378' : w < 7 ? '#bcb8a9' : '#737575'
      g.stroke()
      const length = Math.hypot(u - x, v - z)
      if (Math.abs(w) > 6)
        for (let j = 3; j < length; j += 11) {
          const offset = (Math.abs(w) / 2 + 4) * (roll() < 0.5 ? -1 : 1)
          tree(x + ((u - x) * j - (v - z) * offset) / length, z + ((v - z) * j + (u - x) * offset) / length)
        }
    }
    g.globalCompositeOperation = 'destination-out'
    g.beginPath()
    for (const [x, z] of campus.data.boundary) g.lineTo(x, z)
    g.closePath()
    g.fill()
    g.lineWidth = 6
    g.stroke()
  })
  const city = new T.Mesh(
    new T.PlaneGeometry(2048, 2048).rotateX(-PI / 2),
    new T.MeshLambertMaterial({ map: atlas, alphaTest: 0.5 }),
  )
  city.position.y = 0
  crowns.count = count
  scene.add(city, volume, tops, crowns)
}

export function branchGrounds(scene, kit, campus, entries, routes) {
  const { data, frame, clearings, stops } = campus
  const xixi = campus.id === 'xixi'
  const surfaces = makeSurfaceIndex(() => 0)
  const rand = random(xixi ? 409 : 814)
  const flat = (color, map = null) => new T.MeshLambertMaterial({ color, map, side: T.DoubleSide })
  const lawn = flat(new T.Color(0.6, 1, 0.42), texture('leafy_grass', 5.7))
  const walk = flat(new T.Color(1.73, 1.73, 1.59), texture('pavement_01', 3.2))
  const asphalt = flat(0x86888a, texture('asphalt_04', 6.2))
  const curb = flat(0xb6b4a9),
    paint = flat(0xeae9da)
  function slab(g, mat, record = true) {
    const { position, uv } = g.attributes
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i), -position.getZ(i))
    if (record) surfaces.add(g)
    kit.grouped(g, mat, false)
  }
  function plane(x, z, w, d, y, mat, rot = 0, record = true) {
    slab(
      new T.PlaneGeometry(w, d)
        .rotateX(-PI / 2)
        .rotateY(rot)
        .translate(x, y, z),
      mat,
      record,
    )
  }
  plane(0, 0, 4200, 4200, -0.008, lawn, 0, false)
  skyline(scene, campus)
  for (const { points } of data.parking) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
    slab(new T.ShapeGeometry(shape).rotateX(-PI / 2).translate(0, 0.018, 0), walk)
  }
  for (const { x, z, rot } of entries) {
    const [a, b] = local(x, z, rot, 0, 3.5)
    plane(a, b, 22.2, 7, 0.021, walk, rot)
  }
  for (const [, , , x, z, yaw] of routes.parking) {
    plane(x, z, 3.6, 7.3, 0.022, walk, -yaw)
  }
  // The custom landmarks already render these surfaces as individual tiles or planks.
  for (const {
    center: [x, z],
    w,
    d,
    y,
    angle,
  } of campus.decks) {
    surfaces.add(
      new T.PlaneGeometry(w, d)
        .rotateX(-PI / 2)
        .rotateY(angle)
        .translate(x, y, z),
    )
  }
  for (const site of data.sports) {
    surfaces.add(
      new T.PlaneGeometry(site.w, site.d)
        .rotateX(-PI / 2)
        .rotateY(site.angle)
        .translate(site.x, 0.06, site.z),
    )
  }
  const segments = []
  for (const r of data.roads) {
    const paved = r.role === 'walk'
    const main = r.role === 'main' || r.role === 'city'
    const mat = paved ? walk : asphalt
    const y = paved ? 0.025 : 0.04
    const w = r.width
    for (const [x, z] of r.points) {
      slab(new T.CircleGeometry(w / 2, 20).rotateX(-PI / 2).translate(x, y, z), mat)
    }
    for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1],
        b = r.points[i]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (length < 0.04) continue
      const rot = Math.atan2(b[0] - a[0], b[1] - a[1])
      const at = (u, v) => local(a[0], a[1], rot, u, v)
      segments.push({ a, b, rot, at, length, w, main, paved, id: r.id })
      const [x, z] = at(0, length / 2)
      if (!paved) {
        plane(x, z, w + 3.35, length + 0.65, 0.019, walk, rot)
        plane(x, z, w + 0.36, length + 0.18, 0.033, curb, rot)
      }
      plane(x, z, w, length, y, mat, rot)
      if (!main || length < 12) continue
      for (let j = 5; j < length - 3; j += 8) plane(...at(0, j), 0.125, 3.1, 0.049, paint, rot, false)
      if (length > 54) {
        for (let j = -Math.floor(w / 2) + 1; j < w / 2; j++)
          plane(...at(j, 6), 0.51, 2.65, 0.05, paint, rot, false)
      }
    }
  }
  const shores = data.water.map((w) => w.points)
  const water =
    shores.length &&
    createWater(scene, kit, shores[0], {
      shores,
      elevation: 0.012,
      close: ({ x, y, z }) => y < 90 && shores.some((ring) => edgeDistance(x, z, ring) < 108),
    })

  const garden = createLandscape(scene, 9143)
  const reserved = [
    ...clearings,
    ...stops.map(([, x, z]) => [x, z, 6.5]),
    ...routes.parking.map(([, , , x, z]) => [x, z, 4.8]),
    ...routes.bikes.map(([, x, z]) => [x, z, 3]),
  ]
  const solid = [...data.buildings, ...data.sports, ...data.parking]
  // Keep trees clear of junctions, entrances, destination cameras and paths.
  function open(x, z, space = 2.2) {
    if (campus.wet(x, z) || reserved.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < r * r)) return false
    for (const b of solid) {
      if (Math.abs(b.x - x) + Math.abs(b.z - z) > b.w + b.d + space * 2) continue
      if (inside(x, z, b.points) || edgeDistance(x, z, b.points) < space) return false
    }
    for (const e of entries) {
      const [u, v] = local(0, 0, -e.rot, x - e.x, z - e.z)
      if (Math.abs(u) < 12 && v > -1 && v < 8) return false
    }
    return !segments.some(({ a, b, w }) => segmentDistance(x, z, a, b) < w / 2 + 0.8)
  }
  function tree(x, z, h, kind) {
    const actor = garden.tree(x, z, h, kind)
    kit.colliders.push({
      x,
      z,
      w: 0.37,
      d: 0.37,
      h,
      rot: 0,
      roadside: { kind: 'tree', height: h, base: 0, actor },
    })
    reserved.push([x, z, 4.8])
  }
  // Frame the central lawn with mature trees, leaving the walks and
  // primary views towards the library and the paired pavilions open.
  const specimenTrees = xixi
    ? [[12, 115, 16.2], [46, 114, 16.5], [7, 118, 12.5], [57, 114, 13],
       [5, 130, 10], [57, 135, 11.3], [9, 96, 15], [49, 93, 16.8]]
    : [[-47, -335, 18], [-5, -336, 17], [-52, -328, 14], [0, -328, 15],
       [-53, -280, 11.5], [2, -279, 11.6], [-57, -295, 13], [7, -293, 13.5],
       [-111, -249, 13], [-73, -247, 14], [63, -255, 13], [27, -250, 12]]
  for (const [x, z, height] of specimenTrees) {
    if (open(x, z, 1.6)) tree(x, z, height, !xixi && z < -320 ? 'pine' : 'camphor')
  }
  const avenue = []
  for (const { at, length, w, rot, main, paved, id } of segments) {
    for (const side of sides) {
      const offset = side * (w / 2 + (paved ? 1.75 : 2.5))
      for (let j = 6; j < length - 3; j += main ? 10.8 : 14) {
        const [x, z] = at(offset, j)
        if (!open(x, z)) continue
        const kind = shores.some((ring) => edgeDistance(x, z, ring) < 12)
          ? 'willow'
          : rand() < (xixi ? 0.17 : 0.06)
            ? 'autumn'
            : 'camphor'
        // The axial walk between 世纪之光 and the library already has two
        // rows of trees. Keep their positions and the campus random stream.
        const ginkgo = xixi && id === -5 && z > 163
        if (ginkgo) avenue.push({ x, z, rot, side })
        tree(x, z, (main ? 8.2 : 6.3) + rand() * 3.8, ginkgo ? 'autumn' : kind)
        if (rand() < 0.56) garden.shrub(x + 0.6, z - 0.1, 0.85 + rand() * 0.75)
      }
      if (paved) continue
      for (let j = 11; j < length - 3; j += 34) {
        const [x, z] = at(side * (w / 2 + 1.42), j)
        if (!open(x, z, 1)) continue
        const heading = rot - (side * PI) / 2
        if (side < 0 && rand() < 0.55) {
          garden.bench(x, z, heading)
          kit.obstacle(x, z, 1.84, 0.62, heading, 0.93)
        } else {
          const actor = garden.lamp(x, z, heading)
          kit.colliders.push({
            x,
            z,
            rot: heading,
            w: 0.16,
            d: 0.16,
            h: 5.07,
            roadside: { kind: 'lamp', height: 5.07, base: 0, actor },
          })
        }
      }
    }
  }
  for (let i = 0; i < (xixi ? 1700 : 2700); i++) {
    const x = frame.left + rand() * (frame.right - frame.left)
    const z = frame.top + rand() * (frame.bottom - frame.top)
    if (!inside(x, z, data.boundary) || !open(x, z, 3.1)) continue
    const waterside = shores.some((ring) => edgeDistance(x, z, ring) < 11)
    if (waterside || rand() < 0.41)
      tree(x, z, 6.7 + rand() * 5.6, waterside ? 'willow' : rand() < 0.28 ? 'pine' : 'camphor')
    else if (rand() < 0.6) garden.shrub(x, z, 0.9 + rand() * 1.5)
  }
  garden.finish(surfaces.height, false)
  if (xixi) {
    fallenGinkgo(scene, avenue, surfaces.height)
    libraryRoses(scene)
  } else watersideIrises(scene, campus)
  function waterUpdate(time, camera) {
    garden.update(time, camera)
    if (water) water(time, camera)
  }
  return { surfaceHeight: surfaces.height, waterUpdate }
}
