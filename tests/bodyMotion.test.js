import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Texture, TextureLoader, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createWalker } from '../src/walker.js'
import { loadPortraits, faces } from '../src/faces.js'
import { dress } from '../src/appearance.js'
import { libraryHeight } from '../src/librarySteps.js'
import { createCampusPose } from '../src/campusPose.js'
import { createBodyMotion } from '../src/bodyMotion.js'

async function visitor(t) {
  // Preserve skinning, GLB, authored clips, joint frames and real tread heights.
  // Only browser image decoding and logo drawing are stubbed for node.
  const previous = {}
  for (const key of ['document', 'self', 'createImageBitmap', 'Path2D']) previous[key] = globalThis[key]
  t.after(() => Object.assign(globalThis, previous))
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const ctx = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  globalThis.Path2D = class {}
  t.mock.method(GLTFLoader.prototype, 'loadAsync', function (path) {
    const file = readFileSync(new URL('../public/' + path, import.meta.url))
    return this.parseAsync(Uint8Array.from(file).buffer, '')
  })
  t.mock.method(TextureLoader.prototype, 'loadAsync', async () => new Texture())
  const scene = new Scene()
  const walker = createWalker(scene)
  await Promise.all([walker.ready, loadPortraits()])
  dress(walker.root, 0)
  return { scene, walker, root: walker.root, body: walker.root.getObjectByName('casual-walker') }
}

test('人物上下图书馆 28 级台阶时，鞋底不陷进踏步，骨盆连续越过级差', async (t) => {
  const { walker, root, body } = await visitor(t)
  const soles = Object.values(body.userData.soles).flat()
  const vertex = new Vector3()
  const floor = (x, z) => libraryHeight(x, z) ?? 0.023
  const hips = root.getObjectByName('hips')
  for (const speed of [1.8, 8.2])
    for (const sign of [-1, 1]) {
      let previous
      for (let i = 0; i <= 470; i++) {
        const z = sign === 1 ? 39 + i * 0.026 : 51 - i * 0.026
        root.position.set(0, floor(0, z) + 0.005, z)
        walker.update(0.026 / speed, speed, sign === 1 ? Math.PI : 0, false, null, null, null, null, null, floor)
        root.updateMatrixWorld(true)
        const pelvis = hips.getWorldPosition(vertex).y
        if (previous !== undefined) assert(Math.abs(pelvis - previous) < 0.087, '台阶起落过大')
        previous = pelvis
        let bottom = Infinity
        for (const i of soles) {
          body.getVertexPosition(i, vertex).applyMatrix4(body.matrixWorld)
          bottom = Math.min(bottom, vertex.y - floor(vertex.x, vertex.z))
        }
        assert(bottom > -0.016, '鞋底陷进楼梯 ' + bottom)
        assert(bottom < (speed < 2 ? 0.065 : 0.16), '踏步悬空 ' + bottom)
      }
    }
})

test('跑步手指弯曲逐步收紧，取消动作后原姿势完整恢复', async (t) => {
  const { root, body } = await visitor(t)
  const motion = createBodyMotion(root)
  const original = body.skeleton.bones.map((b) => b.quaternion.clone())
  const digit = root.getObjectByName('pinky_02_L')
  const baseline = digit.quaternion.clone()
  motion.apply(0.3, 1, 0)
  const relaxed = baseline.angleTo(digit.quaternion)
  motion.apply(0.3, 1, 1)
  assert(baseline.angleTo(digit.quaternion) > relaxed + 0.15)
  motion.reset()
  body.skeleton.bones.forEach((b, i) => assert(b.quaternion.equals(original[i])))
})

test('五款面部色彩通道不溢出，脸部网格保留双眼及独立表情', async (t) => {
  const { root } = await visitor(t)
  for (const face of faces.keys()) {
    dress(root, 0, { face })
    const { position, color } = root.getObjectByName('Skin').geometry.attributes
    let cheek = 0
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getX(i) - 38) > 10 || Math.abs(position.getY(i) - 20) > 10 || position.getZ(i) < 75)
        continue
      cheek++
      assert(color.getX(i) > 0.7 && color.getX(i) <= 1)
      assert(color.getY(i) > 0.7 && color.getZ(i) > 0.7)
    }
    assert(cheek > 4)
    assert(root.getObjectByName('Eyes').morphTargetInfluences.length === 2)
  }
})

test('坐姿、手机、开卷与杯饮共用既有学生骨架，杯口跟随头部且道具不会残留', async (t) => {
  const { scene, root, body } = await visitor(t)
  root.position.set(3, 4, -2)
  root.rotation.y = 1.33
  root.scale.set(0.94, 0.97, 0.94)
  const pose = createCampusPose(root)
  const snapshots = body.skeleton.bones.map((b) => b.quaternion.clone())
  const hips = root.getObjectByName('hips')
  const start = hips.position.clone()
  const bag = root.getObjectByName('Daypack')
  for (const seated of [false, true]) {
    for (const hold of ['phone', 'book', 'cup']) {
      pose.apply({ seated, hold, time: 1.3, sip: 1 })
      const prop = scene.getObjectByName('Campus / ' + hold)
      assert(prop?.visible)
      assert.equal(bag.visible, !seated)
      const y = root.worldToLocal(hips.getWorldPosition(new Vector3())).y
      assert(Math.abs(y - (seated ? 0.554 : 0.904)) < 1e-5)
      if (hold === 'cup') {
        const mouth = root.getObjectByName('head').localToWorld(new Vector3(0, -0.021, 0.103))
        const rim = prop.localToWorld(new Vector3(0, 0.085, -0.032))
        assert(mouth.distanceTo(rim) < 0.001)
      }
      const hand = root.getObjectByName('hand_R').getWorldPosition(new Vector3())
      assert(hand.distanceTo(prop.getWorldPosition(new Vector3())) < (hold === 'book' ? 0.25 : 0.12))
    }
  }
  pose.dispose()
  assert(bag.visible && hips.position.equals(start))
  assert.equal(scene.children.length, 1)
  body.skeleton.bones.forEach((bone, i) => assert(bone.quaternion.equals(snapshots[i]), bone.name))
})
