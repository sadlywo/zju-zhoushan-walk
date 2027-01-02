import test from 'node:test'
import assert from 'node:assert/strict'
import { createRaceRoom, ranking, score, gridSize } from '../src/roadRaceRoom.js'
import { roadCourses } from '../src/roadRaceCourse.js'
import { standings, validCup, soloChampionship, cupBest } from '../src/roadRaceCup.js'

function room(count = 2) {
  let t = 1000
  const links = [],
    games = []
  const names = new Map(Array.from({ length: count }, (_, i) => ['seat' + i, '车手' + i]))
  const packets = []
  for (const [id, nickname] of names) {
    const epoch = links.length * 15000
    const net = {
      id,
      nickname,
      hostId: 'seat0',
      names,
      connected: true,
      peers: [...names.keys()].filter((k) => k !== id),
      send(message) {
        assert.ok(Buffer.byteLength(JSON.stringify(message)) < 7900)
        packets.push({ message: structuredClone(message), id })
      },
    }
    links.push(net)
    games.push(createRaceRoom(net, { now: () => t + epoch }))
  }
  function transmit() {
    while (packets.length) {
      const batch = packets.splice(0)
      t += 16
      for (const { message, id } of batch)
        games.forEach((game, i) => {
          if (links[i].id !== id && links[i].connected) game.receive(id, structuredClone(message))
        })
    }
  }
  function begin(championship = false) {
    assert.equal(games[0].host(0, true, '宝马 M4', championship), true)
    transmit()
    assert.equal(games[0].start(), false)
    for (const game of games.slice(1)) assert.equal(game.join('跑车'), true)
    transmit()
    games.forEach((g) => g.tick())
    transmit()
    assert.equal(games[0].start(), true)
    transmit()
  }
  function advance(dt) {
    t += dt
    games.forEach((g) => g.tick())
    transmit()
  }
  return { games, links, begin, transmit, advance }
}
const road = roadCourses[0]
const sample = (i, t, perfect = 0, resets = 0) => ({
  stage: i === road.gates.length ? 'finish' : 'live',
  passed: i,
  t,
  perfect,
  resets,
  here: { s: i ? road.gates[i - 1].s : 0 },
  crossings: road.gates.slice(0, i).map((_, j) => 3 * (j + 1)),
})

test('Eight independent clocks converge on one start and a shared corrected finish order', () => {
  const { games, begin, advance, transmit } = room(gridSize)
  begin()
  for (const g of games) {
    assert.equal(g.room.rows.length, gridSize)
    assert.equal(g.room.phase, 'race')
    assert.ok(g.elapsed() < -2.9)
    assert.ok(Math.abs(g.elapsed() - games[0].elapsed()) < 0.05)
  }
  advance(2995)
  for (let i = 1; i <= road.gates.length; i++) {
    advance(2940)
    games.forEach((g, k) => g.report(sample(i, i * 3, Math.min(i, k), k === 7 ? 1 : 0)))
    transmit()
    for (const g of games) assert.ok(g.room.rows.every((r) => r.passed === i))
  }
  for (const g of games) {
    assert.equal(g.room.phase, 'complete')
    assert.equal(ranking(g.room.rows)[0].name, '车手6')
    assert.equal(score(ranking(g.room.rows)[0]), 3 * road.gates.length - 0.8 * 6)
  }
})

test('Host rejects false starts, changed gate history, skipped gates and non-member results', () => {
  const {
    games: [a, b],
    begin,
    advance,
    transmit,
  } = room()
  begin()
  b.report(sample(1, 3))
  transmit()
  assert.equal(a.room.rows[1].passed, 0)
  advance(6210)
  const m = sample(1, 3)
  b.report(m)
  transmit()
  assert.equal(a.room.rows[1].passed, 1)
  advance(2980)
  const fake = sample(2, 6)
  fake.crossings[0] = 1
  b.report(fake)
  transmit()
  assert.equal(a.room.rows[1].passed, 1)
  b.report(sample(road.gates.length, 6))
  transmit()
  assert.equal(a.room.rows[1].passed, 1)
  const packet = { op: 'leave', race: a.room.id, kind: 'portRace' }
  a.receive('unknown', packet)
  a.receive('seat1', { ...packet, race: 'old' })
  a.receive('seat1', { ...packet, kind: 'other' })
  assert.equal(a.room.rows[1].state, 'racing')
})

test('Joining requires consent, lobby exit and room cancellation restore the single-player state', () => {
  const {
    games: [a, b, c],
    transmit,
  } = room(3)
  assert.equal(a.host(1, false, '<car>'), true)
  transmit()
  assert.equal(b.enrolled, false)
  assert.equal(b.room.rows[0].car, 'car')
  assert.equal(b.join('M4'), true)
  transmit()
  assert.equal(b.start(), false)
  b.leave()
  transmit()
  assert.equal(a.room.rows.length, 1)
  c.join('M4')
  transmit()
  assert.equal(a.room.rows.length, 2)
  a.leave()
  transmit()
  assert.equal(c.room, undefined)
  assert.equal(c.enrolled, false)
})

test('Abandonment, disconnection, timeouts and a fresh rematch cannot revive stale racers', () => {
  const {
    games: [a, b, c, d],
    links,
    begin,
    advance,
    transmit,
  } = room(4)
  begin()
  const old = a.room.id
  b.leave()
  links[0].peers = links[0].peers.filter((id) => id !== 'seat2')
  links[2].connected = false
  advance(100)
  assert.equal(c.room, undefined)
  assert.deepEqual(
    a.room.rows.map((r) => r.state),
    ['racing', 'out', 'out', 'racing'],
  )
  a.leave()
  transmit()
  assert.equal(d.room.phase, 'race')
  advance(26000)
  assert.equal(d.room.phase, 'complete')
  assert.ok(a.host(1, true, 'M4'))
  transmit()
  assert.notEqual(a.room.id, old)
  assert.equal(d.enrolled, false)
  assert.equal(d.room.phase, 'lobby')
})

function finishLeg(ctx) {
  const { games, advance, transmit } = ctx
  // Allow a host heartbeat before the 18-second connection watchdog.
  advance(12000)
  advance(10600)
  const course = roadCourses[games[0].room.route]
  for (const [i, game] of games.entries()) {
    if (game.mine()?.state !== 'racing') continue
    const total = 19.03 + i * 0.04
    game.report({
      stage: 'finish',
      passed: course.gates.length,
      here: { s: course.length },
      t: total,
      perfect: 0,
      resets: 0,
      crossings: course.gates.map((p) => (total * p.s) / course.length),
    })
  }
  transmit()
}

test('八人三站锦标赛同步换线、抵御上一站迟到的成绩包并按决赛双倍积分结算', () => {
  const ctx = room(8)
  const { games, begin, advance, transmit } = ctx
  begin(true)
  for (let leg = 0; leg < 3; leg++) {
    for (const game of games) {
      assert.equal(game.room.route, leg % 2)
      assert.equal(game.room.cup.leg, leg)
      assert.equal(game.room.phase, 'race')
      assert(game.elapsed() < -2.8)
    }
    if (leg) {
      const host = games[0]
      host.receive('seat1', { kind: 'portRace', op: 'leave', race: host.room.id, leg: leg - 1 })
      transmit()
      assert.equal(host.room.rows[1].state, 'racing')
    }
    finishLeg(ctx)
    for (const game of games) {
      assert.equal(game.room.phase, leg === 2 ? 'complete' : 'interval')
      const driver = standings(game.room.rows)[0]
      assert.equal(driver.id, 'seat0')
      assert.equal(driver.points, [12, 24, 48][leg])
      assert.equal(driver.wins, leg + 1)
      if (leg !== 2) assert(game.interval() > 11.8)
    }
    if (leg !== 2) advance(12100)
  }
  const board = standings(games[0].room.rows)
  for (const game of games) assert.deepEqual(standings(game.room.rows), board)
  const bad = structuredClone(board)
  bad[1].history[2][0] = -1
  assert.equal(validCup(games[0].room.cup, bad, 0, 'complete', 23000), false)
})

test('锦标赛中途掉线保留历史成绩，少于两名在赛者时提前结算，房主离开网络清房', () => {
  const ctx = room(3)
  const { games, links, begin, advance } = ctx
  begin(true)
  finishLeg(ctx)
  links[0].peers = ['seat1']
  links[2].connected = false
  advance(12100)
  const a = games[0],
    b = games[1]
  assert.equal(games[2].room, undefined)
  assert.equal(a.room.rows[2].state, 'out')
  assert.equal(a.room.rows[2].history.length, 1)
  finishLeg(ctx)
  assert.equal(a.room.phase, 'interval')
  b.leave()
  ctx.transmit()
  assert.equal(a.room.phase, 'complete')
  assert.equal(standings(a.room.rows)[0].id, 'seat0')
  assert.equal(a.room.rows[2].history[1], null)
  assert(a.host(1, true, 'M4', true))
  ctx.transmit()
  links[1].hostId = 'different'
  b.tick()
  assert.equal(b.room, undefined)
})

test('单人杯赛必须按顺序完赛，最佳积分独立于联机与单站记录', () => {
  const event = soloChampionship(1),
    storage = new Map()
  const browser = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
  const car = { type: 'm4' }
  assert.equal(event.advance(), false)
  for (const course of [1, 0, 1]) {
    const heat = { stage: 'finish', road: roadCourses[course], rival: { total: 60 }, result: 15 }
    assert(event.finish(heat, car))
    assert.equal(event.finish(heat, car), false)
    if (event.cup.leg < 2) assert(event.advance())
  }
  const me = standings(event.rows)[0]
  assert.equal(me.id, '0')
  assert.equal(me.points, 48)
  assert.equal(event.advance(), false)
  assert.equal(cupBest(browser, 1, true, 'm4', me).total, 45)
  assert.equal(cupBest(browser, 1, true, 'm4').points, 48)
  assert.equal(cupBest(browser, 1, false, 'm4'), undefined)
})
