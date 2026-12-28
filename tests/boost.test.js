import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { boostStock, createBoost } from '../src/boost.js'

test('加速包只消耗一次，暂停时保留时长，自动补给最多三包', () => {
  const stock = boostStock()
  assert.equal(stock.count, 1)
  assert(stock.activate())
  assert(!stock.activate())
  assert(!stock.advance(2, false))
  assert.equal(stock.remaining, 8)
  assert(stock.advance(8, true))
  assert(!stock.advance(0.1, true))
  assert(!stock.activate())
  stock.advance(10, false)
  assert.equal(stock.count, 1)
  stock.advance(91, false)
  assert.equal(stock.count, 3)
  assert(!stock.add())
  assert(stock.activate())
  assert(!stock.activate())
  assert.equal(stock.count, 2)
})

test('拾取闪电需要接近对应地面，冷却中不重复拾取，非步行状态隐藏按钮', () => {
  const label = {},
    button = { querySelector: () => label, classList: { toggle() {} } }
  const hud = { append() {} }
  globalThis.document = { createElement: () => button, querySelector: () => hud }
  try {
    const scene = new Scene()
    const boost = createBoost(scene, () => 0)
    const pos = new Vector3(-3, -3, 305)
    assert(!boost.update(0.01, pos, true, false))
    assert.match(label.textContent, /1\/3/)
    pos.y = 0
    boost.update(0.01, pos, true, true)
    assert.match(label.textContent, /2\/3/)
    boost.update(2, pos, true, true)
    assert.match(label.textContent, /2\/3/)
    assert(button.onclick())
    assert(boost.update(0.01, pos, true, true))
    assert(!boost.update(0.01, pos, false, true))
    assert(button.hidden)
    assert(!boost.activate())
    boost.update(30, pos, true, false)
    assert.match(label.textContent, /3\/3/)
  } finally {
    delete globalThis.document
  }
})
