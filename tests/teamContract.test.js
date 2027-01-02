import test from 'node:test'
import assert from 'node:assert/strict'
import { contracts, jobs } from '../src/teamContract.js'
import { studentLife } from '../src/studentLife.js'
import { createShipSession } from '../src/shipSession.js'
import { changeField, newField, validField, formation } from '../src/fieldMatch.js'
function team(n) {
  const ids = Array.from({ length: n }, (_, i) => 'player' + i)
  const links = []
  for (const id of ids) {
    let saved
    const net = {
      id,
      connected: true,
      transport: 'relay',
      code: 'test',
      get peers() {
        return ids.filter((p) => p !== id)
      },
      get hostId() {
        return ids[0]
      },
      get names() {
        return new Map(ids.map((k) => [k, k]))
      },
      send(m) {
        for (const p of links)
          if (p.net.connected && p.net.id !== id)
            (m.kind === 'contract' ? p.board : p.boat).receive(id, structuredClone(m))
      },
    }
    const storage = {
      getItem() {
        return saved
      },
      setItem(k, v) {
        saved = v
      },
    }
    const student = studentLife(storage)
    const board = contracts({ net, student })
    const boat = createShipSession(net)
    links.push({ net, student, board, boat, storage })
  }
  const sync = () =>
    links.forEach((x) => {
      x.board.sync()
      x.boat.change()
    })
  sync()
  return {
    links,
    drop(i) {
      links[i].net.connected = false
      ids.splice(ids.indexOf(links[i].net.id), 1)
      sync()
    },
  }
}
test('each opted-in participant must finish their work before daily credit, no replay or spectator reward', () => {
  const { links } = team(4)
  const [a, b, c, d] = links
  for (const n of [0, 1, 2, 0]) {
    a.board.propose(n)
    b.board.join()
    a.board.begin()
    c.board.join()
    assert.equal(c.board.self(), undefined)
    assert.equal(a.board.state.phase, 'playing')
    a.board.record(jobs[n].actions[1])
    assert(!a.board.self().done)
    b.board.record(jobs[n].actions[1])
    assert.equal(a.board.state.phase, 'playing')
    a.board.record(jobs[n].actions[0])
    assert.equal(b.board.state.phase, 'paid')
    b.board.receive(a.net.id, { type: 'snapshot', job: a.board.state })
  }
  for (const p of [a, b]) {
    assert.equal(p.student.s.cash, 11600)
    assert.deepEqual(studentLife(p.storage).s.bounties, [1, 1, 1])
  }
  for (const p of [c, d]) assert.equal(p.student.s.cash, 5000)
})
test('host leaving does not pay for unfilled duty, another player can join', () => {
  const {
    links: [a, b, c],
    drop,
  } = team(3)
  a.board.propose(0)
  b.board.join()
  a.board.begin()
  drop(0)
  assert.equal(b.board.state.phase, 'lobby')
  c.board.join()
  b.board.begin()
  b.board.record(b.board.self().action)
  c.board.record(c.board.self().action)
  assert.equal(c.student.s.cash, 6600)
  assert.equal(b.student.s.cash, 6600)
  assert.equal(a.student.s.cash, 5000)
})
test('crew inherits underway ship including instrument operator and recorder', () => {
  const {
    links: [a, b, c, d],
    drop,
  } = team(4)
  for (const x of [a, b, c, d]) x.boat.seat(true)
  a.boat.state.boat.u = 128
  a.boat.update(0.1)
  const u = b.boat.state.boat.u
  drop(0)
  assert.equal(c.boat.state.boat.u, u)
  assert.equal(b.boat.captain, b.net.id)
  assert.equal(d.boat.count, 3)
})
test('full 4v4 lineup has unique starting spots and rejects a ninth player', () => {
  const state = newField()
  for (let i = 0; i < 8; i++) assert(changeField(state, String(i), { type: 'join', game: 'football' }))
  assert.equal(changeField(state, '9', { type: 'join', game: 'football' }), false)
  assert.equal(state.members.filter((m) => m.team === 1).length, 4)
  assert.equal(new Set(state.members.map((m) => JSON.stringify(formation(state, m)))).size, 8)
  assert(
    validField(
      state,
      state.members.map((m) => m.id),
    ),
  )
})
