import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Scene } from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { buildGarage, garageBays, B1, grade, below } from '../src/garage.js'
import { ground } from '../src/grounds.js'
import { createTraffic } from '../src/traffic.js'
import { moveWithCollisions } from '../src/walker.js'

function setup() {
  const empty = () => {}
  const kit = { colliders: [], box: empty, grouped: empty, sign: empty }
  buildGarage(kit)
  const fleet = createTraffic(new Scene(), kit, campus, ground)
  const parked = fleet.cars.filter((v) => below(v.position.x, v.position.z, v.position.y))
  return { kit, fleet, parked }
}

test('地下车位与地面分层，停车后可从同一楼层重新上车', () => {
  const { kit, fleet, parked } = setup()
  assert.equal(parked.length, garageBays.length)
  for (const car of parked) {
    const p = car.position.clone()
    const above = p.clone().setY(0)
    assert.equal(fleet.nearest(above), null)
    assert.equal(moveWithCollisions(above, 0, 0, kit.colliders).distanceTo(p.clone().setY(0)), 0)
    assert(fleet.enter(car))
    const exit = fleet.exit(car)
    assert(exit && Math.abs(exit.y - B1) < 0.015)
    assert.equal(fleet.nearest(exit), car)
  }
})

test('地下车辆能沿坡道驶出并倒车入库，车辆底盘和行走高度随坡面连续变化', () => {
  const { fleet, parked } = setup()
  const car = parked.find((c) => c.position.x === 157)
  assert(fleet.enter(car))
  const step = (input) => {
    const oldY = car.position.y
    fleet.drive(car, 1 / 30, input, 0, false, [])
    assert(Math.abs(car.position.y - oldY) < 0.1)
  }
  for (let i = 0; i < 400 && car.position.z < 276; i++) step(1)
  assert(car.position.z >= 276)
  assert(Math.abs(car.position.y) < 0.1)
  for (let i = 0; i < 600 && car.position.z > 225; i++) step(-1)
  assert(car.position.z <= 225)
  assert.equal(car.position.y, B1)
  assert(grade(157, 258) > 0.15)
  assert.equal(grade(157, 223), 0)
})

test('行人可步行上下坡道，地面不能从侧面踏入坡道或穿过车库护栏', () => {
  const { kit } = setup()
  const p = new Vector3(161, 0, 276)
  const walk = (dx, dz) => {
    moveWithCollisions(p, dx, dz, kit.colliders)
    p.y = ground(p.x, p.z, p.y)
  }
  for (let i = 0; i < 100; i++) walk(0, -0.5)
  assert.equal(p.y, B1)
  for (let i = 0; i < 100; i++) walk(0, 0.5)
  assert.equal(p.y, 0)
  p.set(160, 0, 241)
  walk(0, 5)
  assert(p.z < 243)
  p.set(152, 0, 250)
  walk(5, 0)
  assert(p.x < 154.5)
})
