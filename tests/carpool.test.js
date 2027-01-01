import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as flush } from 'node:timers/promises'
import { Vector3, PerspectiveCamera } from 'three'
import { createCrewLink } from '../src/crewLink.js'
import { createCarpool } from '../src/carpool.js'

// Three in-memory browser tabs. Only the host connects to both other tabs,
// so even the carpool handshake travels through the real room relay.
async function setup(t) {
  const tabs = new Set()
  function createBus() {
    const bus = {
      postMessage(data) {
        for (const tab of tabs) if (tab !== bus) queueMicrotask(() => tab.onmessage({ data }))
      },
      close() { tabs.delete(bus) },
    }
    tabs.add(bus)
    return bus
  }
  function student(name, vehicle) {
    let pool
    const net = createCrewLink({
      createBus,
      createPeer() { throw Error('offline') },
      onChange() { pool.sync() },
      onEvent(id, data) {
        if (data.kind === 'avatar') pool.avatar(id, data.person)
        else if (data.kind === 'carpool') pool.receive(id, data)
      },
    })
    const pos = vehicle?.position ?? new Vector3(2, 0, 0)
    const game = {
      net, pos, now: 0, walls: [], exits: [], rides: { vehicle },
      camera: new PerspectiveCamera(),
      traffic: {
        passengerOverlap() {},
        passengerExit(p) { return new Vector3(p.x + 2, p.y, p.z) },
      },
      canBoard: () => !game.rides.vehicle && !pool.passenger,
      onBoard: () => pool.start(),
      onExit: () => pool.stop(),
      setPosition(p) { game.exits.push(p); pos.copy(p) },
      update() {
        if (pool.passenger) pool.update(0.03, game.camera)
        pool.frame(0.03, game.rides, game.camera)
      },
      avatar(overrides = {}) {
        const car = game.rides.vehicle
        net.send({ kind: 'avatar', person: {
          mode: pool.passenger ? 'passenger' : car ? 'ride' : 'walk',
          x: pos.x, y: pos.y, z: pos.z, yaw: 0, speed: car?.speed ?? 0,
          ride: car?.type, guest: pool.guest, aboard: false, ...overrides,
        } })
      },
    }
    const actors = { vehicle: () => game.model, seats() {} }
    pool = createCarpool({ net, actors, notify() {}, now: () => game.now })
    pool.attach(game)
    game.pool = pool
    game.name = name
    t.after(() => net.leave())
    return game
  }
  const host = student('房主')
  const car = { type: 'm4', position: new Vector3(), speed: 0, body: {} }
  const driver = student('司机', car)
  const rider = student('乘客')
  host.net.host(host.name)
  for (const g of [driver, rider]) g.net.join(host.net.code, g.name)
  await flush()
  for (const g of [host, driver, rider]) g.avatar()
  await flush()
  async function board() {
    rider.pool.request(driver.net.id)
    await flush()
    driver.pool.accept()
    await flush()
    driver.avatar()
    rider.avatar()
    await flush()
  }
  return { host, driver, rider, car, board }
}

test('单个副驾通过房主转发匹配；只能经本人同意搭乘，其他申请不抢座', async t => {
  const { host, driver, rider } = await setup(t)
  rider.pool.request(driver.net.id)
  await flush()
  host.pool.request(driver.net.id)
  await flush()
  assert(!rider.pool.passenger)
  assert(!host.pool.passenger)
  driver.pool.accept()
  await flush()
  assert.equal(driver.pool.guest, rider.net.id)
  assert(rider.pool.passenger)
  assert(!host.pool.passenger)
  host.net.send({ kind: 'carpool', op: 'end', to: rider.net.id, token: 1 })
  await flush()
  assert(rider.pool.passenger)
  driver.avatar({ x: 15, z: -24, yaw: 0.8, speed: 24 })
  await flush()
  rider.model = { position: new Vector3(14, 0, -22), rotation: { y: 2.2 } }
  rider.update()
  assert(rider.pos.equals(rider.model.position))
  assert(rider.camera.position.distanceTo(rider.pos) < 9)
  rider.pool.stop()
  await flush()
  assert.equal(driver.pool.guest, undefined)
  assert.equal(rider.exits.length, 1)
  assert.deepEqual(rider.pos.toArray(), [17, 0, -24])
})

test('不接受超速、越墙、远程、单车及过期申请；司机切车后自动解除搭乘', async t => {
  const { driver, rider, car, board } = await setup(t)
  for (const change of [{ speed: 5 }, { x: 10 }, { ride: 'bike' }, { ride: 'scooter' }, { guest: 'busy' }]) {
    driver.avatar(change)
    await flush()
    rider.pool.request(driver.net.id)
    await flush()
    driver.pool.accept()
    await flush()
    assert(!rider.pool.passenger)
  }
  driver.avatar()
  await flush()
  rider.walls.push({ x: 1, z: 0, w: 0.3, d: 4, h: 3 })
  await board()
  assert(!rider.pool.passenger)
  rider.walls.length = 0
  rider.pool.request(driver.net.id)
  await flush()
  driver.now += 15000
  driver.pool.accept()
  await flush()
  assert(!rider.pool.passenger)
  rider.avatar()
  await flush()
  await board()
  assert(rider.pool.passenger)
  driver.rides.vehicle = { ...car }
  driver.update()
  await flush()
  assert(!rider.pool.passenger)
  assert.equal(rider.exits.length, 1)
})

test('司机断开、信号超时或房主散队时恢复步行和副驾空位', async t => {
  const { host, driver, rider, board } = await setup(t)
  await board()
  assert(rider.pool.passenger)
  rider.now += 31000
  rider.update()
  await flush()
  assert(!rider.pool.passenger)
  assert.equal(driver.pool.guest, undefined)
  driver.avatar()
  rider.avatar()
  await flush()
  await board()
  assert(rider.pool.passenger)
  driver.net.leave()
  await flush()
  assert(!rider.pool.passenger)
  assert.equal(rider.exits.length, 2)
  driver.net.join(host.net.code, driver.name)
  await flush()
  driver.avatar()
  rider.avatar()
  await flush()
  await board()
  assert(rider.pool.passenger)
  host.net.leave()
  await flush()
  assert(!rider.pool.passenger)
  assert.equal(driver.pool.guest, undefined)
  assert.equal(rider.exits.length, 3)
})

test('刚下车申请搭乘时，司机收到下一帧步行位置后才能同意', async t => {
  const { driver, rider } = await setup(t)
  rider.avatar({ mode: 'ride', ride: 'm4' })
  await flush()
  rider.pool.request(driver.net.id)
  await flush()
  driver.pool.accept()
  await flush()
  assert(!rider.pool.passenger)
  rider.avatar()
  await flush()
  driver.pool.accept()
  await flush()
  assert(rider.pool.passenger)
})
