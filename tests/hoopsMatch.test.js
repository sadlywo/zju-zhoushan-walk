import { test } from 'node:test'
import assert from 'node:assert/strict'
import { halfCourt, clockSeconds } from '../src/halfCourt.js'
import { createHoopsMatch, snapshotOK } from '../src/hoopsMatch.js'
import { courtFor, timing } from '../src/court.js'

const court = { ...courtFor({ x: 8, z: 3, w: 28, d: 15, angle: 1.09 }), number: 1 }
const p = court.point(7.6, 0, 0)
const power = timing(p.distanceTo(court.goals[1].rim)).middle
function advance(game, t) {
  for (let i = 0; i < t * 60; i++) game.step(1 / 60)
}

test('Authoritative match validates proximity, team passes, interceptions, and stale commands', () => {
  const team = halfCourt(court, ['a', 'b', 'c', 'd'])
  assert.ok(team.update('a', p))
  assert.ok(team.update('b', court.point(7.6, 0, 2)))
  assert.ok(team.update('c', court.point(7.6, 0, 4)))
  assert.ok(!team.update('d', court.point(-8, 0, 4)))
  assert.ok(!team.update('d', court.point(4, 10, 4)))
  assert.ok(!team.update('x', p))
  const s = team.state
  assert.ok(!team.send('b', 'shoot', s.turn, power))
  assert.ok(!team.send('a', 'shoot', s.turn, NaN))
  assert.ok(!team.send('a', 'shoot', s.turn, -1))
  assert.ok(!team.send('b', 'grab', s.turn))
  assert.ok(team.send('a', 'pass', s.turn))
  assert.equal(s.phase, 'pass')
  advance(team, 0.163)
  assert.ok(team.send('b', 'grab', s.turn))
  assert.equal(s.owner, 'b')
  assert.ok(!team.send('a', 'grab', 1))
  assert.ok(!team.send('c', 'grab', s.turn))
  team.update('a', court.point(7.6, 0, 1.76))
  advance(team, 1.2)
  assert.ok(team.send('a', 'grab', s.turn))
  assert.equal(s.owner, 'a')
  assert.ok(team.send('a', 'pass', s.turn))
  advance(team, 0.66)
  assert.equal(s.owner, 'c')
  assert.ok(s.clock < clockSeconds)
  team.remove('c')
  assert.equal(s.owner, 'a')
  team.remove('b')
  team.remove('d')
  assert.equal(s.phase, 'final')
  assert.equal(s.winner, 0)
})

test('Regulation goals use physical net crossings, loose rebounds and automatic shot clock changes', () => {
  const team = halfCourt(court, ['a', 'b'])
  const s = team.state
  team.update('a', p)
  team.update('b', p)
  assert.ok(team.send('a', 'shoot', s.turn, power))
  advance(team, 2.21)
  assert.deepEqual(s.points, [2, 0])
  assert.equal(s.owner, 'b')
  assert.ok(team.send('b', 'shoot', s.turn, 0.01))
  advance(team, 1.6)
  assert.equal(s.phase, 'rebound')
  const [x, , z] = s.ball
  assert.ok(team.update('a', { x, y: court.floor, z }))
  assert.ok(team.send('a', 'grab', s.turn))
  assert.equal(s.owner, 'a')
  advance(team, clockSeconds + 0.2)
  assert.equal(s.owner, 'b')
  assert.equal(s.event, '进攻超时')
  team.update('a', p)
  for (let i = 0; i < 6; i++) {
    const owner = s.owner
    assert.ok(team.send(owner, 'shoot', s.turn, power))
    advance(team, 2.12)
  }
  assert.equal(s.phase, 'final')
  assert.deepEqual(s.points, [8, 6])
  assert.equal(s.winner, 0)
  assert.ok(!team.send('a', 'shoot', s.turn, power))
})

function room() {
  let time = 0
  const members = ['a', 'b', 'c', 'd']
  const peers = new Map(),
    queue = []
  for (const id of members) {
    const net = {
      id,
      connected: true,
      names: new Map(),
      peers: members.filter((i) => i !== id),
      send(msg) {
        for (const to of net.peers) queue.push({ id, to, msg: structuredClone(msg) })
      },
    }
    const match = createHoopsMatch(
      net,
      [court],
      () => {},
      () => time,
    )
    match.choose(court)
    match.tick(0.01, p.clone())
    peers.set(id, { net, match })
  }
  function flush() {
    while (queue.length) {
      const { id, to, msg } = queue.shift()
      peers.get(to).match.receive(id, msg)
    }
  }
  function run(t) {
    for (let i = 0; i < Math.ceil(t * 30); i++) {
      time += 1 / 30
      for (const { match } of peers.values()) match.tick(1 / 30, p.clone())
      flush()
    }
  }
  return { players: Array.from(peers.values(), (p) => p.match), peers, run, flush }
}

test('Four clients agree on pass, score and disconnect and reject forged or duplicate snapshots', () => {
  const {
    players: [a, b, c, d],
    run,
    flush,
    peers,
  } = room()
  a.ready()
  flush()
  for (const client of [b, c, d]) {
    assert.ok(client.invited)
    client.ready()
    flush()
  }
  assert.equal(a.match.players.length, 4)
  a.start()
  run(0.21)
  assert.ok(a.owner)
  assert.equal(c.side, 0)
  assert.equal(d.side, 1)
  a.action('pass')
  run(0.68)
  assert.ok(c.owner)
  c.action('shoot', power)
  run(2.44)
  for (const client of [a, b, c, d]) assert.deepEqual(client.state.points, [2, 0])
  assert.ok(b.owner)
  const s = structuredClone(b.state)
  s.points = [6, 5]
  const msg = {
    kind: 'hoops',
    op: 'state',
    id: b.match.id,
    court: 1,
    players: b.match.players,
    state: s,
    seq: b.match.seq + 1,
  }
  b.receive('d', msg)
  b.receive('a', { ...msg, seq: b.match.seq })
  assert.deepEqual(b.state.points, [2, 0])
  assert.ok(!snapshotOK({ ...s, ball: [0, Infinity, 2] }, court, b.match.players))
  d.exit()
  run(0.21)
  assert.equal(a.match.players.length, 3)
  peers.get('a').net.peers = ['c']
  a.sync()
  flush()
  assert.equal(a.state.phase, 'final')
  peers.get('c').net.peers = []
  c.sync()
  assert.equal(c.active, false)
})

test('Invitation requires opt-in and only applies at that court', () => {
  const {
    players: [a, b, c],
    flush,
  } = room()
  a.ready()
  flush()
  assert.ok(!b.active && b.invited)
  c.choose(null)
  c.ready()
  assert.equal(c.active, false)
  b.ready()
  flush()
  a.exit()
  flush()
  assert.equal(b.active, false)
  assert.equal(c.invited, false)
})
