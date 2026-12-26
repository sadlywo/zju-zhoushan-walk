import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { targetFor, separatePeople, clearPath } from '../src/encounters.js'
import { createGesture, contactAt } from '../src/gestures.js'
import { createCyclist } from '../src/cycling.js'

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

test('同一骨架可以连续打招呼、挥拳和骑车，下车后恢复原姿势', async () => {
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
  cycle.apply(0, 0)
  assert(get('foot_L').y + 0.25 < get('foot_R').y)
  cycle.reset()
  cycle.apply(Math.PI, 0.31)
  assert(get('foot_R').y + 0.25 < get('foot_L').y)
  cycle.reset()
  assert(get('foot_R').distanceTo(foot) < 1e-5)
  assert(get('hand_R').distanceTo(idle) < 1e-5)
})
