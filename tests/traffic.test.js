import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Scene, Vector3 } from 'three'
import { createTraffic } from '../src/traffic.js'
import { createBikes } from '../src/bikes.js'
import { moveWithCollisions } from '../src/walker.js'
import { architecture } from '../src/architecture.js'
import { ground } from '../src/grounds.js'

const data = JSON.parse(readFileSync(new URL('../src/osm.json', import.meta.url)))
const dt = 1 / 30

function setup() {
  const scene = new Scene()
  const noop = () => {}
  const kit = {
    colliders: [],
    mesh: noop,
    box: noop,
    cylinder: noop,
    roof: noop,
    sign: noop,
    poster: noop,
    obstacle(x, z, w, d, rot = 0, h = 20) {
      this.colliders.push({ x, z, w, d, rot, h })
    },
  }
  kit.obstacle = kit.obstacle.bind(kit)
  architecture(kit, data, ground)
  const cars = createTraffic(scene, kit, data, ground)
  const cycles = createBikes(scene, kit, data, ground)
  return { cars, cycles, kit }
}

test('首辆汽车和自行车的上车、下车与再次上车位置可达', () => {
  const { cars, cycles, kit } = setup()
  assert.equal(cycles.bikes.length, 5)
  assert.ok(cars.cars.length >= 5)
  for (const [api, rides] of [
    [cars, cars.cars],
    [cycles, cycles.bikes],
  ]) {
    assert.equal(api.nearest({ x: 0, z: -500 }), null)
    for (const r of rides) {
      assert.equal(api.nearest(r.spawn), r)
      assert.ok(api.enter(r))
      assert.equal(api.nearest(r.spawn), null)
      const exit = api.exit(r)
      assert.ok(exit instanceof Vector3)
      assert.equal(api.nearest(exit), r)
      const copy = exit.clone()
      moveWithCollisions(copy, 0, 0, kit.colliders)
      assert.ok(copy.distanceTo(exit) < 1e-6, r.name)
    }
  }
})

test('驾驶时遇到行人停车，反向操作倒车，墙体和路障不能穿过', () => {
  const { cars, kit } = setup()
  const car = cars.cars[0]
  assert.ok(cars.enter(car))
  const person = { position: new Vector3(-9.2, 0, 310) }
  for (let i = 0; i < 105; i++) cars.drive(car, dt, 1, 0, false, [person])
  assert.equal(car.speed, 0)
  assert.ok(car.position.z > 312.8 && car.position.z < 313.3)
  const z = car.position.z
  for (let i = 0; i < 24; i++) cars.drive(car, dt, -1, 0, false, [])
  assert.ok(car.position.z > z + 0.5)
  for (let i = 0; i < 24; i++) cars.drive(car, dt, 0, 0, true, [])
  assert.equal(car.speed, 0)
  kit.obstacle(-9.2, 308, 5, 0.035)
  for (let i = 0; i < 60; i++) cars.drive(car, 0.18, 1, 0, false, [])
  assert.ok(car.position.z > 310.28 && car.position.z < 310.55)
  assert.equal(car.speed, 0)
})

test('自行车踏板随骑行转动，向右转弯，刹车和低速后退', () => {
  const { cycles } = setup()
  const bike = cycles.bikes[0]
  cycles.enter(bike)
  for (let i = 0; i < 30; i++) cycles.drive(bike, dt, 1, 1, false, [])
  assert.ok(bike.position.x > 4.15 && bike.position.z < 315)
  assert.ok(bike.phase > 0 && bike.steer < 0 && bike.steer >= -0.4)
  for (let i = 0; i < 24; i++) cycles.drive(bike, dt, 0, 0, true, [])
  assert.equal(bike.speed, 0)
  for (let i = 0; i < 38; i++) cycles.drive(bike, dt, -1, 0, false, [])
  assert.ok(bike.speed < 0 && bike.speed >= -1.36)
  assert.ok(cycles.exit(bike))
})

test('可驾驶车辆会被停靠的自行车阻挡，封闭两侧及前后时不允许下车', () => {
  const { cars, cycles, kit } = setup()
  const car = cars.cars[0]
  const bike = cycles.bikes[0]
  Object.assign(bike.body, { x: car.body.x, z: 310 })
  cars.enter(car)
  for (let i = 0; i < 120; i++) cars.drive(car, dt, 1, 0, false, [])
  assert.equal(car.speed, 0)
  assert.ok(car.body.z > 313.2)
  for (const s of [-1, 1]) {
    kit.obstacle(car.body.x + s * 2, car.body.z, 0.5, 6)
    kit.obstacle(car.body.x, car.body.z + s * 3.45, 5, 0.5)
  }
  assert.equal(cars.exit(car), null)
  assert.ok(car.body.driven)
  cars.exit(car, true)
  assert.equal(car.body.driven, false)
})

test('南门接驳车遇到站立访客让行，访客走开后重新前行', () => {
  const { cars, kit } = setup()
  const bus = kit.colliders.find((b) => b.autonomous && b.z > 299 && b.d > 6)
  assert.ok(bus)
  const p = new Vector3(-24, 0, 317)
  for (let i = 0; i < 240; i++) cars.update(dt, p, null, [])
  const stopped = bus.z
  assert.ok(stopped > 308 && stopped < 313, p.z + ' ' + stopped)
  for (let i = 0; i < 30; i++) cars.update(dt, p, null, [])
  assert.equal(bus.z, stopped)
  for (let i = 0; i < 90; i++) cars.update(dt, null, null, [])
  assert.ok(bus.z > stopped + 3)
})

test('南门两侧预留车道可通行，校名墙仍阻挡直行', () => {
  for (const x of [-20.7, 14.7, -3]) {
    const { cars } = setup()
    const car = cars.cars[0]
    Object.assign(car.body, { x, z: 297, rot: Math.PI })
    cars.enter(car)
    for (let i = 0; i < 86; i++) cars.drive(car, dt, 1, 0, false, [])
    if (x === -3) assert.ok(car.position.z > 294)
    else assert.ok(car.position.z < 285, String(x))
  }
})
