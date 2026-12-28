import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import {
  buildDonghai,
  donghaiFootprints,
  donghaiGround,
  donghaiPrograms,
  furnishDonghai,
  inDonghai,
} from '../src/donghai.js'
import { ground, makeSurfaceIndex } from '../src/grounds.js'
import { moveWithCollisions } from '../src/walker.js'

const noop = () => {}
const walls = []
const kit = {
  box: noop,
  sign: noop,
  cylinder: noop,
  mesh: noop,
  grouped: noop,
  obstacle(x, z, w, d, rot, h) {
    walls.push({ x, z, w, d, rot, h })
  },
}
const entries = []
buildDonghai(kit, entries, ground)

test('南门到东海实验室的跨路步道、两侧车道和连桥下方均可通行', () => {
  const surface = makeSurfaceIndex()
  donghaiGround(kit, surface)
  for (const [x, start, end, radius] of [
    [-3, 325, 405, 0.38],
    [-18, 326.5, 390, 1.25],
    [12, 326.5, 390, 1.25],
    [33, 390, 471, 1.25],
  ]) {
    const pos = new Vector3(x, 0, start)
    for (let z = start; z < end; z += 0.25) {
      assert(inDonghai(x, z))
      assert(surface.height(x, z) < 0.09)
      moveWithCollisions(pos, 0, 0.25, walls, radius)
      assert(Math.abs(pos.x - x) < 0.001 && Math.abs(pos.z - z - 0.25) < 0.001)
    }
  }
  assert(surface.height(-3, 336) > 0.04)
  assert(!inDonghai(200, 400))
})

test('三栋楼的入口和六间展室与占地、标牌和行走路线一致', () => {
  assert.equal(entries.length, 3)
  const names = new Set()
  for (const e of entries) {
    const site = donghaiFootprints.find((s) => s.kind === e.kind)
    for (const [x, z] of site.points) assert(inDonghai(x, z))
    assert.equal(e.z, site.z - site.d / 2)
    const p = new Vector3(e.x, 0, e.z - 10)
    moveWithCollisions(p, 0, 20, walls)
    assert.equal(p.z.toFixed(3), (e.z + 10).toFixed(3))
    for (const side of [-1, 1]) {
      const fixtures = []
      furnishDonghai(
        {
          ...kit,
          sign(name) {
            assert.equal(name, donghaiPrograms[e.kind][+(side > 0)])
            names.add(name)
          },
          obstacle(x, z, w, d, rot, h) {
            fixtures.push({ x, z, w, d, rot, h })
          },
        },
        e.kind,
        side,
      )
      assert(fixtures.length >= 3)
      const visitor = new Vector3(0, 0, 5)
      moveWithCollisions(visitor, 0, -6.175, fixtures)
      assert(Math.abs(visitor.z + 1.175) < 0.001)
    }
  }
  assert.equal(names.size, 6)
})
