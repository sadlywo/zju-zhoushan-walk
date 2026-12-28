import test from 'node:test'
import assert from 'node:assert/strict'
import { random } from '../src/kit.js'
import { createPassport, poemGrid, pondGame, stories } from '../src/branches/gameRules.js'
import { xixi } from '../src/branches/xixi.js'
import { huajiachi } from '../src/branches/huajiachi.js'

for (const campus of [xixi, huajiachi]) {
  const { id, stops } = campus
  test(id + ' 手记按地标推进，切换校区后恢复，直接试玩不解锁印章', () => {
    let saved
    const load = () =>
      createPassport(
        campus,
        () => saved,
        (data) => {
          saved = data
        },
      )
    const book = load()
    assert.equal(book.goal, null)
    book.guide(true)
    const indices = stories[id].route
    assert.deepEqual(
      book.route.map(({ label }) => label),
      id === 'xixi' ? ['世纪之光', '田家炳书院', '图书馆北楼'] : ['植物园', '紫藤长廊', '和平岛'],
    )
    const [label, x, z] = stops[indices[0]]
    assert.deepEqual(book.goal, { index: indices[0], label, x, z })
    book.win(90, true)
    book.win(42, true)
    assert.equal(book.state.practice, 90)
    assert.equal(load().state.next, 0)
    assert.ok(book.win(98))
    const next = load()
    assert.equal(next.goal.index, indices[1])
    next.win(85)
    assert.equal(next.goal.index, indices[2])
    next.win(90)
    assert.equal(next.goal, null)
    assert.deepEqual(load().state.best, [98, 85, 90])
    next.guide(true)
    next.win(95)
    next.guide(false)
    assert.equal(load().goal, null)
    assert.deepEqual(load().state.best, [98, 85, 90])
  })
}

test('损坏或禁用存储时可继续游玩，忽略无效分数及站点', () => {
  const broken = () => {
    throw Error('blocked')
  }
  const book = createPassport(xixi, broken, broken)
  assert.equal(book.guide(true), false)
  assert.equal(book.win(100), false)
  assert.equal(book.state.best[0], 100)
  const invalid = createPassport(xixi, () => '{"next":9,"best":[1,-5,120],"practice":"3"}', broken)
  assert.deepEqual(invalid.state, { next: -1, best: [1, 0, 0], practice: 0 })
})

test('三张诗笺的答案都是唯一、连续、不重复的横竖路径', () => {
  const rng = random(1982)
  for (const line of stories.xixi.notes) {
    for (let i = 0; i < 100; i++) {
      const { tiles, order } = poemGrid(line, rng)
      assert.equal(new Set(tiles).size, 9)
      assert.equal(new Set(order).size, line.length)
      assert.equal(order.map((n) => tiles[n]).join(''), line)
      for (let j = 1; j < order.length; j++) {
        const a = order[j - 1],
          b = order[j]
        assert.equal(Math.abs((a % 3) - (b % 3)) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)), 1)
      }
    }
  }
})

test('蜻蜓沿花心飞过，误触扣分、重复快门受限，两种顺序均可达成', () => {
  for (let level = 0; level < 3; level++) {
    for (const direction of [0, 1]) {
      const pond = pondGame(level, () => direction)
      assert.equal(pond.hits, 0)
      pond.snap()
      assert.equal(pond.hits, 0)
      assert.equal(pond.snap(), undefined)
      let points
      for (let i = 0; i < 600 && !points; i++) {
        pond.advance(1 / 60)
        if (pond.error <= 0.2) points = pond.snap()?.points
      }
      assert.equal(pond.hits, level + 1)
      assert.ok(points >= 88 && points <= 96)
      assert.equal(pond.snap(), undefined)
    }
  }
})
