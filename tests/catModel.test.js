import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Group, Vector3 } from 'three'
import { loadCats, breeds, builds, coats } from '../src/catModel.js'

async function offlineFactory(t) {
  const path = 'models/campus-cats.glb'
  const bytes = await readFile(new URL('../public/' + path, import.meta.url))
  const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }))
  const images = []
  globalThis.campusAssets = { [path]: url }
  globalThis.self = globalThis
  globalThis.createImageBitmap = async (image) => {
    images.push(image)
    return { width: 384, height: 384 }
  }
  t.after(() => {
    URL.revokeObjectURL(url)
    delete globalThis.campusAssets
    delete globalThis.self
    delete globalThis.createImageBitmap
  })
  const make = await loadCats()
  assert.equal(images.length, 1)
  assert.ok(images[0].size > 10000 && images[0].type === 'image/png')
  return make
}

test('四种猫品种、五套花色可以自由搭配，复用模型并保留独立骨骼', async (t) => {
  const make = await offlineFactory(t)
  assert.equal(new Set(breeds).size, 4)
  assert.equal(new Set(coats).size, 5)
  const shapes = new Set(),
    colors = new Set()
  let reference
  for (let breed = 0; breed < breeds.length; breed++) {
    for (let coat = 0; coat < coats.length; coat++) {
      const { root } = make(breed, coat)
      const body = root.getObjectByName('CampusCat')
      assert.ok(body.isSkinnedMesh && body.castShadow && body.receiveShadow)
      assert.equal(body.skeleton.bones.length, 29)
      assert.ok(body.geometry.index.count > 180000)
      if (!reference) reference = body
      else assert.notEqual(reference.skeleton.bones[0], body.skeleton.bones[0])
      const { position, color, uv } = body.geometry.attributes
      const box = new Box3().setFromBufferAttribute(position)
      assert.ok(Math.abs(box.min.y) < 0.001)
      assert.ok(box.min.z < -0.27 && box.max.z > 0.31)
      assert.equal(color.count, position.count)
      assert.equal(uv.count, position.count)
      assert.equal(body.geometry.index, reference.geometry.index)
      shapes.add(position)
      colors.add(color)
    }
  }
  assert.equal(shapes.size, breeds.length)
  assert.equal(colors.size, coats.length)
  assert.equal(reference.geometry, make(0, 0).root.getObjectByName('CampusCat').geometry)
})

test('各品种的腰宽与腹线随胖瘦变化，跨花色共享形体且脚掌与抚摸接触点不变', async (t) => {
  const make = await offlineFactory(t)
  assert.equal(builds.length, 3)
  for (let breed = 0; breed < breeds.length; breed++) {
    const mesh = (coat, build) =>
      make(breed, coat, build).root.getObjectByName('CampusCat').geometry
    const base = mesh(0).attributes
    assert.equal(base.position, mesh(0, 1).attributes.position)
    const sizes = builds.map((_, build) => {
      const { position, normal, skinWeight } = mesh(0, build).attributes
      assert.equal(position, mesh(3, build).attributes.position)
      assert.equal(skinWeight, base.skinWeight)
      assert.ok(normal.array.every(Number.isFinite))
      const waist = new Box3()
      const vertex = new Vector3()
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i)
        if (Math.abs(vertex.z - 0.014) < 0.018) waist.expandByPoint(vertex)
        const y = base.position.getY(i)
        if (y < 0.034 || y > 0.334) {
          assert.equal(vertex.x, base.position.getX(i))
          assert.equal(vertex.y, y)
          assert.equal(vertex.z, base.position.getZ(i))
        }
      }
      return { width: waist.max.x - waist.min.x, belly: waist.min.y }
    })
    const [slim, regular, round] = sizes
    assert.ok(slim.width < 0.83 * regular.width && round.width > 1.32 * regular.width)
    assert.ok(slim.belly > regular.belly + 0.012 && round.belly < regular.belly - 0.024)
  }
})

test('步态落脚、尾巴摆动和眯眼蹭手不改变寻路位置', async (t) => {
  const make = await offlineFactory(t)
  const point = new Vector3()
  for (let i = 0; i < breeds.length; i++) {
    const { root, animate } = make(i, i)
    const mesh = root.getObjectByName('CampusCat')
    const eyes = root.getObjectByName('Eyes')
    const tail = root.getObjectByName('Tail7')
    const foot = root.getObjectByName('FrontLPaw')
    root.position.set(2, 0.064, 9)
    root.rotation.y = -0.78
    const sole = []
    const attr = mesh.geometry.attributes.position
    for (let n = 0; n < attr.count; n++) {
      if (attr.getY(n) < 0.003) sole.push(n)
    }
    const heights = [],
      swings = []
    // Cover a complete tail period irrespective of the random start phase.
    for (let frame = 0; frame < 120; frame++) {
      animate(1 / 30, 0.68, 0)
      root.updateMatrixWorld(true)
      heights.push(foot.getWorldPosition(point).y)
      swings.push(tail.getWorldPosition(point).x)
      let ground = Infinity
      for (const n of sole) ground = Math.min(ground, mesh.getVertexPosition(n, point).y)
      assert.ok(ground > -0.003 && ground < 0.003, '脚掌高度 ' + ground)
    }
    assert.ok(Math.max(...heights) - Math.min(...heights) > 0.02)
    assert.ok(Math.max(...swings) - Math.min(...swings) > 0.01)
    for (let frame = 0; frame < 45; frame++) animate(1 / 60, 0, 1)
    assert.ok(eyes.scale.y < 0.05)
    assert.ok(root.getObjectByName('Head').rotation.x > 0.03)
    assert.deepEqual(root.position.toArray(), [2, 0.064, 9])
    assert.equal(root.rotation.y, -0.78)
  }
})

test('四种猫近景绒毛跟随骨骼，退出特写即释放额外网格', async (t) => {
  const make = await offlineFactory(t)
  for (let breed = 0; breed < breeds.length; breed++) {
    const { root, portrait, animate } = make(breed, breed, breed % 2 ? 0 : 2)
    const body = root.getObjectByName('CampusCat')
    assert.equal(root.getObjectByName('近景绒毛'), undefined)
    portrait(true)
    const fur = root.getObjectByName('近景绒毛')
    assert.equal(fur.skeleton, body.skeleton)
    const { position, skinWeight } = fur.geometry.attributes
    assert.ok(position.count > 45000)
    assert.equal(skinWeight.count, position.count)
    portrait(true)
    assert.equal(root.getObjectsByProperty('name', '近景绒毛').length, 1)
    animate(0.3, 0.36, 0.8)
    root.updateMatrixWorld(true)
    const p = new Vector3()
    for (let i = 0; i < position.count; i += 193) {
      assert.ok(fur.getVertexPosition(i, p).length() < 0.75)
    }
    let released = 0
    fur.geometry.addEventListener('dispose', () => released++)
    fur.material.addEventListener('dispose', () => released++)
    portrait(false)
    assert.equal(released, 2)
    assert.equal(root.getObjectByName('近景绒毛'), undefined)
  }
})

test('猫咪模型下载失败也保留可互动的备用猫', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))
  t.mock.method(console, 'warn', () => {})
  const make = await loadCats()
  const { root, animate } = make(2, 4)
  animate(0.1, 0.35, 1)
  assert.ok(root.getObjectByProperty('isMesh', true))
  assert.ok(new Box3().setFromObject(root).max.y > 0.36)
})

test('各品种半眨眼时瞳孔仍在眼皮前，抚摸时短耳不会折进头顶', async (t) => {
  const make = await offlineFactory(t)
  t.mock.method(Math, 'random', () => 0.087)
  for (let breed = 0; breed < breeds.length; breed++) {
    const { root, animate } = make(breed, 0, 2)
    const eyes = root.getObjectByName('Eyes')
    animate(0.45, 0, 0.5)
    assert.ok(eyes.scale.y < 0.6 && eyes.scale.y > 0.4)
    assert.equal(eyes.scale.z, 1)
    animate(0.5, 0, 1)
    assert.ok(eyes.scale.z < 0.25)
    const body = root.getObjectByName('CampusCat')
    const head = root.getObjectByName('Head')
    const ear = body.skeleton.bones.indexOf(root.getObjectByName('EarL'))
    const { position, skinIndex } = body.geometry.attributes
    const point = new Vector3()
    let tip = -1
    for (let i = 0; i < position.count; i++) {
      if (skinIndex.getX(i) === ear && (tip < 0 || position.getY(i) > position.getY(tip))) tip = i
    }
    assert.ok(tip >= 0)
    for (let i = 0; i < 24; i++) {
      animate(0.08, 0, 1)
      root.updateMatrixWorld(true)
      const height = head.worldToLocal(body.getVertexPosition(tip, point)).y
      assert.ok(height > 0.108, breeds[breed] + ' 耳尖高度 ' + height)
    }
  }
})

test('特写足底阴影与实际脚掌匹配，包括缅因猫后腿和英短的宽脚距', async (t) => {
  const make = await offlineFactory(t)
  for (let breed = 0; breed < breeds.length; breed++) {
    const { root, animate, portrait } = make(breed, 1)
    const mesh = root.getObjectByName('CampusCat')
    const { position } = mesh.geometry.attributes
    const point = new Vector3()
    const sole = []
    for (let n = 0; n < position.count; n++) if (position.getY(n) < 0.003) sole.push(n)
    portrait(true)
    animate(0.04, 0, 0)
    root.updateMatrixWorld(true)
    for (const leg of ['FrontL', 'FrontR', 'HindL', 'HindR']) {
      const shadow = root.getObjectByName('足底阴影 · ' + leg)
      assert.ok(shadow.visible)
      const box = new Box3()
      for (const n of sole) {
        mesh.getVertexPosition(n, point)
        if (point.z > 0 === leg.startsWith('Hind') && point.x > 0 === leg.endsWith('L'))
          box.expandByPoint(point)
      }
      assert.ok(box.getCenter(point).distanceTo(shadow.position) < 0.002, breeds[breed] + leg)
    }
    portrait(false)
    assert.equal(root.getObjectByName('足底阴影 · FrontL').visible, false)
  }
})

test('弱网可先撸猫，精细骨骼就绪时原地替换并释放备用网格', async (t) => {
  const bytes = await readFile(new URL('../public/models/campus-cats.glb', import.meta.url))
  let finish, decoded
  const late = new Promise((resolve) => (finish = resolve))
  const texture = new Promise((resolve) => (decoded = resolve))
  const fetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', (url, options) =>
    String(url).endsWith('campus-cats.glb') ? late : fetch(url, options),
  )
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => {
    decoded()
    return { width: 384, height: 384 }
  }
  t.after(() => {
    delete globalThis.self
    delete globalThis.createImageBitmap
  })
  const make = await loadCats({ previewDelay: 0 })
  const { root, portrait, animate } = make(3, 3, 2)
  const hand = new Group()
  root.add(hand)
  root.position.set(1, 0.052, 2)
  root.rotation.y = 2.5
  portrait(true)
  animate(0.1, 0, 1)
  assert.equal(root.getObjectByName('CampusCat'), undefined)
  const preview = root.getObjectByProperty('isMesh', true)
  let released = 0
  preview.geometry.addEventListener('dispose', () => released++)
  preview.material.addEventListener('dispose', () => released++)
  finish(new Response(bytes))
  await texture
  await new Promise((resolve) => setImmediate(resolve))
  animate(0.1, 0, 1)
  assert.equal(released, 2)
  assert.equal(root.getObjectByName('CampusCat').skeleton.bones.length, 29)
  assert.ok(root.getObjectByName('近景绒毛'))
  assert.equal(hand.parent, root)
  assert.deepEqual(root.position.toArray(), [1, 0.052, 2])
  assert.equal(root.rotation.y, 2.5)
  portrait(false)
  assert.equal(root.getObjectByName('近景绒毛'), undefined)
})
