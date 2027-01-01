import assert from 'node:assert/strict'
import test from 'node:test'
import campus from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { ground, inside } from '../src/grounds.js'
import { fitRoom, furnishedRoom, insideEntry, pointAt, relative, roomName } from '../src/rooms.js'
import { moveWithCollisions } from '../src/walker.js'

const walls = []
const noop = () => {}
const kit = {
  box: noop,
  mesh: noop,
  roof: noop,
  sign: noop,
  poster: noop,
  cylinder: noop,
  grouped: noop,
  obstacle(x, z, w, d, rot = 0, h = 20) {
    walls.push({ x, z, w, d, rot, h })
  },
}
const entries = architecture(kit, campus, ground)
for (const e of entries.filter((e) =>
  ['market', 'engineering', 'engineeringSide', 'dorm'].includes(e.kind),
)) {
  function local(dx = 0, dz = 0) {
    return {
      ...kit,
      obstacle(x, z, w, d, rot = 0, h = 20) {
        kit.obstacle(...pointAt(e, x + dx, z + dz), w, d, e.rot + rot, h)
      },
    }
  }
  fitRoom(local(), e, {})
  if (e.half > 10) for (const s of [-1, 1]) furnishedRoom(local(s * 6.4, -10.125), e.kind, s)
}
function start(e) {
  const [x, z] = pointAt(e, 0, 5)
  const p = { x, z }
  assert(inside(x, z, campus.boundary))
  return (entry, x, z) => {
    const [a, b] = pointAt(entry, x, z)
    moveWithCollisions(p, a - p.x, b - p.z, walls)
    assert(
      Math.hypot(p.x - a, p.z - b) < 0.001,
      entry.name + ' ' + [x, z] + ' reached ' + relative(entry, p.x, p.z),
    )
    return insideEntry(entry, x, z)
  }
}
test('海工楼两侧门与庭院、正门实验室连通，可绕过正门进入并从另一侧离开', () => {
  const main = entries.find((e) => e.kind === 'engineering')
  const [west, east] = entries.filter((e) => e.kind === 'engineeringSide').sort((a, b) => a.x - b.x)
  for (const [from, to] of [
    [west, east],
    [east, west],
  ]) {
    const walk = start(from)
    assert(walk(from, 0, -5))
    assert(!walk(from, 0, -from.d - 2))
    const z = campus.buildings.find((b) => b.name === main.name).d / 2
    walk(main, 0, -z)
    assert(walk(main, 0, -2.35))
    walk(main, -6.4, -2.35)
    assert(walk(main, -6.4, -8.54))
    walk(main, -6.4, -2.35)
    walk(main, 0, -2.35)
    walk(main, 0, -z)
    assert(walk(to, 0, -8))
    assert(!walk(to, 0, 5))
  }
})
test('教育超市入口、各货架通道、冷柜与收银区可往返，保留龙泉南楼原入口', () => {
  const e = entries.find((e) => e.kind === 'market')
  assert(Math.abs(2 * e.half * e.d - 355.6872) < 0.1)
  const walk = start(e)
  assert(walk(e, 0, -2.74))
  for (const x of [-7.2, -3.74, 0, 3.74, 7.2]) {
    walk(e, 0, -4.36)
    walk(e, x, -4.36)
    assert(walk(e, x, -12.4))
    assert.equal(roomName(e, x, -12.4), '冷藏饮品')
    walk(e, 0, -12.4)
  }
  walk(e, 0, -4.36)
  walk(e, 0, -13)
  walk(e, 4.41, -13)
  assert(walk(e, 4.41, -15.28))
  assert.equal(roomName(e,4.41,-15.28),'库迪小站')
  walk(e, 4.41, -13)
  walk(e, 0, -13)
  walk(e, 0, -4.36)
  walk(e, -4.79, -4.36)
  assert.equal(roomName(e, -4.79, -4.36), '收银区')
  walk(e, 0, -4.36)
  assert(!walk(e, 0, 5))
  const dorm = entries.find((e) => e.kind === 'dorm')
  assert(start(dorm)(dorm, 0, -2.74))
})
