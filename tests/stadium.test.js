import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { ground, makeSurfaceIndex } from '../src/grounds.js'
import {
  buildStadium,
  fieldPoint,
  insideStadium,
  stadiumApron,
  stadiumTerrain,
  STRAIGHT,
  TRACK_Y,
} from '../src/stadium.js'
import { moveWithCollisions } from '../src/walker.js'

const colliders = []
const surface = makeSurfaceIndex().height
const material = new T.MeshBasicMaterial({ side: T.DoubleSide })
const groundMesh = new T.Mesh(stadiumTerrain(3100), material)
const floors = [groundMesh, new T.Mesh(stadiumApron(), material)]
const noop = () => {}
buildStadium({
  box(x, y, z, w, h, d, color, angle) {
    if (w < 5 || d < 0.4 || y > 0) return
    floors.push(new T.Mesh(new T.BoxGeometry(w, h, d).rotateY(angle).translate(x, y, z), material))
  },
  grouped(g) {
    if (g.type === 'ExtrudeGeometry') floors.push(new T.Mesh(g, material))
  },
  obstacle(x, z, w, d, rot, h) {
    colliders.push({ x, z, w, d, rot, h })
  },
  sign: noop,
  poster: noop,
})
function point(u, v) {
  const [x, z] = fieldPoint(u, v)
  return new T.Vector3(x, surface(x, z), z)
}
const down = new T.Vector3(0, -1, 0)
function ray(p) {
  return new T.Raycaster(new T.Vector3(p.x, 2, p.z), down)
}

test('草地网格挖空田径场和看台，边界外保留连续地表', () => {
  for (let x = -98; x <= 98; x += 4) {
    for (let z = -63; z <= 63; z += 3) {
      const p = point(x, z)
      const hole = ray(p).intersectObject(groundMesh).length === 0
      assert.equal(hole, insideStadium(p.x, p.z), `(${x}, ${z})`)
      if (hole) assert.equal(p.y, ground(p.x, p.z))
    }
  }
  assert(TRACK_Y < -3)
  assert.equal(point(0, 0).y, TRACK_Y)
  const spawn = point(37, 47.5)
  assert.equal(spawn.y, TRACK_Y)
  assert(moveWithCollisions(spawn.clone(), 0, 0, colliders).equals(spawn))
})

// Traverse short steps using the production player radius and check the
// visible surface underfoot, including both endpoints of every flight.
function traverse(route) {
  const p = point(...route[0])
  assert.equal(p.y, TRACK_Y)
  for (const dest of route.slice(1)) {
    const end = point(...dest)
    const steps = Math.ceil(p.distanceTo(end) / 0.16)
    const dx = (end.x - p.x) / steps,
      dz = (end.z - p.z) / steps
    for (let i = 0; i < steps; i++) {
      moveWithCollisions(p, dx, dz, colliders)
      const y = surface(p.x, p.z)
      assert(Math.abs(y - p.y) <= 0.163, '行走时不能出现超过一级台阶的高度跳变')
      p.y = y
      const hit = ray(p).intersectObjects(floors)[0]
      assert(hit && Math.abs(hit.point.y - y) < 0.013, `脚下网格高度不符 ${p.toArray()}`)
    }
    assert(p.distanceTo(end) < 1e-6, `通路被阻挡 ${dest}`)
  }
  assert.equal(p.y, TRACK_Y)
}

test('四条侧梯和看台中部主梯均能从跑道步行到校道并原路返回', () => {
  for (const side of [-1, 1]) {
    for (const x of side < 0 ? [-38, 0, 38] : [-38, 38]) {
      const start = [x, 47.52 * side]
      const top = [x, 61.8 * side]
      assert(point(...top).y > -0.01)
      traverse([start, top, start])
    }
  }
})

test('沿缓坡从低处入口到地面平台往返，全程净空且没有落差', () => {
  const ascent = [
    [-29, 47.7],
    [-29, 54.6],
    [29, 54.6],
    [29, 61.8],
  ]
  assert(point(0, 54.6).y < -1.6)
  assert(point(...ascent.at(-1)).y > -0.01)
  traverse([...ascent, ...ascent.slice(0, -1).reverse()])
})

test('两端弧形围墙的面板与接缝、坡道两侧护栏和看台均不能穿越', () => {
  function check(a, b) {
    const p = point(...a),
      end = point(...b)
    moveWithCollisions(p, end.x - p.x, end.z - p.z, colliders)
    assert(Math.hypot(p.x - end.x, p.z - end.z) > 0.7, `穿过护栏 ${a}→${b}`)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 96; i++) {
      const angle = (i * Math.PI) / 96
      const at = (r) => [s * (STRAIGHT + r * Math.sin(angle)), r * Math.cos(angle)]
      const outer = at(52)
      // The two endpoints join the outside stair rail. Start on pavement
      // beside the rail, not inside the wall at the end of the flight.
      if (i === 0 || i === 96) outer[0] += s * 0.68
      check(at(47.5), outer)
      check(outer, at(47.5))
    }
    check([s * 18, -48], [s * 18, -60])
    check([s * 13, 49], [s * 13, 52])
    check([s * 13, 60], [s * 13, 57])
  }
})
