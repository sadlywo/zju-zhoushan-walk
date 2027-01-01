import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { portRoads, worldPoint, harbor, inHarbor, canBoard, berth, islands, buoys } from '../src/harbor.js'
import { sail, obstruction, newVoyage, topSpeed, knot } from '../src/voyageMotion.js'
import { zhoushanPerimeter, buildPerimeter } from '../src/perimeter.js'
import { driving } from '../src/traffic.js'
import { buildPortRoad } from '../src/portRoad.js'
import { buildHarbor } from '../src/harborScene.js'
import { moveWithCollisions } from '../src/walker.js'

function waterfront() {
  const noop = () => {}
  const colliders = []
  const obstacle = (x, z, w, d, rot = 0, h = 20) => colliders.push({ x, z, w, d, rot, h })
  const kit = { box: noop, cylinder: noop, grouped: noop, sign: noop, poster: noop, roof: noop, obstacle, colliders }
  const env = {
    kit,
    scene: new T.Scene(),
    plane: noop,
    strip: noop,
    flora: { tree: noop, shrub: noop },
    tree: (x, z) => obstacle(x, z, 0.34, 0.34),
    lamp: (x, z) => obstacle(x, z, 0.16, 0.16),
    bench: (x, z, r) => obstacle(x, z, 1.82, 0.59, r),
  }
  const { paths, gates, rails } = zhoushanPerimeter(campus.boundary)
  buildPerimeter(kit, paths, gates, rails)
  buildPortRoad(env)
  buildHarbor(env)
  return kit
}

test('Both routes through the south gate accommodate a car as far as the parking apron', () => {
  const kit = waterfront()
  const { blocked } = driving(kit, campus, () => 0, [])
  for (const { points, name } of [
    ...portRoads,
    {
      points: [
        [12, 305],
        [12, 341],
      ],
      name: '东线出口',
    },
    {
      points: [
        [-18, 305],
        [-18, 341],
      ],
      name: '西线出口',
    },
  ]) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [u, v] = points[i],
        dx = u - a,
        dz = v - b
      const n = Math.ceil(Math.hypot(dx, dz)),
        rot = Math.atan2(dx, dz)
      for (let j = 0; j <= n; j++) {
        const x = a + (j * dx) / n,
          z = b + (j * dz) / n
        assert(!blocked({ x, z, w: 2, d: 4.9, rot }, null, []), name + ' ' + [x, z])
      }
    }
  }
  assert(inHarbor(64, 1021, true))
  assert(!inHarbor(...worldPoint(0, -12), true))
})

test('Walk from the parking area to the boat, with water and quay edges excluded', () => {
  const kit = waterfront()
  for (let v = -45; v <= 3; v += 0.25) {
    const [x, z] = worldPoint(0, v)
    assert(inHarbor(x, z), 'land at ' + v)
    const p = new T.Vector3(x, 0, z)
    moveWithCollisions(p, 0, 0, kit.colliders)
    assert(Math.hypot(p.x - x, p.z - z) < 0.01, 'clear path at ' + v)
  }
  assert(canBoard(harbor[1], harbor[2]))
  assert(!canBoard(...worldPoint(0, -7)))
  assert(!inHarbor(...worldPoint(0, 7)))
  assert(!inHarbor(...worldPoint(2.8, -17)))
})

test('Vessel departs under power, coasts, stops, turns and reverses', () => {
  const state = newVoyage()
  assert(!obstruction(state.u, state.v, state.yaw))
  sail(state, 10, 1, 0)
  assert(state.log > 45 && state.v > berth.v && state.u < 0)
  assert.equal(state.speed, topSpeed)
  assert.equal(state.speed / knot, 15)
  sail(state, 1, 0, 1)
  assert(state.speed < topSpeed && state.speed > 5 && state.yaw > berth.yaw)
  sail(state, 5, 0, 0, true)
  assert.equal(state.speed, 0)
  sail(state, 4, -1, 0)
  assert(state.speed < 0)
  assert.equal(state.rudder, 0)
})

test('Hull sections stop at shoals, other craft, channel limits, piers and markers', () => {
  assert(obstruction(0, 17, 0))
  assert(obstruction(-141, 1, 0))
  assert(obstruction(1095, 410, Math.PI / 2))
  for (const [x, z] of [...islands, ...buoys]) assert(obstruction(x, z, 0))
  const state = newVoyage()
  Object.assign(state, { v: 68, yaw: 0 })
  sail(state, 20, 1, 0)
  assert(state.warning && !state.speed)
  assert(state.v > 18 && !obstruction(state.u, state.v, state.yaw))
  const old = state.v
  sail(state, 4, -1, 0)
  assert(state.v > old)
})

test('Fully locked helm remains clear on both sides of the berth and at 10 FPS', () => {
  for (const helm of [-1, 1]) {
    const state = newVoyage()
    for (let i = 0; i < 480; i++) {
      sail(state, 0.1, 1, helm)
      assert(!obstruction(state.u, state.v, state.yaw))
    }
  }
})
