import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { architecture } from '../src/architecture.js'
import { createCampusFinish } from '../src/campusFinish.js'
import { streetMaterials } from '../src/streetSurface.js'
import { updateNature } from '../src/nature.js'
import { makeKit } from '../src/kit.js'
import { ground } from '../src/grounds.js'
import campus from '../src/osm.json' with { type: 'json' }

function fixture() {
  const scene = new T.Scene()
  const kit = makeKit(scene, null, {
    brick: new T.MeshLambertMaterial(),
    stone: new T.MeshLambertMaterial(),
    glass: new T.MeshPhongMaterial(),
    tiles: new T.Texture(),
  })
  kit.poster = kit.sign = () => {}
  architecture(kit, campus, ground)
  return { scene, kit }
}

function positions(mesh) {
  const p = new T.Matrix4()
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, p)
    return new T.Vector3().setFromMatrixPosition(p)
  })
}

test('近景装配使用真实门窗网格，保留图书馆通路和碰撞数据', () => {
  const { scene, kit } = fixture()
  const before = kit.colliders.slice()
  const street = createCampusFinish(scene, kit, campus, () => 0.017)
  street.update(new T.Vector3(0, 0, 0), false, false, 1600)
  const batches = scene.getObjectByName('舟山 / 街道与立面').children
  for (const mesh of batches) {
    assert.ok(mesh.isInstancedMesh && mesh.count > 0, mesh.name)
    mesh.geometry.computeBoundingSphere()
    assert(Number.isFinite(mesh.geometry.boundingSphere.radius))
    for (const p of positions(mesh)) {
      assert(Number.isFinite(p.x + p.y + p.z), mesh.name)
      if (mesh.name === 'street/frame') {
        assert(!(p.x > 15 && p.x < 35 && p.z > 0.1 && p.z < 8.91), '新东门洞应保持通畅')
      }
    }
  }
  for (const key of ['frame', 'sconce', 'rainPipe', 'fire', 'ac'])
    assert(scene.getObjectByName('street/' + key).count > 0)
  assert.deepEqual(kit.colliders, before)
  const guide = scene.getObjectByName('street/guide')
  const all = guide.count
  assert(all > 1000)
  street.update(new T.Vector3(60, 1.7, 4.5))
  assert(guide.count > 0 && guide.count < all)
  assert.equal(scene.getObjectByName('street/light').material.emissiveIntensity, 0)
  street.update(new T.Vector3(60, 1.7, 4.5), true)
  assert(scene.getObjectByName('street/light').material.emissiveIntensity > 1)
  street.update(new T.Vector3(0, 1000, 0))
  assert(batches.every((b) => !b.visible && b.count === 0))
})

test('盲道随道路错位并在路面交叉处截断，转头和调画质都重算可见批次', () => {
  const scene = new T.Scene(),
    kit = { colliders: [] }
  const roads = [
    {
      role: 'main',
      width: 8,
      points: [
        [100, -40],
        [100, 40],
      ],
    },
  ]
  const surface = (x, z) => (Math.abs(x - 100) < 4.8 || Math.abs(z) < 5 ? 0.034 : 0.017)
  const streets = createCampusFinish(scene, kit, { roads }, surface)
  const camera = new T.PerspectiveCamera(50, 1, 0.19, 100)
  camera.position.set(100, 1.72, 0)
  camera.lookAt(100, 1, -40)
  streets.update(camera)
  const guide = scene.getObjectByName('street/guide')
  const stops = scene.getObjectByName('street/attention')
  const first = positions(guide)
  assert(first.length > 30)
  assert(first.every((p) => p.z < -5 && Math.abs(p.x - 100) > 4.8))
  assert(positions(stops).some((p) => p.z < -5 && p.z > -6))
  const version = guide.instanceMatrix.version
  streets.update(camera)
  assert.equal(guide.instanceMatrix.version, version)
  camera.lookAt(100, 1, 40)
  streets.update(camera)
  assert(positions(guide).every((p) => p.z > 5))
  streets.update(camera, false, false, 34)
  assert(guide.count > 0 && guide.count < first.length)
  assert(positions(scene.getObjectByName('street/access')).every((p) => Math.abs(p.x - 100) < 4.8))
})

test('人行道、石砖与沥青共用湿润度，反射跟随昼夜天空，不重复生成纹理', (t) => {
  const saved = globalThis.document
  t.after(() => {
    if (saved === undefined) delete globalThis.document
    else globalThis.document = saved
  })
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  const mats = Array.from({ length: 3 }, () => new T.MeshLambertMaterial())
  const wet = streetMaterials(...mats)
  const uniforms = mats.map((m) => {
    const shader = { ...T.ShaderLib.lambert, uniforms: {} }
    m.onBeforeCompile(shader)
    assert(shader.fragmentShader.includes('reflect(eye,ripple)'))
    assert(shader.vertexShader.includes('streetPosition ='))
    return shader.uniforms
  })
  assert(uniforms[0].paverSize.value.x > uniforms[1].paverSize.value.x)
  assert.equal(uniforms[2].paverSize.value.x, 0)
  const scene = new T.Scene()
  scene.background = new T.Texture()
  updateNature(scene, 12, { rain: 0.72 })
  wet(scene, 1.4)
  for (const u of uniforms) {
    assert.equal(u.streetWet.value, 1)
    assert.deepEqual(u.showersAndTime.value.toArray(), [0.72, 12])
    assert.equal(u.rainSky.value, scene.background)
    assert.equal(u.wearMap.value, uniforms[0].wearMap.value)
  }
  scene.background = new T.Texture()
  wet(scene, -0.1)
  assert.equal(uniforms[0].streetWet.value, 0)
  assert.equal(uniforms[0].rainSky.value, scene.background)
})
