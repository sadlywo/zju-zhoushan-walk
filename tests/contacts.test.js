import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Scene, Vector3, PerspectiveCamera } from 'three'
import { createPedestrians } from '../src/pedestrians.js'
import { contacts } from '../src/contacts.js'
import { encounters } from '../src/encounters.js'
import { missions } from '../src/missionJournal.js'
import { stops } from '../src/locations.js'

function setup(walks) {
  const walker = { root: new Group() }
  const walls = []
  const crowd = createPedestrians(new Scene(), walker, walls, () => 0, [], walks)
  const camera = new PerspectiveCamera()
  camera.position.y = 1000
  return {
    crowd, walls, player: walker.root.position,
    step() { crowd.update(0.1, camera) },
  }
}

test('舟山八处常驻联络人和随船老师可接取所有委托，其他校区仅生成原志愿者', () => {
  const { crowd, player } = setup()
  const npcs = crowd.people.filter((p) => p.contact)
  assert.equal(npcs.length, 8)
  assert.equal(contacts.find(p=>p.aboard)?.mission,'ocean')
  assert.equal(new Set(crowd.people.map((p) => p.name)).size, crowd.people.length)
  assert.deepEqual(new Set(contacts.map((p) => p.mission).filter(Boolean)), new Set(missions.map((m) => m.id)))
  assert.deepEqual(new Set(contacts.map((p) => p.activity).filter(Boolean)), new Set(['fishing', 'paddling', 'basketball']))
  for (const [i, id] of [[1, 'courier'], [12, 'survey'], [17, 'beacon']]) {
    player.set(stops[i][1], 0, stops[i][2])
    assert.equal(crowd.speaker(player).contact.mission, id)
  }
  const branch = setup({ paths: [], host: [5, 2, 0] }).crowd
  assert.equal(branch.people.length, 1)
  assert.equal(branch.speaker(new Vector3(5, 0, 4)), branch.volunteer)
})

test('联络人招手、转向玩家，远离、隔墙、跨楼层或倒地时暂停对话', () => {
  const { crowd, walls, player, step } = setup()
  for (const npc of crowd.people.filter((p) => p.contact)) {
    const { x, z } = npc.contact
    player.set(x, 0, z + 5)
    assert(!crowd.canTalk(player))
    assert.equal(crowd.speaker(player, 15), npc)
    player.z = z + 1.8
    step()
    assert.equal(npc.action.kind, 'wave')
    assert.equal(crowd.speaker(player), npc)
    player.set(x + 1.8, 0, z)
    for (let i = 0; i < 26; i++) step()
    assert(Math.sin(npc.yaw) > 0.99)
    walls.push({ x: x + 1, z, w: 0.12, d: 3, h: 3 })
    assert(!crowd.canTalk(player))
    walls.pop()
    player.y = 1.5
    assert(!crowd.canTalk(player))
    player.y = 0
    npc.airborne = true
    assert(!crowd.canTalk(player))
    npc.airborne = false
    npc.rejoin.push(npc.position.clone())
    assert(!crowd.canTalk(player))
    npc.rejoin.length = 0
  }
})

test('复用头顶姓名牌，切换联络人后不会叠加普通行人标签', (t) => {
  const { crowd, walls, player } = setup()
  const elements = Object.fromEntries(['hostPin', 'callout', 'vehiclePin'].map((id) =>
    [id, { style: {}, lastChild: { nodeValue: '' } }]))
  const before = globalThis.document
  globalThis.document = { getElementById: (id) => elements[id] }
  t.after(() => {
    if (before === undefined) delete globalThis.document
    else globalThis.document = before
  })
  const social = encounters(crowd, player, walls, () => {})
  const camera = new PerspectiveCamera(65, 1, 0.1, 100)
  for (const p of crowd.people.filter((p) => p.volunteer || p.contact)) {
    player.set(p.position.x, 0, p.position.z + 1)
    camera.position.copy(player).add(new Vector3(0, 1.4, 3))
    camera.updateMatrixWorld()
    social.draw(camera, 0, true)
    assert(!elements.hostPin.hidden)
    assert(elements.hostPin.lastChild.nodeValue.endsWith(' · ' + p.name))
    assert(elements.callout.hidden)
    social.draw(camera, 0, false)
    assert(elements.hostPin.hidden)
  }
})
