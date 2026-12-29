import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { Box3, Texture, Vector3 } from 'three'
import { lightLandmark, loadLandmark } from '../src/branches/landmarks.js'

// Exercise the same GLB and Blob loading path as the portable game. Only the
// browser's image decoder is stubbed, so transforms, materials and UVs are real.
for (const [id, filename, glass, points] of [
  ['xixi', 'xixi-library', 'XixiGlass', [[28, 36, 82], [-15, 15, 82], [70, 15, 82]]],
  ['huajiachi', 'huajiachi-halls', 'HallGlass', [[-91, 16, -265], [44, 16, -268]]],
]) {
  test(id + ' 精建模型在校区坐标内，复用构件合批，夜景可切回白天', async (t) => {
    const path = 'models/' + filename + '.glb'
    const bytes = await readFile(new URL('../public/' + path, import.meta.url))
    const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }))
    const images = []
    globalThis.campusAssets = { [path]: url }
    globalThis.self = globalThis
    globalThis.createImageBitmap = async (blob) => {
      images.push(blob)
      return { width: 1, height: 1 }
    }
    t.after(() => {
      URL.revokeObjectURL(url)
      delete globalThis.campusAssets
      delete globalThis.self
      delete globalThis.createImageBitmap
    })
    const model = await loadLandmark(id)
    assert.ok(model)
    assert.ok(images.length >= 2 && images.every((image) => image.size && image.type === 'image/png'))
    const bounds = new Box3().setFromObject(model)
    for (const point of points) assert.ok(bounds.containsPoint(new Vector3(...point)), point.join(', '))
    assert.ok(bounds.min.y > -1 && bounds.max.y < 42)
    const materials = new Map()
    let batches = 0, instances = 0
    model.traverse((part) => {
      if (!part.isMesh) return
      assert.ok(part.castShadow && part.receiveShadow)
      batches++
      if (part.isInstancedMesh) instances += part.count
      materials.set(part.material.name, part.material)
    })
    assert.ok(batches < 60, batches + ' draw calls')
    if (id === 'huajiachi') assert.ok(instances > 500)
    const pane = materials.get(glass)
    const sky = new Texture()
    lightLandmark(model, false, true, sky)
    assert.equal(pane.envMap, sky)
    const evening = pane.emissiveIntensity
    lightLandmark(model, true, false, sky)
    assert.ok(evening > 0 && pane.emissiveIntensity > evening)
    if (id === 'xixi') assert.equal(pane.emissiveMap.image.width, 2)
    else assert.ok(materials.get('HallLantern').emissiveIntensity > 1)
    lightLandmark(model, false, false, sky)
    assert.equal(pane.emissiveIntensity, 0)
  })
}

test('舟山不请求分校区模型，精建文件缺失时回退到简化建筑', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))
  const warn = t.mock.method(console, 'warn', () => {})
  assert.equal(await loadLandmark('zhoushan'), null)
  assert.equal(fetch.mock.callCount(), 0)
  assert.equal(await loadLandmark('huajiachi'), null)
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(warn.mock.callCount(), 1)
})
