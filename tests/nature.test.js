import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { climate, updateNature } from '../src/nature.js'
import { createLandscape } from '../src/landscape.js'
import { inside } from '../src/grounds.js'
import { onWater } from '../src/kayak.js'
import { reedBeds, plantShore } from '../src/shoreline.js'
import { weatherMirror } from '../src/waterWeather.js'
import { createSternTrail } from '../src/sternTrail.js'
import campus from '../src/osm.json' with { type: 'json' }
import sites from '../src/lakeSites.json' with { type: 'json' }

test('风场连续积分，换天气或切换校区不会令植被跳帧或互相影响', () => {
  const a = new T.Scene(),
    b = new T.Scene()
  const state = climate(a)
  updateNature(a, 5421, { wind: 0, rain: 1, night: 1 }, 1)
  const phase = state.breezeTime.value
  updateNature(a, 5421, { wind: 2, rain: -3, night: 0 }, 3)
  assert.equal(phase, state.breezeTime.value)
  updateNature(a, 5421.05, { wind: 1, rain: 0, night: 0 }, 3)
  assert(Math.abs(state.breezeTime.value - phase - 0.05 * 2.77) < 1e-8)
  assert.equal(state.breeze.value, 1)
  assert.equal(state.showers.value, 0)
  assert.equal(climate(b).breezeTime.value, 0)
  assert.equal(climate(b).detailTier.value, 2)
})

test('银杏与细草层随画质即时切换，远景降级保留树干和主冠及倒伏状态', (t) => {
  const old = globalThis.document
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old === undefined) delete globalThis.document
    else globalThis.document = old
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  const get = (id) => scene.getObjectByName('landscape/' + id)
  const flora = createLandscape(scene, 76)
  const tree = flora.tree(64, 0, 8, 'autumn')
  flora.tree(2, 0, 7, 'camphor')
  flora.finish(() => -0.005, false)
  updateNature(scene, 2, { wind: 0.7 }, 0)
  flora.update(2, camera)
  const stem = get('ginkgo/stem'),
    tips = get('ginkgo/tips')
  assert.equal(stem.count, 1)
  assert.equal(get('ginkgo/leaves').count, 1)
  assert.equal(tips.count, 0)
  assert(get('seed-heads').count > 0)
  tree.pose(Math.PI / 2, 1, 0, 0.12)
  updateNature(scene, 2.1, { wind: 0.1 }, 3)
  flora.update(2.1, camera)
  assert.equal(tips.count, 1)
  assert.deepEqual(tips.instanceMatrix.array, stem.instanceMatrix.array)
  const shader = { ...T.ShaderLib.lambert, uniforms: {} }
  tips.material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.breeze, climate(scene).breeze)
  assert.match(shader.vertexShader, /breezeTime/)
})

test('启真湖香蒲只在浅水岸线出现，避开钓台、主航线及皮艇泊位', () => {
  const beds = reedBeds()
  assert(beds.length > 190)
  for (const p of beds) {
    assert(inside(p.x, p.z, campus.water[0].points))
    assert(!onWater(p.x, p.z))
    assert(sites.every((s) => Math.hypot(s.x - p.x, s.z - p.z) >= 4.4))
    assert(p.x <= 221 || p.x >= 244 || p.z <= 223)
  }
  const scene = new T.Scene()
  plantShore(scene)
  const mesh = scene.children[0]
  assert(mesh.isInstancedMesh)
  const counts = []
  for (const q of [0, 1, 2, 3]) {
    updateNature(scene, 0, { wind: 0.9 }, q)
    mesh.onBeforeRender()
    counts.push(mesh.count)
  }
  assert.equal(counts.at(-1), beds.length)
  assert(counts.every((v, i) => !i || v > counts[i - 1]))
})

test('岸边镜像限制通道与频率，海面仅在港口高画质启用，反射相机不会递归', () => {
  for (const sea of [false, true]) {
    const scene = new T.Scene(),
      mirror = new T.Object3D(),
      camera = new T.PerspectiveCamera()
    let calls = 0,
      resolution
    mirror.getRenderTarget = () => ({
      setSize(w, h) {
        resolution = [w, h]
      },
    })
    mirror.onBeforeRender = () => calls++
    mirror.material = { uniforms: {} }
    const u = weatherMirror(mirror, sea)
    scene.add(mirror)
    const frame = (t, q = 2, target = null) => {
      updateNature(scene, t, { rain: 0.83, wind: 1 }, q)
      mirror.onBeforeRender({ getRenderTarget: () => target }, scene, camera)
    }
    camera.position.set(218, 5, 183)
    frame(0, 0)
    assert.equal(calls, 0)
    frame(0.1, 1)
    assert.equal(calls, sea ? 0 : 1)
    if (sea) {
      frame(0.2)
      assert.equal(calls, 0)
      camera.position.set(122, 5, 1067)
    }
    calls = 0
    frame(0.5)
    frame(0.51)
    assert.equal(calls, 1)
    assert.equal(u.showers.value, 0.83)
    assert.equal(u.mirrorWeight.value, 1)
    assert.deepEqual(resolution, [736, 460])
    frame(0.7, 3)
    assert(calls === 2 && resolution[0] > 736)
    frame(0.8, 3, {})
    assert.equal(calls, 2)
    assert.equal(u.mirrorWeight.value, 0)
  }
})

test('科考船双桨尾迹沿实际航迹延迟消散，折返或瞬移不在两点之间画直线', () => {
  const scene = new T.Scene()
  const move = createSternTrail(scene, -0.9)
  const foam = scene.children[0],
    geo = foam.geometry
  const wake = new T.Vector4(127, 1050, 0, 0.82)
  move(0, wake)
  assert(!foam.visible)
  for (let n = 1; n < 17; n++) {
    wake.y -= 1
    move(n * 0.2, wake)
  }
  assert(foam.visible)
  assert.equal(geo.drawRange.count, 16 * 24)
  const pos = geo.attributes.position
  assert(pos.getZ(1) > 1065)
  assert(pos.getX(1) < 127 && pos.getX(4) > 127)
  wake.z = Math.PI / 2
  wake.x -= 1
  move(3.4, wake)
  assert(pos.getZ(1) > 1065)
  assert(pos.getX(17 * 6 + 1) > 140)
  wake.w = 0
  move(3.6, wake)
  assert(foam.visible)
  move(13, wake)
  assert(!foam.visible)
  wake.w = 0.47
  move(13.2, wake)
  move(13.4, wake)
  assert(foam.visible)
  wake.x = 900
  move(13.6, wake)
  assert(!foam.visible)
})
