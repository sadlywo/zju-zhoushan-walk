import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Box3, Matrix4, Scene, Vector3 } from 'three'
import { createTraffic, driving } from '../src/traffic.js'
import { createBikes } from '../src/bikes.js'
import { addCampusDetails, cycleShelters } from '../src/campusDetails.js'
import { fieldPoint } from '../src/stadium.js'
import { northPoint } from '../src/northGate.js'
import { moveWithCollisions } from '../src/walker.js'
import { architecture } from '../src/architecture.js'
import { ground } from '../src/grounds.js'
import { gearFor, tune, steeringLimit } from '../src/drivetrain.js'

const data = JSON.parse(readFileSync(new URL('../src/osm.json', import.meta.url)))
const dt = 1 / 30

function setup(shelters = false) {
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
  if (shelters) {
    kit.grouped = noop
    const ctx = new Proxy({}, { get: () => noop })
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
    try {
      addCampusDetails(scene, kit, data, ground)
    } finally {
      delete globalThis.document
    }
  }
  const cars = createTraffic(scene, kit, data, ground)
  const cycles = createBikes(scene, kit, data, ground)
  return { cars, cycles, kit, scene }
}

test('全部汽车和自行车的上车、下车与再次上车位置可达', () => {
  const { cars, cycles, kit } = setup()
  assert.equal(cycles.bikes.length, 5)
  assert.equal(cars.cars.filter((v) => v.body.autonomous).length, 22)
  assert.equal(new Set(cars.cars.map((v) => v.name)).size, cars.cars.length)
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

test('副驾按远端车辆朝向选择安全下车点，避开墙体，不改变本地车队', () => {
  const { cars, kit } = setup()
  const m4 = cars.cars[0]
  const start = m4.position.clone()
  const pose = { ...start, yaw: m4.yaw, ride: m4.type }
  assert.equal(cars.passengerOverlap({ ...pose, z: pose.z - 2.2 }), m4.body)
  assert.equal(cars.passengerOverlap({ ...pose, z: pose.z - 6 }), undefined)
  const right = cars.passengerExit(pose)
  assert(right instanceof Vector3)
  kit.obstacle(right.x, right.z, 0.96, 6)
  const left = cars.passengerExit(pose)
  assert(left instanceof Vector3)
  assert.ok((right.x - start.x) * (left.x - start.x) < 0)
  assert(m4.position.equals(start))
  assert(!m4.body.driven)
})

test('驾驶时避让无碰撞动作的行人，反向操作倒车，墙体和路障不能穿过', () => {
  const { cars, kit } = setup()
  const car = cars.cars[0]
  assert.ok(cars.enter(car))
  const person = { position: new Vector3(-9.2, 0, 310) }
  for (let i = 0; i < 105; i++) cars.drive(car, dt, 1, 0, false, [person])
  assert.equal(car.speed, 0)
  const gap = car.position.z - car.body.d / 2 - person.position.z
  assert.ok(gap >= 0.59 && gap < 0.75)
  const z = car.position.z
  for (let i = 0; i < 24; i++) cars.drive(car, dt, -1, 0, false, [])
  assert.ok(car.position.z > z + 0.5)
  for (let i = 0; i < 24; i++) cars.drive(car, dt, 0, 0, true, [])
  assert.equal(car.speed, 0)
  kit.obstacle(-9.2, 308, 5, 0.035)
  for (let i = 0; i < 60; i++) cars.drive(car, 0.18, 1, 0, false, [])
  const clearance = car.position.z - car.body.d / 2 - 308 - 0.035 / 2
  assert.ok(clearance >= 0.056 && clearance < 0.216)
  assert.equal(car.speed, 0)
})

test('南门首车为蓝色 M4，车辆模型跟随实际转向和位移，驾驶舱隐藏司机', () => {
  const { cars, scene } = setup()
  const car = cars.cars[0]
  assert.equal(car.type, 'm4')
  assert.equal(car.paint, 0x1268d9)
  const coupe = scene.getObjectByName('traffic/M4')
  const driver = coupe.getObjectByName('Driver')
  const wheel = coupe.getObjectByName('Steering')
  assert.ok(!driver.visible)
  assert.ok(cars.enter(car))
  const camera = { position: new Vector3(-8, 3, 322) }
  for (let i = 0; i < 10; i++) {
    cars.drive(car, dt, 1, 1, false)
    cars.update(dt, null, camera)
  }
  assert.ok(coupe.position.equals(car.position))
  assert.equal(coupe.rotation.y, car.body.rot)
  assert.ok(driver.visible && Math.abs(wheel.rotation.z) > 0.1)
  camera.position.copy(car.position).add(new Vector3(0.37, 1.116, -0.245))
  cars.update(dt, null, camera)
  assert.ok(!driver.visible)
})

test('找车列表前六辆为 M4 和五台超跑，可进驾驶舱、转向，远处使用低精度模型', () => {
  const { cars, scene } = setup()
  assert.deepEqual(cars.cars.slice(0, 6).map((c) => c.type), ['m4', 'veloce', 'fulmine', 'brezza', 'ombra', 'lunga'])
  assert.equal(cars.cars.length, 45)
  for (const car of cars.cars.slice(1, 6)) {
    const root = scene.getObjectByName('traffic/' + car.type)
    const wheel = root.getObjectByName('Steering')
    const driver = root.getObjectByName('Driver')
    assert(cars.enter(car))
    const camera = { position: car.position.clone().add(new Vector3(3, 2, 0)) }
    cars.drive(car, 0.1, 1, 1, false)
    cars.update(0.1, null, camera)
    assert(root.position.equals(car.position) && driver.visible)
    assert(Math.abs(wheel.rotation.z) > 0.1 && car.spin > 0)
    camera.position.copy(car.position).y += 1
    cars.update(dt, null, camera)
    assert(!driver.visible)
    camera.position.y += 150
    cars.update(dt, null, camera)
    assert(!root.children[0].visible && root.children[1].visible)
    assert(cars.exit(car))
  }
})

test('各车型分档加速，高速转向保持方向，制动后可倒车', () => {
  const { cars } = setup()
  const track = { ...data, boundary: [[-100,-900],[100,-900],[100,300],[-100,300]], water: [{points: []}] }
  const limits = { bus: 72, suv: 99, sedan: 108, m4: 162, veloce: 198, fulmine: 216, brezza: 204, ombra: 234, lunga: 225 }
  for (const [type, limit] of Object.entries(limits)) {
    const car = cars.cars.find((c) => c.type === type)
    const drive = driving({ colliders: [] }, track, () => 0, [car])
    Object.assign(car.body, { x: 0, z: 0, rot: Math.PI })
    car.speed = car.steer = 0
    assert.equal(gearFor(car), 'P')
    assert(drive.enter(car))
    for (let i = 0; i < 180; i++) drive.drive(car, dt, 1, 0, false)
    assert.equal(Math.round(car.speed * 3.6), limit)
    assert.equal(gearFor(car), 'D' + tune(type).gears)
    assert(steeringLimit(car.speed, car.model.axle) < steeringLimit(0, car.model.axle))
    drive.drive(car, dt, 1, 1, false)
    assert(car.steer < 0 && car.position.x > 0)
    const at = car.position.clone()
    for (let i = 0; i < 72; i++) drive.drive(car, dt, 0, 0, true)
    assert.equal(car.speed, 0)
    assert(car.position.distanceTo(at) < 60)
    drive.drive(car, dt, -1, 0, false)
    assert.equal(gearFor(car), 'R')
    assert(drive.exit(car))
  }
})

test('两台超跑开局立即加速都能穿过南门，接驳车顺利驶出弯道', () => {
  for (const type of ['veloce', 'fulmine']) {
    const { cars } = setup(true)
    const car = cars.cars.find((v) => v.type === type)
    const bus = cars.cars.find((v) => v.body.autonomous)
    const start = bus.position.clone()
    assert(cars.enter(car))
    for (let i = 0; i < 90; i++) {
      cars.drive(car, dt, 1, 0, false)
      cars.update(dt, null, null)
    }
    assert(car.body.z < 270 && car.speed * 3.6 > 110, type)
    assert(bus.position.distanceTo(start) > 4, '校巴未驶离')
  }
})

test('234 km/h 低帧率行驶仍不能穿过薄护栏', () => {
  const { cars } = setup()
  const car = cars.cars.find((c) => c.type === 'ombra')
  const wall = { x: 0, z: 100, w: 12, d: 0.02, h: 1 }
  const drive = driving({ colliders: [wall] }, data, () => 0, [car])
  Object.assign(car.body, { x: 0, z: 103, rot: Math.PI })
  assert(drive.enter(car))
  car.speed = 65
  drive.drive(car, 0.1, 1, 0, false)
  assert.equal(car.speed, 0)
  assert(car.body.z > 100 + car.body.d / 2 && car.body.z < 103)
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

test('低速挪车遇到自行车会停下，封闭两侧及前后时不允许下车', () => {
  const { cars, cycles, kit } = setup()
  const car = cars.cars[0]
  const bike = cycles.bikes[0]
  const gap = (car.body.d + bike.body.d) * 0.5 + 0.15
  Object.assign(bike.body, { x: car.body.x, z: car.body.z - gap })
  cars.enter(car)
  for (let i = 0; i < 120; i++) cars.drive(car, dt, 1, 0, false, [])
  assert.equal(car.speed, 0)
  assert.ok(car.body.z > 316 && !bike.body.fallen)
  for (const s of [-1, 1]) {
    kit.obstacle(car.body.x + s * 2, car.body.z, 0.5, 6)
    kit.obstacle(car.body.x, car.body.z + s * 3.45, 5, 0.5)
  }
  assert.equal(cars.exit(car), null)
  assert.ok(car.body.driven)
  cars.exit(car, true)
  assert.equal(car.body.driven, false)
})

test('汽车撞倒停放单车后可以通过，车身滑行侧翻，玩家可以扶起并继续骑', () => {
  const { cars, cycles, scene } = setup()
  const car = cars.cars[0]
  const bike = cycles.bikes[0]
  const model = scene.getObjectByName('校园自行车')
  Object.assign(bike.body, { x: car.body.x, z: 310 })
  bike.position.set(car.body.x, 0, 310)
  const origin = bike.position.clone()
  assert.ok(cycles.enter(bike) && cycles.exit(bike))
  assert.ok(cars.enter(car))
  for (let i = 0; i < 60 && !bike.body.fallen; i++) cars.drive(car, dt, 1, 0, false)
  assert.ok(bike.body.fallen && car.speed > 3)
  cycles.update(dt)
  assert.ok(!cycles.enter(bike))
  assert.ok(model.position.y > 0 && Math.abs(model.rotation.z) > 0)
  for (let i = 0; i < 36; i++) {
    cars.drive(car, dt, 1, 0, false)
    cycles.update(dt)
  }
  assert.ok(car.position.z < origin.z - 4)
  assert.ok(bike.position.distanceTo(origin) > 2)
  assert.ok(Math.abs(model.rotation.z) > 1.3 && bike.body.h < 0.8)
  assert.ok(Math.abs(new Box3().setFromObject(model, true).min.y - bike.position.y) < 0.005)
  const resting = bike.position.clone()
  cycles.update(10)
  assert.ok(bike.position.equals(resting))
  assert.ok(cars.exit(car))
  assert.ok(cycles.enter(bike))
  assert.equal(model.rotation.z, 0)
  assert.equal(bike.body.h, 1.124)
  assert.ok(!bike.body.fallen)
  for (let i = 0; i < 16; i++) cycles.drive(bike, dt, 1, 0, false)
  assert.ok(bike.position.distanceTo(resting) > 0.2)
})

test('倒车也能撞倒单车，薄墙能截停滑行，实体阻挡时不能隔墙撞车', () => {
  for (const behind of [false, true]) {
    const { cars, cycles, kit } = setup()
    const car = cars.cars[0]
    const bike = cycles.bikes[0]
    Object.assign(bike.body, { x: car.body.x, z: 322 })
    const barrier = behind ? 323.24 : 321
    kit.obstacle(car.body.x, barrier, 14, 0.02)
    assert.ok(cars.enter(car))
    for (let i = 0; i < 32; i++) {
      cars.drive(car, 0.11, -1, 0, false)
      cycles.update(0.11)
    }
    assert.equal(!!bike.body.fallen, behind)
    if (behind) assert.ok(bike.position.z < barrier - 0.75)
    assert.equal(car.speed, 0)
  }
})

test('车棚的单车分别受力，未撞到的实例保持原位，仍有五辆可骑', () => {
  const { cars, cycles, kit } = setup(true)
  assert.equal(cycles.bikes.length, 5)
  assert.ok(cycles.bikes.every((bike) => bike.spawn))
  const car = cars.cars[0]
  const slots = kit.parkedBikeMeshes.flatMap((mesh) =>
    Array.from({ length: mesh.count }, (_, i) => {
      const m = new Matrix4()
      mesh.getMatrixAt(i, m)
      const { x, z } = new Vector3().setFromMatrixPosition(m)
      const body = kit.colliders.find((b) => b.bike && b.x === x && b.z === z)
      return { mesh, i, m, body }
    }),
  )
  assert.ok(slots.length >= 16 && slots.every((slot) => slot.body?.carImpact))
  const [shelterX, shelterZ] = cycleShelters[0]
  Object.assign(car.body, { x: shelterX + 1.55, z: shelterZ + 8, rot: Math.PI })
  assert.ok(cars.enter(car))
  for (let i = 0; i < 96; i++) {
    cars.drive(car, dt, 1, 0, false)
    cycles.update(dt)
  }
  let fallen = 0
  for (const { mesh, i, m, body } of slots) {
    const current = new Matrix4()
    mesh.getMatrixAt(i, current)
    if (body.fallen) {
      fallen++
      assert.ok(current.elements[5] < 0.3)
    } else assert.ok(m.equals(current))
  }
  assert.ok(fallen > 0 && fallen < 5)
})

test('南门接驳车遇到站立访客让行，访客走开后重新前行', () => {
  const { cars, kit } = setup()
  const bus = kit.colliders.find((b) => b.autonomous && b.z > 299 && b.d > 6)
  assert.ok(bus)
  const p = new Vector3(-24, 0, 317)
  for (let i = 0; i < 240; i++) cars.update(dt, p, null, [])
  const stopped = bus.z
  assert.ok(stopped > 308 && stopped < 313, p.z + ' ' + stopped)
  assert.equal(cars.nearest(p)?.body, bus)
  for (let i = 0; i < 30; i++) cars.update(dt, p, null, [])
  assert.equal(bus.z, stopped)
  for (let i = 0; i < 90; i++) cars.update(dt, null, null, [])
  assert.ok(bus.z > stopped + 3)
})

test('地图临停车流，超时后恢复；接管不复制车辆，下车原地停放并可重新驾驶', () => {
  const { cars, kit } = setup()
  const fleet = cars.cars.filter((v) => v.body.autonomous)
  const total = kit.colliders.length
  for (const v of fleet) cars.requestStop(v)
  const points = fleet.map((v) => v.position.clone())
  for (let i = 0; i < 290; i++) cars.update(dt, null, null)
  fleet.forEach((v, i) => {
    assert.ok(v.position.equals(points[i]))
    assert.ok(v.brake && v.body.autonomous)
  })
  for (let i = 0; i < 45; i++) cars.update(dt, null, null)
  fleet.forEach((v, i) => {
    assert.ok(v.position.distanceTo(points[i]) > 0.35)
    const position = v.position.clone(),
      speed = v.speed
    assert.ok(cars.enter(v))
    assert.equal(v.body.autonomous, false)
    assert.equal(v.body.driven, true)
    assert.equal(v.speed, speed)
    cars.update(dt, null, null)
    assert.ok(v.position.equals(position), v.name)
    cars.drive(v, dt, 1, 0, false)
    assert.ok(v.position.distanceTo(position) > 0, v.name)
    const exit = cars.exit(v)
    assert.equal(cars.nearest(exit), v)
    assert.ok(cars.enter(v))
    assert.ok(cars.exit(v))
    assert.equal(v.body.moving, false)
    assert.equal(kit.colliders.filter((b) => b === v.body).length, 1)
    points[i].copy(v.position)
  })
  assert.equal(kit.colliders.length, total)
  for (let i = 0; i < 90; i++) cars.update(dt, null, null)
  fleet.forEach((v, i) => assert.ok(v.position.distanceTo(points[i]) < 0.01))
})

test('后车在被接管的巴士后等待，巴士驶离后通过原车道', () => {
  const { cars } = setup()
  const [bus, following] = cars.cars.filter((v) => v.body.autonomous)
  for (let i = 0; i < 120; i++) cars.update(dt, null, null)
  assert.ok(cars.enter(bus))
  assert.ok(cars.exit(bus))
  const stopped = bus.position.clone()
  for (let i = 0; i < 810; i++) cars.update(dt, null, null)
  assert.equal(following.speed, 0)
  assert.ok(following.position.distanceTo(stopped) > (bus.body.d + following.body.d) / 2)
  assert.ok(cars.enter(bus))
  for (let i = 0; i < 85; i++) {
    cars.drive(bus, dt, 1, 0, false)
    cars.update(dt, null, null)
  }
  assert.ok(cars.exit(bus))
  for (let i = 0; i < 135; i++) cars.update(dt, null, null)
  assert.ok(following.position.z > stopped.z + 2)
})

test('车辆可通行南北门外广场，不能驶入下沉球场或踏上看台边缘', () => {
  const controls = driving({ colliders: [] }, data, () => 0, [])
  const blocked = ([x, z], rot = 0) => controls.blocked({ x, z, rot, w: 2, d: 4.6 }, null, [])
  assert.equal(blocked([0, 326.55]), false)
  assert.equal(blocked(northPoint(5.4, -16)), false)
  assert.equal(blocked(fieldPoint(0, 0)), true)
  const angle = data.sports.find((field) => field.kind === 'soccer').angle
  assert.equal(blocked(fieldPoint(0, 60), angle), true)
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
