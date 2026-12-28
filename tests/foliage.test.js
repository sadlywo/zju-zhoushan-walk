import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, PerspectiveCamera, Scene, ShaderLib } from 'three'
import { createLandscape } from '../src/landscape.js'

function landscape(t) {
  const context = new Proxy({}, { get: () => () => context })
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const scene = new Scene()
  const flora = createLandscape(scene)
  const camera = new PerspectiveCamera()
  const get = (part) => scene.getObjectByName('landscape/' + part)
  return { flora, camera, scene, get }
}

test('移动相机只切换附近的细枝和叶尖，树干树冠保留原始位置，草丛避开铺装', (t) => {
  const { flora, camera, scene, get } = landscape(t)
  flora.tree(1, 0, 7)
  flora.tree(512, 0, 9)
  flora.shrub(2, -1)
  const height = (x) => x > 0 ? -0.008 : 0.021
  flora.finish(height)
  const count = scene.children.length
  flora.finish(height)
  assert.equal(scene.children.length, count)
  const crown = get('camphor/leaves'), tips = get('camphor/tips'), stem = get('camphor/stem')
  assert.equal(crown.material, tips.material)
  assert.equal(crown.count, 2)
  assert.deepEqual(stem.instanceMatrix.array, crown.instanceMatrix.array)
  const original = stem.instanceMatrix.array.slice()
  const matrix = new Matrix4()
  for (const x of [0, 510, 0]) {
    camera.position.set(x, 1.6, 0)
    flora.update(0.1, camera)
    assert.equal(tips.count, 1)
    assert.equal(get('camphor/branches').count, 1)
    tips.getMatrixAt(0, matrix)
    assert.equal(matrix.elements[12], x ? 512 : 1)
    const grass = get('meadow')
    assert.ok(grass.count > 0)
    for (let i = 0; i < grass.count; i++) {
      grass.getMatrixAt(i, matrix)
      assert.ok(matrix.elements[12] > 0)
    }
  }
  camera.position.y = 500
  flora.update(2, camera)
  assert.equal(tips.visible, false)
  assert.equal(get('meadow').count, 0)
  assert.equal(crown.count, 2)
  assert.deepEqual(stem.instanceMatrix.array, original)
})

test('不同种类的树和灌木共用材质，风动时钟随场景时间更新', (t) => {
  const { flora, camera, get } = landscape(t)
  for (const kind of ['camphor', 'willow', 'autumn', 'pine', 'palm']) flora.tree(0, 0, 8, kind)
  flora.shrub(3, 0)
  flora.finish()
  const leaf = get('camphor/leaves').material
  assert.equal(leaf, get('shrub/leaves').material)
  assert.equal(leaf, get('autumn/leaves').material)
  assert.notEqual(leaf, get('willow/fringe').material)
  const shader = { ...ShaderLib.lambert, uniforms: {} }
  leaf.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /vec3 through/)
  assert.match(shader.vertexShader, /uniform float foliageTime/)
  for (const t of [0, 1.3, 1.4]) {
    flora.update(t, camera)
    assert.equal(shader.uniforms.foliageTime.value, t)
  }
})
