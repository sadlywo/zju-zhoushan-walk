import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Raycaster, Vector3 } from 'three'
import { createZijinVessel, vesselSpec } from '../src/zijinVessel.js'

const { root, update } = createZijinVessel()
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-5, actual + ' ≠ ' + expected)

test('紫金港号按米建模，水线为零，几何外廓符合实船主尺度', () => {
  const bounds = new Box3().setFromObject(root, true)
  near(bounds.min.z, -14.9)
  near(bounds.max.z, 14.9)
  near(bounds.min.x, -2.8)
  near(bounds.max.x, 2.8)
  near(bounds.min.y, -1.1)
  near(bounds.max.z - bounds.min.z, vesselSpec.length)
  near(bounds.max.x - bounds.min.x, vesselSpec.beam)
  near(-bounds.min.y, vesselSpec.draft)
  near(vesselSpec.deck - bounds.min.y, vesselSpec.depth)
  assert.equal(vesselSpec.maxKnots, 15)
})

test('驾驶视点正前方透过玻璃无遮挡，两舷登船口均通至侧廊', () => {
  root.updateMatrixWorld(true)
  const eye = new Vector3(...vesselSpec.bridge)
  for (const direction of [
    [0, 0, -1],
    [0, -0.17, -1],
  ]) {
    const ray = new Raycaster(eye, new Vector3(...direction).normalize())
    const hits = ray.intersectObject(root, true)
    assert.ok(hits.length > 0)
    assert.ok(hits.every((hit) => hit.object.material.transparent))
  }
  for (const s of [-1, 1]) {
    const ray = new Raycaster(new Vector3(3.1 * s, 1.59, 1.25), new Vector3(-s, 0, 0), 0, 0.83)
    assert.equal(ray.intersectObject(root, true).length, 0)
    const floor = new Raycaster(new Vector3(2.426 * s, 1.59, 1.25), new Vector3(0, -1, 0))
    near(floor.intersectObject(root, true)[0].point.y, vesselSpec.deck)
  }
})

test('双桨反转推进，倒车时反向，停车回舵，模型动画不覆盖航行位置', () => {
  const parts = (name) => root.children.filter((o) => o.name === name)
  const screws = parts('螺旋桨')
  assert.equal(screws.length, 2)
  assert.equal(parts('舵').length, 2)
  const transform = root.matrixWorld.clone()
  update(0.2, 5, 0.7)
  assert.ok(screws[0].rotation.z * screws[1].rotation.z < 0)
  assert.ok(parts('舵轮')[0].rotation.z !== 0)
  assert.ok(parts('双机车钟')[0].rotation.x < 0)
  const rpm = parts('转速表')[0].rotation.z
  const radar = parts('雷达')[0].rotation.y
  update(0.2, -5, -0.7)
  near(screws[0].rotation.z, 0)
  near(screws[1].rotation.z, 0)
  assert.ok(parts('舵').every((o) => o.rotation.y < 0))
  assert.ok(parts('双机车钟')[0].rotation.x > 0)
  update(0.2, 0, 0)
  assert.ok(parts('舵').every((o) => o.rotation.y === 0))
  near(parts('舵轮')[0].rotation.z, 0)
  assert.notEqual(parts('转速表')[0].rotation.z, rpm)
  assert.ok(parts('雷达')[0].rotation.y > radar)
  root.updateMatrixWorld(true)
  assert.ok(transform.equals(root.matrixWorld))
})
