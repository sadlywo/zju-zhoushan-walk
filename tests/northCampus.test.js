import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, TextureLoader } from 'three'
import osm from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { ground, grounds, inside, northCampusRoutes } from '../src/grounds.js'
import { fitRoom, furnishedRoom, pointAt } from '../src/rooms.js'
import { driving } from '../src/traffic.js'
import { moveWithCollisions } from '../src/walker.js'

test('遵义北楼与校医院的环路不被山体遮挡，车辆可以沿两侧车道通行，步行可进楼', (t) => {
  const campus = northCampusRoutes(osm)
  const road = campus.roads.find((r) => r.id === 543898188).points
  const colliders = []
  let ridge
  const noop = () => {}
  const kit = {
    box: noop, roof: noop, cylinder: noop, grouped: noop, poster: noop, sign: noop, colliders,
    mesh(geo) {
      if (geo.parameters?.width === 3800) ridge = geo
    },
    obstacle(x, z, w, d, rot = 0, h = 20) {
      colliders.push({ x, z, w, d, rot, h })
    },
  }
  const entries = architecture(kit, campus, ground)
  // Skip only the texture painting. Retain the actual rendered terrain,
  // pavements, lamp posts, trees and colliders generated for this seed.
  const brush = new Proxy({}, { get: () => () => brush })
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  let surfaceHeight
  try {
    ;({ surfaceHeight } = grounds(new Scene(), kit, campus))
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
  const { width, widthSegments: n } = ridge.parameters
  const { blocked } = driving(kit, campus, surfaceHeight, [])
  for (let i = 1; i < road.length; i++) {
    const [a, b] = road[i - 1], [c, d] = road[i]
    const len = Math.hypot(c - a, d - b), rot = Math.atan2(c - a, d - b)
    for (const lane of [-1.5, 1.5]) {
      for (let p = 0; p <= len; p += 0.5) {
        const x = a + (p * (c - a) + lane * (d - b)) / len
        const z = b + (p * (d - b) - lane * (c - a)) / len
        assert(surfaceHeight(x, z) > 0.03, '缺少路面 ' + [x, z])
        assert(!blocked({ x, z, rot, w: 2.1, d: 5 }, null, []), '车道受阻 ' + [x, z])
        // All four corners must be below the road, including off-campus
        // vertices whose triangles reach over the western boundary.
        const col = Math.floor((x / width + 0.5) * n), row = Math.floor((z / width + 0.5) * n)
        for (const offset of [0, 1, n + 1, n + 2])
          assert(ridge.attributes.position.getY(row * (n + 1) + col + offset) < 0, '山体穿路 ' + [x, z])
      }
    }
  }
  for (const kind of ['dorm4', 'medical']) {
    const e = entries.find((entry) => entry.kind === kind)
    const localKit = (dx = 0, dz = 0) => ({
      ...kit,
      obstacle(x, z, w, d, rot = 0, h = 20) {
        kit.obstacle(...pointAt(e, x + dx, z + dz), w, d, e.rot + rot, h)
      },
    })
    fitRoom(localKit(), e, {})
    for (const side of [-1, 1]) furnishedRoom(localKit(side * 6.4, -10.125), e.kind, side)
    const p = { x: road[0][0], z: road[0][1] }
    const walk = ([x, z]) => {
      assert(inside(x, z, campus.boundary))
      moveWithCollisions(p, x - p.x, z - p.z, colliders)
      assert(Math.hypot(p.x - x, p.z - z) < 1e-5, e.name + ' 行人受阻 ' + [x, z])
    }
    for (const pt of [road[1], road[2], road.at(-1)]) walk(pt)
    for (const z of [9, 6, -2.4]) walk(pointAt(e, 0, z))
    for (const side of [-1, 1]) {
      for (const z of [-2.4, -8.54, -2.4]) walk(pointAt(e, 6.4 * side, z))
      walk(pointAt(e, 0, -2.4))
    }
    walk(pointAt(e, 0, 9))
  }
})
