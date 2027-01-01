import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { architecture } from '../src/architecture.js'
import { ground } from '../src/grounds.js'
import { hallViews } from '../src/halls.js'
import { fitRoom, furnishedRoom, insideEntry, pointAt, programs, relative, roomName } from '../src/rooms.js'
import { moveWithCollisions } from '../src/walker.js'
import { gym, gymCourt, gymFloor, gymStart } from '../src/gym.js'
import { stations, closestStation } from '../src/gymFloor.js'
import { courtFor } from '../src/court.js'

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
const rooms = entries.filter((e) => e.half > 10 && !e.hall && !e.gym)
const halls = entries.filter((e) => e.hall)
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
  if (rooms.includes(e)) {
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

test('36 个实际入口可从室外步行进入门厅再原路离开', () => {
  assert.equal(entries.length, 36)
  assert.equal(new Set(entries.map((e) => e.name)).size, 36)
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

test('体育馆一楼能步行到三张球台和四组器械，沿后通道和落地窗返回', () => {
  const e=entries.find(entry=>entry.gym)
  assert.equal(e.half,19.5)
  assert.deepEqual(stations.slice(3).map(s => s.id),['bench','deadlift','row','squat'])
  const {walk,attempt}=visitor(e)
  walk(0,-2.45)
  for (const s of stations) {
    walk(s.x,-2.45)
    const [x,z]=walk(s.x,s.stand)
    assert(insideEntry(e,x,z))
    assert.equal(closestStation({e,x,z}),s)
    for (const dx of [-1.65,1.65]) assert.equal(closestStation({e,x:x+dx,z}),s)
    assert.equal(roomName(e,x,z),programs.sport[+(x>0)])
    assert(attempt(s.x,s.z)[1]>s.z+.4)
    walk(s.x,-2.45)
  }
  for (const s of [-1,1]) {
    walk(s*3.1,-2.45)
    walk(s*3.1,-13.68)
    walk(s*17.77,-13.68)
    walk(s*17.77,-2.45)
    walk(0,-2.45)
  }
  assert(!insideEntry(e,...walk(0,4.8)))
})

test('体育馆中间楼梯有两个梯段和平台，从入口可步行到二楼球场四角再返回一楼', () => {
  const e = entries.find(entry => entry.gym)
  const { walk, attempt } = visitor(e)
  assert.equal(e.name, '体育馆')
  const low = gymFloor(e, ...walk(0, -2.35))
  const court = courtFor(gymCourt(e))
  let last = low
  for (let i = 0; i <= 110; i++) {
    const [x, z] = walk(0, -4.95 - i / 10)
    assert(insideEntry(e, x, z))
    const y = gymFloor(e, x, z)
    assert(y >= last && y - last < 0.06)
    if (i >= 36 && i <= 48) assert(Math.abs(y - low - gym.rise / 2) < 1e-6)
    last = y
  }
  assert(Math.abs(last - court.floor - 0.005) < 1e-6)
  const start = gymStart(e)
  for (const [u, v] of [[0, -20], [start.u, start.v], [14, -21], [-14, -21], [-14, -35.5], [14, -35.5], [0, -28]]) {
    const [x, z] = walk(u, v)
    assert(insideEntry(e, x, z))
    assert.equal(roomName(e, x, z), '二楼篮球场')
    assert.equal(gymFloor(e, x, z), last)
  }
  assert(attempt(0, -44)[1] > -37.13)
  walk(0, -18.5)
  walk(0, -9.2)
  assert.equal(gymFloor(e, ...walk(0, -2.35)), low)
  assert(!insideEntry(e, ...walk(0, 4.8)))
})

test('体育馆边室后方隔墙防止绕过楼梯，一楼训练室和乒乓球室高度不变', () => {
  const e = entries.find(entry => entry.gym)
  for (const s of [-1, 1]) {
    assert.equal(gymFloor(e, s * 6.4, -14.5), e.base + 0.019)
    const { attempt } = visitor(e, s * 6.4, -18.7)
    assert(attempt(s * 6.4, -11)[1] < -15.5)
  }
})

test('三座实验大厅的六个观测点均可从正门沿池边步行到达，并绕池返回室外', () => {
  assert.deepEqual(halls.map((e) => e.kind).sort(), ['acoustic', 'coastal', 'round'])
  for (const e of halls) {
    const views = hallViews[e.kind]
    assert.equal(views.length, 2)
    for (const [i, [x, z, yaw]] of views.entries()) {
      assert(Number.isFinite(yaw))
      assert(insideEntry(e, x, z), e.name)
      assert.equal(roomName(e, x, z), programs[e.kind][i], e.name)
      visitor(e, x, z) // A teleport must not trigger immediate separation.
    }
    const [first, second] = views
    // Walk the whole perimeter in one uninterrupted trip, including both
    // observation points. The inner coastal flumes need a separate approach.
    const trips = {
      round: [first, [-24.7, -7], [-24.7, 7 - e.d], [15, 7 - e.d], second, [24.7, -55], [24.7, -7], first],
      coastal: [[0, -12], first, [-40, -12], [-40, -23], [40, -23], [40, -5], second, [0, -5]],
      acoustic: [[0, -4], first, [-27, -4], [-27, -26], second, [27, -26], [27, -4], [0, -4]],
    }
    const { walk } = visitor(e)
    for (const [x, z] of trips[e.kind]) assert(insideEntry(e, ...walk(x, z)), e.name)
    assert(!insideEntry(e, ...walk(0, 4.8)), e.name)
  }
})

test('圆池馆护栏的全部分段与接缝均能阻止人物进入水面', () => {
  const e = halls.find((hall) => hall.kind === 'round')
  const center = -e.d / 2
  for (let i = 0; i < 224; i++) {
    const angle = (i * Math.PI) / 112
    const radial = (r) => [Math.sin(angle) * r, center + Math.cos(angle) * r]
    const { attempt } = visitor(e, ...radial(24.75))
    const [x, z] = attempt(...radial(20))
    const distance = Math.hypot(x, z - center)
    assert(distance > 23.25 && distance < 23.6, '圆池护栏采样点 ' + i)
  }
})

test('水声馆消声池和近海馆四座水槽在各个方向均不可穿入', () => {
  const acoustic = halls.find((e) => e.kind === 'acoustic')
  const coastal = halls.find((e) => e.kind === 'coastal')
  // Half-extents include the surrounding handrails or service frame.
  const pools = [
    [acoustic, 0, -acoustic.d / 2, 25.5, 8],
    [coastal, 0, -18, 37.64, 1.075],
    [coastal, -16, -8, 12.64, 0.475],
    [coastal, 15, -8.7, 1.95, 1.94],
    [coastal, 23, -8.7, 1.95, 1.94],
  ]
  for (const [e, x, z, halfW, halfD] of pools) {
    for (const side of [-1, 1]) {
      const end = visitor(e, x + side * (halfW + 1.2), z)
      const edge = visitor(e, x, z + side * (halfD + 1.2))
      const [px] = end.attempt(x, z)
      const [, pz] = edge.attempt(x, z)
      assert(Math.abs(side * (px - x) - halfW - 0.38) < 0.001, e.name + ' 端面')
      assert(Math.abs(side * (pz - z) - halfD - 0.38) < 0.001, e.name + ' 侧面')
    }
  }
})

test('6 处庭院入口和 2 处连廊均可从另一端走出并折返', () => {
  assert.equal(passages.filter((e) => e.kind !== 'link').length, 8)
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
