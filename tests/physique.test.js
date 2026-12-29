import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sculptBody } from '../src/physique.js'

// The student GLB embeds textures. These tests only need its real rig and mesh.
globalThis.self = globalThis
globalThis.createImageBitmap = async () => ({})
const file = readFileSync(new URL('../public/character/student.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '')
const { geometry, skeleton } = scene.getObjectByName('casual-walker')
const { attributes, index } = geometry
const { position: original, skinIndex } = attributes
const parts = { trousers: 6197, sweater: 10278, hood: 15848, cords: 16410 }

// The exporter puts additional split UV vertices at the end of the buffer.
const key = i => [original.getX(i), original.getY(i), original.getZ(i)].join(',')
const vertices = new Map()
for (let i = parts.trousers; i < parts.cords; i++) vertices.set(key(i), i)
const labels = Uint16Array.from({ length: original.count }, (_, i) => {
  const id = vertices.get(key(i))
  if (id === undefined) return 0
  if (id >= parts.hood) return parts.hood
  return id < parts.sweater ? parts.trousers : parts.sweater
})
const fits = [0, 1, 2].map(build => sculptBody({ attributes, index, labels }, parts, build))

test('体型分别改变胸背、上臂、大腿和小腿轮廓，保留左右膝间距', () => {
  function widths(part, level, keep) {
    const list = []
    for (let i = 0; i < labels.length; i++) {
      const y = original.getY(i)
      if (part === labels[i] && Math.abs(y - level) < .025 && keep(original.getX(i), y)) list.push(i)
    }
    assert(list.length > 10)
    const [normal, athletic, slim] = fits.map(({ position }) => Math.max(...list.map(i => position.getX(i))))
    assert(athletic > normal + .003 && normal > slim + .002)
  }
  widths(parts.sweater, .42, x => x < .206)
  widths(parts.sweater, .49, x => x > .26)
  widths(parts.trousers, -.24, x => x > .1)
  widths(parts.trousers, -.64, x => x > .1)
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] !== parts.trousers || Math.abs(original.getY(i) + .43) > .055) continue
    const side = skeleton.bones[skinIndex.getX(i)].name.endsWith('_L') ? 1 : -1
    for (const { position } of fits) assert(side * position.getX(i) > .006)
  }
})

test('衣裤接缝位置与法线连续，鞋底、手指、配件不随体型变形', () => {
  const a = new Vector3(), b = new Vector3()
  for (const { position, normal } of fits) {
    assert.equal(position.count, original.count)
    assert.equal(normal.count, original.count)
    for (let i = 0; i < labels.length; i++) {
      const offset = a.fromBufferAttribute(position, i).distanceTo(b.fromBufferAttribute(original, i))
      if (!labels[i]) {
        assert(offset < 1e-7)
        continue
      }
      assert(offset < .08)
      const j = vertices.get(key(i))
      assert(a.equals(b.fromBufferAttribute(position, j)))
      if (labels[i] === parts.hood) {
        assert(a.fromBufferAttribute(normal, i).distanceTo(b.fromBufferAttribute(attributes.normal, i)) < 1e-7)
        continue
      }
      assert(a.fromBufferAttribute(normal, i).equals(b.fromBufferAttribute(normal, j)))
      assert(Math.abs(a.length() - 1) < 1e-5)
    }
  }
})

test('衣裤裁剪后没有翻面或退化的三角形', () => {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), before = new Vector3()
  function face(position, k) {
    a.fromBufferAttribute(position, index.getX(k))
    b.fromBufferAttribute(position, index.getX(k + 1))
    c.fromBufferAttribute(position, index.getX(k + 2))
    return b.sub(a).cross(c.sub(a))
  }
  for (let k = 0; k < index.count; k += 3) {
    if (!labels[index.getX(k)]) continue
    before.copy(face(original, k))
    if (before.lengthSq() === 0) continue
    for (const { position } of fits) assert(before.dot(face(position, k)) > 0)
  }
})
