import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { copyVehicle, moveVehicle } from '../src/crewActorGear.js'
import { crewSnapshot } from '../src/crewActors.js'
import { createM4 } from '../src/m4.js'

const sample = {
  mode: 'ride',
  ride: 'm4',
  spin: 1.25,
  steer: -0.13,
  speed: 0,
  yaw: 0,
  x: 16,
  y: 0,
  z: 12,
  aboard: false,
}
test('Peer colour and body kit indices are limited to the installed M4 catalogue', () => {
  const snap = crewSnapshot({ ...sample, upgrades: [3, 9, -1, null, 1], brake: '0', signal: 27 })
  assert.deepEqual(snap.upgrades, [3, 0, 0, 0, 1])
  assert.equal(snap.brake, false)
  assert.equal(snap.signal, 0)
  assert.equal(crewSnapshot({ ...sample, ride: 'sedan', upgrades: [2] }).upgrades, undefined)
})
function hasPaint(model, hex) {
  const col = new T.Color(hex),
    tmp = new T.Color()
  let found = 0
  model.traverse((m) => {
    const a = m.geometry?.attributes.color
    if (a) {
      for (let i = 0; i < a.count; i++) {
        tmp.fromBufferAttribute(a, i)
        if (Math.abs(tmp.r - col.r) + Math.abs(tmp.g - col.g) + Math.abs(tmp.b - col.b) < 1e-6) found++
      }
    }
  })
  return found
}
test('A red local M4, green guest M4 and factory blue guest retain independent colour buffers and wing, including restore', () => {
  const scene = new T.Scene()
  const car = { paint: 0x1268d9 }
  createM4(scene, {}, car)
  const garage = car.workshop
  const base = garage.root
  const body = hasPaint(base, 0x1268d9)
  assert.ok(body > 1000)
  garage.set([1, 1, 1, 2, 1])
  assert.equal(car.paint, 0xce3026)
  assert.deepEqual(car.upgrades, [1, 1, 1, 2, 1])
  const a = copyVehicle(scene, 'm4')
  const b = copyVehicle(scene, 'm4')
  const wing = (o) => o.getObjectByName('M4 / Track wing').visible
  const update = (o, upgrades) => moveVehicle(o, { ...sample, upgrades })
  update(a, [3, 2, 0, 1, 0])
  update(b, [])
  assert.equal(wing(base), true)
  assert.equal(wing(a), false)
  assert.equal(wing(b), false)
  assert.equal(hasPaint(a, 0x075448), body)
  assert.equal(hasPaint(b, 0x1268d9), body)
  assert.equal(hasPaint(base, 0xce3026), body)
  assert.ok(hasPaint(a, 0x6f757e) > 0)
  assert.ok(hasPaint(a, 0xb62228) > 0)
  garage.set([])
  update(a, [2, 0, 1, 0, 0])
  assert.equal(wing(base), false)
  assert.equal(wing(a), true)
  assert.equal(hasPaint(base, 0x1268d9), body)
  assert.equal(hasPaint(a, 0xdadfd9), body)
  assert.equal(hasPaint(b, 0x1268d9), body)
  update(a, [])
  assert.equal(hasPaint(a, 0x1268d9), body)
  assert.equal(hasPaint(a, 0x6f757e), 0)
})
