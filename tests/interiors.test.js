import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { architecture } from '../src/architecture.js'
import { ground } from '../src/grounds.js'
import { fitRoom, furnishedRoom, insideEntry, pointAt, programs, relative, roomName } from '../src/rooms.js'
import { moveWithCollisions } from '../src/walker.js'

const campus = JSON.parse(readFileSync(new URL('../src/osm.json', import.meta.url)))
const colliders = []
const noop = () => {}
const kit = {
  box: noop,
  cylinder: noop,
  sign: noop,
  roof: noop,
  mesh: noop,
  poster: noop,
  obstacle(x, z, w, d, rot = 0, h = 20) {
    colliders.push({ x, z, w, d, rot, h })
  },
}

const entries = architecture(kit, campus, ground)
const rooms = entries.filter((e) => e.half > 10)
const passages = entries.filter((e) => e.passage)

// Match the local transforms in createInteriors without instantiating WebGL
// resources. All buildings share one collision list, including neighbouring wings.
function localKit(entry, shiftX = 0, shiftZ = 0) {
  return {
    ...kit,
    obstacle(x, z, w, d, rot = 0, h = 20) {
      const [worldX, worldZ] = pointAt(entry, x + shiftX, z + shiftZ)
      kit.obstacle(worldX, worldZ, w, d, entry.rot + rot, entry.base + h)
    },
  }
}
for (const e of entries) {
  fitRoom(localKit(e), e, {})
  if (e.half > 10) {
    for (const side of [-1, 1]) furnishedRoom(localKit(e, side * 6.4, -10.125), e.kind, side)
  }
}

function visitor(e, u = 0, v = 4.8) {
  const [x, z] = pointAt(e, u, v)
  const position = { x, z }
  function attempt(tx, tz) {
    const [targetX, targetZ] = pointAt(e, tx, tz)
    moveWithCollisions(position, targetX - position.x, targetZ - position.z, colliders)
    return relative(e, position.x, position.z)
  }
  function walk(tx, tz) {
    const [px, pz] = attempt(tx, tz)
    assert(
      Math.hypot(tx - px, tz - pz) < 0.001,
      e.name + ' 目标 (' + tx + ', ' + tz + ')，实际 (' + px.toFixed(3) + ', ' + pz.toFixed(3) + ')',
    )
    return [px, pz]
  }
  walk(u, v)
  return { attempt, walk }
}

test('27 个实际入口可从室外步行进入门厅再原路离开', () => {
  assert.equal(entries.length, 27)
  assert.equal(new Set(entries.map((e) => e.name)).size, 27)
  for (const e of entries) {
    const { walk } = visitor(e)
    const point = walk(0, e.kind === 'tower' ? -4 : -2.35)
    assert(insideEntry(e, ...point), e.name)
    assert(!insideEntry(e, ...walk(0, 4.8)), e.name)
  }
})

test('22 个双侧门厅的 44 间房均可穿过房门和家具中间的通道往返', () => {
  assert.equal(rooms.length, 22)
  for (const e of rooms) {
    const { walk } = visitor(e)
    walk(0, -2.35)
    for (const side of [-1, 1]) {
      const x = side * 6.4
      walk(x, -2.35)
      const point = walk(x, -11.3)
      assert(insideEntry(e, ...point), e.name)
      assert.equal(roomName(e, ...point), programs[e.kind][side > 0 ? 1 : 0], e.name)
      walk(x, -2.35)
      walk(0, -2.35)
    }
    walk(0, 4.8)
  }
})

test('6 处庭院入口和 2 处连廊均可从另一端走出并折返', () => {
  assert.equal(passages.filter((e) => e.kind !== 'link').length, 6)
  assert.equal(passages.filter((e) => e.kind === 'link').length, 2)
  for (const e of passages) {
    const { walk } = visitor(e)
    assert(insideEntry(e, ...walk(0, -e.d / 2)), e.name)
    assert(!insideEntry(e, ...walk(0, -e.d - 2.5)), e.name)
    walk(0, 4.8)
  }
  // The two library wings share a courtyard and have opposite headings.
  const library = entries.find((e) => e.name === '图书馆')
  const center = entries.find((e) => e.name === '学生活动中心')
  const farSide = relative(library, ...pointAt(center, 0, 4.8))
  const { walk } = visitor(library)
  walk(...farSide)
  walk(0, 4.8)
})

test('正门两侧玻璃、门房和塔身阻止穿墙', () => {
  for (const e of entries) {
    for (const side of [-1, 1]) {
      if (e.kind === 'tower') {
        // Approach a flat segment of the polygonal tower along its normal.
        const angle = (side * 3.5 * Math.PI) / 12
        const { attempt } = visitor(e, 5 * Math.sin(angle), -4 + 5 * Math.cos(angle))
        const [x, z] = attempt(0, -4)
        assert(Math.hypot(x, z + 4) > 4.4, e.name)
      } else {
        const u = side * (e.kind === 'gate' ? 1.8 : 2.45)
        const { attempt } = visitor(e, u, 1.6)
        const [x, z] = attempt(u, -2)
        assert(Math.abs(x - u) < 0.001 && z > 0.35 && z < 0.5, e.name)
      }
    }
  }
})

test('左右房门旁的隔墙与中间走廊的侧墙均不可穿过', () => {
  for (const e of rooms) {
    for (const side of [-1, 1]) {
      const { walk, attempt } = visitor(e)
      walk(0, -2.35)
      walk(side * 4.34, -2.35)
      const [, front] = attempt(side * 4.34, -7.6)
      assert(front > -4.7 && front < -4.5, e.name)
      walk(side * 4.34, -2.35)
      walk(0, -2.35)
      walk(0, -8)
      const [x] = attempt(side * 4, -8)
      assert(side * x > 1.8 && side * x < 1.9, e.name)
    }
  }
})
