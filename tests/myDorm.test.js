import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createDormSave,
  dormKey,
  findRoom,
  visitorPlan,
  goods,
  inventory,
  accepts,
  slotOf,
  propose,
  furnitureBox,
  roommate,
  tideGame,
} from '../src/dormPlan.js'
import { furnishing } from '../src/dormFurniture.js'
import { dormRooms, fitDorm, furnishDorm } from '../src/dorms.js'
import { moveWithCollisions } from '../src/walker.js'
import { studentLife } from '../src/studentLife.js'
function player() {
  const memory = new Map()
  const storage = { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) }
  const student = studentLife(storage),
    save = createDormSave(student, storage, assert.fail)
  return { memory, storage, student, save }
}
const room = findRoom({ kind: 'dorm', number: '101', bed: 1 })
const annex = findRoom({ kind: 'dorm3', number: '106', bed: 2 })
test('布置全套家居仍能走进四栋楼 48 个床位及 20 处藏品', () => {
  let total = 0
  for (const kind of ['dorm', 'dorm2', 'dorm3', 'dorm4']) {
    const boxes = []
    const entry = { x: 0, z: 0, rot: 0, base: 0, half: 10.6, d: 15.25, kind }
    function kit(dx, dz) {
      return {
        box() {},
        obstacle(x, z, w, d, rot, h) {
          boxes.push({ x: x + dx, z: z + dz, w, d, rot, h })
        },
      }
    }
    fitDorm(kit(0, 0), entry, {})
    for (const s of [-1, 1]) furnishDorm(kit(s * 6.4, -10.125), kind, s)
    for (const r of dormRooms(kind))
      for (const bed of r.beds) {
        const site = findRoom({ kind, number: r.number, bed: bed.number })
        const placed = {}
        const walls = [...boxes]
        for (const id of inventory) {
          const p = propose(site, id, placed)
          assert.ok(p, site.key + ' ' + id)
          assert.ok(accepts(site, p, placed))
          placed[slotOf(id)] = p
          const b = furnitureBox(site, p, entry)
          if (b) walls.push(b)
        }
        assert.equal(walls.length, boxes.length + 2)
        const pos = { x: r.capacity === 2 ? 0 : r.x, z: r.capacity === 2 ? r.z : -2.35 }
        const move = (x, z) => {
          moveWithCollisions(pos, x - pos.x, z - pos.z, walls)
          assert.ok(Math.hypot(pos.x - x, pos.z - z) < 0.0001, JSON.stringify([site.key, x, z, pos]))
        }
        move(r.x, r.z)
        for (const [x, z] of [...r.beds.map((b) => [b.x, b.z]), r.object.stand]) {
          const mid = r.capacity === 2 ? [x, r.z] : [r.x, z]
          move(...mid)
          move(x, z)
          move(...mid)
          move(r.x, r.z)
        }
        total++
      }
  }
  assert.equal(total, 48)
})
test('商品模型顶点、颜色、法线完整，实例复用几何', () => {
  for (const id of [...inventory, 'cover', 'shelf', 'bath']) {
    const m = furnishing(id)
    assert.equal(m.geometry, furnishing(id).geometry)
    const { position, color, normal } = m.geometry.attributes
    assert.ok(position.count > 50, id)
    for (const a of [position, color, normal]) {
      assert.equal(a.count, position.count)
      assert.ok(a.array.every(Number.isFinite), id)
    }
  }
})
test('扣款自动入账，换位置、收起、搬家时不重复购买', () => {
  const { storage, student, save } = player()
  const cash = student.s.cash
  assert.ok(save.place(room, propose(room, 'sea', {})))
  assert.ok(save.place(room, propose(room, 'gingham', save.layout(room))))
  assert.equal(save.layout(room).bed.id, 'gingham')
  assert.ok(save.place(room, propose(room, 'sea', save.layout(room))))
  assert.equal(save.layout(room).bed.id, 'sea')
  save.remove(room, 'sea')
  const p = propose(room, 'yacht', save.layout(room))
  assert.ok(save.place(room, p))
  assert.ok(save.place(room, { ...p, x: 0.29, turn: 1 }))
  assert.ok(save.place(annex, propose(annex, 'sea', {})))
  const balance = cash - 100 * (goods.sea[1] + goods.gingham[1] + goods.yacht[1])
  assert.equal(student.s.cash, balance)
  const next = studentLife(storage),
    reopened = createDormSave(next, storage, assert.fail)
  assert.equal(next.s.cash, balance)
  assert.equal(reopened.layout(annex).bed.id, 'sea')
  assert.deepEqual(reopened.layout(room), { yacht: { ...p, x: 0.29, turn: 1 } })
  assert.equal(next.s.history.length, 3)
  next.pay('教材', balance / 100)
  assert.equal(reopened.place(room, propose(room, 'pc', {})), false)
  assert.equal(reopened.layout(room).computer, undefined)
  assert.equal(next.s.cash, 0)
})
test('非法位置、重叠、未知商品在访客和个人存档中均无效', () => {
  const { student, storage, memory, save } = player()
  const cash = student.s.cash
  assert.equal(save.place(annex, { id: 'oak', x: 0, z: 0, turn: 0 }), false)
  assert.equal(save.place(room, { id: 'seat', x: Infinity, z: 0, turn: 1 }), false)
  assert.equal(save.place(room, { id: 'yacht', x: 0, z: 0, turn: 6 }), false)
  assert.equal(student.s.cash, cash)
  const cactus = propose(room, 'cactus', {}),
    yacht = propose(room, 'yacht', {})
  const items = {
    cactus,
    yacht,
    pc: { id: 'pc' },
    computer: { id: 'unknown' },
    oak: { id: 'oak', x: 0, z: 0, turn: 0 },
  }
  const guest = visitorPlan({ home: room.address, placed: items, cash: 1 })
  assert.deepEqual(guest, { home: room.address, placed: { cactus } })
  assert.equal(visitorPlan({ home: { kind: 'constructor', number: '101', bed: 1 } }), undefined)
  memory.set(dormKey, JSON.stringify({ owned: ['yacht', 'unknown'], layouts: { [room.key]: items } }))
  assert.deepEqual(createDormSave(student, storage, assert.fail).layout(room), { yacht })
})
test('室友按校内时钟上课、午休、阅读和睡眠', () => {
  for (const bed of room.room.beds) {
    assert.equal(roommate(room, bed, 10).label, '上课')
    assert.equal(roommate(room, bed, 13).pose, 'sleep')
    assert.equal(roommate(room, bed, 20).pose, 'read')
    assert.equal(roommate(room, bed, 0).pose, 'sleep')
  }
  assert.equal(new Set(room.room.beds.map((b) => roommate(room, b, 20).name)).size, 3)
})
test('潮汐捕手共八轮，命中、超时、连按与个人最佳', () => {
  const game = tideGame()
  for (let i = 0; i < 8; i++) {
    game.tick((2.1 - i * 0.106) * game.centre())
    game.tap()
  }
  game.tap()
  assert.ok(game.state.done)
  assert.equal(game.state.hits, 8)
  assert.equal(game.state.round, 8)
  const late = tideGame()
  for (let i = 0; i < 4; i++) {
    late.tick(4)
    late.tap()
  }
  assert.equal(late.state.hits, 0)
  assert.ok(late.state.done)
  const { save, student } = player()
  student.s.spirit = 50
  student.s.fatigue = 20
  save.finish('game', game.state.hits)
  save.finish('game', late.state.hits)
  assert.equal(save.state.score, 8)
  assert.equal(student.s.spirit, 62)
  assert.equal(student.s.fatigue, 28)
})
test('洗浴每天恢复一次，刷新存档后仍有效', () => {
  const { save, storage, student } = player()
  student.s.fatigue = 48
  assert.ok(save.finish('shower'))
  assert.equal(student.s.fatigue, 36)
  const refreshed = createDormSave(student, storage, assert.fail)
  assert.equal(refreshed.finish('shower'), false)
  student.s.day++
  assert.ok(refreshed.finish('shower'))
  assert.equal(student.s.fatigue, 24)
})
