import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import data from '../src/osm.json' with { type: 'json' }
import { createBikes } from '../src/bikes.js'
import { createTraffic } from '../src/traffic.js'
import { ground } from '../src/grounds.js'
import { createCyclist } from '../src/cycling.js'
import { chargingSites, scooterRange } from '../src/scooter.js'
import { copyVehicle, moveVehicle } from '../src/crewActorGear.js'

function setup() {
  const scene = new T.Scene()
  const kit = { colliders: [], box() {} }
  createTraffic(scene, kit, data, ground)
  const fleet = createBikes(scene, kit, data, ground)
  const ride = (s, frames, throttle, steer = 0, brake = false) => {
    for (let i = 0; i < frames; i++) {
      fleet.drive(s, 1 / 30, throttle, steer, brake)
      fleet.update(1 / 30)
    }
  }
  return { ...fleet, ride, scene }
}

test('八个站的电瓶车均可上车、驶离、停车和再上车，每辆独立计算用电', () => {
  const fleet = setup()
  assert.equal(fleet.bikes.length, 5)
  assert.equal(fleet.chargers.length, 8)
  assert.equal(fleet.scooters.length, chargingSites.length)
  assert.equal(fleet.scene.children.filter((o) => o.name === '电瓶车充电桩').length, 8)
  for (const [i, s] of fleet.scooters.entries()) {
    assert.equal(s.battery, 100)
    assert.equal(s.charger.name, chargingSites[i].name)
    assert.equal(fleet.nearest(s.spawn), s)
    assert.ok(fleet.enter(s))
    const from = s.position.clone()
    fleet.ride(s, 65, 1)
    const distance = Math.hypot(from.x - s.position.x, from.z - s.position.z)
    assert.ok(distance > 8 && s.speed > 8, s.name)
    assert.ok(Math.abs(100 - s.battery - (100 * distance) / scooterRange) < 1e-6)
    assert.ok(!s.docked && !s.charging)
    fleet.ride(s, 36, 0, 0, true)
    assert.equal(s.speed, 0)
    const remaining = s.battery
    const point = fleet.exit(s)
    assert.ok(point)
    fleet.update(2)
    assert.equal(s.battery, remaining)
    assert.ok(fleet.enter(s))
    assert.ok(fleet.exit(s))
  }
})

test('车轮随真实行程转动，电量耗尽后可低速返回，桩旁停稳后充电，下车不中断', () => {
  const fleet = setup()
  const [s] = fleet.scooters
  const model = fleet.scene.getObjectByName('校园电瓶车')
  assert.ok(fleet.enter(s))
  s.battery = 0.01
  fleet.ride(s, 20, 1, 0.12)
  assert.equal(s.battery, 0)
  assert.ok(s.speed > 0 && s.speed <= 1.45 && !s.charging)
  assert.ok(model.getObjectByName('转向总成').rotation.y < 0)
  assert.equal(model.getObjectByName('前轮').rotation.x, s.spin)
  assert.notEqual(s.spin, 0)
  fleet.ride(s, 20, 0, 0, true)
  assert.ok(s.charging && s.battery > 0)
  const partial = s.battery
  fleet.ride(s, 2, -1)
  assert.ok(!s.charging && s.battery < partial)
  assert.ok(fleet.exit(s))
  fleet.update(1)
  assert.ok(s.charging && s.battery > partial)
  fleet.update(12)
  assert.ok(!s.charging)
  assert.equal(s.battery, 100)
})

test('电瓶车车座和脚踏姿势固定，转把时手臂跟随，联机模型独立转向及着色', async (t) => {
  const oldSelf = globalThis.self,
    oldBitmap = globalThis.createImageBitmap
  t.after(() => {
    globalThis.self = oldSelf
    globalThis.createImageBitmap = oldBitmap
  })
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const mixer = new T.AnimationMixer(scene)
  mixer.clipAction(animations.find((a) => a.name === 'idle')).play()
  mixer.update(0)
  const rig = createCyclist(scene)
  const point = (name) => scene.getObjectByName(name).getWorldPosition(new T.Vector3())
  const standing = point('hips')
  rig.apply(0, 0, true)
  const hand = point('hand_R'),
    foot = point('foot_R')
  assert.ok(foot.y > 0.28 && foot.y < 0.31 && Math.abs(foot.y - point('foot_L').y) < 1e-5)
  assert.ok(point('hips').y < standing.y)
  rig.apply(Math.PI, 0.33, true)
  assert.ok(point('foot_R').distanceTo(foot) < 1e-5)
  assert.ok(point('hand_R').distanceTo(hand) > 0.08)
  rig.reset()
  assert.ok(point('hips').distanceTo(standing) < 1e-5)

  const a = copyVehicle(scene, 'scooter'),
    b = copyVehicle(scene, 'scooter')
  moveVehicle(a, { ride: 'scooter', paint: 0x73a2c4, spin: 1.5, steer: 0.33 })
  assert.equal(a.getObjectByName('转向总成').rotation.y, 0.33)
  assert.equal(a.getObjectByName('前轮').rotation.x, 1.5)
  assert.equal(Math.abs(b.getObjectByName('前轮').rotation.x), 0)
  assert.equal(a.getObjectByName('烤漆').material.color.getHex(), 0x73a2c4)
  assert.notEqual(b.getObjectByName('烤漆').material.color.getHex(), 0x73a2c4)
})
