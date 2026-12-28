import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createJump } from '../src/jump.js'
import { createWalker, moveWithCollisions } from '../src/walker.js'
import { fieldPoint, stadiumHeight } from '../src/stadium.js'
import { B1 } from '../src/garage.js'

test('跳跃高度与刷新率无关，空中和落地缓冲期不能连跳，重生清除腾空状态', () => {
  for (const fps of [10, 30, 60, 144]) {
    const leap = createJump()
    assert(leap.launch(12))
    assert(!leap.launch(12))
    let top = 0
    for (let frame = 1; frame <= fps * 0.8; frame++) {
      const t = frame / fps
      leap.step(1 / fps, 12)
      top = Math.max(top, leap.lift)
      assert(Math.abs(leap.lift - Math.max(0, 5.96 * t - 7.9 * t * t)) < 1e-8)
      assert(!leap.launch(12))
    }
    assert(!leap.airborne && top > 1.11 && top < 1.13)
    leap.step(0.2, 12)
    assert(leap.launch(12))
    leap.step(0.16, 12)
    leap.reset()
    assert(!leap.airborne && leap.lift === 0 && leap.compression === 0)
    assert(leap.launch(0))
  }
})

test('体育场上下台阶沿世界坐标抛物线运动，落地时脚底贴合新高度', () => {
  for (const direction of [-1, 1]) {
    const surface = (t) => stadiumHeight(...fieldPoint(38, 54 + direction * 4 * t))
    const leap = createJump()
    const start = surface(0)
    leap.launch(start)
    let time = 0
    while (leap.airborne && time < 1.5) {
      time += 1 / 60
      const floor = surface(time)
      leap.step(1 / 60, floor)
      assert(Math.abs(floor + leap.lift - Math.max(floor, start + 5.96 * time - 7.9 * time ** 2)) < 1e-8)
    }
    assert(!leap.airborne)
    assert(direction > 0 ? time < 0.7 : time > 0.8)
  }
})

test('室内起跳和由室外跳进门厅都受限高，地下室冲刺跳不会越过薄墙', () => {
  for (const indoorStart of [true, false]) {
    const leap = createJump()
    leap.launch(0, indoorStart)
    let top = 0
    for (let i = 0; i < 60; i++) {
      const indoors = indoorStart || i >= 8
      leap.step(1 / 60, 0, indoors)
      if (indoors) top = Math.max(top, leap.lift)
      if (i === 7 && !indoorStart) assert(leap.lift > 0.63)
    }
    assert(top > 0.61 && top <= 0.63)
    assert(!leap.airborne)
  }
  const pos = new Vector3(140, B1, 219)
  const wall = { x: 140, z: 216, w: 12, d: 0.05, b1: true }
  const leap = createJump()
  leap.launch(pos.y)
  for (let i = 0; i < 10; i++) {
    moveWithCollisions(pos, 0, -1.55, [wall])
    leap.step(0.1, pos.y)
    assert(pos.z > 216.4)
  }
  assert.equal(pos.y, B1)
  assert(!leap.airborne)
})

test('实装学生起跳时提膝摆臂，落地屈膝缓冲后恢复，鞋底不穿地', async (t) => {
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  t.mock.method(GLTFLoader.prototype, 'loadAsync', function () {
    return this.parseAsync(Uint8Array.from(bytes).buffer, '')
  })
  const walker = createWalker(new Scene())
  await walker.ready
  const leap = createJump()
  const body = walker.root.getObjectByName('casual-walker')
  const get = (name) => walker.root.getObjectByName(name).getWorldPosition(new Vector3())
  const point = new Vector3()
  const frame = (speed) => {
    leap.step(1 / 60, 0)
    walker.update(1 / 60, speed, Math.PI, false, null, null, null, null, leap)
    walker.root.updateMatrixWorld(true)
    for (const sole of Object.values(body.userData.soles)) {
      for (const i of sole) assert(body.getVertexPosition(i, point).y > -0.006)
    }
  }
  frame(0)
  const rest = get('hips').y
  for (const speed of [0, 8.2]) {
    leap.launch(0)
    for (let i = 1; i <= 60; i++) {
      frame(speed)
      if (i === 22) {
        assert(get('hips').y > rest + 1.09)
        assert(get('calf_R').z > 0.29 && get('foot_L').z < -0.2)
        assert(get('hand_L').z - get('hand_R').z > 0.5)
      }
      if (i === 52) assert(get('hips').y < rest - 0.07)
    }
    assert.equal(leap.lift, 0)
    if (!speed) assert(Math.abs(get('hips').y - rest) < 0.01)
  }
})
