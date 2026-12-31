import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { sculptBody } from '../src/physique.js'

// The student GLB embeds textures. These tests only need its real rig and mesh.
globalThis.self = globalThis
globalThis.createImageBitmap = async () => ({})
const file = readFileSync(new URL('../public/character/student.glb', import.meta.url))
const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '')
const body = scene.getObjectByName('casual-walker')
const { geometry, skeleton } = body
const { attributes, index } = geometry
const { position: original, skinIndex } = attributes
const parts = { ankles: [3690, 3767], shoes: [4309, 5258], trousers: 6197, sweater: 10278, hood: 15848, cords: 16410 }

// The exporter puts additional split UV vertices at the end of the buffer.
const key = i => [original.getX(i), original.getY(i), original.getZ(i)].join(',')
const vertices = new Map()
for (let i = parts.ankles[0]; i < 3845; i++) vertices.set(key(i), i)
for (let i = parts.shoes[0]; i < parts.cords; i++) vertices.set(key(i), i)
const labels = Uint16Array.from({ length: original.count }, (_, i) => {
  const id = vertices.get(key(i))
  if (id === undefined) return 0
  if (id < parts.shoes[0]) return parts.ankles[Number(id >= parts.ankles[1])]
  if (id < parts.trousers) return parts.shoes[Number(id >= parts.shoes[1])]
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

test('衣裤接缝位置与法线连续，保留鞋底高度、手指和配件', () => {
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
      if (parts.shoes.includes(labels[i])) assert.equal(position.getY(i), Math.fround(original.getY(i)))
      if (labels[i] === parts.hood || labels[i] < parts.trousers) {
        assert(a.fromBufferAttribute(normal, i).distanceTo(b.fromBufferAttribute(attributes.normal, i)) < 1e-7)
        continue
      }
      assert(a.fromBufferAttribute(normal, i).equals(b.fromBufferAttribute(normal, j)))
      assert(Math.abs(a.length() - 1) < 1e-5)
    }
  }
})

test('鞋头收短后，三种体型走路时始终有一只鞋底贴地', () => {
  const mixer = new AnimationMixer(scene)
  const clip = animations.find(a => a.name === 'walk')
  const walk = mixer.clipAction(clip).play()
  const soles = Object.values(body.userData.soles).flat()
  const vertex = new Vector3()
  try {
    for (const { position } of fits) {
      geometry.setAttribute('position', position)
      for (const shoe of parts.shoes) {
        const z = []
        for (let i = 0; i < labels.length; i++) if (labels[i] === shoe) z.push(position.getZ(i))
        const length = Math.max(...z) - Math.min(...z)
        assert(length > .31 && length < .336)
      }
      for (let frame = 0; frame < 60; frame++) {
        walk.time = frame / 60 * clip.duration
        mixer.update(0)
        scene.updateMatrixWorld(true)
        let bottom = Infinity
        for (const i of soles) {
          body.getVertexPosition(i, vertex).applyMatrix4(body.matrixWorld)
          bottom = Math.min(bottom, vertex.y)
        }
        assert(bottom > -.003 && bottom < .006)
      }
    }
  } finally {
    mixer.stopAllAction()
    geometry.setAttribute('position', original)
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
