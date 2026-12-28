import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createPedestrians } from '../src/pedestrians.js'
import { makeSurfaceIndex } from '../src/grounds.js'
import { INNER, LANE, STRAIGHT, TRACK_Y } from '../src/stadium.js'
import { local } from '../src/kit.js'
import campus from '../src/osm.json' with { type: 'json' }

// Keep the camera far away to exercise the simulation without allocating a
// character skeleton or opening any browser-specific rendering resources.
function setup(colliders = [], surfaceHeight = () => 0) {
  const walker = { root: new Group() }
  walker.root.position.set(-3, 0, 319)
  const camera = new PerspectiveCamera()
  camera.position.y = 1000
  const crowd = createPedestrians(new Scene(), walker, colliders, surfaceHeight, [])
  return { ...crowd, player: walker.root.position, tick: (dt) => crowd.update(dt, camera) }
}

test('南门迎新志愿者会迎接新到的玩家，隔墙或离开时不能对话', () => {
  const walls = []
  const { people, volunteer, player, tick, canTalk } = setup(walls)
  assert.equal(people.filter((p) => p.volunteer).length, 1)
  assert.equal(volunteer.name, '小潮')
  assert(volunteer.position.x > player.x && volunteer.position.z < player.z)
  assert(canTalk(player))
  tick(0.1)
  assert.equal(volunteer.action.kind, 'wave')
  assert(canTalk(player))
  for (let i = 0; i < 30; i++) tick(0.1)
  assert.equal(volunteer.action, null)
  walls.push({ x: -2, z: 318, w: 4, d: 0.13, h: 3 })
  assert(!canTalk(player))
  walls.length = 0
  player.x -= 12
  tick(0.1)
  assert(!canTalk(player))
  player.x += 12
  tick(0.1)
  assert.equal(volunteer.action.kind, 'wave')
  volunteer.airborne = true
  assert(!canTalk(player))
})

test('起点左前方可直接打招呼，挥手后恢复原来的行进路线', () => {
  const { people, player, tick, react } = setup()
  const guide = people[0]
  assert(guide.position.x < player.x - 0.8 && guide.position.z < player.z)
  assert(guide.position.distanceTo(player) < 1.75)
  assert.equal(new Set(people.map((p) => p.name)).size, people.length)
  const p = people.find((person) => person.speed > 0)
  const start = p.position.clone()
  react(p, 'wave', start.clone().add(new Vector3(1, 0, 0)))
  for (let i = 0; i < 17; ++i) tick(0.1)
  assert(p.position.equals(start))
  assert(Math.sin(p.yaw) > 0.99)
  tick(0.11)
  tick(0.1)
  assert(p.position.distanceTo(start) > 0)
})

test('后退受墙体限制，多次互动不会累积位移', () => {
  const wall = { x: -4.1, z: 317.1, w: 4, d: 0.12 }
  const { people, tick, react } = setup([wall])
  const p = people[0]
  const start = p.position.clone()
  const sender = start.clone().add(new Vector3(0, 0, 1))
  for (let i = 0; i < 3; i++) {
    react(p, 'hit', sender)
    tick(0.2)
    assert(p.position.z < start.z)
    assert(p.position.z > wall.z + wall.d / 2 + 0.379)
  }
  for (let i = 0; i < 7; i++) tick(0.1)
  assert(p.position.distanceTo(start) < 0.001)
})

test('行人会停步避让迎面玩家，前方通畅后继续前进', () => {
  const { people, player, tick } = setup()
  const p = people.find((person) => person.speed > 0)
  tick(0.05)
  const start = p.position.clone()
  player.copy(start).add(new Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)).multiplyScalar(0.68))
  tick(0.1)
  assert(p.position.equals(start))
  player.x += 10
  tick(0.1)
  assert(p.position.distanceTo(start) > 0.01)
})

test('八名跑者在下沉跑道上逆时针完整跑圈，过弯和跨越终点均保持分道、速度和脚下高度', () => {
  const site = campus.sports.find((s) => s.kind === 'soccer')
  const { people, tick } = setup([], makeSurfaceIndex().height)
  const runners = people.filter((p) => p.lane)
  assert.deepEqual(
    runners.map((p) => p.lane),
    [1, 2, 3, 4, 5, 6, 7, 8],
  )
  const position = ({ position: p }) => local(0, 0, -site.angle, p.x - site.x, p.z - site.z)
  const previous = runners.map(position)
  const starts = runners.map((r) => r.distance)
  for (let i = 0; i < 1600; i++) {
    tick(0.1)
    runners.forEach((runner, j) => {
      const [x, z] = position(runner)
      const [u, v] = previous[j]
      assert(x * v - z * u > 0)
      const ds = runner.motion * runner.speed * 0.1
      assert(Math.abs(Math.hypot(x - u, z - v) - ds) < 0.00001)
      const radius = Math.hypot(Math.max(0, Math.abs(x) - STRAIGHT), z)
      assert(Math.abs(radius - (INNER + (runner.lane - 0.5) * LANE)) < 1e-7)
      assert(Math.abs(runner.position.y - TRACK_Y) < 0.005)
      previous[j] = [x, z]
    })
  }
  runners.forEach((p, i) => assert(p.distance - starts[i] > p.length))
})
