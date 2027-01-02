import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { campusServer } from '../server/node.mjs'
import { relayLink, serviceAddress } from '../src/campusLink.js'
import { freshKey, vault, transfer, capture, install } from '../src/cloudVault.js'
import { makeId } from '../src/crewLink.js'
const external = process.env.TEST_CAMPUS_URL
const save = { version: 1, items: { 'zhoushan.student.1': '{"cash":15362,"day":5}', 'zhoushan.world.1': '{}' } }
async function start(t) {
  if (external) return { url: external }
  const folder = mkdtempSync(join(tmpdir(), 'zhoushan-'))
  let server
  async function listen(port = 0) {
    server = campusServer({ folder }).listen(port, '127.0.0.1')
    await once(server, 'listening')
    return server.address().port
  }
  const port = await listen()
  t.after(async () => {
    await server.shutdown()
    rmSync(folder, { recursive: true })
  })
  return {
    url: 'http://127.0.0.1:' + port,
    restart: async () => {
      await server.shutdown()
      await delay(90)
      await listen(port)
    },
  }
}
async function until(fn) {
  for (let i = 0; i < 220; i++) {
    if (fn()) return
    await delay(40)
  }
  assert.fail('Timed out: ' + fn)
}
test('only portable progress keys travel between devices', () => {
  const map = new Map([
    ['another.app', 'private'],
    ['zhoushan.relay', 'secret'],
    ['zhoushan.peers.1.x', 'private'],
    ['zhoushan.student.1', 'old'],
  ])
  const store = {
    key: (i) => [...map.keys()][i],
    get length() {
      return map.size
    },
    getItem: (k) => map.get(k),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  }
  assert.deepEqual(capture(store).items, { 'zhoushan.student.1': 'old' })
  assert.throws(() => install(store, { version: 1, items: { ...save.items, 'another.app': 'no' } }))
  install(store, save)
  assert.deepEqual(capture(store), save)
  assert.equal(map.get('another.app'), 'private')
  assert.equal(serviceAddress('http://example.com'), '')
  assert.equal(serviceAddress('https://example.com/?a=x'), '')
})
test('cloud persistence, separate recovery keys, stale uploads', async (t) => {
  const { url, restart } = await start(t)
  const k = freshKey(),
    box = await vault(k)
  assert.equal((await fetch(url + '/v1/save')).status, 401)
  assert.equal((await fetch(url + '/health', { headers: { Origin: 'https://other.invalid' } })).status, 403)
  const result = await transfer(url, k, { snapshot: save, revision: 0 })
  assert.equal(result.revision, 1)
  if (restart) await restart()
  const raw = await (await fetch(url + '/v1/save', { headers: { Authorization: 'Bearer ' + box.token } })).text()
  assert(!raw.includes('15362') && !raw.includes(k))
  assert.deepEqual((await transfer(url, k)).snapshot, save)
  await assert.rejects(() => transfer(url, freshKey()), /没有找到/)
  const writes = await Promise.allSettled([1, 2].map(() => transfer(url, k, { revision: 1, snapshot: save })))
  assert.equal(writes.filter((v) => v.status === 'fulfilled').length, 1)
  assert.equal((await transfer(url, k)).revision, 2)
})
test('8 seats, targeted chat, host succession, reconnect and reuse of empty room', async (t) => {
  const { url, restart } = await start(t)
  const people = [],
    inbox = []
  t.after(() => people.forEach((x) => x.leave()))
  function make() {
    const queue = []
    inbox.push(queue)
    const link = relayLink(
      {
        id: makeId(),
        socket: (u) => new WebSocket(u),
        onChange() {},
        onStatus() {},
        onEvent: (id, m) => queue.push([id, m]),
      },
      url,
    )
    people.push(link)
    return link
  }
  const a = make()
  a.host('海洋')
  await until(() => a.connected)
  const code = a.code
  for (let i = 1; i < 8; i++) {
    const guest = make()
    guest.join(code, '同学' + i)
    await until(() => a.peers.length === i && guest.connected)
  }
  const ninth = make()
  ninth.join(code, '来迟')
  await until(() => ninth.problem.includes('房间已满'))
  const [host, b, c] = people
  b.send({ kind: 'friends', from: host.id, to: c.id, text: '私聊' })
  await until(() => inbox[2].length === 1)
  assert.equal(inbox[2][0][0], b.id)
  assert.equal(inbox[0].length, 0)
  host.leave()
  await until(() => c.hostId === b.id)
  if (restart) await restart()
  await until(() => c.connected && b.peers.length === 6)
  c.send({ kind: 'ship', test: true })
  await until(() => inbox[1].length)
  people.forEach((m) => m.leave())
  await delay(140)
  if (restart) await restart()
  ninth.join(code, '返校')
  await until(() => ninth.connected)
  assert.equal(ninth.hostId, ninth.id)
})
