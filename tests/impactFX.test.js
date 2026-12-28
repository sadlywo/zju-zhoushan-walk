import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { createImpactFX } from '../src/impactFX.js'

function setup() {
  const scene = new Scene()
  const { burst, update } = createImpactFX(scene)
  const hit = (kind, power = 1, landing = false) => burst(kind, -82, 0.4, 36, 1, 0, power, landing)
  const get = (name) => scene.getObjectByName('impact/' + name)
  return { scene, hit, update, get }
}

test('树干受撞溅出木屑，树冠落地时扬起更多树叶和尘土', () => {
  const { scene, hit, get, update } = setup()
  assert.ok(scene.children.every((mesh) => !mesh.visible))
  hit('tree')
  assert.ok(get('chips').count > 0)
  assert.equal(get('sparks').count, 0)
  const leaves = get('leaves').count, dust = get('dust').count
  assert.ok(leaves > 0 && dust > 0)
  const mat = get('leaves').instanceMatrix.array
  const initial = mat.slice(12, 15)
  assert.ok(initial[1] > 1.5)
  update(0.1)
  assert.notDeepEqual(mat.slice(12, 15), initial)
  update(3)
  assert.ok(scene.children.every((mesh) => !mesh.visible && !mesh.count))
  hit('tree', 1, true)
  assert.equal(get('chips').count, 0)
  assert.ok(get('leaves').count > leaves && get('dust').count > dust)
  assert.ok(mat[13] < 1)
})

test('灯柱和电线杆溅出金属碎片，硬质接触只有短暂火花，强度影响数量', () => {
  const { hit, get, update } = setup()
  hit('hard', 0.1)
  const weak = get('sparks').count
  assert.ok(weak > 0)
  assert.equal(get('chips').count, 0)
  update(0.5)
  assert.equal(get('sparks').count, 0)
  hit('hard')
  assert.ok(get('sparks').count > weak)
  for (const kind of ['lamp', 'pole']) {
    update(3)
    hit(kind)
    assert.ok(get('sparks').count > 0 && get('chips').count > 0)
    assert.equal(get('leaves').count + get('dust').count, 0)
    update(0.5)
    assert.equal(get('sparks').count, 0)
  }
})

test('连续撞击复用实例缓冲区，所有粒子有界且可回收', () => {
  const { scene, hit, update } = setup()
  const buffers = scene.children.map((mesh) => mesh.instanceMatrix)
  assert.ok(buffers.length <= 4)
  for (let i = 0; i < 40; i++) {
    hit(i % 2 ? 'tree' : 'pole')
    update(1 / 60)
  }
  assert.equal(scene.children.length, buffers.length)
  scene.children.forEach((mesh, index) => {
    assert.strictEqual(mesh.instanceMatrix, buffers[index])
    assert.ok(mesh.count > 0 && mesh.count <= buffers[index].count)
    assert.ok(buffers[index].array.every(Number.isFinite))
  })
  update(3)
  assert.ok(scene.children.every((mesh) => !mesh.visible && !mesh.count))
})
