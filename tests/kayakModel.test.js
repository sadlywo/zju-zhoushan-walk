import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Vector3 } from 'three'
import { createKayakModel } from '../src/kayakModel.js'
import { paddleTip } from '../src/paddling.js'

function setup() {
  const scene = new Scene()
  const { root, update } = createKayakModel(scene)
  const wake = scene.children.find((child) => child !== root)
  const boat = {
    position: new Vector3(228, 0.072, 206),
    yaw: 0,
    phase: 0,
    steer: 0,
    speed: 0,
    effort: 0,
  }
  let t = 0
  function step(dt = 1 / 60) {
    t += dt
    update(boat, dt, t)
  }
  return { root, boat, wake, step }
}

test('艇体单批次渲染，长宽与操控模型一致，局部船首随航向旋转', () => {
  const { root, boat, wake, step } = setup()
  assert.equal(root.children.length, 1)
  const hull = root.children[0].geometry
  hull.computeBoundingBox()
  const { min, max } = hull.boundingBox
  assert(Math.abs(min.z + 2.13) < 0.001 && Math.abs(max.z - 2.23) < 0.001)
  assert(Math.abs(max.x - min.x - 0.78) < 0.001)
  for (const attr of Object.values(hull.attributes)) assert(attr.array.every(Number.isFinite))
  for (const yaw of [0, Math.PI / 2, Math.PI, -0.68]) {
    boat.yaw = yaw
    step()
    const bow = root.localToWorld(new Vector3(0, 0, 1)).sub(boat.position)
    assert(bow.distanceTo(new Vector3(Math.sin(yaw), 0, -Math.cos(yaw))) < 1e-6)
    assert(!wake.visible)
  }
})

test('双叶桨交替入水时在对应桨尖产生水花，恢复平举后涟漪散去', () => {
  const { root, boat, wake, step } = setup()
  boat.yaw = 0.69
  for (const side of [1, -1]) {
    boat.phase = (side * Math.PI) / 2
    boat.effort = 1
    const tip = paddleTip(new Vector3(), boat, side)
    assert(tip.y < 0)
    step()
    assert(wake.visible)
    const expected = root.localToWorld(tip)
    const vertices = wake.geometry.attributes.position
    const ring = new Vector3().fromBufferAttribute(vertices, 1)
    assert(Math.hypot(ring.x - expected.x, ring.z - expected.z) < 0.08)
    boat.effort = 0
    for (let i = 0; i < 90; i++) step()
    assert(!wake.visible)
  }
})

test('滑行尾迹在水面延展并自然消退，艇回到码头时清空旧轨迹', () => {
  const { boat, wake, step } = setup()
  function glide() {
    boat.speed = 3
    for (let i = 0; i < 120; i++) {
      boat.position.z -= boat.speed / 60
      step()
    }
    assert(wake.visible)
    const { index, drawRange, attributes } = wake.geometry
    assert(drawRange.count > 0 && drawRange.count <= index.count)
    let tail = 0
    for (let i = 0; i < drawRange.count; i++) {
      const vertex = index.getX(i)
      assert(vertex < attributes.position.count)
      tail = Math.max(tail, attributes.position.getZ(vertex) - boat.position.z)
    }
    assert(tail > 3)
  }
  glide()
  boat.speed = 0
  for (let i = 0; i < 120; i++) step()
  assert(!wake.visible)
  glide()
  boat.speed = 0
  boat.position.set(234.6, 0.072, 225.47)
  step()
  assert(!wake.visible)
})
