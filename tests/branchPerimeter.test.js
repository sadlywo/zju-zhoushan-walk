import test from 'node:test'
import assert from 'node:assert/strict'
import { branchPerimeter, forecourtRadius } from '../src/branchPerimeter.js'
import { prepareCampus } from '../src/branches/campus.js'
import { xixi } from '../src/branches/xixi.js'
import { huajiachi } from '../src/branches/huajiachi.js'
import { buildPerimeter } from '../src/perimeter.js'
import { moveWithCollisions } from '../src/walker.js'
import { inside } from '../src/grounds.js'

for (const source of [xixi, huajiachi]) {
  const campus = prepareCampus(source)
  const { paths, gates, rails } = branchPerimeter(campus)
  const walls = []
  const near = buildPerimeter({
    box() {},
    obstacle(x, z, w, d, rot, h) { walls.push({ x, z, w, d, rot, h }) },
  }, paths, gates, rails)

  test(campus.name + '的门外护栏位于可活动广场外沿，接回两端围墙', () => {
    assert.equal(rails.length, 1)
    const [, x, z] = campus.stops[0]
    const arc = rails[0]
    for (const [u, v] of arc.slice(1, -1)) {
      assert.ok(Math.abs(Math.hypot(u - x, v - z) - forecourtRadius) < 1e-5)
      assert.ok(!inside(u, v, campus.data.boundary))
      assert.ok(near(u, v, 1))
    }
    for (const [u, v] of [arc[0], arc.at(-1)])
      assert.ok(paths.flat().some(([a, b]) => Math.hypot(a - u, b - v) < 1e-5))
    for (const [, u, v] of campus.stops) {
      const p = { x: u, z: v }
      moveWithCollisions(p, 0, 0, walls)
      assert.ok(Math.hypot(p.x - u, p.z - v) < .001)
      assert.ok(!near(u, v, 5))
    }
  })

  test(campus.name + '的校门可通行，穿过门线时显示提醒，门外有实体护栏', () => {
    const [, x, z, yaw] = campus.stops[0]
    const dx = Math.sin(yaw), dz = -Math.cos(yaw)
    const p = { x, z }
    let crossed = false
    for (let i = 1; i <= 30; i++) {
      moveWithCollisions(p, dx, dz, walls)
      assert.ok(Math.hypot(p.x - x - i * dx, p.z - z - i * dz) < .001)
      if (near(p.x, p.z, 3)) crossed = true
    }
    assert.ok(crossed)
    moveWithCollisions(p, -60 * dx, -60 * dz, walls)
    assert.ok(near(p.x, p.z, 1))
    assert.ok(Math.hypot(x - p.x, z - p.z) < forecourtRadius)
  })
}
