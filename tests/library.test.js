import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture, TextureLoader, Vector3 } from 'three'
import osm from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { createBikes } from '../src/bikes.js'
import { addCampusDetails } from '../src/campusDetails.js'
import { ground, grounds, northCampusRoutes } from '../src/grounds.js'
import { createInteriors } from '../src/interiors.js'
import { createJump } from '../src/jump.js'
import { makeKit } from '../src/kit.js'
import { libraryHeight, LIBRARY_RISE } from '../src/librarySteps.js'
import { stops } from '../src/locations.js'
import { bridgePoints, bridgeRoom, bridgeSpot, createBridge } from '../src/oceanBridge.js'
import { driving } from '../src/traffic.js'
import { moveWithCollisions } from '../src/walker.js'

const campus = northCampusRoutes(osm)

test('图书馆前后各有两段共 28 级台阶，上下跑跳时在实际踏面落地', () => {
  for (const side of [1, -1]) {
    const surface = (z) => libraryHeight(0, side * z) ?? 0.023
    const levels = new Set()
    for (let i = 0; i <= 1400; i++) levels.add(surface(52 - i / 100))
    assert.equal(levels.size, 29)
    assert.equal(surface(38), LIBRARY_RISE)
    for (const direction of [-1, 1]) {
      const leap = createJump()
      const z = direction === -1 ? 51.8 : 39
      const start = surface(z)
      assert(leap.launch(start))
      let time = 0
      while (leap.airborne && time < 2) {
        time += 1 / 60
        const floor = surface(z + direction * 8.2 * time)
        leap.step(1 / 60, floor)
        const expected = Math.max(floor, start + 5.96 * time - 7.9 * time ** 2)
        assert(Math.abs(floor + leap.lift - expected) < 1e-8)
      }
      assert.equal(leap.airborne, false)
      assert.equal(leap.lift, 0)
      assert(direction === -1 ? time < 0.7 : time > 0.8)
    }
  }
})

// Keep the actual room transforms, stairs, handrails and parked cycles. Only
// texture painting and external image loads need a stand-in outside a browser.
function libraryScene(t) {
  const brush = new Proxy({}, { get: () => () => brush })
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  try {
    const scene = new Scene()
    const kit = makeKit(scene, null)
    const entries = architecture(kit, campus, ground).filter((e) => Math.hypot(e.x, e.z) < 50)
    const { surfaceHeight } = grounds(scene, kit, campus)
    addCampusDetails(scene, kit, campus, ground)
    createBikes(scene, kit, campus, surfaceHeight)
    const rooms = createInteriors(scene, kit, entries)
    const bridge = createBridge(scene, kit)
    return { kit, entries, surfaceHeight, rooms, bridge }
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

test('从东门直行能穿过两段台阶进入中庭，左右侧门可步行进出', (t) => {
  const { kit, entries, surfaceHeight, rooms } = libraryScene(t)
  const [, x, z, yaw] = stops.find(([name]) => name === '东门')
  assert.equal(yaw, -Math.PI / 2)
  const p = new Vector3(x, surfaceHeight(x, z), z)
  function walkTo(target) {
    const n = Math.ceil(Math.abs(p.x - target) / 0.2)
    const stride = (target - p.x) / n
    for (let i = 0; i < n; i++) {
      moveWithCollisions(p, stride, 0, kit.colliders)
      const h = surfaceHeight(p.x, p.z, p.y)
      assert(Math.abs(h - p.y) < 0.22, '通道有高差 ' + p.toArray())
      p.y = h
    }
    assert(Math.abs(p.x - target) < 0.001, '通道有遮挡 ' + p.toArray())
    return rooms.update(p, 1 / 30, false).room?.e
  }
  const steps = Array.from({ length: 201 }, (_, i) => libraryHeight(51 - i / 10, z) ?? 0.023)
  assert.equal(new Set(steps).size, 29)
  walkTo(4)
  assert(Math.abs(p.y - LIBRARY_RISE) < 0.1)
  walkTo(54)
  for (const [kind, sign] of [['oceanLab', 1], ['maxwell', -1]]) {
    const door = entries.find(e => e.kind === kind)
    assert((door.z - z) * sign > 6 && door.base < 0.2)
    p.set(54, 0, door.z)
    assert.equal(walkTo(24.57), door)
    assert.equal(walkTo(39), undefined)
  }
})

test('海创空间连廊两端可步行到达，地面和连廊上层互不干扰', (t) => {
  const { e, operate } = libraryScene(t).bridge
  const p = new Vector3(e.x, e.base, e.z + bridgePoints.south[1])
  const action = () => bridgeSpot(bridgeRoom(e, p), p)?.id
  assert.equal(action(), 'toLibrary')
  const walk = z => moveWithCollisions(p, 0, e.z + z - p.z, e.floorWalls)
  walk(bridgePoints.center[1])
  assert.equal(action(), 'windLab')
  assert.equal(new Set(Array.from({length: 4}, operate)).size, 4)
  assert.equal(bridgeRoom(e, { x: p.x, y: 0, z: p.z }), undefined)
  walk(bridgePoints.north[1])
  assert.equal(action(), 'toFood')
  walk(bridgePoints.south[1])
  assert.equal(action(), 'toLibrary')
})

test('图书馆可经大台阶穿过中庭，下楼右转可步行进入智海楼', (t) => {
  const { kit, entries, surfaceHeight, rooms } = libraryScene(t)
  const main = entries.find((e) => e.kind === 'library')
  const rear = entries.find((e) => e.kind === 'student')
  const side = entries.find((e) => e.kind === 'robot' && e.x < main.x && Math.abs(e.z - main.z) < 5)
  assert(main.base > 4 && rear.base === main.base)
  assert(side?.name.includes('智海楼') && side.base < 0.2, '从正门下楼，右手边地面层应有智海楼入口')
  const p = new Vector3(0, surfaceHeight(0, 64), 64)

  // Sample in both directions with strides shorter than one tread. The room
  // trigger must not teleport a pedestrian up or down a storey at a threshold.
  function walk(x, z) {
    const count = Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.1)
    const dx = (x - p.x) / count, dz = (z - p.z) / count
    let room
    for (let i = 0; i < count; i++) {
      moveWithCollisions(p, dx, dz, kit.colliders)
      room = rooms.update(p, 1 / 30, false).room
      const floor = surfaceHeight(p.x, p.z, p.y)
      if (room) assert(Math.abs(floor - room.e.base) < 0.1, '室内外楼层不符 ' + room.e.name)
      const height = room?.e.base ?? floor
      assert(Math.abs(height - p.y) <= 0.22, '高差过大 ' + p.toArray() + ' → ' + height)
      p.y = height
    }
    assert(Math.hypot(p.x - x, p.z - z) < 0.001, '通路受阻 ' + p.toArray() + ' → ' + [x, z])
    return room?.e
  }

  assert.equal(walk(0, 32), main)
  assert.equal(walk(0, 8), undefined)
  assert(Math.abs(p.y - main.base) < 0.1)
  assert.equal(walk(0, -5), undefined)
  assert(p.y > main.base + 0.2)
  assert.equal(walk(0, -32), rear)
  walk(0, -54)
  assert(p.y < 0.15)
  walk(0, 38.6)
  assert(Math.abs(p.y - main.base) < 0.1)
  walk(0, 52.4)
  assert(p.y < 0.15)
  walk(side.x, 52.4)
  assert.equal(walk(side.x, side.z - 2.4), side)
  for (const direction of [-1, 1]) {
    const x = side.x + 6.4 * direction
    walk(x, side.z - 2.4)
    assert.equal(walk(x, side.z - 8.54), side)
    walk(x, side.z - 2.4)
    walk(side.x, side.z - 2.4)
  }
  assert.equal(walk(side.x, 52.4), undefined)

  const { blocked } = driving(kit, campus, surfaceHeight, [])
  for (const sign of [-1, 1]) {
    const car = { x: 0, z: 45 * sign, w: 2, d: 4.8, rot: 0 }
    assert(Math.abs(surfaceHeight(0, car.z) - main.base / 2) < 0.15, '前后楼梯均应有半层平台')
    assert(blocked(car, null, []), '汽车不能开上台阶')
    assert(!blocked({ ...car, z: 55 * sign, rot: Math.PI / 2 }, null, []), '台阶外车道应保持畅通')
    for (const direction of [-1, 1]) {
      const edge = new Vector3(0, surfaceHeight(0, car.z), car.z)
      moveWithCollisions(edge, direction * 14, 0, kit.colliders)
      assert(edge.x * direction > 9, '台阶中段应能横向走到扶手边')
      assert(Math.abs(edge.x) < 11.5 && surfaceHeight(edge.x, edge.z) > 1, '人物不能从侧面穿出高台')
    }
  }
})
