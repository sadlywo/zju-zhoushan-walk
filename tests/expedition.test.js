import test from 'node:test'
import assert from 'node:assert/strict'
import { stations, applyOrder, canDeploy, newCruise, tickCruise, readLab, waterProfile } from '../src/expedition.js'
import { createJournal } from '../src/missionJournal.js'
import { nearInstructor, instructor } from '../src/contacts.js'
import { inHarbor, canBoard } from '../src/harbor.js'
import { createShipSession } from '../src/shipSession.js'
import { obstruction } from '../src/voyageMotion.js'

const neutral = [0, 0, false]
const action = (r, type, value) => applyOrder(r, { type, value, revision: r.revision })
test('随船老师可以从人物地图拜访，站位与登船点分开', () => {
  const { x, z } = instructor
  assert(inHarbor(x, z) && inHarbor(x, z + 2.35))
  assert(nearInstructor({ x, z: z + 2.35 }))
  assert(!canBoard(x, z))
})

test('实习站点可以连续航行，也可在中途离船后从码头续做', () => {
  for (const dt of [0.1, 1 / 48]) {
    for (const start of [0, 1, 2, 3]) {
      const r = newCruise()
      assert(action(r, 'begin', start))
      for (let i = start; i < stations.length; i++) {
        const site = stations[i]
        assert(!action(r, 'deploy'))
        assert(action(r, 'assist'))
        for (let j = 0; j < 80 / dt && r.auto; j++) {
          tickCruise(r, dt, neutral)
          assert(!obstruction(r.boat.u, r.boat.v, r.boat.yaw))
        }
        assert(canDeploy(r.boat, site), JSON.stringify(r.boat))
        r.boat.speed = 1
        assert(!action(r, 'deploy'))
        r.boat.speed = 0
        assert(action(r, 'deploy'))
        for (let p = 0; p < 4; p++) {
          assert.equal(r.phase, p)
          assert(!action(r, 'advance'))
          tickCruise(r, site.steps[p][1], [1, 1, false])
          assert.equal(r.boat.speed, 0)
          if (!p) {
            assert(action(r, 'replay'))
            assert.equal(r.progress, 0)
            tickCruise(r, site.steps[p][1], neutral)
          }
          if (p < 3) assert(action(r, 'advance'))
        }
        assert(action(r, 'answer', (site.answer + 1) % site.choices.length))
        assert.equal(r.index, i)
        assert(action(r, 'answer', site.answer))
        assert.equal(r.index, i + 1)
        assert(action(r, 'resume'))
        if (start > 0) break
      }
    }
  }
})
test('声波双程时延、采水层、流速与贯入量各用独立读数', () => {
  const [sonar, ctd, adcp, core] = stations
  const echo = readLab(sonar, 3, 1)
  assert.equal((echo.soundSpeed * echo.delay) / 2000, sonar.bottom)
  assert.equal(readLab(ctd, 1, 1).depth, 24)
  assert.equal(readLab(ctd, 2, 0.8).depth, 8)
  assert.equal(readLab(ctd, 2, 1).temperature, waterProfile(8).temperature)
  assert.equal(readLab(ctd, 3, 1).depth, 0)
  assert.equal(readLab(adcp, 3, 1).speed, 0.62)
  assert.equal(readLab(core, 2, 0.45).penetration, 0)
  assert.equal(readLab(core, 2, 1).penetration, 0.85)
  assert.equal(readLab(core, 3, 1).depth, 0)
})
test('主线只接受四站顺序完成，最佳时间和首通奖励独立于旧存档', () => {
  let saved = '{"fitness":101,"pet":21}'
  const journal = createJournal(
    () => saved,
    (value) => (saved = value),
  )
  for (const t of [8, 7]) {
    assert(journal.start('ocean'))
    journal.step(t, { active: true })
    assert.equal(journal.completeAction('core'), undefined)
    for (const q of stations) journal.completeAction(q.id)
    assert.equal(journal.score, 340)
  }
  assert.deepEqual(JSON.parse(saved), { fitness: 101, fitnessSize: 3, pet: 21, ocean: 7 })
})
test('船长和队友共享状态，拒绝过期、越权和未登船操作，船长下船后移交', () => {
  let captain, guest
  const net = {
    connected: true,
    id: 'A',
    hostId: 'A',
    peers: ['B'],
    send(m) {
      guest.receive('A', structuredClone(m))
    },
  }
  const client = {
    ...net,
    id: 'B',
    peers: ['A'],
    send(m) {
      captain.receive('B', structuredClone(m))
    },
  }
  captain = createShipSession(net)
  guest = createShipSession(client)
  captain.seat(true)
  guest.command('begin', 0)
  assert.equal(captain.state.index, -1)
  guest.seat(true)
  guest.command('begin', 0)
  assert.equal(captain.state.index, 0)
  guest.command('assist')
  assert(!captain.state.auto)
  captain.command('handover')
  assert(guest.pilot)
  guest.command('assist')
  for (let i = 0; i < 200; i++) captain.update(0.1)
  assert(canDeploy(guest.state.boat, stations[0]))
  captain.command('deploy')
  const revision = captain.state.revision
  for (let i = 0; i < 35; i++) captain.update(0.1)
  guest.command('advance')
  captain.receive('B', { kind: 'order', order: { type: 'cancel', revision } })
  assert.equal(captain.state.phase, 1)
  assert.equal(guest.state.phase, 1)
  guest.receive('A', { kind: 'ship', state: { boat: { u: Infinity } } })
  assert.equal(guest.state.phase, 1)
  guest.seat(false)
  assert(captain.pilot)
  assert.equal(captain.state.phase, 1)
  captain.seat(false)
  assert.equal(captain.state.index, -1)
})
