import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { makeKit } from '../src/kit.js'
import { buildPerimeter, eastGate, zhoushanPerimeter } from '../src/perimeter.js'
import { northGate, northPoint } from '../src/northGate.js'
import { southGate } from '../src/centralAxis.js'
import { driving } from '../src/traffic.js'
import { moveWithCollisions } from '../src/walker.js'

const scene = new T.Scene()
const kit = makeKit(scene, null, {
  brick: new T.MeshLambertMaterial(),
  stone: new T.MeshLambertMaterial(),
  glass: new T.MeshPhongMaterial(),
  tiles: new T.Texture(),
})
const { paths, gates, rails } = zhoushanPerimeter(campus.boundary)
const nearEdge = buildPerimeter(kit, paths, gates, rails)
kit.finish()

test('沿墙和门外护栏的每段都具备可见模型、实体碰撞与接近提醒', () => {
  assert(scene.children.every(m => m.isInstancedMesh))
  const visible = new T.Matrix4()
  const models = []
  for (const m of scene.children) {
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, visible)
      assert(visible.elements.every(Number.isFinite))
      const [x, z] = [visible.elements[12], visible.elements[14]]
      const width = Math.hypot(visible.elements[0], visible.elements[2])
      if (width > 1) models.push({ x, z, width })
    }
  }
  // Isolate geometric collision from the fallback polygon containment test.
  const { blocked } = driving(kit, { drivable: () => true }, () => 0, [])
  for (const line of [...paths, ...rails]) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1], [c, d] = line[i]
      const x = (a + c) / 2, z = (b + d) / 2
      const length = Math.hypot(c - a, d - b)
      const dx = (d - b) / length, dz = (a - c) / length
      assert(models.some(m => Math.hypot(x - m.x, z - m.z) < .001 && Math.abs(m.width - length) < .001))
      assert(nearEdge(x + 3 * dx, z + 3 * dz, 5))
      assert(blocked({x, z, w: 2, d: 4.7, rot: Math.atan2(dx, dz)}, null, []))
      const p = {x: x + 2 * dx, z: z + 2 * dz}
      moveWithCollisions(p, -4 * dx, -4 * dz, kit.colliders)
      assert((p.x - x) * dx + (p.z - z) * dz > .38, '穿墙 ' + [x, z])
    }
  }
})

test('入校与出校通道均可步行驾车，东海实验室与南门之间保留双向车道', () => {
  const noop = () => {}
  const gateKit = { ...kit, colliders: kit.colliders.slice(), sign: noop }
  gateKit.obstacle = (x, z, w, d, rot, h) => gateKit.colliders.push({ x, z, w, d, rot, h })
  southGate(gateKit, noop)
  northGate(gateKit)
  eastGate(gateKit)
  const { blocked } = driving(gateKit, campus, () => 0, [])
  const lane = ([x, z], [a, b]) => {
    const rot = Math.atan2(a - x, b - z)
    const p = { x, z }
    moveWithCollisions(p, a - x, b - z, gateKit.colliders)
    assert(Math.hypot(p.x - a, p.z - b) < .001)
    for (let i = 0; i <= 120; i++) {
      const probe = { x: x + (a - x) * i / 120, z: z + (b - z) * i / 120, rot, w: 2, d: 4.8 }
      assert(!blocked(probe, null, []), '车道被阻断 ' + [probe.x, probe.z])
    }
  }
  for (const x of [-20.7, 14.7]) lane([x, 270], [x, 325])
  for (const x of [-18, 12]) lane([x, 320], [x, 380])
  for (const u of [-5.4, 5.4]) lane(northPoint(u, 15), northPoint(u, -21))
  for (const z of [-3, 21]) lane([412, z], [444, z])
})

test('校门两侧有提示，出生点、实验室、球场和校内道路不会常驻提示', () => {
  for (const [x, z] of [[-21, 285], [14, 292], northPoint(5.4, 4), [429, 21], [447, 9]])
    assert(nearEdge(x, z, 5))
  for (const [x, z] of [[-3, 319], [-3, 377], [244, -90], [0, 74], [-70, 280], [-10.9, -407]])
    assert(!nearEdge(x, z, 5))
})
