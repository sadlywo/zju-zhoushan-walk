import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Group, Line3, PerspectiveCamera, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { createPedestrians } from '../src/pedestrians.js'
import { createStrollPose, strollMeeting } from '../src/stroll.js'
import { strideLength } from '../src/walker.js'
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

test('青鸟、黄猫、白兔沿操场外沿并肩散步一整圈，过弯不散、不占跑道和观众位置', () => {
  const { people, tick } = setup([], makeSurfaceIndex().height)
  const group = people.filter((p) => p.strollGroup)
  const site = campus.sports.find((s) => s.kind === 'soccer')
  assert.deepEqual(
    group.map((p) => p.name),
    ['青鸟', '黄猫', '白兔'],
  )
  assert.equal(new Set(group.map((p) => p.look)).size, 3)
  assert.deepEqual(group.map(p => p.face), [2, 3, 4])
  assert.deepEqual(group.map(p => p.outfit), ['bluebird', 'tabby', 'rabbit'])
  assert.deepEqual(group.map(p => p.shirt.getHex()), [0x22a8b7, 0xf1b329, 0xfffefb])
  const middle = group[1]
  const neighbours = people.filter((p) => !p.strollGroup && p.position.y < -3)
  assert.ok(neighbours.length >= 11)
  for (let i = 0; i < 4400; i++) {
    const previous = middle.position.clone()
    tick(0.1)
    assert.ok(middle.position.distanceTo(previous) < 0.11)
    for (const p of group) {
      const { x, y, z } = p.position
      const [u, v] = local(0, 0, -site.angle, x - site.x, z - site.z)
      const r = Math.hypot(Math.max(0, Math.abs(u) - STRAIGHT), v)
      assert.ok(r > INNER + 8 * LANE && r < 48)
      assert.ok(Math.abs(y - TRACK_Y) < 0.005)
      assert.equal(p.link, 1)
      assert.equal(p.heading, middle.heading)
      assert.equal(p.motion, middle.motion)
      assert.equal(p.progress, middle.progress)
      if (p.slot) assert.ok(Math.abs(p.position.distanceTo(middle.position) - 0.578) < 0.002)
      for (const other of neighbours) assert.ok(p.position.distanceTo(other.position) > 0.75)
    }
  }
  assert.ok(middle.distance > middle.length)
})

test('地图找人跟随三人位置更新，落点在前方步道上并面向三人', () => {
  const height = makeSurfaceIndex().height
  const { people, tick } = setup([], height)
  const group = people.filter(p => p.strollGroup)
  const zj = group[1]
  assert.equal(strollMeeting([]), undefined)
  const start = zj.position.clone()
  for (let i = 0; i < 4600; i++) {
    tick(.1)
    if (i % 50) continue
    const { x, z, destination: d } = strollMeeting(group)
    assert.equal(zj.position.x, x)
    assert.equal(zj.position.z, z)
    assert(Math.abs(height(d.x, d.z) - TRACK_Y) < .005)
    assert(Math.abs(d.x + 5.8 * Math.sin(d.yaw) - x) < 1e-5)
    assert(Math.abs(d.z - 5.8 * Math.cos(d.yaw) - z) < 1e-5)
  }
  assert(zj.position.distanceTo(start) > 10)
})

test('三人一起停步避让，回应挥手和意外摔倒后先归队再挽手', () => {
  const { people, tick, react, player } = setup([], makeSurfaceIndex().height)
  const group = people.filter((p) => p.strollGroup)
  const [hy, zj, zjx] = group
  tick(0.1)
  const direction = new Vector3(Math.sin(hy.heading), 0, Math.cos(hy.heading))
  player.copy(hy.position).addScaledVector(direction, 0.73)
  const start = zj.progress
  tick(0.1)
  assert.ok(group.every((p) => p.progress === start && p.motion === 0))
  player.y += 10
  assert.ok(react(zjx, 'wave', zjx.position.clone().add(direction)))
  for (let i = 0; i < 10; i++) tick(0.1)
  assert.ok(group.every((p) => p.progress === start && !p.link))
  for (let i = 0; i < 20; i++) tick(0.1)
  assert.ok(group.every((p) => p.progress > start && p.link === 1))
  const stop = zj.progress
  assert.ok(react(zj, 'kick', zj.position.clone().add(direction)))
  tick(0.1)
  assert.ok(zj.airborne && group.every((p) => p.progress === stop && !p.link))
  for (let i = 0; i < 100; i++) tick(0.1)
  for (const p of group) {
    assert.ok(!p.action && !p.rejoin.length && p.link === 1 && p.progress > stop)
    if (p.slot) assert.ok(p.position.distanceTo(zj.position) < 0.59)
  }
})

test('真实步态骨架的内侧手掌落在同伴前臂，行人模型复用时清除挽手姿态', async () => {
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const { people, tick } = setup([], makeSurfaceIndex().height)
  const group = people.filter((p) => p.strollGroup)
  const clip = animations.find((c) => c.name === 'walk')
  const rigs = group.map((p) => {
    const root = new Group(),
      model = clone(scene)
    root.add(model)
    model.scale.setScalar(0.98)
    root.scale.set(p.width, p.height, p.width)
    const mixer = new AnimationMixer(root)
    const walk = mixer.clipAction(clip).play()
    return { root, mixer, walk, pose: createStrollPose(root) }
  })
  const bone = (index, name) => rigs[index].root.getObjectByName(name)
  const position = (index, name) => bone(index, name).getWorldPosition(new Vector3())
  for (let i = 0; i < 130; i++) tick(0.1) // just entering a bend
  for (let i = 0; i < 36; i++) {
    tick(0.08)
    for (const [j, p] of group.entries()) {
      const { root, mixer, walk } = rigs[j]
      root.position.copy(p.position)
      root.rotation.y = p.yaw
      walk.time = ((p.distance / strideLength(0)) % 1) * clip.duration
      mixer.update(0)
    }
    const before = rigs.map(({ root }) =>
      root.getObjectsByProperty('isBone', true).map((b) => [b, b.quaternion.clone()]),
    )
    for (const i of [1, 0, 2]) rigs[i].pose.apply(group[i], rigs[1].root)
    for (const [j, side, mate] of [
      [0, '_L', '_R'],
      [2, '_R', '_L'],
    ]) {
      const arm = new Line3(position(1, 'forearm' + mate), position(1, 'hand' + mate))
      const palm = position(j, 'hand' + side).lerp(position(j, 'middle_01' + side), 0.75)
      const fraction = arm.closestPointToPointParameter(palm, false)
      const grip = arm.at(fraction, new Vector3())
      assert.ok(fraction > 0.29 && fraction < 0.67)
      assert.ok(palm.y > grip.y && palm.distanceTo(grip) < 0.085)
      assert.ok(position(j, 'forearm' + side).distanceTo(arm.start) > 0.09)
    }
    for (const [j, { pose }] of rigs.entries()) {
      pose.reset()
      for (const [b, original] of before[j]) assert.ok(b.quaternion.equals(original), b.name)
    }
  }
})
