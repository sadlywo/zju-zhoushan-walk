import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { createWater } from '../src/grounds.js'
import { makeKit } from '../src/kit.js'
import { createNight } from '../src/night.js'

test('晴昼不创建夜间资源，首次入夜后复用天空、窗光和灯位，回切恢复水面和反射', (t) => {
  const previous = globalThis.document
  const brush = new Proxy({}, { get: () => () => brush })
  let canvases = 0
  globalThis.document = { createElement() { canvases++; return { getContext: () => brush } } }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  const scene = new T.Scene(), camera = new T.PerspectiveCamera()
  const sky = new T.Texture()
  sky.mapping = T.EquirectangularReflectionMapping
  const kit = makeKit(scene, sky, { brick: {}, stone: {}, tiles: new T.Texture() })
  const sun = new T.DirectionalLight()
  const night = createNight(scene, kit, sun, new T.HemisphereLight())
  const initial = canvases
  night.set(false)
  night.update(camera)
  assert.equal(canvases, initial)

  const post = { x: 2, z: 4, rot: Math.PI / 2, roadside: { kind: 'lamp' } }
  kit.colliders.push(post, { roadside: { kind: 'tree' } })
  kit.trailLights = [{ x: 45, y: 3, z: 151 }]
  createWater(scene, kit, [[0, 0], [0, 2], [2, 2], [2, 0]])
  const car = new T.Mesh(new T.BoxGeometry(), new T.MeshPhongMaterial({ envMap: sky }))
  scene.add(car)
  scene.fog = new T.FogExp2()
  night.set(true)
  night.update(camera)
  const stars = scene.background
  const lamps = scene.getObjectByName('night/lamps')
  const shader = { ...T.ShaderLib.phong, uniforms: {} }
  kit.glass.onBeforeCompile(shader)
  assert.match(shader.vertexShader, /vMapUv/)
  assert.equal(shader.uniforms.isNight.value, 1)
  assert.equal(kit.waterNight.value, 1)
  assert.equal(kit.glass.envMap, stars)
  assert.equal(car.material.envMap, stars)
  assert.equal(lamps.children.length, 2)
  for (const mesh of lamps.children) assert.equal(mesh.count, 2)

  const nightCanvases = canvases
  night.set(false)
  assert.equal(lamps.visible, false)
  assert.equal(shader.uniforms.isNight.value, 0)
  assert.equal(kit.waterNight.value, 0)
  assert.equal(car.material.envMap, sky)
  post.toppled = true
  night.set(true)
  night.update(camera)
  assert.equal(scene.background, stars)
  assert.equal(canvases, nightCanvases)
  assert.equal(shader.uniforms.isNight.value, 1)
  assert.equal(lamps.visible, true)
  for (const mesh of lamps.children) {
    const matrix = new T.Matrix4()
    mesh.getMatrixAt(0, matrix)
    assert.equal(matrix.getMaxScaleOnAxis(), 0)
    mesh.getMatrixAt(1, matrix)
    assert(matrix.getMaxScaleOnAxis() > 0)
  }
})
