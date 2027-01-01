import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { makeKit } from '../src/kit.js'
import { moveWithCollisions } from '../src/walker.js'
import { dormDesk, dormRooms, dormRoomAt, fitDorm, furnishDorm, isDorm } from '../src/dorms.js'
import campus from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { ground } from '../src/grounds.js'
import { createInteriors } from '../src/interiors.js'
import { pointAt, roomName } from '../src/rooms.js'
import { createLifeSave } from '../src/keepsakes.js'

const buildings = ['dorm', 'dorm2', 'dorm3', 'dorm4']
const entry = { half: 10.6, d: 15.25 }

test('每栋宿舍有独立的房名、可站立床位和收藏物，房号与走廊判断相符', () => {
  const labels = new Set(),
    finds = new Set()
  for (const [i, kind] of buildings.entries()) {
    assert.ok(isDorm(kind))
    const rooms = dormRooms(kind)
    assert.deepEqual(
      rooms.map((r) => r.number),
      i < 2 ? ['101', '102', '103', '104'] : ['101', '102', '103', '104', '105', '106'],
    )
    assert.deepEqual(
      rooms.map((r) => r.capacity),
      i < 2 ? [3, 3, 2, 2] : [3, 3, 2, 2, 2, 2],
    )
    finds.add(rooms[[0, 3, 2, 1][i]].object.name)
    for (const r of rooms) {
      labels.add(r.name)
      assert.equal(dormRoomAt(kind, r.x, r.z), r)
      assert.equal(dormRoomAt(kind, ...r.object.stand), r)
      assert.equal(r.capacity, r.beds.length)
      for (const b of r.beds) {
        assert.equal(dormRoomAt(kind, b.x, b.z), r)
        assert.ok(Number.isFinite(b.yaw) && b.anchor.every(Number.isFinite))
      }
    }
    assert.equal(dormRoomAt(kind, 0, -13.5), null)
    assert.equal(dormRoomAt(kind, 0, -16.73), null)
    assert.equal(dormRoomAt(kind, 6, -16.73), rooms[5] ?? null)
    assert.equal(dormRoomAt(kind, -6, -18.33), null)
    assert.equal(dormRoomAt(kind, ...dormDesk.stand), null)
  }
  assert.equal(labels.size, 20)
  assert.equal(finds.size, 4)
  const objects = buildings.flatMap((kind) => dormRooms(kind).map((r) => r.object.name))
  assert.equal(objects.filter((name) => finds.has(name)).length, 4)
  assert(objects.every(Boolean))
  assert.equal(isDorm('hotel'), false)
})

test('入口到登记台、全部 48 个床位和 20 处柜面可步行往返，遵义楼可沿走廊进出 105/106', () => {
  for (const kind of buildings) {
    const boxes = []
    function kit(dx, dz) {
      return {
        box() {},
        obstacle(x, z, w, d, rot, h) {
          boxes.push({ x: x + dx, z: z + dz, w, d, rot, h })
        },
      }
    }
    fitDorm(kit(0, 0), { ...entry, kind }, {})
    for (const s of [-1, 1]) furnishDorm(kit(s * 6.4, -10.125), kind, s)
    const p = { x: 0, z: 0 }
    function walk(x, z) {
      const source = [p.x, p.z]
      moveWithCollisions(p, x - p.x, z - p.z, boxes)
      assert(Math.hypot(p.x - x, p.z - z) < 0.0001, [kind, source, '→', x, z, '停在', p.x, p.z].join(' '))
    }
    walk(0, -2.35)
    walk(dormDesk.x, -2.35)
    walk(...dormDesk.stand)
    walk(dormDesk.x, -2.35)
    walk(0, -2.35)
    for (const room of dormRooms(kind)) {
      const twin = room.capacity === 2
      if (twin) walk(0, room.z)
      else {
        walk(room.x, -2.35)
        walk(room.x, -11.3)
      }
      walk(room.x, room.z)
      for (const target of [...room.beds.map((b) => [b.x, b.z]), room.object.stand]) {
        const mid = twin ? [target[0], room.z] : [room.x, target[1]]
        walk(...mid)
        walk(...target)
        walk(...mid)
        walk(room.x, room.z)
      }
      if (twin) walk(0, room.z)
      else walk(room.x, -2.35)
      walk(0, -2.35)
    }
    walk(0, 0)
  }
})

function mockCanvas(t) {
  const prior = globalThis.document
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (prior === undefined) delete globalThis.document
    else globalThis.document = prior
  })
}

test('一栋宿舍的房牌与照明共享材质，全部房间的几何均有效', (t) => {
  mockCanvas(t)
  const group = new T.Group()
  const mat = new T.MeshLambertMaterial()
  const kit = makeKit(group, null, { brick: mat, stone: mat, glass: mat, tiles: new T.Texture() })
  fitDorm(kit, { ...entry, kind: 'dorm4', twinDepth: 18.32 }, {})
  for (const s of [-1, 1]) furnishDorm(kit, 'dorm4', s)
  kit.finish()
  assert.ok(group.children.length < 14)
  assert.equal(group.children.filter((c) => c.material.map).length, 1)
  for (const mesh of group.children) {
    for (const a of Object.values(mesh.geometry.attributes)) assert(a.array.every(Number.isFinite))
    if (mesh.isInstancedMesh) assert(mesh.instanceMatrix.array.every(Number.isFinite))
  }
})

test('旧床位、收藏和猫咪记录保留，遵义南北 105、106 的两个床位可登记和重载', () => {
  const legacy = { kind: 'dorm3', number: '103', bed: 2 }
  let raw = JSON.stringify({ home: legacy, items: ['camera'], bonds: { cat: 3 } })
  const load = () =>
    createLifeSave(
      [{ id: 'camera' }],
      [{ id: 'cat' }],
      () => raw,
      (v) => {
        raw = v
      },
      assert.fail,
    )
  const book = load()
  assert.deepEqual(book.home, legacy)
  for (const kind of ['dorm3', 'dorm4'])
    for (const number of ['105', '106'])
      for (const bed of [1, 2]) {
        const next = { kind, number, bed }
        assert.ok(book.move(next))
        assert.equal(book.move({ ...next, bed: 3 }), false)
        assert.equal(book.move({ ...next, kind: 'dorm2' }), false)
        const restored = load()
        assert.deepEqual(restored.home, next)
        assert.ok(restored.badges.has('camera'))
        assert.equal(restored.bonds.cat, 3)
      }
})

test('按四栋宿舍的建筑朝向落位后，回寝、登记和寻物不会进入墙体或隔壁房间', (t) => {
  mockCanvas(t)
  const scene = new T.Scene()
  const mat = new T.MeshLambertMaterial()
  const kit = makeKit(scene, null, { brick: mat, stone: mat, glass: mat, tiles: new T.Texture() })
  kit.sign = kit.poster = () => {}
  const entries = architecture(kit, campus, ground).filter((e) => isDorm(e.kind))
  assert.equal(entries.length, 4)
  const interior = createInteriors(scene, kit, entries, true)
  for (const e of entries) {
    assert.ok(e.residence)
    function visit(x, z) {
      const [u, v] = pointAt(e, x, z)
      const pos = { x: u, z: v, y: e.base }
      moveWithCollisions(pos, 0, 0, kit.colliders)
      assert.ok(Math.hypot(pos.x - u, pos.z - v) < 1e-5, e.name + ' ' + [x, z])
      const { room } = interior.update(pos, 1 / 30, false)
      assert.equal(room.e, e)
      return roomName(room.e, room.x, room.z)
    }
    assert.equal(visit(...dormDesk.stand), '入住登记处')
    for (const room of dormRooms(e.kind)) {
      const name = room.name + ' · ' + room.capacity + '人间'
      assert.equal(visit(room.x, room.z), name)
      assert.equal(visit(...room.object.stand), name)
      for (const b of room.beds) assert.equal(visit(b.x, b.z), name)
    }
  }
})
