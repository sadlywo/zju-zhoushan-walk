import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import campus from '../src/osm.json' with { type: 'json' }
import { driving } from '../src/traffic.js'
import { m4Dimensions } from '../src/m4.js'
import { makeSurfaceIndex } from '../src/grounds.js'
import { createPedestrians } from '../src/pedestrians.js'
import { createFallPose } from '../src/knockback.js'

const dt = 1 / 30
function scene(surface = makeSurfaceIndex().height, walls = []) {
  const camera = new PerspectiveCamera()
  camera.position.y = 1000
  const walker = { root: new Group() }
  const crowd = createPedestrians(new Scene(), walker, walls, surface, [])
  const p = crowd.people[0]
  return { ...crowd, p, walls, surface, player: walker.root.position, tick: () => crowd.update(dt, camera) }
}

function approach(speed, bike = false) {
  const test = scene()
  const { p, surface, walls, player, tick } = test
  const { x, z } = p.position
  const body = { x, z: z + 2.72, w: 2, d: 4.7, rot: Math.PI, vehicle: true }
  const car = {
    body,
    bike,
    speed,
    position: new Vector3(body.x, 0, body.z),
    model: { axle: 1.29, wheel: 0.33 },
    steer: 0,
    spin: 0,
  }
  const control = driving({ colliders: walls }, campus, surface, [car])
  walls.push(body)
  const step = (throttle = 1, brake = false) => {
    control.drive(car, dt, throttle, 0, brake, [p])
    player.copy(car.position)
    tick()
  }
  return { ...test, car, control, step }
}

test('只有玩家驾驶汽车高速接触行人才会触发，低速汽车和自行车仍停车', () => {
  for (const [speed, bike] of [
    [1.8, false],
    [5, true],
  ]) {
    const { car, control, p, step } = approach(speed, bike)
    assert(control.enter(car))
    step()
    assert.equal(car.speed, 0)
    assert.equal(p.airborne, false)
  }
  const { car, p } = approach(9)
  assert.equal(p.carImpact(car, car.body), false)
  assert.equal(p.action, null)
})

test('高速擦身后刹车进入低速预留带，仍允许保持侧向间距前进或倒车', () => {
  for (const direction of [-1, 1]) {
    const { car, p, control, step } = approach(0)
    car.model = m4Dimensions
    Object.assign(car.body, { x: -5.6, z: 323, w: car.model.w + 0.14, d: car.model.d + 0.08 })
    car.position.set(car.body.x, 0, car.body.z)
    assert(control.enter(car))
    for (let i = 0; i < 40; i++) step()
    assert(car.speed > 3.2)
    for (let i = 0; i < 19; i++) step(0, true)
    const gap = Math.abs(car.position.x - p.position.x) - car.body.w / 2
    assert(gap > 0.35 && gap < 0.59)
    assert(Math.abs(car.position.z - p.position.z) < car.body.d / 2)
    assert.equal(car.speed, 0)
    const z = car.position.z
    for (let i = 0; i < 15; i++) step(direction)
    assert((z - car.position.z) * direction > 0.45)
    assert.equal(p.airborne, false)
  }
})

test('低速正面接近保留原安全距离，禁止继续靠近，允许退出预留带', () => {
  const { car, p, control, step } = approach(1.8)
  const start = p.position.z + car.body.d / 2 + 0.61
  car.position.z = car.body.z = start
  assert(control.enter(car))
  step()
  assert.equal(car.speed, 0)
  assert.equal(car.position.z, start)
  // A pedestrian can also enter the buffer after the driver stops.
  p.position.z += 0.16
  step()
  assert.equal(car.position.z, start)
  for (let i = 0; i < 12; i++) step(-1)
  assert(car.position.z > start + 0.3)
  assert.equal(p.airborne, false)
})

test('车速影响飞行距离和高度，落地后起身走回原位，不会连续重复触发', () => {
  const flights = []
  for (const speed of [4.2, 9.8]) {
    const { car, p, control, step, tick, react } = approach(speed)
    const start = p.position.clone()
    assert(control.enter(car))
    step()
    const flight = p.action
    assert.equal(p.airborne, true)
    assert.equal(flight.roll, speed > 5.2)
    assert(car.speed > speed)
    assert.equal(p.carImpact(car, car.body), false)
    assert.equal(react(p, 'kick', start), false)
    assert.equal(react(p, 'hit', start), false)
    assert.equal(p.action, flight)
    for (let i = 0; i < 60; i++) step()
    assert(p.position.z < start.z)
    assert(Math.abs(p.position.x - start.x) > car.body.w / 2 + 0.6)
    assert(car.position.z < p.position.z)
    for (let i = 0; i < 290; i++) tick()
    assert.equal(p.action, null)
    assert.equal(p.airborne, false)
    assert(p.position.distanceTo(start) < 1e-6)
    flights.push(flight)
  }
  assert(flights[1].apex > flights[0].apex)
  assert(flights[1].offset.length() > flights[0].offset.length())
})

test('飞踢不能隔墙、跨楼层或穿过障碍，落地使用房间实际高度', () => {
  const { p, react, tick, walls } = scene(() => -3.248)
  p.floor = p.position.y = 0.63
  const start = p.position.clone()
  const kicker = start.clone().add(new Vector3(0, 0, 1))
  assert.equal(react(p, 'kick', kicker.clone().setY(4.1)), false)
  const wall = { x: start.x, z: start.z + 0.5, w: 8, d: 0.06, h: 4, rot: 0.18 }
  walls.push(wall)
  assert.equal(react(p, 'kick', kicker), false)
  wall.z = start.z - 2.27
  assert.equal(react(p, 'kick', kicker), true)
  assert(p.airborne)
  let peak = 0
  for (let i = 0; i < 130; i++) {
    tick()
    peak = Math.max(peak, p.position.y - start.y)
    assert(p.position.y >= start.y)
    assert(p.position.z > wall.z + 0.9)
  }
  assert(peak > 0.45 && peak < 0.6)
  assert(p.position.distanceTo(start) < 1e-6)
})

test('遇到断崖或没有安全落脚点时，飞踢退化为原地防守', () => {
  const { p, react, tick } = scene((x, z) => (z < 317.5 ? -3.24 : 0))
  const start = p.position.clone()
  assert(react(p, 'kick', start.clone().add(new Vector3(0, 0, 1))))
  assert(!p.airborne)
  for (let i = 0; i < 32; i++) {
    tick()
    assert(p.position.distanceTo(start) < 1e-6)
  }
})

test('起飞后有车进入落点时，在已验证的安全路径上提前落地', () => {
  const { p, car, control, walls, step, tick } = approach(9.8)
  const start = p.position.clone()
  control.enter(car)
  step()
  const landing = start.clone().add(p.action.offset)
  walls.push({ x: landing.x, z: landing.z, w: 2, d: 4.5, vehicle: true })
  for (let i = 0; i < 50; i++) step()
  assert(Math.abs(p.position.x - landing.x) > 1.4 || Math.abs(p.position.z - landing.z) > 2.65)
  assert(p.position.distanceTo(start) > 1)
  for (let i = 0; i < 260; i++) tick()
  assert(p.position.distanceTo(start) < 1e-6)
})

test('跑者被踢后返回原分道恢复跑步，下沉场地脚下高度不变', () => {
  const { people, tick, react, surface } = scene()
  const runner = people.find((p) => p.lane === 1)
  const start = runner.position.clone()
  const progress = runner.progress
  assert(react(runner, 'kick', start.clone().add(new Vector3(1, 0, 0))))
  for (let i = 0; i < 130; i++) tick()
  assert(!runner.airborne && !runner.rejoin.length)
  assert(runner.progress > progress)
  const expected = new Vector3()
  runner.course.sample(runner.progress, expected)
  expected.y = surface(expected.x, expected.z) + 0.004
  assert(expected.y < -3)
  assert(runner.position.distanceTo(expected) < 0.001)
})

test('实际角色骨架空翻、落地、起身后骨骼完全复原，复用角色不残留姿态', async () => {
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  const { scene: model, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const mixer = new AnimationMixer(model)
  mixer.clipAction(animations.find((a) => a.name === 'idle')).play()
  mixer.update(0)
  const fall = createFallPose(model)
  const hips = model.getObjectByName('hips')
  const original = hips.position.clone()
  const bones = model.getObjectByName('casual-walker').skeleton.bones
  const initial = bones.map((b) => b.quaternion.clone())
  const { car, p, control, step } = approach(9)
  control.enter(car)
  step()
  const a = p.action
  for (const t of [0.48 * a.flight, a.flight, a.duration - 0.015]) {
    a.elapsed = t
    fall.apply(p)
    model.updateMatrixWorld(true)
    const head = model.getObjectByName('head').getWorldPosition(new Vector3())
    if (t < a.flight) assert(head.y < hips.position.y)
    if (t === a.flight) assert(hips.position.y < 0.6)
    if (t > a.flight) assert(hips.position.y > 0.8)
    fall.reset()
    assert(hips.position.equals(original))
    bones.forEach((b, i) => assert(b.quaternion.equals(initial[i])))
  }
})
