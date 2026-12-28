import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { createLighthouse, towerSite } from '../src/lighthouse.js'
import { trailPath } from '../src/towerTrail.js'

test('启真塔 GLB 自带贴图、可独立点亮的透镜和两层观景护栏', async () => {
  const bytes = await readFile(new URL('../public/models/qizhen.glb', import.meta.url))
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(4), 2)
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  assert.ok(gltf.images.length)
  assert.ok(gltf.images.every((image) => Number.isInteger(image.bufferView)))
  assert.ok(gltf.buffers.every((buffer) => !buffer.uri))
  const names = gltf.materials.map((material) => material.name)
  for (const name of ['Masonry', 'Fresnel', 'Windows', 'Lantern glass']) assert.ok(names.includes(name))
  const getBounds = (name) => {
    const meshes = gltf.meshes.filter((mesh) => mesh.name.startsWith(name))
    return meshes.flatMap((mesh) => mesh.primitives.map((p) => gltf.accessors[p.attributes.POSITION]))
  }
  const gallery = getBounds('04 Corbels and gallery')
  assert.ok(gallery.some(({ max }) => Math.abs(max[1] - 24.64) < .001 && max[0] >= 4))
  assert.ok(gallery.some(({ max }) => max[0] > 3 && max[1] > 28.5))
  assert.ok(getBounds('05 Lantern room').some(({ min, max }) => min[1] < 29.2 && max[1] > 29.2))
  assert.ok(getBounds('06 Copper cupola').some(({ max }) => max[1] > 33))
  const [x,z] = trailPath.at(-1)
  assert.ok(Math.hypot(towerSite.x - x, towerSite.z + 4 - z) < .001)
})

test('启真塔只在夜间亮灯，白天保留点灯状态，重玩可熄灯再恢复', (t) => {
  const previous = globalThis.document
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  const scene = new T.Scene(), model = new T.Group(), camera = new T.PerspectiveCamera(60, 1)
  const lens = new T.MeshStandardMaterial({ name: 'Fresnel' })
  model.add(new T.Mesh(new T.BoxGeometry(), lens))
  const tower = createLighthouse(scene, model, () => 30)
  const beam = scene.getObjectByProperty('type', 'Sprite').parent.children.find((item) => item.isMesh)
  tower.setNight(true)
  assert.equal(beam.parent.visible, false)
  assert.equal(tower.setBeacon(true), false)
  assert.ok(lens.emissive.r > 1 && beam.parent.visible)
  tower.view(camera, .5)
  tower.update(.1, camera)
  const angle = beam.rotation.y
  tower.update(.1, camera)
  assert.ok(beam.rotation.y > angle)
  tower.setNight(false)
  assert.equal(beam.parent.visible, false)
  assert.equal(lens.emissive.r, 0)
  assert.equal(tower.lit, true)
  tower.setNight(true)
  assert.equal(beam.parent.visible, true)
  const before = tower.setBeacon(false)
  assert.equal(beam.parent.visible, false)
  tower.setBeacon(before)
  assert.equal(beam.parent.visible, true)
})
