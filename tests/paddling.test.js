import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Group, Line3, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createPaddler, paddleTip } from '../src/paddling.js'
import { createCyclist } from '../src/cycling.js'

test('划桨左右交替入水，桨长保持不变，收桨后双叶离水', () => {
  const a = new Vector3(),
    b = new Vector3()
  for (const steer of [-1, 0, 1]) {
    for (let i = 0; i < 64; i++) {
      const boat = { phase: (i * Math.PI) / 32, effort: 1, steer }
      paddleTip(a, boat, 1)
      paddleTip(b, boat, -1)
      assert(Math.abs(a.distanceTo(b) - 2.32) < 1e-6)
      assert(a.x > 0.45 && b.x < -0.45)
      assert(a.y > 0 || b.y > 0)
      if (i === 16) assert(a.y < -0.2)
      if (i === 48) assert(b.y < -0.2)
      if (i === 8) assert(a.y < 0 && a.z > 0.7)
      if (i === 24) assert(a.y < 0 && a.z < 0.15)
      boat.effort = 0.2
      if (i === 16) assert(paddleTip(a, boat, 1).y < 0)
      if (i === 48) assert(paddleTip(b, boat, -1).y < 0)
      boat.effort = 0
      assert(paddleTip(a, boat, 1).y > 0.48 && paddleTip(b, boat, -1).y > 0.48)
    }
  }
})

test('实装学生骨架保持坐姿，双手紧握桨，切换视角和离艇后恢复装备与关节', async () => {
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  const { scene: model, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const root = new Group(),
    world = new Scene()
  root.add(model)
  world.add(root)
  model.scale.setScalar(0.98)
  root.position.set(227, 0.072, 199)
  root.rotation.y = 0.81
  const mixer = new AnimationMixer(model)
  mixer.clipAction(animations.find((clip) => clip.name === 'idle')).play()
  mixer.update(0)
  const bones = root.getObjectByName('casual-walker').skeleton.bones
  const before = bones.map((b) => b.quaternion.clone())
  const position = (name) => root.getObjectByName(name).getWorldPosition(new Vector3())
  const local = (name) => root.worldToLocal(position(name))
  const hips = position('hips')
  const bag = root.getObjectByName('Daypack')
  bag.visible = true
  const paddle = createPaddler(root, world)
  const shaft = world.getObjectByName('双叶桨'),
    vest = world.getObjectByName('运动浮力背心')
  assert(!root.getObjectByName('双叶桨'))
  for (const steer of [-1, 0, 1])
    for (let i = 0; i < 64; i++) {
      const firstPerson = i % 2 === 0
      const boat = { phase: (i * Math.PI) / 32, effort: 1, steer }
      paddle.apply(boat, firstPerson)
      assert(shaft.visible && !bag.visible)
      assert.equal(vest.visible, !firstPerson)
      assert(Math.abs(local('hips').y - 0.248) < 0.001)
      assert(Math.abs(local('eye_L').y - 0.94) < 0.04)
      const left = shaft.localToWorld(new Vector3(1.16, 0, 0))
      const right = shaft.localToWorld(new Vector3(-1.16, 0, 0))
      const line = new Line3(left, right)
      for (const sign of [-1, 1]) {
        const suffix = sign === 1 ? '_L' : '_R'
        const waterPoint = root.localToWorld(paddleTip(new Vector3(), boat, sign))
        assert(waterPoint.distanceTo(sign === 1 ? left : right) < 1e-6)
        const grip = position('middle_02' + suffix)
        assert(line.closestPointToPoint(grip, true, new Vector3()).distanceTo(grip) < 0.026)
        const foot = local('foot' + suffix)
        assert(foot.z > 0.62 && foot.z < 0.8 && Math.abs(foot.x) < 0.15)
        assert(local('calf' + suffix).y > foot.y + 0.1)
      }
    }
  paddle.reset()
  assert(!shaft.visible && !vest.visible && bag.visible)
  const bike = createCyclist(root)
  bike.apply(1.7, 0.25)
  bike.reset()
  assert(position('hips').distanceTo(hips) < 1e-7)
  bones.forEach((b, i) => assert(b.quaternion.equals(before[i])))
})
