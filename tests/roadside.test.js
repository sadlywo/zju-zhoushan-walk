import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { driving } from '../src/traffic.js'
import { canTopple, createRoadside } from '../src/roadside.js'
import { moveWithCollisions } from '../src/walker.js'
import { clearPath } from '../src/encounters.js'

const surface = () => 0
const map = { water: [{ points: [] }], boundary: [[-50, 50], [50, 50], [50, 180], [-50, 180]] }

function approach(kind, speed, x = 0, bike = false) {
  const poses = [], bursts = []
  const actor = { pose: (...args) => poses.push(args) }
  const height = { tree: 7.5, pole: 8.4, lamp: 5.07 }[kind]
  const post = { x, z: 103, w: 0.34, d: 0.34, rot: 0, h: height, roadside: { kind, actor, height, base: 0 } }
  const kit = { colliders: [post] }
  const roadside = createRoadside(surface, { burst: (...args) => bursts.push(args), update() {} })
  const car = {
    type: 'ombra', steer: 0, speed, spin: 0, bike, phase: 0,
    body: { x: 0, y: 0, z: 100, rot: 0, w: 2, d: 4, vehicle: true, bike },
    position: new Vector3(0, 0, 100),
    model: { axle: 1.3, wheel: 0.34 },
  }
  const drive = driving(kit, map, surface, [car], roadside)
  const camera = new PerspectiveCamera()
  assert(drive.enter(car))
  function tick(dt = 0.1, throttle = 0) {
    drive.drive(car, dt, throttle, 0, false)
    roadside.update(dt, camera)
  }
  function settle() {
    for (let i = 0; i < 100; i++) roadside.update(0.03)
  }
  return { tick, settle, post, kit, car, drive, poses, bursts, camera }
}

test('低速碰撞只会晃动回正，持续给油不会重复触发或穿过，倒车可离开', () => {
  const { tick, post, car, poses, bursts } = approach('tree', 4)
  for (let i = 0; i < 40; i++) tick(0.1, 1)
  assert.equal(car.speed, 0)
  assert(!post.toppled)
  assert(poses.some(([a]) => a > 0))
  assert.equal(poses.at(-1)[0], 0)
  assert.equal(bursts.length, 1)
  const from = car.body.z
  tick(0.1, -1)
  assert(car.body.z < from)
})

test('贴近树干急刹，车速跌到撞倒门槛以下仍可倒车', () => {
  const { car, drive, post } = approach('tree', 7.4)
  post.z = 102.31
  const step = (input, brake) => drive.drive(car, 1 / 60, input, 0, brake)
  step(0, false)
  const at = car.body.z
  const gap = post.z - at - (car.body.d + post.d) / 2
  assert(gap > 0 && gap < 0.056)
  step(0, true)
  for (let i = 0; i < 60; i++) step(-1, false)
  assert(!post.toppled && car.body.z < at - 1)
})

test('树、灯和电线杆顺撞击方向倒下，车辆减速，落地反弹一次，原处步行和驾驶均可通过', () => {
  const speeds = []
  for (const kind of ['lamp', 'tree', 'pole']) {
    const { tick, settle, post, kit, car, drive, poses, bursts, camera } = approach(kind, 26)
    assert(!clearPath(car.position, { x: 0, z: 106 }, kit.colliders))
    tick()
    assert(post.toppled)
    assert(car.speed > 0 && car.speed < 25)
    speeds.push(car.speed)
    assert(car.position.z < 102.5)
    assert.notEqual(camera.position.y, 0)
    settle()
    assert.equal(bursts.length, 2)
    assert.equal(bursts[0][0], kind)
    assert(bursts[1].at(-1) && bursts[1][3] > post.z)
    assert(poses.at(-1)[0] > 1.25)
    assert(poses.some(([a], i) => i && a < poses[i - 1][0]))
    assert(poses.every(([, dx, dz]) => dx === 0 && dz === 1))
    assert(clearPath(car.position, { x: 0, z: 106 }, kit.colliders))
    const walker = new Vector3(0, 0, post.z - 1)
    moveWithCollisions(walker, 0, 2, kit.colliders)
    assert(walker.z > post.z)
    assert(!drive.blocked({ ...car.body, z: post.z }, car.body, []))
    tick()
    assert(car.lift > 0)
    for (let i = 0; i < 6; i++) tick()
    assert(car.position.z > post.z + 7)
    assert.equal(car.lift, 0)
    assert.equal(bursts.length, 2)
  }
  assert(speeds[0] > speeds[1] && speeds[1] > speeds[2])
})

test('偏心碰撞产生侧向偏转，正撞与巴士更容易撞倒杆件，自行车无法推倒', () => {
  const { tick, car, post, poses } = approach('pole', 32, 0.9)
  tick()
  assert(post.toppled && car.steer < 0 && car.position.x < 0)
  assert(poses[0][1] > 0 && poses[0][2] > 0)
  const edge = approach('pole', 12, 0.9)
  edge.tick()
  assert(!edge.post.toppled)
  const direct = approach('pole', 12)
  direct.tick()
  assert(direct.post.toppled)
  const bus = approach('pole', 7)
  assert(!canTopple(bus.car, bus.car.body, bus.post))
  bus.car.type = 'bus'
  assert(canTopple(bus.car, bus.car.body, bus.post))
  const bike = approach('lamp', 5.9, 0, true)
  for (let i = 0; i < 10; i++) bike.tick(0.1, 1)
  assert(!bike.post.toppled)
  assert.equal(bike.bursts.length, 0)
})

test('倒车可撞倒路灯，向后方倾倒', () => {
  const { tick, post, car, poses } = approach('lamp', -5.5)
  post.z = 97
  tick(0.1, -1)
  tick(0.1, -1)
  assert(post.toppled && car.speed < 0)
  assert(poses[0][2] < -0.99)
})

test('低帧率极速碰撞不会越过细杆，墙体挡住同一步时只触发墙面撞击', () => {
  const fast = approach('pole', 65)
  fast.post.w = fast.post.d = 0.1
  fast.tick(0.1, 1)
  assert(fast.post.toppled)
  assert(fast.car.position.z < 105)
  const wall = approach('pole', 65)
  wall.kit.colliders.push({ x: 0, z: 103, w: 9, d: 0.34, h: 3 })
  wall.tick(0.1, 1)
  assert(!wall.post.toppled)
  assert.equal(wall.car.speed, 0)
  assert.equal(wall.poses.length, 0)
  assert.equal(wall.bursts[0][0], 'hard')
})
