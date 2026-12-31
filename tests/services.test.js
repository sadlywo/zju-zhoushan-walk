import { test } from 'node:test'
import assert from 'node:assert/strict'
import { serviceData, serviceSpot, serviceStarts } from '../src/serviceSession.js'
import { chairs, machines } from '../src/serviceRooms.js'
import data from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { ground } from '../src/grounds.js'
import { fitRoom, insideEntry, pointAt, relative, roomName } from '../src/rooms.js'
import { moveWithCollisions } from '../src/walker.js'
import { stops } from '../src/locations.js'

const noop = () => {}
const walls = []
const kit = {
  roof: noop,
  box: noop,
  sign: noop,
  poster: noop,
  mesh: noop,
  cylinder: noop,
  obstacle(x, z, w, d, rot = 0, h = 20) {
    walls.push({ x, z, w, d, rot, h })
  },
}
const entries = architecture(kit, data, ground)
const entry = (kind) => entries.find((e) => e.kind === kind)
for (const kind of ['dhData', 'laundry', 'market', 'parcel', 'library']) {
  const e = entry(kind)
  fitRoom(
    {
      ...kit,
      obstacle(x, z, w, d, rot = 0, h = 20) {
        kit.obstacle(...pointAt(e, x, z), w, d, e.rot + rot, h)
      },
    },
    e,
    {},
    true,
  )
}
function walkFrom(e, point = pointAt(e, 0, 4.2)) {
  const p = { x: point[0], z: point[1], y: e.base }
  return (x, z) => {
    const [u, v] = pointAt(e, x, z)
    moveWithCollisions(p, u - p.x, v - p.z, walls)
    const [a, b] = relative(e, p.x, p.z)
    assert.ok(Math.hypot(a - x, b - z) < 0.005, e.name + ' ' + [x, z] + ' stopped at ' + [a, b])
    if (z < 0) assert.ok(insideEntry(e, a, b))
    return { e, x: a, z: b }
  }
}

test('从遵义南楼前各地图锚点进门，走到扫码台、洗衣机、烘干机并折返', () => {
  for (const kind of ['laundry', 'parcel']) {
    const e = entry(kind)
    const walk = walkFrom(e, stops.find(([name]) => name === e.name).slice(1, 3))
    walk(0, -2.45)
    const [, x, z] = serviceStarts[kind]
    walk(x, -2.45)
    assert.equal(serviceSpot(walk(x, z)).id, kind)
    walk(0, -2.45)
    if (kind === 'laundry') {
      for (const [index, u] of machines.entries()) {
        walk(0, -5.1)
        assert.equal(serviceSpot(walk(u, -5.1)).index, index)
      }
      walk(0, -5.1)
    }
    walk(0, -9.32)
    walk(-4, -9.32)
    walk(0, -9.32)
    walk(0, 4.2)
  }
})
test('从交流室左转可进入单人静室，旁边留有前往资料架的通道', () => {
  const e = entry('dhData'),
    walk = walkFrom(e)
  const [, x, z] = serviceStarts.quiet
  walk(0, -16.88)
  walk(x, -16.88)
  const seat = walk(x, z)
  assert.equal(roomName(e, x, z), '单人静室')
  assert.equal(serviceSpot(seat).index, 5)
  walk(x, -16.88)
  walk(-5.98, -16.88)
  walk(-5.98, -24.3)
  walk(-8.9, -24.3)
  walk(-5.98, -24.3)
  walk(-5.98, -16.88)
  walk(0, -16.88)
  walk(0, 3.8)
})
test('教超收银台和图书馆归架点可从门口走到且可返回', () => {
  // Keep the paw sticker on the left register accessible.
  assert.equal(serviceSpot({ e: entry('market'), x: -3.653, z: -1.48 }), undefined)
  for (const id of ['shop', 'books']) {
    const [kind, x, z] = serviceStarts[id],
      walk = walkFrom(entry(kind))
    walk(0, z)
    assert.equal(serviceSpot(walk(x, z)).id, id)
    walk(0, z)
    walk(0, 3.8)
  }
})
test('穿过东海实验室原门厅沿中央通道进入交流室，五个座位和资料室、茶歇区均可达', () => {
  const e = entry('dhData'),
    walk = walkFrom(e)
  const hint = serviceSpot(walk(0, -2.74))
  assert.deepEqual(hint.point, serviceStarts.study.slice(1))
  walk(0, -17.94)
  walk(-3.73, -17.94)
  walk(-3.73, -22.88)
  for (const [index, [x, z, a]] of chairs.entries()) {
    const target = walk(x - 0.92 * Math.sin(a), z - 0.92 * Math.cos(a))
    assert.equal(serviceSpot(target).index, index)
    assert.equal(roomName(e, target.x, target.z), '学生休息交流室')
    if (index === 1) {
      walk(3.75, -22.88)
      walk(3.75, -18.72)
    }
    if (index === 3) {
      walk(-3.45, -18.72)
    }
  }
  walk(-3.45, -16.9)
  for (const s of [-1, 1]) {
    walk(s * 6.92, -16.9)
    assert.equal(roomName(e, s * 6.92, -16.9), s < 0 ? '资料室' : '茶歇区')
  }
  walk(0, -16.9)
  walk(0, 3.8)
})
test('洗衣记录跨进出场景保存，衣物只能按计时领取一次', () => {
  let raw
  const save = {
    getItem: () => raw,
    setItem: (_, s) => {
      raw = s
    },
  }
  const a = serviceData(save)
  assert.equal(a.start(-1, 0, 1000), false)
  assert.equal(a.start(2, 0, 1000), true)
  const b = serviceData(save)
  assert.equal(b.start(1, 0, 2000), false)
  assert.equal(b.collect(12999), false)
  assert.equal(b.collect(13000), true)
  assert.equal(b.collect(13001), false)
  assert.equal(serviceData(save).record.laundry, 1)
  assert(b.start(4, 0, 20000))
  assert.equal(b.record.wash.ends, 30000)
  const code = b.code
  b.record.parcel++
  b.save()
  assert.notEqual(serviceData(save).code, code)
})
