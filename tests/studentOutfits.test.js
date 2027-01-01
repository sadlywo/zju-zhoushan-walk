import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TextureLoader, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { loadPortraits } from '../src/faces.js'
import { dress } from '../src/appearance.js'

const read = (path) => Uint8Array.from(readFileSync(new URL('../public/' + path, import.meta.url))).buffer
const styles = ['cardigan', 'varsity', 'sailor']

test('三套校园女装适配所有体型，保留手掌和鞋底，复用行人时还原原有网格、权重和刺绣', async (t) => {
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const { scene } = await new GLTFLoader().parseAsync(read('character/student.glb'), '')
  const ctx = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  globalThis.Path2D = class {}
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async function (path) {
    return this.parseAsync(read(path), '')
  })
  t.mock.method(TextureLoader.prototype, 'loadAsync', async () => new Texture())
  await loadPortraits()

  const root = clone(scene)
  const model = root.getObjectByName('casual-walker')
  const v = new Vector3(),
    u = new Vector3(),
    w = new Vector3(),
    before = new Vector3()
  const materials = new Set(),
    fits = new Set()
  for (const build of [0, 1, 2]) {
    const plain = () => dress(root, 0, { npc: true, build, face: 0 })
    plain()
    const original = { ...model.geometry.attributes }
    const ordinary = model.material,
      index = model.geometry.index
    const handsAndFeet = Object.values(model.userData.soles).flat()
    for (let i = 0; i < original.position.count; i++) {
      // Cuffs also use the wrist bones. Region 3 isolates the actual hands.
      if (original.region.getX(i) === 3) handsAndFeet.push(i)
    }
    for (const outfit of styles) {
      const wear = () => dress(root, 2, { npc: true, build, face: 2, outfit })
      wear()
      const { position, skinWeight, skinIndex } = model.geometry.attributes
      const triangles = model.geometry.index
      fits.add(position)
      materials.add(model.material)
      assert.equal(model.getObjectByName('Varsity').visible, false)
      assert.equal(skinIndex, original.skinIndex)
      assert.equal(position.count, original.position.count)
      assert.equal(triangles.count < index.count, outfit !== 'sailor')
      for (const i of handsAndFeet)
        assert(v.fromBufferAttribute(position, i).equals(u.fromBufferAttribute(original.position, i)))
      for (let i = 0; i < skinWeight.count; i++) {
        let total = 0
        for (let j = 0; j < 4; j++) total += skinWeight.getComponent(i, j)
        assert(Math.abs(total - 1) < 1e-5)
      }
      const area = (p, k) => {
        v.fromBufferAttribute(p, triangles.getX(k))
        u.fromBufferAttribute(p, triangles.getX(k + 1)).sub(v)
        w.fromBufferAttribute(p, triangles.getX(k + 2)).sub(v)
        return u.cross(w)
      }
      for (let i = 0; i < triangles.count; i += 3) {
        before.copy(area(original.position, i))
        if (before.lengthSq()) assert(before.dot(area(position, i)) > 0)
      }
      plain()
      assert.equal(model.material, ordinary)
      assert.equal(model.getObjectByName('Varsity').visible, true)
      assert.equal(model.geometry.index, index)
      for (const key of ['skinWeight', 'skinIndex', 'position', 'normal'])
        assert.equal(model.geometry.attributes[key], original[key])
      wear()
      assert.equal(model.geometry.attributes.position, position)
    }
  }
  assert.equal(fits.size, 9)
  assert.equal(materials.size, 3)
})
