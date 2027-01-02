import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { setTimeout as pause } from 'node:timers/promises'
import { createCrewLink, crewLimit, makeId, parseCode, cleanName } from '../src/crewLink.js'

// A paired ordered channel with the same lifecycle as the browser transport.
// The integration tests can separately use the real PeerServer without putting
// an external network dependency into the normal Node test suite.
function harness(t) {
  const peers = new Map(),
    groups = new Map(),
    channels = []
  function createBus(key) {
    if (!groups.has(key)) groups.set(key, new Set())
    const group = groups.get(key)
    const bus = {
      postMessage(data) {
        for (const target of group) if (target !== bus) queueMicrotask(() => target.onmessage({ data }))
      },
      close() {
        group.delete(bus)
      },
    }
    group.add(bus)
    return bus
  }
  function createPeer(key) {
    const peer = new EventEmitter()
    peers.set(key, peer)
    peer.connect = (target, { serialization, metadata }) => {
      assert.equal(serialization, 'raw')
      const src = peers.get(target)
      const a = new EventEmitter(),
        b = new EventEmitter()
      for (const [here, there, remote] of [
        [a, b, target],
        [b, a, key],
      ]) {
        Object.assign(here, {
          serialization,
          metadata,
          peer: remote,
          open: true,
          dataChannel: { bufferedAmount: 0 },
          send(raw) {
            queueMicrotask(() => there.emit('data', raw))
          },
          close() {
            if (!here.open) return
            here.open = there.open = false
            queueMicrotask(() => {
              here.emit('close')
              there.emit('close')
            })
          },
        })
      }
      channels.push(a)
      queueMicrotask(() => {
        src.emit('connection', b)
        a.emit('open')
        b.emit('open')
      })
      return a
    }
    peer.destroy = () => peers.delete(key)
    queueMicrotask(() => {
      peer.open = true
      peer.emit('open')
    })
    return peer
  }
  function client(remote = false, offline = false) {
    const events = [],
      changes = []
    const n = createCrewLink({
      createPeer: offline
        ? () => {
            throw Error('offline')
          }
        : createPeer,
      createBus: remote
        ? () => {
            throw Error('isolated')
          }
        : createBus,
      onEvent: (from, data) => events.push([from, data]),
      onChange: () => changes.push(n.peers),
    })
    t.after(() => n.leave())
    return Object.assign(n, { events, changes })
  }
  return { client, channels, peers }
}

test('Eight members can exchange directed visits without dispatching them to other clients', async (t) => {
  const { client } = harness(t)
  const host = client()
  assert.equal(crewLimit, 8)
  host.host('船长')
  const guests = Array.from({ length: 7 }, (_, i) => client(i % 2 === 1))
  for (const player of guests) player.join(host.code, '新队员')
  await pause(20)
  const [a, b, c, ...rest] = guests
  for (const player of guests) assert.equal(player.peers.length, 7)
  a.send({ kind: 'friends', to: b.id, op: 'invite' })
  b.send({ kind: 'friends', to: host.id, op: 'visit' })
  host.send({ kind: 'friends', to: c.id, op: 'request' })
  assert.equal(a.send({ kind: 'friends', to: 'missing', op: 'invite' }), false)
  await pause(15)
  for (const player of [a, ...rest]) assert.deepEqual(player.events, [])
  assert.deepEqual(
    [host, b, c].map((p) => p.events.map((x) => x[1].op)),
    [['visit'], ['invite'], ['request']],
  )
})

test('Invitations accept codes and links, reject invalid input and limit display names', () => {
  const id = makeId()
  assert.equal(parseCode(id), id)
  assert.equal(parseCode('https://example.org/?start=harbor#crew=' + id.toLowerCase()), id)
  assert.equal(parseCode('abcd efgh-2345'), 'ABCDEFGH2345')
  for (const bad of ['', null, false, 'ABCDEFGHI012', 'A'.repeat(13)]) assert.equal(parseCode(bad), '')
  assert.equal(cleanName('  船长\n\u200b<>一二三四五六七八'), '船长一二三四五六')
  assert.equal(cleanName({}), '')
})

test('Two independent guests and a local tab share host membership and receive events exactly once', async (t) => {
  const { client, channels, peers } = harness(t)
  const host = client(),
    a = client(true),
    b = client(true),
    c = client()
  assert.equal(host.connected, false)
  assert.equal(peers.size, 0)
  host.host('船长')
  for (const player of [a, b, c]) player.join(host.code, '队员')
  await pause(20)
  assert.equal(peers.size, 3)
  assert.equal(c.transport, 'local')
  assert.equal(a.transport, 'rtc')
  const players = [host, a, b, c]
  const all = players.map((p) => p.id).sort()
  for (const player of players) {
    assert.equal(player.hostId, host.id)
    assert.deepEqual([player.id, ...player.peers].sort(), all)
    player.send({ nested: { sender: player.id }, pose: 'x'.repeat(1700) })
  }
  await pause(10)
  for (const player of players) {
    assert.deepEqual(player.events.map(([from]) => from).sort(), player.peers.sort())
    assert(player.events.every(([from, msg]) => from === msg.nested.sender))
  }
  channels[0].send(JSON.stringify({ kind: 'event', from: host.id, data: { kind: 'test' } }))
  channels[0].send('corrupt')
  channels[0].send(JSON.stringify({ kind: 'roster', host: a.id, names: [[a.id, 'fake']] }))
  await pause(5)
  assert.equal(host.events.at(-1)[0], a.id)
  assert.equal(b.events.at(-1)[0], a.id)
  assert.equal(b.hostId, host.id)
  channels[0].close()
  await pause(5)
  assert.equal(a.connected, false)
  assert(!c.peers.includes(a.id))
  b.leave()
  await pause(5)
  assert.deepEqual(host.peers, [c.id])
  host.leave()
  await pause(5)
  assert(!c.connected)
})

test('Local fallback isolates rooms, limits capacity, and leaves no live channel after cancellation', async (t) => {
  const { client, peers } = harness(t)
  const leader = client(false, true),
    other = client(false, true)
  leader.host('甲')
  other.host('乙')
  const members = Array.from({ length: crewLimit }, () => client())
  for (const c of members) c.join(leader.code, '学员')
  await pause(15)
  assert.equal(leader.transport, 'local')
  assert.equal(leader.peers.length, crewLimit - 1)
  assert.equal(members.at(-1).connected, false)
  assert.match(members.at(-1).problem, /已满/)
  assert.equal(peers.size, 0)
  assert.equal(leader.send({ big: '海'.repeat(3000) }), false)
  assert.equal(leader.send('invalid'), false)
  leader.send({ kind: 'lab', at: 1 })
  await pause(5)
  assert.equal(other.events.length, 0)
  assert.equal(members[0].events.length, 1)
  const cancel = client(true)
  cancel.join(leader.code, '临时')
  cancel.leave()
  await pause(5)
  assert.equal(cancel.connected, false)
  assert.equal(cancel.hostId, null)
  assert.equal(peers.size, 0)
})
