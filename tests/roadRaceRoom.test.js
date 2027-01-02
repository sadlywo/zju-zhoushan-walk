import test from 'node:test'
import assert from 'node:assert/strict'
import { createRaceRoom, ranking, score, gridSize } from '../src/roadRaceRoom.js'
import { roadCourses } from '../src/roadRaceCourse.js'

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
  function begin() {
    assert.equal(games[0].host(0, true, '宝马 M4'), true)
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
