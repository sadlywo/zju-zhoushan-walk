import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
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
  const get = (name) => scene.getObjectByName('landscape/' + name)
  return { flora: createLandscape(scene), camera: new PerspectiveCamera(), get }
}

function at(mesh, index = 0) {
  const matrix = new Matrix4()
  mesh.getMatrixAt(index, matrix)
  return matrix
}

function near(actual, x, y, z) {
  assert.ok(actual.distanceTo(new Vector3(x, y, z)) < 1e-5)
}

test('柳树倒伏时树干、细枝与叶片同步，视角切换后保留姿态且不会误改其他树', (t) => {
  const { flora, camera, get } = landscape(t)
  const far = flora.tree(300, 0, 6, 'willow')
  const tree = flora.tree(3, 4, 8, 'willow')
  flora.finish()
  flora.update(0, camera)
  const stem = get('willow/stem'), tips = get('willow/tips'), shade = get('contacts')
  const before = at(stem, 1), neighbor = at(stem), footprint = at(shade, 1)
  tree.pose(Math.PI / 4, 0, 1)
  tree.pose(Math.PI / 2, 0.6, -0.8, 0.18)
  const fallen = at(stem, 1)
  near(new Vector3().setFromMatrixPosition(fallen), 3, 0.18, 4)
  near(new Vector3().setFromMatrixColumn(fallen, 1), 4.8, 0, -6.4)
  near(new Vector3().setFromMatrixPosition(at(shade, 1)), 5.4, 0.029, 0.8)
  assert.deepEqual(at(stem), neighbor)
  for (const part of ['leaves', 'fringe']) assert.deepEqual(at(get('willow/' + part), 1), fallen)
  for (const part of ['branches', 'tips']) assert.deepEqual(at(get('willow/' + part)), fallen)
  camera.position.x = 300
  flora.update(1, camera)
  assert.equal(tips.count, 1)
  assert.deepEqual(at(tips), neighbor)
  tree.pose(Math.PI / 3, -1, 0)
  assert.deepEqual(at(tips), neighbor)
  camera.position.x = 0
  flora.update(2, camera)
  assert.deepEqual(at(tips), at(stem, 1))
  far.pose(Math.PI / 2, 0, 1)
  assert.deepEqual(at(tips), at(stem, 1))
  tree.pose(0)
  assert.deepEqual(at(tips), before)
  assert.deepEqual(at(shade, 1), footprint)
})

test('灯杆与电线杆按世界方向倒下，投影的包围球覆盖倒地后的顶端，回正恢复朝向', (t) => {
  const { flora, get } = landscape(t)
  const lamp = flora.lamp(7, 12, -Math.PI / 2)
  const pole = flora.pole(7, 12, Math.PI / 3)
  const pine = flora.tree(-5, -1, 6, 'pine', 2.3)
  flora.finish()
  assert.equal(get('contacts').count, 2)
  for (const [item, kind, height] of [[lamp, 'lamp', 5.07], [pole, 'pole', 8.4]]) {
    const mesh = get(kind)
    const upright = at(mesh)
    mesh.computeBoundingSphere()
    mesh.geometry.computeBoundingBox()
    assert.ok(Math.abs(mesh.geometry.boundingBox.max.y - height) < 0.01)
    assert.equal(mesh.castShadow, true)
    item.pose(Math.PI / 2, -1, 0, 0.2)
    const end = new Vector3(0, height, 0).applyMatrix4(at(mesh))
    near(end, 7 - height, 0.2, 12)
    assert.ok(mesh.boundingSphere.containsPoint(end))
    item.pose(0)
    assert.deepEqual(at(mesh), upright)
  }
  pine.pose(Math.PI / 2, 0, -1, 0.15)
  near(new Vector3().setFromMatrixPosition(at(get('pine/stem'))), -5, 2.45, -1)
})
