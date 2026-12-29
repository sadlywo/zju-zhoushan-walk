import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import campus from '../src/osm.json' with { type: 'json' }
import { BALL, FLOOR, courtFor, timing, launch, stepShot } from '../src/court.js'
import { gripPoint, createShootingPose } from '../src/shooting.js'
import { stops } from '../src/locations.js'
import { gymCourt, gymStart } from '../src/gym.js'

const courts = campus.sports.filter((s) => s.kind === 'basketball').map(courtFor)

function shoot(court, goal, distance, charge = timing(distance).middle) {
  const origin = goal.rim
    .clone()
    .addScaledVector(court.axis, -goal.side * distance)
    .setY(court.floor + 0.005)
  const angle = Math.atan2(goal.side * court.axis.x, -goal.side * court.axis.z)
  const start = gripPoint(new Vector3(), { bounce: 1, raise: 1, extend: 1 }, origin, angle)
  assert.equal(court.target(origin, angle), goal)
  return launch(start, court, goal, charge, origin)
}

test('篮球场锚点在捡球范围内，面向近端篮筐，三个场地的球都放在地面上', () => {
  const [, x, z, yaw] = stops.find(([name]) => name === '篮球场')
  const pos = new Vector3(x, FLOOR, z)
  assert.equal(courts.length, 3)
  const court = courts.find((c) => c.contains(pos))
  assert(court.home.distanceTo(pos) < 2.6)
  assert.equal(court.target(pos, yaw), court.goals[1])
  for (const c of courts) assert.equal(c.home.y, BALL + FLOOR)
})

test('六个篮筐均能从近处和三分线外投中，按出手位置计分，回弹不重复计分', () => {
  for (const c of courts)
    for (const g of c.goals)
      for (const d of [3, 5.51, 8, 12, 18]) {
        const s = shoot(c, g, d)
        stepShot(s, 3)
        assert.equal(s.scored, d < 6 ? 2 : 3)
        assert(s.bounces > 0)
        assert(s.p.y >= BALL + FLOOR)
        stepShot(s, 2)
        assert.equal(s.scored, d < 6 ? 2 : 3)
      }
})

test('二楼捡球点朝向近筐，投篮轨迹低于灯架，球反弹时不穿二楼木地板', () => {
  const e = { x: 197.77, z: -24.66, rot: 0.006913, base: 0.064 }
  const { x, y, z, yaw } = gymStart(e)
  const pos = new Vector3(x, y, z)
  const c = courtFor(gymCourt(e))
  assert(c.home.distanceTo(pos) < 2.6)
  assert.equal(c.target(pos, yaw), c.goals[1])
  assert.equal(c.home.y, c.floor + BALL)
  for (const g of c.goals) {
    assert(Math.abs(g.rim.y - c.floor - 3.05) < 1e-6)
    for (const distance of [5.51, 8, 13]) {
      const s = shoot(c, g, distance)
      for (let i = 0; i < 162; i++) {
        stepShot(s, 1 / 54)
        assert(s.p.y >= c.floor + BALL && s.p.y + BALL < c.floor + 7)
      }
      assert.equal(s.scored, distance > 6.75 ? 3 : 2)
      assert(s.bounces > 0)
    }
  }
})

test('偏离绿区可短投、碰框、碰板，从篮下向上穿过不计分', () => {
  const c = courts[2],
    g = c.goals[1]
  for (const [power, part] of [
    [0, ''],
    [0.24, 'rim'],
    [1, 'board'],
  ]) {
    const s = shoot(c, g, 5.51, power),
      contacts = new Set()
    for (let i = 0; i < 60; i++) {
      stepShot(s, 1 / 30)
      contacts.add(s.lastHit)
    }
    assert(contacts.has(part))
    assert.equal(s.scored, 0)
    if (!power) assert(s.bounces > 0)
  }
  const s = shoot(c, g, 5.51)
  s.p.copy(g.rim).y -= 0.12
  s.v.set(0, 3, 0)
  stepShot(s, 0.1)
  assert(s.p.y > g.rim.y)
  assert.equal(s.scored, 0)
})

test('角色运球、收球、投篮后，双手恢复到原动画姿态', async () => {
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const mixer = new AnimationMixer(scene)
  mixer.clipAction(animations.find((a) => a.name === 'idle')).play()
  mixer.update(0)
  const pose = createShootingPose(scene)
  const bones = scene.getObjectByName('casual-walker').skeleton.bones
  const base = bones.map((b) => b.quaternion.clone())
  const right = scene.getObjectByName('hand_R')
  for (const [bounce, raise, extend] of [
    [0, 0, 0],
    [1, 0, 0],
    [1, 1, 0],
    [1, 1, 1],
  ]) {
    pose.apply({ bounce, raise, extend, weight: 1 })
    const wrist = right.getWorldPosition(new Vector3())
    assert(Number.isFinite(wrist.y) && wrist.y > 0.8 + raise * 0.49 + extend * 0.3)
    pose.reset()
    bones.forEach((b, i) => assert(b.quaternion.equals(base[i])))
  }
})
