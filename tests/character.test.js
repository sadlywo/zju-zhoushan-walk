import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, TextureLoader, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { loadPortraits, faces, updatePortrait } from '../src/faces.js'
import { builds, looks, dress } from '../src/appearance.js'
import { createGesture } from '../src/gestures.js'

const read = (path) => Uint8Array.from(readFileSync(new URL('../public/' + path, import.meta.url))).buffer
globalThis.self = globalThis
globalThis.createImageBitmap = async () => ({})
const { scene, animations } = await new GLTFLoader().parseAsync(read('character/student.glb'), '')

// Exercise actual skinned geometry. Canvas drawing is tested in the browser.
test('45 种脸型、体型和造型组合独立切换，换装不影响行人和其他角色的发梢', async (t) => {
  const ctx = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  globalThis.Path2D = class {}
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async function(path) {
    return this.parseAsync(read(path), '')
  })
  t.mock.method(TextureLoader.prototype, 'loadAsync', async () => new Texture())
  await loadPortraits()
  const player = clone(scene)
  const body = player.getObjectByName('casual-walker')
  dress(player, 0)
  const npc = clone(player)
  dress(npc, 1, { npc: true, face: 3, gear: 'both', build: 2 })
  const npcBody = npc.getObjectByName('casual-walker')
  const original = npcBody.geometry.attributes.position
  const fits = new Set(), skins = new Set()
  let count = 0
  for (const look of looks.keys()) {
    for (const build of builds.keys()) {
      for (const face of faces.keys()) {
        const pack = face % 2 === 0
        dress(player, look, { build, face, pack })
        const { position, normal } = body.geometry.attributes
        const decal = player.getObjectByName('Varsity')
        assert.equal(decal.visible, face < 2)
        if (decal.visible) {
          assert.equal(position, decal.geometry.attributes.position)
          assert.equal(normal, decal.geometry.attributes.normal)
        } else {
          assert.equal(body.material.name, 'Campus knit')
        }
        assert.equal(player.getObjectByName('Daypack').visible, pack)
        assert.equal(npcBody.geometry.attributes.position, original)
        assert.notEqual(body.geometry.attributes.color, npcBody.geometry.attributes.color)
        assert.equal(player.getObjectsByProperty('name', 'Hair').length, 1)
        skins.add(player.getObjectByName('Skin').geometry)
        fits.add(position)
        count++
      }
    }
  }
  assert.equal(count, 45)
  assert.equal(fits.size, 12)
  assert.equal(skins.size, 5)
  for (const look of [2, 1]) {
    dress(player, look, { face: 4 })
    const other = clone(player)
    dress(other, look, { face: 4 })
    const hair = player.getObjectByName('Hair')
    const twin = other.getObjectByName('Hair')
    assert.equal(hair.geometry, twin.geometry)
    updatePortrait(player, .016)
    for (let i = 0; i < 22; i++) {
      player.rotateY(.05)
      updatePortrait(player, .016)
    }
    assert(hair.morphTargetInfluences[0] > .5)
    assert.deepEqual(twin.morphTargetInfluences, [0, 0])
    for (let i = 0; i < 90; i++) updatePortrait(player, .016)
    assert(Math.abs(hair.morphTargetInfluences[0]) < .001)
    dress(player, 0, { face: 3 })
    assert.equal(hair.morphTargetInfluences, undefined)
  }
  dress(player, 2, { build: 2 })
  const cardigan = body.geometry.attributes.position
  dress(player, 2, { build: 57 })
  assert(body.geometry.attributes.position === cardigan)
  dress(player, 2, { build: 57, face: 0 })
  assert(body.geometry.attributes.position === original)
  assert.equal(npc.getObjectByName('Baseball_cap').visible, true)
  assert.equal(player.getObjectByName('Baseball_cap').visible, false)
})

test('双手每根手指的三节指骨均有权重，挥手时指尖随手掌运动', () => {
  const actor = clone(scene)
  const body = actor.getObjectByName('casual-walker')
  const { skinIndex, skinWeight } = body.geometry.attributes
  const { bones } = body.skeleton
  const used = new Set(), fingertips = []
  const hand = body.userData.hands
  assert.equal(hand.source, 'MakeHuman hm08')
  assert(hand.vertices > 1400 && hand.triangles > 2800)
  for (let i = 0; i < skinIndex.count; i++) {
    const bone = bones[skinIndex.getX(i)].name
    if (!/^(thumb|index|middle|ring|pinky)_/.test(bone)) continue
    used.add(bone)
    if (bone === 'index_03_R') fingertips.push(i)
    let sum = 0
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j)
      const joint = bones[skinIndex.getComponent(i, j)]
      if (w > 0) assert.equal(joint.name.slice(-2), bone.slice(-2))
      sum += w
    }
    assert(Math.abs(sum - 1) < 1e-6)
  }
  assert.equal(used.size, 30)
  assert(fingertips.length > 15)
  const mixer = new AnimationMixer(actor)
  mixer.clipAction(animations.find(a => a.name === 'idle')).play()
  mixer.update(0)
  function tip() {
    actor.updateMatrixWorld(true)
    return body.getVertexPosition(fingertips[0], new Vector3()).applyMatrix4(body.matrixWorld)
  }
  const before = tip()
  const action = createGesture(actor)
  action.apply('wave', .79)
  const after = tip()
  assert(after.y > before.y + .65)
  assert(after.distanceTo(actor.getObjectByName('hand_R').getWorldPosition(new Vector3())) < .27)
  action.reset()
  assert(tip().distanceTo(before) < .0001)
})
