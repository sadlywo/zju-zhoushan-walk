import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { makeKit } from '../src/kit.js'
import { ground } from '../src/grounds.js'
import { architecture } from '../src/architecture.js'
import { lakeScreen, terrace } from '../src/facades.js'

test('灰瓦山花按区域复用材料，图书馆和南门仍沿用原入口', () => {
  // Exercise the real merge and instance paths without WebGL or a DOM.
  const scene = new T.Scene()
  const kit = makeKit(scene, null, {
    brick: new T.MeshLambertMaterial(),
    stone: new T.MeshLambertMaterial(),
    glass: new T.MeshPhongMaterial(),
    tiles: new T.Texture(),
  })
  kit.sign = kit.poster = () => {}
  const entries = architecture(kit, campus, ground)
  kit.finish()
  for (const [name, x, z] of [
    ['南门西门房', -27.6, 290.75],
    ['南门东门房', 21.6, 290.75],
    ['图书馆', 0, 34],
  ]) {
    const door = entries.find((entry) => entry.name === name)
    assert.deepEqual([door.x, door.z], [x, z])
  }
  const slopes = scene.children.filter((m) => m.material.map === kit.tiles)
  assert.equal(slopes.length, 1)
  for (const attr of ['position', 'normal', 'uv'])
    assert(slopes[0].geometry.attributes[attr].array.every(Number.isFinite))
  const panels = scene.children.filter((m) => m.material.vertexColors)
  assert.equal(panels.length, 1)
  const geo = panels[0].geometry
  assert(geo.attributes.position.count > 30)
  assert.equal(geo.attributes.position.count, geo.attributes.color.count)
  for (let i = 0; i < geo.attributes.normal.count; i++)
    assert(Math.abs(geo.attributes.normal.getY(i)) < 1e-4)
  // A new mesh per brick or mullion would overwhelm the renderer.
  assert(scene.children.length < 160)
  assert(scene.children.reduce((n, m) => n + (m.isInstancedMesh ? m.count : 0), 0) < 56000)
})

test('教学楼湖面石屏在门楣以上，台阶线脚不侵入划艇区', () => {
  const hall = campus.buildings.find((b) => b.name === '教学楼')
  lakeScreen({
    box(x, y, z, w, h, d) {
      assert(y - h / 2 > 5.28)
      assert(Math.abs(x - hall.x) + w / 2 < hall.w / 2)
      assert(z + d / 2 < hall.z + hall.d / 2 + 3)
    },
  }, hall.x, hall.z + hall.d / 2)
  terrace({
    box(x, y, z, w, h, d) {
      assert(x - w / 2 > 212 && x + w / 2 < 240)
      assert(z + d / 2 < 127)
      assert(y + h / 2 <= 0.71)
    },
  })
})
