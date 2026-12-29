import test from 'node:test'
import assert from 'node:assert/strict'
import { random } from '../src/kit.js'
import { clockGame } from '../src/branches/clockGame.js'
import { createPassport } from '../src/branches/gameRules.js'
import { zhijiang } from '../src/branches/zhijiang.js'
import { cover } from '../src/branches/games.js'

test('钟楼回响各站依次亮起三、四、五次，观看期间和结算后屏蔽输入', () => {
  const rng = random(1911)
  for (let level = 0; level < 3; level++) {
    for (let round = 0; round < 60; round++) {
      const g = clockGame(level, rng)
      assert.equal(g.sequence.length, level + 3)
      assert.equal(g.press(g.sequence[0]), undefined)
      assert.equal(g.watch(), true)
      assert.equal(g.watch(), false)
      assert.equal(g.press(g.sequence[0]), undefined)
      assert.equal(g.next, 0)
      g.ready()
      for (let j = 0; j < g.sequence.length; j++) {
        const index = g.sequence[j]
        assert.ok([0, 1, 2, 3].includes(index))
        assert.notEqual(index, g.sequence[j - 1])
        assert.equal(g.press(index), true)
      }
      assert.equal(g.phase, 'done')
      assert.equal(g.watch(), false)
      assert.equal(g.press(0), undefined)
      assert.equal(g.points, 100)
    }
  }
})

test('错按重试和重播保留正确前缀，扣分下限为 1 分', () => {
  const g = clockGame(2, () => 0)
  g.watch()
  g.ready()
  assert.deepEqual(g.sequence, [0, 1, 2, 3, 0])
  assert.equal(g.press(0), true)
  assert.equal(g.press(2), false)
  assert.equal(g.points, 95)
  assert.equal(g.watch(), true)
  assert.equal(g.next, 1)
  assert.equal(g.points, 85)
  assert.equal(g.press(1), undefined)
  g.ready()
  assert.equal(g.press(1), true)
  for (let j = 0; j < 30; j++) g.press(3)
  assert.equal(g.points, 1)
  assert.equal(g.next, 2)
  for (const direction of [2, 3, 0]) g.press(direction)
  assert.equal(g.phase, 'done')
  assert.equal(g.points, 1)
})

test('之江三处回响沿地图站点推进，练习成绩和印章独立存档，保留最高分', () => {
  let saved
  const load = () =>
    createPassport(
      zhijiang,
      () => saved,
      (s) => {
        saved = s
      },
    )
  const book = load()
  assert.deepEqual(
    book.route.map((r) => r.label),
    ['钟楼', '慎思堂', '情人桥'],
  )
  assert.equal(book.story.game, '钟楼回响')
  book.guide(true)
  book.win(75, true)
  assert.equal(load().goal.index, 1)
  book.win(95)
  const later = load()
  assert.equal(later.goal.index, 2)
  later.win(70)
  later.win(90)
  assert.equal(load().goal, null)
  later.guide(true)
  later.win(47)
  later.win(46, true)
  assert.deepEqual(load().state, { next: 1, best: [95, 70, 90], practice: 75 })
  assert.match(cover('zhijiang'), /经济学馆/)
  assert.match(cover('huajiachi'), /waterLight/)
  assert.doesNotMatch(cover('xixi'), /经济学馆|waterLight/)
})
