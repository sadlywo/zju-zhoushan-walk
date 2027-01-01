import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createOceanLabScene } from '../src/oceanLabScene.js'
import { instrument, dopplerAxes } from '../src/oceanGear.js'
import { profileSpeeds } from '../src/oceanGearSection.js'
import { stations, readLab } from '../src/expedition.js'

function near(a, b, eps = 0.0001) {
  assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
}

test('CTD cage, ADCP head and sampling weight stack retain their measured diameters', () => {
  for (const [id, width] of [
    ['ctd', 0.991],
    ['current', 0.228],
    ['core', 0.28],
  ]) {
    const gear = instrument(id)
    const size = new T.Box3().setFromObject(gear.root).getSize(new T.Vector3())
    near(size.x, width)
    near(size.z, width)
    assert(size.y >= gear.height - 0.01)
    gear.root.traverse((part) => {
      if (!part.geometry) return
      assert(part.geometry.attributes.position.array.every(Number.isFinite))
      assert(part.geometry.attributes.normal.array.every(Number.isFinite))
    })
  }
})

test('One triggering line closes both lids of bottle 01, with other bottles still open', () => {
  const ctd = instrument('ctd')
  const top = ctd.root.getObjectByName('采水瓶 1 上盖')
  const bottom = ctd.root.getObjectByName('采水瓶 1 下盖')
  const other = ctd.root.getObjectByName('采水瓶 2 下盖')
  assert(top.rotation.x > 1.4 && bottom.rotation.x < -1.4)
  ctd.close(1)
  near(top.rotation.x, 0)
  near(bottom.rotation.x, 0)
  assert(other.rotation.x < -1.4)
  ctd.close(0)
  assert(top.rotation.x > 1.4 && bottom.rotation.x < -1.4)
})

test('Four Janus rays are equally inclined and pairwise opposite horizontally', () => {
  assert.equal(dopplerAxes.length, 4)
  for (let i = 0; i < 4; i++) {
    const a = dopplerAxes[i],
      b = dopplerAxes[(i + 2) % 4]
    near(a.length(), 1)
    near(Math.acos(-a.y), (20 * Math.PI) / 180)
    near(a.x + b.x, 0)
    near(a.z + b.z, 0)
  }
  near(
    profileSpeeds[1],
    readLab(
      stations.find((s) => s.id === 'current'),
      3,
      1,
    ).speed,
  )
})

test('Deck and isolated underwater views support replay, switching stations and camera restoration', () => {
  const scene = new T.Scene(),
    boat = new T.Group(),
    sky = new T.Color(0xabcded)
  scene.background = sky
  boat.position.set(500, -0.9, 1107)
  boat.rotation.y = 0.85
  scene.add(boat)
  const lesson = createOceanLabScene(scene, boat)
  const originalBoat = boat.position.clone()
  const cam = new T.PerspectiveCamera(64, 1, 0.055, 2700)
  cam.layers.enable(3)
  const mask = cam.layers.mask
  cam.position.set(15, 30, 18)
  cam.lookAt(boat.position)
  const eye = cam.position.clone(),
    q = cam.quaternion.clone()
  for (const aspect of [390 / 844, 1366 / 815]) {
    cam.aspect = aspect
    for (const s of stations) {
      lesson.show(s.id)
      for (const phase of [0, 1, 2, 3, 3, 0]) {
        for (const t of [0, 0.41, 0.78, 1]) {
          lesson.update(1 / 30, cam, phase, t, readLab(s, phase, t))
          const deck = phase === 0 || (s.id === 'ctd' && phase === 3 && t > 0.76)
          assert.equal(cam.layers.test(boat.layers), deck)
          assert.equal(scene.getObjectByName('水下教学剖面').visible, !deck)
          assert.equal(cam.view.enabled, true)
          near(cam.aspect, aspect)
          assert(cam.projectionMatrix.elements.every(Number.isFinite))
          assert(cam.matrixWorld.elements.every(Number.isFinite))
          assert.equal(scene.background, sky)
          assert(boat.position.equals(originalBoat))
        }
      }
      lesson.hide()
      lesson.hide()
      assert.equal(cam.layers.mask, mask)
      assert.equal(cam.view, null)
      near(cam.fov, 64)
      near(cam.near, 0.055)
      assert(cam.position.equals(eye))
      assert(cam.quaternion.equals(q))
      assert(!boat.getObjectByName('教学用艉架').visible)
      assert(!boat.getObjectByName('海面雷达回转扇区').visible)
    }
  }
})
