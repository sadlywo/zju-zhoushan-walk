import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { makeKit } from '../src/kit.js'
import { ground } from '../src/grounds.js'
import { architecture } from '../src/architecture.js'
import { pointAt } from '../src/rooms.js'
import { pavilionX } from '../src/libraryBase.js'
import { districts, loadZhoushan, lightZhoushan, splitByBlock } from '../src/zhoushan.js'

function shells(site) {
  const kit = makeKit(new T.Scene(), null, {
    brick: new T.MeshLambertMaterial(), stone: new T.MeshLambertMaterial(),
    glass: new T.MeshPhongMaterial(), tiles: new T.Texture(),
  })
  kit.sign = kit.poster = () => {}
  let rails = 0
  const box = kit.box
  kit.box = (...args) => {
    if (args[6] === 0x687477) rails++
    box(...args)
  }
  const entries = architecture(kit, campus, ground, null, site)
  return { entries, walls: kit.colliders, rails }
}

test('舟山七组精模保留构件、门洞和通廊，窗玻璃与门楣灯响应昼夜切换', async t => {
  const files = {}
  globalThis.campusAssets = files
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 })
  t.after(() => {
    for (const url of Object.values(files)) URL.revokeObjectURL(url)
    delete globalThis.campusAssets
    delete globalThis.self
    delete globalThis.createImageBitmap
  })
  for (const district of districts) {
    const path = 'models/zhoushan-' + district + '.glb'
    const bytes = await readFile(new URL('../public/' + path, import.meta.url))
    files[path] = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }))
  }
  const site = await loadZhoushan()
  const minimum = {
    gates: 78000, library: 85000, courts: 1500000, halls: 140000,
    living: 680000, innovation: 125000, heritage: 69000,
  }
  assert.deepEqual(site.children.map(c => c.name).sort(), Object.keys(minimum).sort())
  const materials = new Set()
  for (const model of site.children) {
    const bounds = new T.Box3().setFromObject(model)
    assert.ok(bounds.min.y >= -1 && bounds.max.y < 70)
    let faces = 0
    model.traverse(node => {
      if (!node.isMesh) return
      assert.ok(node.castShadow && node.receiveShadow)
      const { index, attributes } = node.geometry
      faces += (index?.count ?? attributes.position.count) * (node.count ?? 1) / 3
      materials.add(node.material)
      node.material.side = T.DoubleSide
    })
    assert.ok(faces >= minimum[model.name], model.name + ' ' + faces)
  }
  const sky = new T.Texture()
  const lamps = [...materials].filter(m => m.name.startsWith('Warm'))
  const panes = [...materials].filter(m => m.name.startsWith('Glass'))
  assert.ok(lamps.length >= 7 && panes.length >= 6)
  lightZhoushan(site, false, true, sky)
  assert.ok(lamps.every(m => m.emissiveIntensity > .4))
  lightZhoushan(site, true, false, sky)
  assert.ok(lamps.every(m => m.emissiveIntensity > 1))
  assert.ok(panes.every(m => m.envMap === sky && m.emissiveIntensity > .1))
  lightZhoushan(site, false, false, sky)
  assert.ok(panes.every(m => m.emissiveIntensity === 0))

  const enhanced = shells(site)
  const original = shells(null)
  assert.deepEqual(enhanced.entries, original.entries)
  assert.deepEqual(enhanced.walls, original.walls)
  assert.equal(enhanced.rails, 0)
  assert.ok(original.rails > 670)
  assert.equal(enhanced.entries.length, 34)
  assert.equal(enhanced.walls.filter(b => Math.abs(Math.hypot(b.x - pavilionX, b.z + 5) - 3.6) < .001).length, 8)
  // Check actual geometry, not just the collision rectangles. A decorative
  // solid across an entrance would still let the character walk through it.
  for (const e of enhanced.entries) {
    const dir = new T.Vector3(-Math.sin(e.rot), 0, -Math.cos(e.rot))
    const span = ['gate', 'tower'].includes(e.kind) ? .58 : 1.45
    const depth = e.passage ? e.d + 4 : e.kind === 'gate' ? 2 : e.kind === 'tower' ? 5 : 6
    for (const h of [.22, 1.6, 2.12]) for (const u of [-span, 0, span]) {
      const [x, z] = pointAt(e, u, 8)
      const ray = new T.Raycaster(new T.Vector3(x, e.base + h, z), dir, 0, depth + 8)
      assert.equal(ray.intersectObject(site).length, 0, e.name + ' ' + u + ' / ' + h)
    }
  }
})

test('部分区域请求失败时，图书馆仍然载入，出入口和宿舍回退栏板保持可用', async t => {
  const existing = 'models/zhoushan-library.glb'
  const bytes = await readFile(new URL('../public/' + existing, import.meta.url))
  const fetch = globalThis.fetch
  const warn = t.mock.method(console, 'warn', () => {})
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    if (String(path).endsWith(existing)) return new Response(bytes)
    if (String(path).startsWith('blob:')) return fetch(path, options)
    return new Response(null, { status: 404 })
  })
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 })
  t.after(() => {
    delete globalThis.self
    delete globalThis.createImageBitmap
  })
  const site = await loadZhoushan()
  assert.deepEqual(site.children.map(child => child.name), ['library'])
  assert.equal(warn.mock.callCount(), districts.length - 1)
  assert.deepEqual(shells(site), shells(null))
})

test('分栋合批保持所有窗格的世界坐标、旋转和缩放', () => {
  const root = new T.Group()
  root.rotation.y = .43
  const block = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), 60)
  root.add(block)
  block.position.set(18, 2, 4)
  block.rotation.y = -.72
  block.scale.set(.8, 1.08, 1)
  for (let i = 0; i < block.count; i++)
    block.setMatrixAt(i, new T.Matrix4().makeRotationY(i * .2).setPosition(i * 7, i, i * 4))
  function transforms() {
    root.updateMatrixWorld(true)
    return root.children.flatMap(child => Array.from({ length: child.count }, (_, i) => {
      const matrix = new T.Matrix4()
      child.getMatrixAt(i, matrix)
      return matrix.premultiply(child.matrixWorld).toArray().join(',')
    })).sort()
  }
  const original = transforms()
  splitByBlock(root)
  assert.ok(root.children.length > 1)
  assert.deepEqual(transforms(), original)
})
