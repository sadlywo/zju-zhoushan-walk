import test from 'node:test'
import assert from 'node:assert/strict'
import { createIslandTime, solar, stamp, fronts } from '../src/islandTime.js'
test('海岛日照依次经过晨光、正午、晚霞与夜色，午夜连续', () => {
  const c = createIslandTime({ hour: 4, speed: 1 })
  assert.equal(c.s.phase, 'night')
  for (const [seconds, phase] of [
    [80, 'dawn'],
    [240, 'day'],
    [240, 'dusk'],
    [120, 'night'],
  ])
    assert.equal(c.advance(seconds).phase, phase)
  assert.equal(c.s.hour, 21)
  assert.equal(stamp(c.advance(120).hour), '00:00')
  for (let i = 0; i <= 24 * 60; i++) {
    const s = solar(i / 60)
    assert(s.warm + s.night <= 1.0001 && s.night >= 0 && s.warm >= 0)
  }
})
test('雨后湿地逐渐干燥，固定时段保留天气动画且不推进日期', () => {
  const c = createIslandTime({ hour: 18, speed: 0 }, { weather: 'storm' })
  assert.equal(c.s.wind, 1)
  assert.equal(c.s.rain, 1)
  assert.equal(c.s.wetness, 1)
  c.set({ weather: 'clear' })
  assert.equal(c.s.rain, 0)
  assert.equal(c.s.wetness, 1)
  c.advance(12)
  assert(c.s.wetness < 1 && c.s.wetness > 0.5)
  c.advance(150)
  assert.equal(c.s.wetness, 0)
  assert.equal(c.s.hour, 18)
  c.set({ hour: -1, speed: 3 })
  assert.equal(c.s.hour, 23)
  assert.equal(c.advance(40).hour, 2)
  assert.deepEqual(createIslandTime(c.snapshot()).snapshot(), c.snapshot())
})
test('默认变化可经历全部天气，损坏的偏好可以重建', () => {
  const c = createIslandTime({ weather: '__proto__', speed: 20, hour: Infinity })
  const seen = new Set()
  for (let i = 0; i < 76; i++) seen.add(c.advance(40).key)
  assert.deepEqual([...seen].sort(), Object.keys(fronts).sort())
})
