import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import {
  changeField,
  newField,
  fieldCoordinates,
  tickField,
  trackPlace,
  validField,
  kickOff,
} from '../src/fieldMatch.js'
import { createFieldSession } from '../src/fieldSession.js'
import { footballGeometry } from '../src/fieldBall.js'
import { stadiumHeight, STRAIGHT, TRACK_Y } from '../src/stadium.js'

const join = (state, id, game) => changeField(state, id, { type: 'join', game })
const input = (state, id, moving, sprint = false) => changeField(state, id, { type: 'input', moving, sprint })
function play(state, seconds, act = () => {}) {
  for (let i = 0; i < seconds * 10; i++) {
    act()
    tickField(state, 0.1)
  }
}

test('八条分道的弧长补偿、终点线、下沉场地与前进角匹配', () => {
  const state = newField()
  for (let i = 0; i < 8; i++) {
    assert.ok(join(state, String(i), 'race'))
    const runner = state.members[i]
    let last = trackPlace(runner, 0),
      total = 0
    for (let d = 0.25; d <= 400; d += 0.25) {
      const next = trackPlace(runner, d)
      const x = next.x - last.x,
        z = next.z - last.z
      assert.ok(x * Math.sin(last.yaw) - z * Math.cos(last.yaw) > 0.249)
      assert.equal(stadiumHeight(next.x, next.z), TRACK_Y)
      total += Math.hypot(x, z)
      last = next
    }
    assert.ok(Math.abs(total - 400) < 0.002)
    assert.ok(Math.abs(fieldCoordinates(last, last.yaw).u - STRAIGHT) < 1e-6)
  }
  assert.equal(join(state, 'extra', 'race'), false)
})

test('400 米不能抢跑，冲刺消耗体力，终点按真实用时排名，支持重赛', () => {
  const state = newField()
  join(state, 'a', 'race')
  join(state, 'b', 'race')
  const [a, b] = state.members
  const move = () => {
    input(state, 'a', true)
    input(state, 'b', true, true)
  }
  assert.equal(changeField(state, 'b', { type: 'start' }), false)
  assert.ok(changeField(state, 'a', { type: 'start' }))
  assert.equal(join(state, 'c', 'race'), false)
  play(state, 2.8, move)
  assert.equal(b.distance, 0)
  play(state, 8.5, move)
  assert.ok(b.distance > a.distance && b.tired)
  play(state, 48, move)
  assert.equal(state.stage, 'results')
  assert.ok(b.result < a.result && b.result > 38 && a.result < 56)
  assert.ok(changeField(state, 'a', { type: 'again' }))
  assert.ok(a.distance === 0 && b.result === 0 && b.stamina === 1)
})

test('并排散步允许中途加入，任一人暂停或断开时正确等候及恢复', () => {
  const state = newField()
  join(state, 'a', 'walk')
  play(state, 21, () => input(state, 'a', true))
  join(state, 'b', 'walk')
  const [a, b] = state.members
  const start = a.distance
  assert.equal(start, b.distance)
  play(state, 3, () => {
    input(state, 'a', true)
    input(state, 'b', false)
  })
  assert.equal(a.distance, start)
  play(state, 40, () => {
    input(state, 'a', true)
    input(state, 'b', true)
  })
  const x = trackPlace(a),
    y = trackPlace(b)
  assert.ok(Math.abs(Math.hypot(x.x - y.x, x.z - y.z) - 0.91) < 1e-6)
  assert.ok(a.distance > 84 && a.distance === b.distance)
  changeField(state, 'b', { type: 'leave' })
  play(state, 22, () => input(state, 'a', true))
  assert.equal(a.distance, 120)
  assert.equal(changeField(state, 'a', { type: 'again' }), true)
  assert.equal(a.distance, 0)
})

test('足球由 12 块五边形、20 块六边形构成，球缝和所有三角面朝外', () => {
  const g = footballGeometry(),
    p = g.attributes.position,
    n = g.attributes.normal
  const vertex = new Vector3(),
    normal = new Vector3()
  assert.equal(p.count, (12 * 5 + 20 * 6) * 3 * 7 * 3)
  for (let i = 0; i < p.count; i++) {
    vertex.fromBufferAttribute(p, i)
    assert.ok(vertex.length() > 0.108 && vertex.length() < 0.111)
    assert.ok(vertex.dot(normal.fromBufferAttribute(n, i)) > 0)
  }
})

test('脚边控球、瞄准传球、门柱反弹、门框内进球和对方开球', () => {
  const s = newField()
  join(s, 'a', 'football')
  join(s, 'b', 'football')
  const [a, b] = s.members
  for (const p of [a, b]) {
    const k = kickOff(p)
    const local = fieldCoordinates(k, k.yaw)
    assert.ok(Math.abs(local.u - p.u) < 1e-7)
    assert.ok(Math.abs(Math.cos(local.angle) - p.team) < 1e-7)
  }
  tickField(s, 0.1)
  assert.equal(s.ball.owner, 'a')
  assert.equal(changeField(s, 'b', { type: 'shoot', power: 1 }), false)
  assert.ok(changeField(s, 'a', { type: 'shoot', power: 1 }))
  play(s, 2.7)
  assert.deepEqual(s.ball.score, [1, 0])
  play(s, 2)
  assert.equal(s.ball.goal, 0)
  assert.equal(s.ball.v, 1.45)
  Object.assign(s.ball, { u: 52, v: 3.66, h: 0.11, du: 30, dv: 0 })
  tickField(s, 0.05)
  assert.ok(s.ball.du < 0 && s.ball.score[0] === 1)
  Object.assign(s.ball, { u: 52, v: 1, h: 3, du: 30, dv: 0 })
  tickField(s, 0.05)
  assert.equal(s.ball.score[0], 1)
  assert.ok(s.ball.wait > 0)
  join(s, 'c', 'football')
  const cmd = { type: 'input', u: 45, v: 18, angle: 0 }
  changeField(s, 'c', cmd)
  changeField(s, 'a', { ...cmd, u: 32, v: 12 })
  Object.assign(s.ball, { u: 32.7, v: 12, h: 0.11, wait: 0, lock: 0 })
  assert.ok(changeField(s, 'a', { type: 'pass' }))
  assert.ok(s.ball.du > 0 && s.ball.dv > 0)
})
test('房主在场外时仍可判定比赛，拒绝第三方快照和无效输入，退出分配新的发令人', () => {
  const peers = ['host', 'one', 'two']
  const games = {}
  for (const id of peers) {
    const net = {
      id,
      connected: true,
      hostId: 'host',
      get peers() {
        return peers.filter((p) => p !== id)
      },
      send(msg) {
        for (const other of this.peers) games[other].receive(id, structuredClone(msg))
        return true
      },
    }
    games[id] = createFieldSession(net)
  }
  games.one.command('join', { game: 'race' })
  games.two.command('join', { game: 'race' })
  assert.equal(games.two.me.slot, 1)
  games.one.receive('two', { kind: 'field', snapshot: newField() })
  assert.equal(games.one.state.members.length, 2)
  peers.splice(1, 1)
  games.host.step(0.1)
  games.two.command('start')
  for (let t = 0; t < 60; t++) {
    games.two.step(0.1, { moving: true, sprint: false })
    games.host.step(0.1)
  }
  assert.ok(games.two.me.distance > 19)
  assert.ok(validField(games.two.state))
  const forged = structuredClone(games.two.state)
  forged.ball.u = NaN
  assert.equal(validField(forged), false)
  assert.equal(changeField(games.host.state, 'two', { type: 'input', moving: true, sprint: 'yes' }), false)
  assert.equal(changeField(games.host.state, 'two', { type: 'shoot', power: 1 }), false)
  games.two.command('leave')
  assert.equal(games.host.state.members.length, 0)
})
