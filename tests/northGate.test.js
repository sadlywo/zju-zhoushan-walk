import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PlaneGeometry } from 'three'
import { architecture } from '../src/architecture.js'
import { ground, makeSurfaceIndex } from '../src/grounds.js'
import { inNorthPlaza, northPoint, northSquare } from '../src/northGate.js'
import { driving } from '../src/traffic.js'
import { moveWithCollisions } from '../src/walker.js'

const campus = JSON.parse(readFileSync(new URL('../src/osm.json', import.meta.url)))
const colliders = []
const noop = () => {}
const obstacle = (x, z, w, d, rot = 0, h = 2) => colliders.push({ x, z, w, d, rot, h })
architecture({ box: noop, roof: noop, cylinder: noop, mesh: noop, sign: noop, obstacle }, campus, ground)
const surfaces = makeSurfaceIndex()
northSquare({
  plane(x, z, w, d, y, _, angle) {
    surfaces.add(
      new PlaneGeometry(w, d)
        .rotateX(-Math.PI / 2)
        .rotateY(angle)
        .translate(x, y, z),
    )
  },
  flora: { tree: noop, shrub: noop },
  bench: (x, z, a) => obstacle(x, z, 1.82, 0.59, a),
  tree: (x, z) => obstacle(x, z, 0.34, 0.34),
  lamp: (x, z) => obstacle(x, z, 0.16, 0.16),
})

test('北门与两条 OSM 道路的校界交点对齐，门外广场保持有限范围', () => {
  for (const [id, u] of [
    [543898185, -5.4],
    [543898186, 5.4],
  ]) {
    const [x, z] = campus.roads.find((r) => r.id === id).points[1]
    const [a, b] = northPoint(u, 0)
    assert(Math.hypot(x - a, z - b) < 0.01)
  }
  assert(inNorthPlaza(...northPoint(-5.4, -22)))
  assert(!inNorthPlaza(...northPoint(0, -29)))
  assert(!inNorthPlaza(...northPoint(-34, -16)))
})

test('北门两侧六条人行通道可双向步行，中央门岗、门柱及校名墙有碰撞', () => {
  function walk(u, direction) {
    const [x, z] = northPoint(u, -10 * direction)
    const [a, b] = northPoint(u, 10 * direction)
    const p = { x, z }
    moveWithCollisions(p, a - x, b - z, colliders)
    return Math.hypot(p.x - a, p.z - b)
  }
  for (const direction of [-1, 1]) {
    assert(walk(0, direction) > 10)
    for (const side of [-1, 1]) {
      assert(walk(side * 9.21, direction) > 10)
      assert(walk(side * 21.2, direction) > 10)
      for (const lane of [10.83, 12.17, 13.51]) assert(walk(side * lane, direction) < 1e-5)
    }
  }
})

test('较大型乘用车可穿过北门、在门前街道掉头并回到对侧车道', () => {
  const { blocked } = driving({ colliders }, campus, surfaces.height, [])
  function drive(u, v, turn = 0) {
    const [x, z] = northPoint(u, v)
    const rot = -0.797 + turn
    assert(surfaces.height(x, z) > 0)
    assert(!blocked({ x, z, w: 2.1, d: 5, rot }, null, []), '北门通行受阻 ' + [u, v])
  }
  for (let v = 12; v >= -12; v -= 0.25) drive(5.4, v)
  for (let j = 0; j <= 64; j++) {
    const t = (j * Math.PI) / 64
    drive(5.4 * Math.cos(t), -12 - 5.4 * Math.sin(t), t)
  }
  for (let v = -12; v <= 12; v += 0.25) drive(-5.4, v)
})
