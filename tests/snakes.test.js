import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { ground, inside } from '../src/grounds.js'
import { createSnakes, snakeStart, snakeSites } from '../src/snakes.js'

test('草丛偶遇点在校园绿地，整段轨迹避开水域、楼房与山坡', () => {
  for (const [x, z, a] of snakeSites) {
    for (let t = -5; t <= 5; t += 0.25)
      for (const v of [-0.28, 0.28]) {
        const X = x + t * Math.cos(a) + v * Math.sin(a),
          Z = z - t * Math.sin(a) + v * Math.cos(a)
        assert.ok(inside(X, Z, campus.boundary))
        assert.equal(ground(X, Z), 0)
        assert.ok(
          campus.green.some((r) => inside(X, Z, r.points)),
          X + ' / ' + Z,
        )
        assert.ok(![...campus.water, ...campus.buildings].some((r) => inside(X, Z, r.points)))
      }
  }
})

test('普通偶遇会限频和换地点，远处不建模，同一时刻只出现一条', () => {
  const scene = new Scene()
  const visitor = createSnakes(scene, ground, () => 0, false)
  const player = new Vector3(0, 0, 0)
  const tick = (t) => {
    for (let i = 0; i < t * 10; i++) visitor.update(0.1, player)
  }
  tick(36)
  assert.equal(scene.children.length, 0)
  player.set(33, 0, 132)
  tick(6)
  assert.equal(visitor.active, true)
  assert.equal(scene.children.length, 1)
  const snake = scene.children[0]
  player.set(0, 0, 0)
  tick(1)
  assert.equal(snake.visible, false)
  player.set(192, 0, 0)
  tick(30)
  assert.equal(visitor.active, false)
  tick(7)
  assert.equal(scene.children.length, 1)
  assert.equal(snake.visible, true)
  assert.equal(snake.position.x, 192)
})

test('近看小蛇可见鳞片、吐信与抬头，各截面沿同一路径运动且保持弧长', () => {
  const scene = new Scene()
  const visitor = createSnakes(
    scene,
    () => 0.08,
    () => 0,
    true,
  )
  const player = new Vector3(snakeStart[0], 0, snakeStart[1])
  visitor.update(0.01, player)
  const skull = scene.getObjectByName('蛇首')
  const body = scene.getObjectByName('腹鳞与背鳞')
  const tongue = scene.getObjectByName('分叉舌')
  assert.ok(body.material.map.image.width >= 1024 && body.material.bumpMap)
  const position = body.geometry.attributes.position
  const p = new Vector3(),
    q = new Vector3(),
    last = new Vector3()
  const start = skull.position.clone()
  const visible = new Set()
  for (let i = 0; i < 60; i++) {
    visitor.update(0.08, player)
    visible.add(tongue.visible)
    let len = 0
    for (let j = 0; j < position.count; j += 33) {
      p.fromBufferAttribute(position, j + 8)
      q.fromBufferAttribute(position, j + 24)
      p.lerp(q, 0.5)
      if (j > 0) len += p.distanceTo(last)
      last.copy(p)
      assert.ok(p.y > 0.079)
    }
    assert.ok(len > 1.071 && len < 1.12, len)
  }
  assert.equal(visible.size, 2)
  assert.ok(skull.position.distanceTo(start) > 0.31)
  assert.ok(skull.position.y > start.y + 0.02)
  for (let i = 0; i < 300; i++) visitor.update(0.1, player)
  assert.equal(visitor.active, false)
})
