import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Group, Texture, TextureLoader } from 'three'
import { defaultFace, faces, loadPortraits, wearFace, updatePortrait } from '../src/faces.js'
import { looks } from '../src/appearance.js'

const read = (url) => readFileSync(new URL('../public/' + url, import.meta.url))

test('旧存档按原造型选脸，全部搭配都有各自的预览图', () => {
  assert.deepEqual([0, 1, 2, -1].map(defaultFace), [0, 1, 2, 0])
  assert.equal(new Set(faces.map((face) => face.name)).size, 4)
  const urls = new Set()
  for (const face of faces) {
    for (const i of looks.keys()) {
      const url = face.thumb(i)
      assert.equal(read(url).readUInt16BE(0), 0xffd8)
      urls.add(url)
    }
  }
  assert.equal(urls.size, 12)
})

test('四套头部网格可独立更换，表情不会串到预览或其他人物', async (t) => {
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async function (path) {
    return this.parseAsync(Uint8Array.from(read(path)).buffer, '')
  })
  t.mock.method(TextureLoader.prototype, 'loadAsync', async (path) => {
    assert(read(path).length > 1024)
    return new Texture()
  })
  await loadPortraits()
  const player = new Group()
  const person = new Group()
  const geometries = new Set()
  for (const i of faces.keys()) {
    wearFace(player, player, i)
    wearFace(person, person, i)
    assert.equal(player.children.length, 4)
    const skin = player.getObjectByName('Skin')
    const mesh = skin.geometry
    geometries.add(mesh)
    assert(mesh.attributes.position.count > 10000)
    assert.equal(mesh, person.getObjectByName('Skin').geometry)
    assert.deepEqual(skin.morphTargetDictionary, { blink: 0, smile: 1 })
    const eyes = player.getObjectByName('Eyes')
    const brows = player.getObjectByName('Brows')
    assert.deepEqual(eyes.morphTargetDictionary, { gazeX: 0, gazeY: 1 })
    assert.deepEqual(brows.morphTargetDictionary, skin.morphTargetDictionary)
    for (const part of player.children) {
      assert.equal(part.geometry.morphTargetsRelative, true)
      for (const target of part.geometry.morphAttributes.normal) {
        assert.equal(target.count, part.geometry.attributes.normal.count)
        assert(target.array.every(Number.isFinite))
        assert(target.array.some((x) => Math.abs(x) > 0.001))
      }
    }
    for (const target of mesh.morphAttributes.position) {
      assert.equal(target.count, mesh.attributes.position.count)
      assert(target.array.every(Number.isFinite))
      assert(target.array.some((x) => Math.abs(x) > 1))
    }
    let blink = 0
    for (let frame = 0; frame < 375; frame++) {
      updatePortrait(player, 1 / 60, true)
      blink = Math.max(blink, skin.morphTargetInfluences[0])
      assert.equal(skin.morphTargetInfluences[0], player.getObjectByName('Lashes').morphTargetInfluences[0])
    }
    assert(blink > 0.95)
    assert(skin.morphTargetInfluences[1] > 0.99)
    assert.deepEqual(brows.morphTargetInfluences, skin.morphTargetInfluences)
    assert.deepEqual(eyes.morphTargetInfluences, [0, 0])
    assert.deepEqual(person.getObjectByName('Skin').morphTargetInfluences, [0, 0])
    let glance = 0
    for (let frame = 0; frame < 270; frame++) {
      updatePortrait(player, 1 / 60)
      glance = Math.max(glance, Math.abs(eyes.morphTargetInfluences[0]))
      assert(eyes.morphTargetInfluences.every((x) => Math.abs(x) <= 1))
    }
    assert(glance > 0.4)
    assert.deepEqual(person.getObjectByName('Eyes').morphTargetInfluences, [0, 0])
    for (let frame = 0; frame < 30; frame++) updatePortrait(player, 1 / 60, true)
    assert(eyes.morphTargetInfluences.every((x) => Math.abs(x) < 0.001))
    for (let frame = 0; frame < 60; frame++) updatePortrait(player, 1 / 60)
    assert(skin.morphTargetInfluences[1] < 0.01)
  }
  assert.equal(geometries.size, 4)
})
