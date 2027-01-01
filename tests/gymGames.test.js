import test from 'node:test'
import assert from 'node:assert/strict'
import { closestStation } from '../src/gymFloor.js'
import { billiardsMatch, radius, collide, cueGuide, halfX, halfZ, shotLimit } from '../src/billiards.js'
import { swimmingMatch, lanePose, raceLength, lap, rivalTime } from '../src/swimming.js'

test('体育馆一楼门厅通向两个练习馆，原有项目和楼梯互不遮挡', () => {
  const action = (x, z, gym = true) => closestStation({ x, z, e: { gym } })?.id
  assert.equal(action(-16.8, -2.45), 'billiards')
  assert.equal(action(16.8, -2.45), 'swim')
  assert.equal(action(-15, -6.95), 'pingpong')
  assert.equal(action(16.8, -2.45, false), undefined)
  assert.equal(action(0, -2.45), undefined)
  assert.equal(action(13, -21), undefined)
})
test('等质量球沿碰撞法线传递动量，并有小量能量损失', () => {
  const a = { x: 0, z: 0, vx: 2, vz: 0.14 },
    b = { x: radius * 1.99, z: 0, vx: 0, vz: 0 }
  assert(collide(a, b) > 1.94)
  assert.equal(a.vx + b.vx, 2)
  assert.equal(a.vz, 0.14)
  assert.equal(b.vz, 0)
  assert(a.vx > 0 && a.vx < 0.1)
  assert(b.x - a.x >= 2 * radius)
  assert.equal(collide(a, b), 0)
})
test('台球击球需蓄力，禁止二次击打或越过彩球瞄准，慢帧和快帧结果一致', () => {
  const positions = []
  for (const dt of [0.1, 1 / 60, 0.01749]) {
    const g = billiardsMatch()
    assert.equal(g.strike(), false)
    assert.equal(cueGuide(g.s).target.n, 1)
    g.charge()
    g.cancel()
    assert.equal(g.s.phase, 'ready')
    g.charge()
    g.update(1)
    assert(g.strike())
    assert(!g.strike())
    for (let i = 0; i < 7 / dt; i++) g.update(dt)
    assert.equal(g.s.phase, 'ready')
    assert.equal(g.s.shots, 1)
    assert.equal(g.s.remaining, 4)
    assert.equal(g.s.score, 100)
    positions.push(g.s.balls)
    for (const b of g.s.balls.filter((b) => !b.down)) {
      assert(Math.abs(b.x) <= halfX - radius + 0.0001)
      assert(Math.abs(b.z) <= halfZ - radius + 0.0001)
    }
  }
  assert.deepEqual(positions[0], positions[1])
  assert.deepEqual(positions[0], positions[2])
})
test('黑 8 早进重新摆位，最后一杆清台可胜出', () => {
  for (const early of [true, false]) {
    const g = billiardsMatch(),
      s = g.s
    const black = s.balls.find((b) => b.n === 8)
    s.balls[0].x = 0
    s.balls[0].z = 0.35
    black.x = 0
    black.z = 0
    s.remaining = early ? 5 : 0
    s.score = 100
    if (!early) {
      for (const b of s.balls.filter((v) => v.n && v.n !== 8)) b.down = true
      s.shots = shotLimit - 1
    }
    s.angle = -Math.PI / 2
    g.charge()
    g.update(0.5)
    g.strike()
    g.update(7)
    assert.equal(s.phase, early ? 'ready' : 'won')
    assert.equal(black.down, !early)
    assert.equal(s.score, early ? 70 : 300)
  }
})
test('白球落袋后重新摆位，不碰目标且用尽杆数判负', () => {
  const g = billiardsMatch(),
    s = g.s
  s.balls[0].x = 0
  s.angle = -Math.PI / 2
  s.score = 100
  g.charge()
  g.update(0.3)
  g.strike()
  g.update(6)
  assert(!s.balls[0].down)
  assert.equal(s.score, 70)
  assert.match(s.text, /白球/)
  s.shots = shotLimit - 1
  g.charge()
  g.strike()
  g.update(6)
  assert.equal(s.phase, 'lost')
})
test('自由泳待机不计时，同侧连按或抢拍不能额外提速，停止划水会减速', () => {
  const g = swimmingMatch(),
    s = g.s
  g.update(0.1)
  assert.equal(s.elapsed, 0)
  g.paddle(-1)
  g.paddle(1)
  assert.equal(s.strokes, 1)
  g.update(0.48)
  g.paddle(-1)
  assert.equal(s.strokes, 1)
  const before = s.speed
  g.paddle(1)
  assert(s.speed > before)
  for (let i = 0; i < 100; i++) g.update(0.05)
  assert(s.speed < 0.02)
  assert.equal(s.chain, 0)
})
test('完成 25 米转身和 50 米触壁，按节拍可超过陪练，失误后也可完成', () => {
  for (const quick of [true, false]) {
    const g = swimmingMatch(),
      s = g.s
    let turns = 0
    for (let j = 0; j < 140 && s.travel < raceLength; j++) {
      g.paddle(j % 2 ? 1 : -1)
      for (let i = 0; i < (quick ? 11 : 19); i++) {
        const prev = s.phase
        g.update(0.05)
        if (prev !== 'turn' && s.phase === 'turn') {
          assert.equal(s.travel, lap)
          turns++
          if (quick) g.push()
        }
      }
    }
    assert.equal(turns, 1)
    assert.equal(s.phase, quick ? 'won' : 'lost')
    assert.equal(s.elapsed < rivalTime, quick)
    assert.equal(s.boost, quick)
    assert.equal(s.travel, raceLength)
    assert.equal(lanePose(s.travel).z, lanePose(0).z)
    assert.equal(lanePose(s.travel).dir, -1)
    const done = s.elapsed
    g.paddle(-1)
    g.update(0.1)
    assert.equal(s.elapsed, done)
  }
})
