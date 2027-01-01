import test from 'node:test'
import assert from 'node:assert/strict'
import campus from '../src/osm.json' with { type: 'json' }
import { createMatch, tennisCourt } from '../src/tennisMatch.js'
import { pingMatch } from '../src/pingPongMatch.js'
import { createDuels, otherEnd } from '../src/duels.js'

const court = tennisCourt(campus.sports.find((s) => s.kind === 'tennis'))
const makeGame = (sport) =>
  sport === 'tennis'
    ? createMatch(court, () => 0.5, 'normal', true)
    : pingMatch(
        'normal',
        () => 0.5,
        () => {},
        true,
      )
const idle = [0, 0, false],
  hold = [0, 0, true]

function room(count = 2) {
  const packs = [],
    users = [],
    sent = []
  for (let i = 0; i < count; i++) {
    const id = 'crew' + i
    const net = {
      id,
      connected: true,
      get peers() {
        return users.map((u) => u.id).filter((a) => a !== id)
      },
      get names() {
        return new Map(users.map((u) => [u.id, u.id]))
      },
      send(data) {
        const raw = JSON.stringify(data)
        assert.ok(raw.length < 2400)
        sent.push([id, raw])
        for (const u of users) if (u.id !== id) packs.push(() => u.duel.receive(id, JSON.parse(raw)))
      },
    }
    const duel = createDuels(net, { getOutfit: () => ({ look: 1, face: 2, build: 0 }) })
    const user = {
      id,
      net,
      duel,
      match(sport) {
        duel.seek({
          sport,
          slot: i % 2,
          begin(slot, look, name, reverse) {
            Object.assign(user, { slot, look, name, reverse })
            user.engine = makeGame(sport)
            user.state = user.engine.state
            return user.engine
          },
          stop(reason) {
            user.reason = reason
          },
        })
      },
    }
    users.push(user)
  }
  const flush = () => {
    while (packs.length) packs.shift()()
  }
  function frame(a = idle, b = idle) {
    users.forEach((u, i) => u.duel.update(1 / 60, i % 2 ? b : a))
    flush()
  }
  function until(done, a, b) {
    for (let t = 0; t < 720; t++) {
      if (done()) return
      frame(a, b)
    }
    assert.fail('timed out: ' + JSON.stringify(users[0].state))
  }
  return { users, frame, until, flush, sent }
}

for (const sport of ['tennis', 'pingpong']) {
  test(sport + ' 双人发球、连续对拉、双方计分和局末重开均同步', () => {
    const {
      users: [a, b],
      until,
      flush,
      sent,
    } = room()
    a.match(sport)
    b.match(sport)
    flush()
    assert.ok(a.duel.active && b.duel.active)
    assert.equal(a.name, b.id)
    assert.equal(a.reverse, false)
    assert.equal(b.reverse, true)
    assert.equal(b.slot, a.slot)
    assert.equal(b.look.face, 2)
    b.duel.press(hold)
    flush()
    assert.equal(a.state.stage, 'ready')
    a.duel.press(hold)
    until(() => b.state.rally >= 4, hold, hold)
    assert.equal(a.state.rally, b.state.rally)
    assert.equal(a.state.ball.z, -b.state.ball.z)
    assert.equal(a.state.ball.x, -b.state.ball.x)
    until(() => b.state.stage === 'point', hold, idle)
    assert.equal(a.state.points, 1)
    assert.equal(b.state.opponent, 1)
    const win = sport === 'tennis' ? 5 : 11
    for (let i = 1; i < win; i++) {
      until(() => b.state.stage === 'ready', idle, idle)
      assert.equal(a.state.server, -b.state.server)
      const server = a.state.server === 1 ? a : b
      server.duel.press(idle)
      flush()
      until(() => b.state.stage === 'point' || b.state.stage === 'final', hold, idle)
      assert.equal(a.state.points, i + 1)
      assert.equal(b.state.opponent, i + 1)
      assert.equal(b.state.winner, -1)
    }
    assert.equal(a.state.stage, 'final')
    assert.equal(b.state.stage, 'final')
    b.duel.press(idle)
    flush()
    until(() => b.state.stage === 'ready', idle, idle)
    assert.equal(a.state.points, 0)
    assert.equal(b.state.opponent, 0)
    const packet = sent.find(([, raw]) => JSON.parse(raw).state?.stage === 'final')
    b.duel.receive(packet[0], JSON.parse(packet[1]))
    assert.equal(b.state.stage, 'ready')
    b.duel.stop()
    flush()
    assert.ok(a.reason.includes('离场'))
    assert.ok(!a.duel.active && !b.duel.active)
  })
  test(sport + ' 远端击球输入改变目标方向，未挥拍不会自动防守', () => {
    const {
      users: [a, b],
      until,
      flush,
    } = room()
    a.match(sport)
    b.match(sport)
    flush()
    a.duel.press(idle)
    until(() => b.state.stage === 'live', idle, idle)
    const axis = sport === 'tennis' ? 1 : -1
    if (sport === 'tennis') {
      until(() => a.state.age > 0.83, idle, hold)
    } else until(() => a.state.ball.z < -1.12, idle, hold)
    until(() => a.state.rally === 2 || a.state.stage === 'point', idle, [axis, 1, true])
    assert.equal(a.state.rally, 2)
    if (sport === 'tennis') {
      assert.ok(a.state.ball.xGoal < 0)
      assert.equal(b.state.player.x, -a.state.cpu.x)
    } else {
      assert.ok(a.state.ball.goalX > 0)
      assert.equal(b.state.spin, 1)
      assert.ok(a.state.ball.spin > 100)
    }
    until(() => b.state.stage === 'point', idle, idle)
    assert.equal(b.state.points, 1)
    assert.equal(a.state.opponent, 1)
  })
}

test('同房间可同时匹配不同项目，第三方和过期快照不影响对战', () => {
  const {
    users: [a, b, c, d],
    flush,
    sent,
    frame,
  } = room(4)
  a.match('tennis')
  b.match('pingpong')
  c.match('pingpong')
  d.match('tennis')
  flush()
  assert.equal(a.duel.opponent, d.id)
  assert.equal(b.duel.opponent, c.id)
  assert.equal(c.duel.opponent, b.id)
  assert.equal(d.duel.opponent, a.id)
  const [, raw] = sent.find(([id, v]) => id === a.id && JSON.parse(v).op === 'frame')
  const fake = JSON.parse(raw)
  fake.seq += 1000
  fake.state.points = 4
  d.duel.receive(b.id, fake)
  assert.equal(d.state.points, 0)
  fake.state.ball.x = NaN
  d.duel.receive(a.id, fake)
  assert.equal(d.state.points, 0)
  a.duel.stop()
  flush()
  assert.ok(c.duel.active && b.duel.active)
  b.net.connected = false
  frame()
  assert.ok(!b.duel.active && !c.duel.active)
})

test('等候时可以取消匹配，断联会自动恢复陪练', () => {
  const {
    users: [a, b],
    flush,
  } = room()
  a.match('pingpong')
  flush()
  a.duel.stop()
  b.match('pingpong')
  flush()
  assert.ok(!a.duel.active && !a.duel.waiting && b.duel.waiting)
  a.match('pingpong')
  b.duel.update(0.7, idle)
  flush()
  assert.ok(a.duel.active)
  for (let i = 0; i < 50; i++) {
    a.duel.update(0.25, idle)
    flush()
  }
  assert.ok(!a.duel.active)
  assert.ok(a.reason.includes('中断'))
})

test('从球网另一端观察时，网球和乒乓球的球拍相对坐标与旋转不变', () => {
  for (const sport of ['tennis', 'pingpong']) {
    const game = makeGame(sport)
    game.press()
    for (let i = 0; i < 60; i++) game.step(1 / 60)
    assert.deepEqual(otherEnd(otherEnd(game.state)), game.state)
  }
})
