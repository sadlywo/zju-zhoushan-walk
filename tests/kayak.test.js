import assert from 'node:assert/strict'
import test from 'node:test'
import { createPaddling, crossed, gates, landing, onWater, WATER } from '../src/kayak.js'
import { PIER } from '../src/locations.js'
import campus from '../src/osm.json' with { type: 'json' }
import { inside } from '../src/grounds.js'

function board(index = 0) {
  const play = createPaddling()
  const boat = play.boats[index]
  assert(play.enter(boat))
  return {
    ...play,
    boat,
    p: boat.position,
    paddle: (dt, v = 0, u = 0, brake = false) => play.drive(boat, dt, v, u, brake),
  }
}

test('三处泊位均可出发，直行通过第一道浮标，返回原泊位后可换艇', () => {
  const game = createPaddling()
  assert.equal(game.boats.length, 3)
  const berths = game.boats.map((b) => b.position.clone())
  assert.equal(new Set(berths.map((p) => p.x)).size, 3)
  for (const [i, b] of game.boats.entries()) {
    assert.equal(b.position.y, WATER)
    assert(onWater(b.position.x, b.position.z))
    assert(game.enter(b))
    const other = game.boats[(i + 1) % 3]
    assert(!game.enter(other))
    game.challenge()
    game.drive(other, 2, 1, 0, false)
    assert.equal(other.distance, 0)
    game.drive(b, 8, 1, 0, false)
    assert.equal(game.race.next, 1)
    assert(b.position.z < gates[0].z)
    assert.deepEqual(game.exit(b), { ...PIER, x: b.berth })
    assert(!inside(landing(b).x, landing(b).z, campus.water[0].points))
    assert.equal(game.current, null)
    assert.deepEqual(game.race, { next: -1, started: false, elapsed: 0 })
    assert.deepEqual(
      game.boats.map((o) => o.position),
      berths,
    )
    assert.equal(b.speed, 0)
  }
})

test('划桨加速，松手滑行，压桨停艇，倒划与转向方向正确', () => {
  for (const turn of [-1, 1]) {
    const { p, boat, paddle } = board()
    paddle(2, 1)
    const { speed, distance } = boat
    assert(speed > 2 && boat.effort > 0.9 && boat.phase > 0)
    paddle(1)
    assert(boat.speed > 0 && boat.speed < speed)
    assert(boat.distance > distance && boat.effort < 0.05)
    paddle(1.5, 1, 0, true)
    assert(boat.speed === 0 && boat.brake)
    const z = p.z,
      phase = boat.phase
    paddle(1, -1)
    assert(p.z > z && boat.speed < 0 && boat.phase < phase)
    paddle(1.5, 0, 0, true)
    const x = p.x
    paddle(1, 0, turn)
    assert(boat.yaw * turn > 1)
    paddle(1, 1)
    assert((p.x - x) * turn > 0.5)
  }
})

test('连续向岸边划行不能上岸，艇首尾在水上且可退回', () => {
  const { p, boat, paddle } = board()
  const polygon = campus.water[0].points
  for (let i = 0; i < 150; i++) {
    paddle(0.25, 1)
    assert(onWater(p.x, p.z))
    assert(inside(p.x, p.z - 2.23, polygon))
    assert(inside(p.x, p.z + 2.13, polygon))
  }
  assert(p.z < 136 && Math.abs(boat.speed) < 0.01)
  const edge = p.z
  paddle(2, -1)
  assert(p.z > edge + 1)
})

test('正划、倒划均在浮标前停下，艇首尾不穿杆，转弯可脱困', () => {
  for (const side of [-1, 1])
    for (const direction of [-1, 1]) {
      const { p, boat, paddle } = board()
      const x = gates[0].x + side * 3.8,
        z = gates[0].z
      p.set(x, WATER, z + direction * 9)
      paddle(8, direction)
      const clearance = (p.z - z) * direction - (direction > 0 ? 2.23 : 2.13)
      assert(clearance >= 0.275 && clearance < 0.5)
      assert(Math.abs(boat.speed) < 0.01)
      paddle(1, 0, side)
      paddle(3, direction)
      assert(Math.abs(p.x - x) > 3 && Math.abs(boat.speed) > 1)
    }
})

test('浮标贴近船侧时原地转向，旋转中的艇身不能扫过浮标', () => {
  const { p, boat, paddle } = board()
  const x = gates[0].x + 3.8,
    z = gates[0].z
  p.set(x - 0.82, WATER, z)
  for (let i = 0; i < 120; i++) {
    paddle(1 / 60, 0, 1)
    const s = Math.sin(boat.yaw),
      c = Math.cos(boat.yaw)
    for (let k = -2.13; k <= 2.23; k += 0.05) {
      const half = 0.39 * (1 - (Math.abs(k) / (k < 0 ? 2.13 : 2.23)) ** 2.35)
      assert(Math.hypot(p.x + s * k - x, p.z - c * k - z) >= half + 0.275)
    }
  }
  assert(boat.yaw > Math.PI * 0.85)
})

test('斜向浮标按实际穿越时刻判定，从反面补划有效，擦线和绕杆不计', () => {
  for (const g of gates) {
    function cross(side, a, b) {
      const c = Math.cos(g.yaw),
        s = Math.sin(g.yaw)
      const x = g.x + side * c,
        z = g.z + side * s
      return crossed(g, x + a * s, z - a * c, { x: x + b * s, z: z - b * c })
    }
    assert(Math.abs(cross(0, -1, 3) - 0.25) < 1e-9)
    assert(Math.abs(cross(-2, 3, -1) - 0.75) < 1e-9)
    assert.equal(cross(4, -1, 1), null)
    assert.equal(cross(0, -2, -1), null)
    assert.equal(cross(0, 0, 0), null)
  }
})

test('只用划桨和转向输入穿过六道浮标，起划计时，冲线锁定，支持重试和退出', () => {
  assert.equal(gates.length, 6)
  for (const [index, dt] of [1 / 60, 1 / 30, 0.1].entries()) {
    const { p, boat, race, paddle, challenge } = board(index)
    const berth = p.clone()
    challenge()
    paddle(2)
    assert.deepEqual(race, { next: 0, elapsed: 0, started: false })
    const visited = []
    let elapsed = 0
    while (gates[race.next] && elapsed < 90) {
      const gate = gates[race.next]
      const error = Math.atan2(gate.x - p.x, p.z - gate.z) - boat.yaw
      const delta = Math.atan2(Math.sin(error), Math.cos(error))
      const before = race.next
      paddle(dt, Math.abs(delta) > 0.7 ? 0.5 : 1, Math.max(-1, Math.min(1, 2 * delta)))
      elapsed += dt
      assert(onWater(p.x, p.z))
      assert(race.started)
      if (race.next !== before) visited.push(race.next)
    }
    assert.deepEqual(visited, [1, 2, 3, 4, 5, 6])
    const result = race.elapsed
    assert(result > elapsed - dt - 1e-7 && result <= elapsed + 1e-7)
    assert(boat.distance > 170)
    paddle(2, 1)
    assert.equal(race.elapsed, result)
    challenge()
    assert.deepEqual(p, berth)
    assert.deepEqual(race, { next: 0, elapsed: 0, started: false })
    paddle(2, 1)
    const location = p.clone()
    challenge()
    assert.deepEqual(race, { next: -1, elapsed: 0, started: false })
    assert.deepEqual(p, location)
  }
})
