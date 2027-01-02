import test from 'node:test'
import assert from 'node:assert/strict'
import { createShipSession } from '../src/shipSession.js'
import { crewLimit } from '../src/crewLink.js'
import { stations } from '../src/expedition.js'
import { shipDutyName } from '../src/shipWatch.js'

function ship(count) {
  const ids = Array.from({ length: count }, (_, i) => 'S' + i)
  const peers = new Map(),
    nets = new Map()
  for (const id of ids) {
    const net = {
      connected: count > 1,
      id,
      hostId: ids[0],
      peers: ids.filter((other) => other !== id),
      send(packet) {
        for (const recipient of net.peers) peers.get(recipient)?.receive(id, structuredClone(packet))
      },
    }
    nets.set(id, net)
    peers.set(id, createShipSession(net))
  }
  for (const s of peers.values()) {
    s.change()
    s.seat(true)
  }
  const players = [...peers.values()]
  function drop(id) {
    peers.delete(id)
    for (const net of nets.values()) net.peers = net.peers.filter((i) => i !== id)
    for (const s of peers.values()) s.change()
  }
  return { players, drop, ids }
}

test('One to eight people can complete all four stations with a single actor responsible at each step', () => {
  for (let count = 1; count <= crewLimit; count++) {
    const { players } = ship(count),
      host = players[0]
    const responsible = (op) => {
      const selected = players.filter((p) => p.can(op))
      assert.equal(selected.length, 1, op + ' with ' + count + ' aboard')
      return selected[0]
    }
    host.command('begin', 0)
    const active = new Set()
    function step(op, value) {
      const who = responsible(op)
      active.add(who)
      const revision = host.state.revision
      for (const other of players) if (other !== who) other.command(op, value)
      assert.equal(host.state.revision, revision, op + ' cannot be performed by a passenger')
      who.command(op, value)
      assert.equal(host.state.revision, revision + 1)
    }
    for (const [k, station] of stations.entries()) {
      Object.assign(host.state.boat, { u: station.u, v: station.v, speed: 0 })
      host.update(0.1)
      step('deploy')
      for (let i = 0; i < 4; i++) {
        host.update(6)
        assert.equal(host.state.phase, i)
        if (i < 3) step('advance')
      }
      const revision = host.state.revision
      for (const player of players) player.command('vote', station.answer)
      assert.equal(host.state.revision, revision)
      for (const player of players) assert.equal(player.votes.filter((v) => v === station.answer).length, count - 1)
      step('answer', station.answer)
      for (const player of players) {
        assert.ok(player.state.report)
        assert.equal(player.state.index, k + 1)
        assert.ok(player.votes.every((v) => v === -1))
      }
      step('resume')
    }
    assert.equal(active.size, count)
    assert.ok(host.pilot)
  }
})

test('An explicit handover mid-cast invalidates old orders, disconnects reassign duties, leaving alone retains the voyage', () => {
  const { players, ids, drop } = ship(5)
  const [pilot, gear, lab, recorder, observer] = players
  assert.equal(shipDutyName(pilot.members, ids[4]), '观测员')
  pilot.command('begin', 0)
  Object.assign(pilot.state.boat, { u: stations[0].u, v: stations[0].v })
  pilot.update(0.1)
  gear.command('deploy')
  pilot.update(4)
  pilot.command('advance')
  pilot.update(4)
  const rev = pilot.state.revision
  gear.command('assign', { duty: 0, id: ids[1] })
  pilot.command('assign', { duty: 8, id: ids[1] })
  pilot.command('assign', { duty: 1, id: 'unknown' })
  assert.equal(pilot.state.revision, rev)
  pilot.command('assign', { duty: 1, id: ids[4] })
  assert.ok(observer.can('advance'))
  assert.equal(pilot.state.revision, rev + 1)
  gear.command('advance')
  pilot.receive(ids[4], { kind: 'order', order: { type: 'advance', revision: rev } })
  assert.equal(pilot.state.phase, 1)
  observer.command('advance')
  assert.equal(pilot.state.phase, 2)
  drop(ids[4])
  assert.ok(recorder.can('advance'))
  drop(ids[3])
  assert.ok(gear.can('advance'))
  drop(ids[2])
  assert.equal(shipDutyName(pilot.members, ids[1]), '仪器员 / 记录员')
  pilot.command('handover')
  assert.ok(gear.pilot)
  drop(ids[1])
  assert.ok(pilot.pilot && pilot.can('answer') && pilot.can('advance'))
  assert.equal(pilot.state.phase, 2)
  assert.equal(pilot.count, 1)
  assert.ok(!lab.pilot)
})
test('A malformed crew manifest or an invalid vote cannot replace the last authoritative state', () => {
  const { players, ids } = ship(3)
  const [pilot, other] = players
  const packet = { kind: 'ship', captain: ids[0], state: structuredClone(pilot.state), members: ids }
  packet.state.index = 3
  for (const extra of [
    { members: [ids[0], ids[0]] },
    { members: [ids[0], 'intruder'] },
    { captain: ids[2] },
    { votes: [1, 2, 3] },
    { votes: [-1] },
    { votes: {} },
  ]) {
    other.receive(ids[0], { ...packet, ...extra })
    assert.equal(other.state.index, -1)
  }
})
