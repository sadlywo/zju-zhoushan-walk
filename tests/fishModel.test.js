import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Vector3 } from 'three'
import { createFishModel } from '../src/fishModel.js'
import { fishSpecies } from '../src/fishSpecies.js'

test('24 种鱼分别建模，朝向与体长单位一致，每种均可独立释放资源', () => {
  assert.equal(fishSpecies.length, 24)
  assert.equal(new Set(fishSpecies.map(({ id }) => id)).size, fishSpecies.length)
  const shapes = new Set()
  for (const species of fishSpecies) {
    const fish = createFishModel(species)
    const box = new Box3().setFromObject(fish, true)
    assert(Math.abs(box.min.x + .5) < .001 && Math.abs(box.max.x - .5) < .01, species.name)
    assert(box.min.z < 0 && box.max.z > 0)
    const [body, fins, head] = fish.children
    assert(body.getVertexPosition(0, new Vector3()).distanceTo(new Vector3(.5, fish.userData.mouthY, 0)) < 1e-6)
    body.geometry.computeBoundingBox()
    fins.geometry.computeBoundingBox()
    shapes.add([...body.geometry.boundingBox.getSize(new Vector3()).toArray(),
      ...fins.geometry.boundingBox.getSize(new Vector3()).toArray()].join(','))
    head.geometry.computeBoundingBox()
    assert(head.geometry.boundingBox.max.x > .47)
    let released = 0
    for (const part of fish.children) {
      const { geometry, material } = part
      assert(geometry.index.count > 500)
      assert(geometry.attributes.normal.array.every(Number.isFinite), species.name)
      assert(geometry.attributes.position.array.every(Number.isFinite), species.name)
      geometry.addEventListener('dispose', () => released++)
      material.addEventListener('dispose', () => released++)
    }
    fish.userData.dispose()
    assert.equal(released, fish.children.length * 2)
  }
  assert.equal(shapes.size, fishSpecies.length)
})

test('摆尾形态在鱼身和鳍上连续，鱼嘴挂点保持稳定，停止后恢复中立姿势', () => {
  const fish = createFishModel(fishSpecies.find((s) => s.id === 'carp'))
  const [body, fins] = fish.children
  const head = body.getVertexPosition(0, new Vector3())
  const tail = fins.getVertexPosition(10, new Vector3())
  fish.userData.swim(0, .85)
  assert.deepEqual(body.getVertexPosition(0, new Vector3()), head)
  assert(Math.abs(fins.getVertexPosition(10, new Vector3()).z - tail.z) > .05)
  fish.userData.swim(0, 0)
  assert.deepEqual(fins.getVertexPosition(10, new Vector3()), tail)
  fish.userData.dispose()
})
