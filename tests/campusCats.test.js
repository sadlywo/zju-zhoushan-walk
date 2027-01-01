import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Scene, Vector3 } from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { createColony } from '../src/campusCats.js'
import { ground } from '../src/grounds.js'
import { stops } from '../src/locations.js'
import { fitRoom, pointAt, relative } from '../src/rooms.js'
import { moveWithCollisions } from '../src/walker.js'

// Use the real porches, columns, entrance walls and classroom footprints.
// Only rendering and the skeletal animation are replaced for this simulation.
const walls = []
const noop = () => {}
const kit = {
  box: noop,
  cylinder: noop,
  sign: noop,
  roof: noop,
  mesh: noop,
  poster: noop,
  obstacle(x, z, w, d, rot = 0, h = 20) {
    walls.push({ x, z, w, d, rot, h })
  },
}
const entries = architecture(kit, campus, ground)
for (const e of entries) {
  fitRoom(
    {
      ...kit,
      obstacle(u, v, w, d, rot = 0, h = 20) {
        kit.obstacle(...pointAt(e, u, v), w, d, e.rot + rot, e.base + h)
      },
    },
    e,
    {},
  )
}

function colony(random = () => 0) {
  const scene = new Scene()
  const result = createColony(
    scene,
    entries,
    (breed, coat, build) => {
      const root = new Group()
      root.userData = { breed, coat, build }
      return {
        root,
        animate(dt, pace, pet) {
          root.userData.frame = { dt, pace, pet }
        },
      }
    },
    random,
  )
  return { ...result, scene }
}

function porch(entry, u, v) {
  const [x, z] = pointAt(entry, u, v)
  // Top of the porch slab in architecture.js and the matching shop apron
  // in market.js. Indoor tile elevation would leave the paws suspended.
  const y = entry.kind === 'market' ? entry.base - 0.057 + 0.09 / 2 : entry.base - 0.064 + 0.052
  return new Vector3(x, y, z)
}

test('舟山的十二只猫有独立身份，六只在四座宿舍，三只在教超，另有常驻教学楼和巡游猫', () => {
  const { cats, scene, update } = colony()
  assert.equal(cats.length, 12)
  assert.equal(new Set(cats.map((c) => c.id)).size, 12)
  assert.equal(new Set(cats.map((c) => c.root)).size, 12)
  assert.equal(new Set(cats.map((c) => c.root.userData.breed)).size, 4)
  assert.equal(new Set(cats.map((c) => c.root.userData.coat)).size, 5)
  assert.ok(cats.every((c) => c.root.parent === scene))
  for (const c of cats)
    assert.ok(c.root.position.distanceTo(porch(c.entry, c.centre, c.depth)) < 0.001, c.name)
  const counts = ['dorm', 'dorm2', 'dorm3', 'dorm4', 'market', 'teaching'].map(
    (kind) => cats.filter((c) => c.kind === kind).length,
  )
  assert.deepEqual(counts, [2, 1, 1, 2, 3, 1])
  assert.equal(cats.filter((c) => !c.kind).length, 2)
  const [, x, z] = stops.find(([name]) => name === '教育超市')
  const entrance = new Vector3(x, ground(x, z), z)
  const nearby = update(0.1, entrance, true)
  assert.equal(nearby.entry.kind, 'market')
  assert.ok(cats.filter((c) => c.kind === 'market').every((c) => c.root.visible))
})

test('每次来访随机分配猫咪胖瘦，教超三种俱全且巡游换地点仍保持体型', () => {
  const { cats, update } = colony()
  const sizes = (list) => list.map((c) => c.build)
  const initial = sizes(cats)
  const market = cats.filter((c) => c.kind === 'market')
  assert.deepEqual(sizes(market).sort(), [0, 1, 2])
  assert.deepEqual(initial, sizes(colony().cats))
  assert.notDeepEqual(initial, sizes(colony(() => 0.99).cats))
  assert.ok(cats.every((c) => c.root.userData.build === c.build))
  const rover = cats.find((c) => !c.kind)
  const porch = rover.entry
  update(121, new Vector3(-280, 0, -200), false)
  assert.notEqual(rover.entry, porch)
  assert.deepEqual(sizes(cats), initial)
})

test('从真实楼宇门口步行可接近所有常驻猫和八处巡游点，活动区不会穿进柱子或玻璃门', () => {
  const sites = new Set()
  for (let i = 0; i < 8; i++) {
    const { cats, update } = colony(() => (i + 0.5) / 8)
    for (const c of cats) {
      if (i && c.kind) continue
      if (!c.kind) sites.add(c.entry.kind)
      const player = porch(c.entry, 0, 4.62)
      const target = porch(c.entry, c.centre, c.depth + 1)
      moveWithCollisions(player, target.x - player.x, target.z - player.z, walls)
      assert.ok(player.distanceTo(target) < 0.001, c.entry.name + ' ' + c.name)
      assert.equal(update(0.01, player, true)?.id, c.id, c.entry.name + ' ' + c.name)
      for (const x of [-0.91, 0.91])
        for (const z of [-0.575, 0.575]) {
          const corner = porch(c.entry, c.centre + x, c.depth + z)
          const safe = moveWithCollisions(corner.clone(), 0, 0, walls, 0.2)
          assert.ok(safe.distanceTo(corner) < 0.001, c.entry.name + ' ' + c.name)
        }
    }
  }
  assert.deepEqual(
    sites,
    new Set(['student', 'office', 'engineering', 'canteen', 'teaching', 'medical', 'science', 'history']),
  )
})

test('只允许同层室外近身互动，撸猫期间停步且持续收到抚摸强度', () => {
  const { cats, update } = colony()
  const cat = cats.find((c) => c.kind === 'teaching')
  const pos = cat.root.position
  const player = porch(cat.entry, cat.centre, cat.depth + 2.81)
  assert.equal(update(0.1, player, true), null)
  player.copy(porch(cat.entry, cat.centre, cat.depth + 2.79))
  assert.equal(update(0.1, player, true), cat)
  assert.equal(update(0.1, player, false), null)
  player.y += 0.81
  assert.equal(update(0.1, player, true), null)

  // Let a real patrol start, then select the cat while it is still en route.
  player.copy(porch(cat.entry, 0, 8))
  for (let i = 0; i < 21; i++) update(0.1, player, true)
  assert.ok(cat.pace > 0.1 && cat.goal)
  const before = pos.clone()
  const angle = cat.root.rotation.y
  player.copy(porch(cat.entry, cat.centre, cat.depth + 1))
  for (let i = 0; i < 60; i++) update(0.1, player, false, cat, 0.87)
  assert.ok(pos.equals(before))
  assert.equal(cat.root.rotation.y, angle)
  assert.deepEqual(cat.root.userData.frame, { dt: 0.1, pace: 0, pet: 0.87 })
  const [u, v] = relative(cat.entry, pos.x, pos.z)
  assert.ok(Math.abs(u - cat.centre) <= 0.91 && Math.abs(v - cat.depth) <= 0.575)
})

test('巡游猫仅在玩家看不到新旧两个地点时刷新，离开前的巡游目标也随之清除', () => {
  // Always draw the first candidate. After the student centre the next
  // eligible entry is the administration building, on a different level.
  const { cats, update } = colony()
  const cat = cats.find((c) => !c.kind)
  const prev = cat.entry
  const next = entries.find((e) => e.kind === 'office')
  const far = new Vector3(-280, 0, -200)
  const homes = cats.filter((c) => c.kind).map((c) => c.entry)
  assert.equal(prev.kind, 'student')
  const oldPorch = porch(prev, 0, 4.62)
  const nextPorch = porch(next, 0, 4.62)
  for (let i = 0; i < 920; i++) update(0.1, oldPorch, true)
  assert.equal(cat.entry, prev)
  update(0.1, nextPorch, true)
  assert.equal(cat.entry, prev)
  assert.equal(cat.root.visible, false)
  for (let i = 0; i < 21; i++) update(0.1, porch(prev, 0, 9), true)
  assert.ok(cat.goal)
  // Hold its current patrol goal until the next off-screen refresh.
  for (let i = 0; i < 920; i++) update(0.1, far, true)
  assert.equal(cat.entry, next)
  assert.equal(cat.goal, null)
  assert.equal(cat.pace, 0)
  assert.ok(cat.root.position.distanceTo(porch(next, cat.centre, cat.depth)) < 0.001)
  assert.deepEqual(
    cats.filter((c) => c.kind).map((c) => c.entry),
    homes,
  )
  assert.equal(update(0.1, nextPorch, true)?.entry, next)
  assert.equal(cat.root.visible, true)
})
