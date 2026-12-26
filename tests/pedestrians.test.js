import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createPedestrians } from '../src/pedestrians.js'

// Keep the camera far away to exercise the simulation without allocating a
// character skeleton or opening any browser-specific rendering resources.
function setup(colliders = []) {
  const walker = { root: new Group() }
  walker.root.position.set(-3, 0, 319)
  const camera = new PerspectiveCamera()
  camera.position.y = 1000
  const crowd = createPedestrians(new Scene(), walker, colliders, () => 0, [])
  return { ...crowd, player: walker.root.position, tick: (dt) => crowd.update(dt, camera) }
}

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
