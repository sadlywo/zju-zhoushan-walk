import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setImmediate as flush } from 'node:timers/promises'
import { Scene, TextureLoader, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createWalker } from '../src/walker.js'
import { createCrewLink, makeId } from '../src/crewLink.js'
import { createRoomBook, profileName, chatText } from '../src/roomFriendsModel.js'
import { createEmote } from '../src/roomFriendsPose.js'

function group(t) {
  const data = new Map(),
    channels = new Set()
  const store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  function createBus() {
    const channel = {
      postMessage(data) {
        for (const c of channels) if (c !== channel) queueMicrotask(() => c.onmessage({ data }))
      },
      close() {
        channels.delete(channel)
      },
    }
    channels.add(channel)
    return channel
  }
  let stamp = 1000
  function client(name, host) {
    const alerts = [],
      seen = [],
      visits = []
    let book
    const net = createCrewLink({
      createBus,
      createPeer() {
        throw Error('local')
      },
      onEvent: (id, data) => {
        seen.push(data)
        book.receive(id, data)
      },
      onChange: () => book.sync(),
    })
    const myDorm = {
      snapshot: () => ({
        home: { kind: 'dorm', number: '101', bed: 1 },
        cash: 1500,
        placed: { bed: { id: 'sea', x: 0, z: 0, turn: 0 } },
      }),
      guest: (plan, name) => {
        visits.push([plan, name])
        return true
      },
      share(plan, options) {
        this.shared = options
        this.plan = plan
        this.events = []
        return true
      },
      leaveShared() {
        this.shared = null
      },
      updateShared(k, v) {
        this.events.push([k, v])
      },
    }
    book = createRoomBook({ net, myDorm, store, now: () => stamp, onAlert: (text) => alerts.push(text) })
    if (!host) net.host(name)
    else net.join(host.net.code, name)
    t.after(() => net.leave())
    return { net, book, alerts, seen, visits, dorm: myDorm, id: net.id }
  }
  return { client, store, advance: (n = 700) => (stamp += n) }
}

test('Room messages use the roster nickname, limit text, respect mute and disappear on leaving the room', async (t) => {
  const { client, advance } = group(t)
  const a = client('伊山'),
    b = client('小帆', a)
  await flush()
  assert.equal(a.book.roster.get(b.id).key, b.book.profile.id)
  assert.equal(b.book.roster.get(a.id).key, a.book.profile.id)
  assert.equal(a.book.say('  早上\n好！\u202e💬 '), '')
  await flush()
  assert.equal(b.book.history[0].text, '早上 好！ 💬')
  assert.equal(b.book.history[0].name, '伊山')
  assert.ok(a.book.say('重复'))
  assert.ok(a.book.say('', 'constructor'))
  assert.equal(chatText(1), '')
  assert.equal(chatText('<demo>'), 'demo')
  assert.equal([...chatText('🐈'.repeat(150))].length, 100)
  b.book.mute(a.id)
  advance()
  a.book.say('', 'wave')
  await flush()
  assert.equal(b.book.history.length, 1)
  b.book.mute(a.id)
  advance()
  a.book.say('', 'clap')
  await flush()
  assert.equal(b.book.history[1].emote, 'clap')
  for (let i = 0; i < 62; i++) {
    advance()
    a.book.say('留言 ' + i)
    await flush()
  }
  await flush()
  assert.equal(b.book.history.length, 60)
  b.net.leave()
  assert.equal(b.book.history.length, 0)
  assert.equal(b.book.roster.size, 0)
})
test('Roommates explicitly join, keep private belongings private and share only activities and public furnishings', async (t) => {
  const { client, advance } = group(t)
  const host = client('路人'),
    a = client('帆', host),
    b = client('潮', host)
  await flush()
  assert.ok(a.book.residence.invite(b.id))
  a.book.request(b.id)
  await flush()
  b.book.answer(a.id, true)
  await flush()
  assert.equal(a.book.residence.invite(b.id), '')
  await flush()
  const invite = b.book.roster.get(a.id).roomInvite
  assert.ok(invite)
  assert.deepEqual(invite.plan.placed, {})
  assert.equal(invite.plan.cash, undefined)
  assert.equal(b.book.residence.accept(a.id), '')
  await flush()
  assert.equal(b.dorm.shared.host, false)
  assert.equal(a.dorm.shared, undefined)
  assert.equal(a.book.residence.join(b.id), '')
  await flush()
  assert.equal(a.dorm.shared.host, true)
  assert.equal(b.dorm.events[0][0], 'ready')
  b.dorm.shared.change('read')
  a.dorm.shared.change('wave')
  await flush()
  assert.deepEqual(a.dorm.events.at(-1), ['action', 'read'])
  assert.deepEqual(b.dorm.events.at(-1), ['action', 'wave'])
  b.dorm.shared.change('rug')
  a.dorm.shared.change('lamp')
  await flush()
  for (const o of [a, b]) {
    assert.ok(o.dorm.events.some(([id, on]) => id === 'rug' && on === true))
    assert.ok(o.dorm.events.some(([id, on]) => id === 'lamp' && on === false))
  }
  assert.ok(!host.seen.some((e) => e.op?.startsWith('room')))
  b.book.receive(a.id, { kind: 'friends', to: b.id, token: makeId(), op: 'roomAction', action: 'sleep' })
  assert.ok(!b.dorm.events.some(([k, v]) => v === 'sleep'))
  a.dorm.shared.onExit()
  await flush()
  assert.equal(b.dorm.shared, null)
  assert.equal(a.book.residence.active, false)
  advance(5000)
  a.book.residence.invite(b.id)
  await flush()
  b.book.residence.accept(a.id)
  await flush()
  a.book.residence.join(b.id)
  await flush()
  b.net.leave()
  await flush()
  assert.equal(a.dorm.shared, null)
  assert.equal(a.book.residence.active, false)
})

test('Guest-to-guest requests and dorm invitations require approval, expire and leave no furniture data on a third client', async (t) => {
  const { client, advance, store } = group(t)
  const host = client('船长'),
    a = client('帆', host),
    b = client('潮', host)
  await flush()
  assert.equal(profileName(store), '潮')
  assert.ok(a.book.invite(b.id))
  a.book.receive(b.id, { kind: 'friends', op: 'answer', yes: true, token: makeId(), to: a.id })
  assert.equal(a.book.profile.list.size, 0)
  assert.equal(a.book.request(b.id), '')
  await flush()
  assert.ok(b.book.roster.get(a.id).incoming)
  assert.equal(b.book.answer(a.id, true), '')
  await flush()
  assert.equal(a.book.profile.list.get(b.book.profile.id), '潮')
  assert.equal(b.book.profile.list.get(a.book.profile.id), '帆')
  assert.equal(a.book.invite(b.id), '')
  await flush()
  assert.equal(b.visits.length, 0)
  assert.ok(!host.seen.some((m) => m.op === 'invite' || m.op === 'request'))
  advance(121000)
  assert.ok(b.book.visit(a.id, true))
  assert.equal(b.visits.length, 0)
  assert.equal(a.book.invite(b.id), '')
  await flush()
  assert.equal(b.book.visit(a.id, true), '')
  assert.equal(b.visits[0][0].placed.bed.id, 'sea')
  assert.equal(b.visits[0][0].cash, undefined)
  assert.equal(b.visits[0][1], '帆')
  assert.ok(b.book.visit(a.id, true))
  a.net.leave()
  await flush()
  assert.equal(b.visits.at(-1)[0], null)
  const a2 = client('帆', host)
  await flush()
  assert.equal(a2.book.profile.id, a.book.profile.id)
  assert.ok(b.book.known(b.book.roster.get(a2.id)))
  assert.ok(a2.book.known(a2.book.roster.get(b.id)))
  b.book.forget(a.book.profile.id)
  await flush()
  assert.equal(a2.book.profile.list.size, 0)
  assert.equal(b.book.profile.list.size, 0)
})
test('A declined or malformed request cannot open a dorm or impersonate another member', async (t) => {
  const { client } = group(t)
  const a = client('海鸟'),
    b = client('潮', a)
  await flush()
  const injection = {
    kind: 'friends',
    op: 'invite',
    to: b.id,
    token: makeId(),
    plan: { home: { kind: 'dorm', number: '101', bed: 1 } },
  }
  b.book.receive(a.id, injection)
  b.book.receive(makeId(), { kind: 'friends', op: 'chat', text: '假消息' })
  b.book.receive(a.id, { kind: 'friends', op: 'chat', emote: 'constructor' })
  b.book.receive(a.id, { kind: 'friends', op: 'profile', key: makeId(), to: b.id })
  assert.equal(b.book.history.length, 0)
  assert.equal(b.book.roster.get(a.id).key, a.book.profile.id)
  assert.ok(!b.book.roster.get(a.id).invite)
  a.book.request(b.id)
  await flush()
  b.book.answer(a.id, false)
  await flush()
  assert.equal(a.book.profile.list.size, 0)
  assert.equal(a.book.roster.get(b.id).sent, null)
})
test('Chat gestures animate real avatar joints and fully release control to the walking mixer', async (t) => {
  const saved = {
    self: globalThis.self,
    createImageBitmap: globalThis.createImageBitmap,
    document: globalThis.document,
  }
  t.after(() => Object.assign(globalThis, saved))
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }
  t.mock.method(GLTFLoader.prototype, 'loadAsync', function (path) {
    const buffer = readFileSync(new URL('../public/' + path, import.meta.url))
    return this.parseAsync(Uint8Array.from(buffer).buffer, '')
  })
  t.mock.method(TextureLoader.prototype, 'loadAsync', async () => new Texture())
  const walker = createWalker(new Scene())
  await walker.ready
  const root = walker.root,
    emote = createEmote(root)
  const original = new Map()
  root.traverse((o) => {
    if (o.isBone) original.set(o, [o.position.clone(), o.quaternion.clone()])
  })
  const hand = (s) => root.getObjectByName('hand_' + s).getWorldPosition(new Vector3())
  const apart = () => hand('L').distanceTo(hand('R'))
  emote.apply('clap', 0.4)
  const near = apart()
  emote.apply('clap', 0.55625)
  assert.ok(near > 0.04 && near < 0.11 && apart() > 0.32)
  emote.apply('cheer', 0.4)
  assert.ok(hand('R').y > 1.72)
  for (const id of ['clap', 'cheer', 'wave', 'bow']) {
    emote.apply(id, 0.72)
    emote.reset()
    for (const [b, [pos, q]] of original) {
      assert.ok(b.position.equals(pos), id + ' ' + b.name)
      assert.ok(b.quaternion.equals(q), id + ' ' + b.name)
    }
  }
})
