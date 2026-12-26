import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, PerspectiveCamera, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { encounters, targetFor, separatePeople, clearPath } from '../src/encounters.js'
import { createGesture, contactAt, durations, kickContact } from '../src/gestures.js'
import { createCyclist } from '../src/cycling.js'
import { moveWithCollisions } from '../src/walker.js'

test('互动对象选择考虑距离、面朝方向、楼层和斜向隔墙', () => {
  const point = (x, z, y = 0) => ({ position: new Vector3(x, y, z) })
  const pos = new Vector3()
  const front = point(0, -2),
    side = point(0.45, -0.71)
  const nearby = [point(0, 1), point(0, -0.8, 3.9), point(0, -6.4), front, side]
  assert.equal(targetFor(pos, 0, nearby, []), side)
  assert.equal(targetFor(pos, 0, nearby, [], 0.6), null)
  const wall = { x: 0, z: -1.3, w: 4, d: 0.12, h: 3.9, rot: 0.21 }
  assert(!clearPath(pos, front.position, [wall]))
  assert(clearPath(pos, side.position, [wall]))
  assert.equal(targetFor(pos, 0, [front], [wall]), null)
  separatePeople(pos, [point(-0.15, 0)], [])
  assert(Math.abs(pos.x - 0.535) < 0.001)
})

test('同一骨架可以连续打招呼、挥拳、飞踢和骑车，下车后恢复原姿势', async () => {
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const mixer = new AnimationMixer(scene)
  mixer.clipAction(animations.find((clip) => clip.name === 'idle')).play()
  mixer.update(0)
  const gesture = createGesture(scene),
    cycle = createCyclist(scene)
  const get = (name) => scene.getObjectByName(name).getWorldPosition(new Vector3())
  const idle = get('hand_R'),
    foot = get('foot_R')
  gesture.apply('wave', 0.79)
  assert(get('hand_R').y > get('head').y)
  gesture.reset()
  gesture.apply('punch', contactAt)
  assert(get('hand_R').z > 0.59)
  gesture.reset()
  assert(get('hand_R').distanceTo(idle) < 1e-5)
  const hips = get('hips')
  gesture.apply('kick', 0.12)
  assert(get('hips').y < hips.y - 0.08)
  gesture.reset()
  gesture.apply('kick', 0.34)
  assert(get('calf_R').y > get('foot_R').y + 0.25)
  gesture.reset()
  for (const time of [kickContact, 0.5]) {
    gesture.apply('kick', time)
    assert(get('hips').y > hips.y + 0.32)
    assert(get('foot_R').y > 1.22 && get('foot_R').z > 0.75)
    assert(get('foot_L').y > 0.58 && get('foot_L').z < 0)
    gesture.reset()
  }
  for (let i = 0; i / 100 < durations.kick; ++i) {
    gesture.apply('kick', i / 100, true)
    scene.updateMatrixWorld(true)
    const body = scene.getObjectByName('casual-walker')
    for (const sole of Object.values(body.userData.soles)) {
      for (const v of sole) assert(body.getVertexPosition(v, new Vector3()).y > -0.006)
    }
    gesture.reset()
  }
  assert(get('hips').distanceTo(hips) < 1e-6)
  assert(get('foot_R').distanceTo(foot) < 1e-6)
  cycle.apply(0, 0)
  assert(get('foot_L').y + 0.25 < get('foot_R').y)
  cycle.reset()
  cycle.apply(Math.PI, 0.31)
  assert(get('foot_R').y + 0.25 < get('foot_L').y)
  cycle.reset()
  assert(get('foot_R').distanceTo(foot) < 1e-5)
  assert(get('hand_R').distanceTo(idle) < 1e-5)
})

function interaction(target, walls = []) {
  const pos = new Vector3()
  const events = [],
    messages = [],
    people = target ? [target] : []
  const banner = { style: {}, classList: { toggle() {} } },
    pin = { style: {} }
  const old = globalThis.document
  globalThis.document = { getElementById: (id) => (id === 'vehiclePin' ? pin : banner) }
  const peds = { people, react: (p, kind) => events.push({ p, kind, pos: pos.clone() }) }
  let social
  try {
    social = encounters(peds, pos, walls, (text) => messages.push(text))
  } finally {
    if (old === undefined) delete globalThis.document
    else globalThis.document = old
  }
  function run(dt) {
    while (social.action) {
      social.tick(dt)
      const a = social.action
      if (a?.kind === 'kick') {
        moveWithCollisions(pos, Math.sin(a.angle) * a.advance, -Math.cos(a.angle) * a.advance, walls)
        separatePeople(pos, people, walls)
      }
      social.resolve()
    }
  }
  return { pos, social, run, events, messages, pin }
}

test('飞踢向目标跃进且只命中一次，空踢位移不随刷新率变化', () => {
  for (const dt of [0.1, 1 / 30, 1 / 60, 1 / 144]) {
    const target = { position: new Vector3(1.2, 0, -1.6) }
    const hit = interaction(target)
    hit.social.begin('wave', 0)
    hit.social.begin('kick', 0)
    hit.social.begin('punch', 0)
    hit.run(dt)
    assert.equal(hit.events.length, 1)
    assert.equal(hit.events[0].kind, 'kick')
    assert.equal(hit.events[0].p, target)
    assert(hit.events[0].pos.distanceTo(target.position) < 1.05)
    assert(Math.abs(hit.pos.x * 4 + hit.pos.z * 3) < 1e-5)
    const miss = interaction()
    miss.social.begin('kick', 0)
    miss.run(dt)
    assert(Math.abs(miss.pos.z + 1.7) < 1e-6)
    assert.equal(miss.events.length, 0)
    assert.equal(miss.messages.length, 1)
  }
})

test('飞踢前方出现障碍物时停止，不命中已起飞或走开的人', () => {
  const target = { name: '同学', position: new Vector3(0, 0, -2) }
  const walls = []
  const blocked = interaction(target, walls)
  blocked.social.begin('kick', 0)
  walls.push({ x: 0, z: -1, rot: 0, h: 2.6, w: 3.3, d: 0.1 })
  blocked.run(0.05)
  assert(blocked.pos.z > -0.61)
  assert.equal(blocked.events.length, 0)
  target.airborne = true
  assert.equal(targetFor(new Vector3(), 0, [target], []), null)
  target.airborne = false
  const dodge = interaction(target)
  dodge.social.begin('kick', 0)
  dodge.social.tick(0.2)
  target.position.set(0.92, 0, -1.9)
  dodge.run(0.02)
  assert.equal(dodge.events.length, 0)
  const wave = interaction(target)
  wave.social.begin('wave', 0)
  wave.run(0.05)
  assert.equal(wave.events[0].kind, 'wave')
  target.position.set(0, 0, -0.9)
  wave.social.begin('punch', 0)
  wave.run(0.05)
  assert.equal(wave.events[1].kind, 'hit')
})

test('行驶中车辆标注可接管，标记随车顶高度调整', () => {
  const { social, pin } = interaction()
  const camera = new PerspectiveCamera(60, 1, 0.1, 100)
  const car = { position: new Vector3(0, 0, -8), body: { autonomous: true, h: 2.83 } }
  social.draw(camera, 0, true, car)
  assert.equal(pin.textContent, '可接管')
  const bus = parseFloat(pin.style.top)
  car.body = { autonomous: false, h: 1.54 }
  social.draw(camera, 0, true, car)
  assert.equal(pin.textContent, '可驾驶')
  assert(bus < parseFloat(pin.style.top))
  car.bike = true
  social.draw(camera, 0, true, car)
  assert.equal(pin.textContent, '单车')
})
