import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, TextureLoader, Vector3 } from 'three'
import osm from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { createBikes } from '../src/bikes.js'
import { addCampusDetails } from '../src/campusDetails.js'
import { ground, grounds, northCampusRoutes } from '../src/grounds.js'
import { createInteriors } from '../src/interiors.js'
import { makeKit } from '../src/kit.js'
import { buildSpiritStone } from '../src/spiritStone.js'
import { trailCheckpoints, trailPath, trailStart } from '../src/towerTrail.js'
import { createTraffic } from '../src/traffic.js'
import { moveWithCollisions } from '../src/walker.js'

// Use the campus colliders and rendered steps. Stub only texture loading
// and the canvas drawing operations that aren't available in Node.
function campusScene(t) {
  const brush = new Proxy({}, {
    get: (_, name) => name === 'createImageData'
      ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => brush,
  })
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  try {
    const scene = new Scene(), kit = makeKit(scene, null)
    const data = northCampusRoutes(osm)
    const tower = architecture(kit, data, ground).find((e) => e.kind === 'tower')
    const { surfaceHeight } = grounds(scene, kit, data)
    addCampusDetails(scene, kit, data, ground)
    buildSpiritStone(kit)
    createTraffic(scene, kit, data, surfaceHeight)
    createBikes(scene, kit, data, surfaceHeight)
    const rooms = createInteriors(scene, kit, [tower])
    return { kit, surfaceHeight, tower, rooms }
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

test('可从主路沿灯塔小径双向步行，穿过所有任务点并进入启真塔', (t) => {
  const { kit, surfaceHeight, tower, rooms } = campusScene(t)
  const x = 18.25, z = trailStart.z
  const p = new Vector3(x, surfaceHeight(x, z), z)
  let checkpoint = 0
  function walk(tx, tz) {
    const n = Math.ceil(Math.hypot(tx - p.x, tz - p.z) / 0.08)
    let room
    for (let j = n; j > 0; j--) {
      moveWithCollisions(p, (tx - p.x) / j, (tz - p.z) / j, kit.colliders)
      room = rooms.update(p, 1 / 60, false).room
      const y = room?.e.base ?? surfaceHeight(p.x, p.z)
      assert(Math.abs(y - p.y) < 0.19, '台阶高差过大 ' + p.toArray() + ' → ' + y)
      assert(y > ground(p.x, p.z) + 0.01, '路面断开 ' + p.toArray())
      p.y = y
      const target = trailCheckpoints[checkpoint]
      if (target && Math.hypot(target.x - p.x, target.z - p.z) < target.radius) checkpoint++
    }
    assert(Math.hypot(p.x - tx, p.z - tz) < 0.001, '通路受阻 ' + p.toArray() + ' → ' + [tx, tz])
    return room?.e
  }
  for (const point of trailPath) walk(...point)
  assert.equal(checkpoint, trailCheckpoints.length)
  assert.equal(walk(tower.x, tower.z - 2.6), tower)
  for (const point of trailPath.toReversed()) walk(...point)
  walk(x, z)
  // Players following the quest arrow may cut the bends between markers.
  for (const point of [trailStart, ...trailCheckpoints]) walk(point.x, point.z)
  assert.equal(walk(tower.x, tower.z - 2.6), tower)
  assert(kit.trailLights.length >= 10)
  for (const lamp of kit.trailLights) {
    const y = surfaceHeight(lamp.x, lamp.z)
    assert(Math.abs(lamp.y - y - 0.91) < 0.01, '灯芯位置与路面不符')
  }
})
