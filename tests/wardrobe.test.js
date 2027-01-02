import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { wardrobeBook, wardrobeKey, wearFrom } from '../src/wardrobeBook.js'
import { swimStroke } from '../src/swimmerMotion.js'
test('衣橱按件计费、带货架校验、跨标签持久化，余额不足时维持旧搭配', () => {
  const data = new Map(),
    storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  let balance = 45
  const student = {
    pay: (_, price) => {
      if (price > balance) return false
      balance -= price
      return true
    },
  }
  const a = wardrobeBook(student, storage),
    b = wardrobeBook(student, storage)
  assert.deepEqual(a.wear, {})
  assert.ok(a.equip('top', 'regatta'))
  assert.equal(balance, 21)
  assert.ok(b.equip('top', 'regatta'))
  assert.equal(balance, 21)
  assert.ok(a.equip('bag', 'cliff'))
  assert.ok(a.equip('shoes', 'carbon'))
  assert.ok(a.equip('hair', 'tail'))
  assert.equal(balance, 0)
  assert.equal(a.equip('top', 'almond'), false)
  const c = wardrobeBook(student, storage)
  assert.deepEqual(c.wear, { top: 'regatta', shoes: 'carbon', bag: 'cliff', hair: 'tail' })
  assert.ok(c.equip('top', 'standard'))
  assert.ok(c.equip('top', 'regatta'))
  assert.equal(c.equip('top', 'cliff'), false)
  assert.deepEqual(wearFrom({ top: 'constructor', shoes: 'cliff', bag: 'cliff', hair: [], x: 3 }), { bag: 'cliff' })
  storage.setItem(wardrobeKey, JSON.stringify({ wear: { top: 'reef' }, owned: ['not-in-stock'] }))
  assert.deepEqual(wardrobeBook(student, storage).wear, {})
})
test('自由泳入水、抱水、推水、移臂保持前后臂长度，左右交替并在水面上方回臂', () => {
  const joint = () => new Vector3(),
    e = joint(),
    w = joint(),
    k = joint(),
    a = joint(),
    d = joint()
  for (const side of [-1, 1]) {
    const s = new Vector3(side * 0.155, 0, -0.217)
    let highest = 0,
      deepest = 0
    for (let i = 0; i <= 120; i++) {
      swimStroke(side, (i * Math.PI) / 60, s, e, w, k, a, d)
      highest = Math.max(highest, w.y)
      deepest = Math.min(deepest, w.y)
      assert.ok(Math.abs(s.distanceTo(e) - 0.302) < 0.0001)
      assert.ok(Math.abs(w.distanceTo(e) - 0.302) < 0.0001)
      assert.ok(Math.abs(d.length() - 1) < 1e-5)
      if (i === 0) assert.ok(Math.sign(w.z) === side)
    }
    assert.ok(highest > 0.17 && deepest < -0.38)
  }
})
