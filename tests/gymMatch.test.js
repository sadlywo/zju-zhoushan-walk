import assert from 'node:assert/strict'
import test from 'node:test'
import { createGymMatch } from '../src/gymMatch.js'
import { leagueLane, raceLength, raceLimit } from '../src/swimming.js'
import { shotLimit } from '../src/billiards.js'
function team(count = 2) {
  const ids = Array.from({ length: count }, (_, i) => 'person' + i)
  const live = new Set(ids)
  let clock = 0
  const packets = []
  const clients = ids.map((id) =>
    createGymMatch(
      {
        id,
        get connected() {
          return live.has(id)
        },
        get peers() {
          return [...live].filter((peer) => peer !== id)
        },
        names: new Map(ids.map((i) => [i, '同学' + i.slice(-1)])),
        send(data) {
          assert.equal(data.kind, 'gymMatch')
          const json = JSON.stringify(data)
          assert.ok(Buffer.byteLength(json) < 8192)
          packets.push({ from: id, msg: JSON.parse(json) })
        },
      },
      { now: () => clock },
    ),
  )
  function deliver() {
    let n = 0
    while (packets.length) {
      assert.ok(++n < 100)
      const { from, msg } = packets.shift()
      clients.forEach((client, i) => {
        if (from !== ids[i] && live.has(ids[i])) client.receive(from, structuredClone(msg))
      })
    }
  }
  function tick(dt) {
    clock += dt
    deliver()
    for (const c of clients) c.update()
    deliver()
  }
  function play(sport) {
    assert.ok(clients[0].challenge(sport, ids[1]))
    deliver()
    for (const client of clients.slice(1)) if (client.invite) assert.ok(client.accept())
    deliver()
    if (sport === 'swim') assert.ok(clients[0].launch())
    deliver()
    return clients.map((c) => c.session?.match)
  }
  return { ids, live, clients, tick, play, deliver }
}
test('台球只向被选中的队友发送，拒绝、离开或超时能恢复单机', () => {
  const {
    clients: [a, b, c],
    ids,
    tick,
    deliver,
    play,
  } = team(3)
  assert.ok(a.challenge('billiards', ids[1]))
  deliver()
  assert.ok(b.invite)
  assert.ok(!c.invite)
  b.decline()
  deliver()
  assert.equal(a.session, null)
  a.challenge('billiards', ids[1])
  tick(36)
  assert.ok(!b.invite && !a.session)
  play('billiards')
  assert.equal(a.session.phase, 'playing')
  assert.equal(b.session.phase, 'playing')
  assert.ok(!c.session)
  b.leave()
  deliver()
  assert.ok(!a.session && !b.session)
})
test('台球两端共用落点和比分，非当前玩家、第三方、旧局和非法击球不生效', () => {
  const {
    clients: [a, b],
    ids,
    play,
    tick,
    deliver,
  } = team(3)
  const [x, y] = play('billiards')
  const m = a.session
  assert.ok(x.mine() && !y.mine())
  const shot = { kind: 'gymMatch', id: m.id, op: 'request', angle: 0, power: 0.4, shots: 0 }
  a.receive(ids[1], shot)
  assert.equal(x.game.s.shots, 0)
  x.game.charge()
  tick(0.19)
  x.strike()
  deliver()
  assert.equal(y.game.s.phase, 'rolling')
  tick(8)
  assert.ok(!x.mine() && y.mine())
  assert.equal(JSON.stringify(x.game.s.balls), JSON.stringify(y.game.s.balls))
  for (const attempt of [{ power: Infinity }, { angle: NaN }, { shots: -1 }, { id: 'lost' }])
    a.receive(ids[1], { ...shot, shots: 1, ...attempt })
  a.receive(ids[2], { ...shot, shots: 1 })
  assert.equal(x.game.s.shots, 1)
  y.game.charge()
  tick(0.25)
  y.strike()
  deliver()
  assert.equal(x.game.s.phase, 'rolling')
  tick(8)
  assert.deepEqual(x.state.points, y.state.points)
  assert.equal(x.state.turn, y.state.turn)
  assert.equal(x.game.s.shots, 2)
  assert.equal(y.game.s.shots, 2)
  assert.equal(b.session.phase, 'playing')
  assert.equal(JSON.stringify(x.game.s.balls), JSON.stringify(y.game.s.balls))
})
test('台球超时换人，固定杆数后自动判定双方成绩', () => {
  const { play, tick, clients } = team()
  const matches = play('billiards')
  for (let i = 0; i < 51; i++) tick(1)
  assert.equal(matches[0].state.turn, 1)
  assert.ok(matches[1].mine())
  for (let n = 0; n < shotLimit; n++) {
    const q = matches.find((m) => m.mine())
    q.game.charge()
    q.strike()
    tick(8)
  }
  for (const c of clients) assert.equal(c.session.phase, 'ended')
  assert.deepEqual(matches[0].state, matches[1].state)
})
test('台球合法进袋加分并继续击球，犯规扣分并交换球权', () => {
  const { play, tick } = team()
  const [a, b] = play('billiards')
  for (const m of [a, b]) {
    const s = m.game.s
    Object.assign(s.balls[0], { x: 0, z: 0.28 })
    Object.assign(s.balls[1], { x: 0, z: 0.482 })
    s.angle = Math.PI / 2
  }
  a.game.charge()
  a.strike()
  tick(5)
  assert.ok(a.mine())
  assert.deepEqual(b.state.points, [100, 0])
  a.game.s.angle = -Math.PI / 2
  a.game.charge()
  a.strike()
  tick(5)
  assert.ok(b.mine())
  assert.deepEqual(a.state.points, [70, 0])
  assert.deepEqual(b.state.points, a.state.points)
})
test('八名泳手独占泳道，同一倒计时及裁判，折返后按真实触壁用时排名', () => {
  const { clients, play, tick, ids, deliver } = team(8)
  const matches = play('swim')
  const host = matches[0]
  assert.equal(new Set(leagueLane).size, 8)
  for (const m of matches)
    assert.deepEqual(
      m.lanes.map((l) => l.lane),
      leagueLane,
    )
  tick(2.98)
  assert.equal(host.game.s.elapsed, 0)
  const packet = { kind: 'gymMatch', id: clients[0].session.id, op: 'stroke', input: 1, n: 1 }
  clients[0].receive(ids[1], packet)
  assert.equal(host.lanes[1].strokes, 0)
  tick(0.02)
  for (let j = 0; j < 148 && clients[0].session.phase === 'playing'; j++) {
    for (let i = 0; i < matches.length; i++) {
      const g = matches[i]
      if (j < i) continue
      g.stroke(g.game.s.phase === 'turn' ? 0 : g.game.s.last === -1 ? 1 : -1)
    }
    deliver()
    tick(0.49)
  }
  assert.ok(host.game.s.elapsed > 18)
  assert.ok(host.game.s.elapsed < 35)
  for (const [i, c] of clients.entries()) {
    assert.equal(c.session.phase, 'ended')
    const a = matches[i].ranking()
    assert.deepEqual(
      a.map((l) => l.id),
      ids,
    )
    assert.deepEqual(
      a.map((l) => l.elapsed),
      host.ranking().map((l) => l.elapsed),
    )
    assert.ok(a.every((s) => s.travel === raceLength && s.split > 0 && s.boost))
  }
})
test('游泳断线不换道，非法状态与重发不生效，超时泳手按未完赛结算', () => {
  const { clients, ids, live, tick, play } = team(4)
  const matches = play('swim')
  tick(3.2)
  const id = clients[0].session.id
  const packet = { kind: 'gymMatch', id, op: 'stroke', input: 1, n: 1 }
  clients[0].receive(ids[1], packet)
  tick(0.5)
  clients[0].receive(ids[1], { ...packet, n: -1 })
  assert.equal(matches[0].lanes[1].strokes, 1)
  const bad = { kind: 'gymMatch', id, op: 'lanes', revision: 100000, rows: Array(4).fill([50]) }
  clients[0].receive(ids[1], bad)
  clients[1].receive(ids[0], bad)
  assert.ok(matches[0].lanes[1].travel < 2)
  assert.ok(matches[1].game.s.travel < 2)
  live.delete(ids[2])
  tick(0.3)
  assert.equal(matches[1].lanes[2].phase, 'lost')
  assert.equal(matches[1].lanes[3].lane, leagueLane[3])
  for (let j = 0; j < raceLimit; j++) tick(1)
  for (const i of [0, 1, 3]) {
    assert.equal(clients[i].session.phase, 'ended')
    assert.ok(matches[i].lanes.every((l) => l.phase === 'lost'))
  }
})
test('游泳发起人离线后正常回退', () => {
  const { ids, live, tick, play, clients } = team(3)
  play('swim')
  live.delete(ids[0])
  tick(0.1)
  for (const c of clients) assert.ok(!c.session)
})
