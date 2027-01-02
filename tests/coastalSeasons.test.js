import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { coastalRenderer, shadowDue } from '../src/coastalRender.js'
import { climate, updateNature } from '../src/nature.js'
import { flurries, leafCycle } from '../src/seasonNature.js'
import { weatherMirror } from '../src/waterWeather.js'

test('同一场降水按学季切换雨雪，室内停雪，离开冬季后水面恢复涟漪', () => {
  const scene = new T.Scene()
  const update = flurries(scene)
  const u = climate(scene)
  const snow = scene.children[0]
  for (const [i, name] of ['spring', 'summer', 'autumn', 'winter', 'spring'].entries()) {
    updateNature(scene, i, { rain: 0.83 }, 2, name)
    update(true, 2)
    assert.equal(u.seasonTurn.value, i % 4)
    assert.equal(snow.visible, name === 'winter')
    assert.equal(u.snow.value + u.showers.value, 0.83)
    if (snow.visible) {
      const count = snow.geometry.drawRange.count
      update(true, 0)
      assert(snow.geometry.drawRange.count > 0 && count > snow.geometry.drawRange.count)
      assert.equal(u.showers.value, 0)
      update(false, 2)
      assert.equal(snow.visible, false)
    }
  }
  assert(leafCycle('ginkgo').drop.includes('branchAge'))
  assert.equal(leafCycle('pine').drop, '')
})

test('只允许主画布或主颜色缓冲触发水面镜像，触屏端缩减尺寸并限频', () => {
  const mirror = new T.Object3D(),
    scene = new T.Scene()
  const camera = new T.PerspectiveCamera()
  camera.position.y = 9
  let width = 0,
    calls = 0,
    active = { isCoastalFrame: true }
  mirror.getRenderTarget = () => ({
    setSize(w) {
      width = w
    },
  })
  mirror.onBeforeRender = () => calls++
  mirror.material = { uniforms: {} }
  const u = weatherMirror(mirror)
  scene.add(mirror)
  const draw = () => mirror.onBeforeRender({ getRenderTarget: () => active }, scene, camera)
  draw()
  assert.equal(width, 736)
  u.handheld.value = 1
  draw()
  assert(width < 500)
  u.elapsed.value = 0.05
  draw()
  assert.equal(calls, 2)
  active = {}
  u.elapsed.value = 1
  draw()
  assert.equal(calls, 2)
})

test('阴影更新独立于刷新率，切换相机立即更新，移动端和活动图层不申请全屏 HDR 缓冲', () => {
  assert(shadowDue(42, 0, 2, false))
  assert(!shadowDue(42, 0, 2, true))
  const camera = new T.PerspectiveCamera()
  const scene = new T.Scene()
  const light = new T.DirectionalLight()
  const draws = []
  let target = null
  const renderer = {
    extensions: { has: () => true },
    capabilities: { maxSamples: 4 },
    getDrawingBufferSize: (v) => v.set(480, 270),
    setRenderTarget: (t) => (target = t),
    render: () => draws.push(target),
  }
  for (const mobile of [true, false]) {
    draws.length = 0
    camera.layers.set(0)
    const pass = coastalRenderer(renderer, mobile)
    pass.configure(3, light)
    pass.render(scene, camera)
    assert.equal(draws.length, mobile ? 1 : 2)
    if (!mobile) {
      assert(draws[0].depthTexture)
      assert.equal(draws[0].width, 480)
      assert.equal(draws[0].samples, 2)
    }
    assert.equal(target, null)
    draws.length = 0
    light.shadow.needsUpdate = false
    camera.layers.set(24)
    pass.render(scene, camera)
    assert.equal(light.shadow.needsUpdate, true)
    assert.deepEqual(draws, [null])
    pass.configure(1, light)
    camera.layers.set(0)
    draws.length = 0
    pass.render(scene, camera)
    assert.deepEqual(draws, [null])
  }
})
