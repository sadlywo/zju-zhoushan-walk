import assert from 'node:assert/strict'
import test from 'node:test'
import { hairFor } from '../src/hair.js'

test('hair fits both head sizes and stays within the mesh budget', () => {
  for (const look of [0, 1, 2]) {
    for (const face of [0, 2]) {
      for (const hat of [false, true]) {
        const { geometry } = hairFor(look, hat, face)
        const { position, uv, color, normal } = geometry.attributes
        for (const attribute of [position, uv, color, normal]) {
          assert.equal(attribute.count, position.count)
          assert.ok(attribute.array.every(Number.isFinite))
        }
        assert.ok(uv.array.every((v) => v >= 0 && v <= 1))
        assert.ok(geometry.index.array.every((i) => i < position.count))
        assert.ok(geometry.index.count / 3 < (hat ? 6000 : 22000))
        geometry.computeBoundingBox()
        const { min, max } = geometry.boundingBox
        assert.ok(min.x < -70 && max.x > 70)
        assert.ok(max.y > 145 && max.y < (hat ? 166 : 195))
        assert.equal(min.z < -144, look === 2 && !hat)
      }
    }
  }
})

test('the crowd shares the hair atlas and meshes by cut, cap and head size', () => {
  const { material } = hairFor(0, false, 0)
  assert.ok(material.map.isDataTexture)
  assert.ok(material.alphaTest > 0 && !material.transparent)
  assert.ok(material.anisotropy > 0)
  const meshes = new Set()
  for (const look of [0, 1, 2]) {
    for (const hat of [false, true]) {
      for (const face of [0, 1, 2, 3]) {
        const hair = hairFor(look, hat, face)
        assert.equal(hair.material, material)
        assert.equal(hair.geometry, hairFor(look, hat, face ^ 1).geometry)
        meshes.add(hair.geometry)
      }
    }
  }
  assert.equal(meshes.size, 12)
})
