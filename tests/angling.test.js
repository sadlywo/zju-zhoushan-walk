import assert from 'node:assert/strict'
import test from 'node:test'
import { baits, createAngling, zones } from '../src/angling.js'
import { fishSpecies } from '../src/fishSpecies.js'

const experienced = JSON.stringify({ bleak: { count: 1, weight: 0.01, length: 9 } })
const play = (random, read = () => experienced, write = () => {}) => createAngling({ random, read, write })

function seeded() {
  let seed = 16852
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

function cast(game, charge = 0.6, dt = 0.1) {
  const { state } = game
  game.press()
  assert.equal(state.phase, 'charge')
  game.update(charge)
  game.release()
  assert.equal(state.phase, 'cast')
  const stages = new Set()
  let peak = 0
  let t = 0
  while (state.phase !== 'bite' && t < 8) {
    stages.add(state.phase)
    assert.equal(state.fish, null)
    if (state.phase === 'nibble') peak = Math.max(peak, state.dip)
    game.update(dt)
    t += dt
  }
  assert(t > 4 && t < 7.2)
  assert.deepEqual([...stages], ['cast', 'wait', 'nibble'])
  assert(peak > 0.25 && peak < 0.65)
  assert.equal(state.phase, 'bite')
  assert.equal(state.dip, 1)
  assert.equal(state.distance, state.castDistance)
}

function reel(game, ease = true, dt = 0.1) {
  const { state } = game
  game.press()
  assert.equal(state.phase, 'fight')
  let t = 0
  while (state.phase === 'fight' && t < 24) {
    if (ease && state.tension >= 0.76) game.release()
    if (ease && state.tension <= 0.39) game.press()
    game.update(dt)
    assert(state.distance >= 1.4 && state.distance <= 15)
    assert(Math.abs(state.lateral) <= 1.7)
    assert(state.tension >= 0 && state.tension <= 1)
    assert(state.stamina >= 0 && state.stamina <= 1)
    t += dt
  }
  game.release()
  return t
}

test('按住蓄力、松开抛投，钓点可限制抛距，取消时保留鱼饵并重置动作', () => {
  const game = play(() => 0.25)
  const { state } = game
  assert(!game.select('未知'))
  assert(game.select('玉米'))
  game.reset('草湾', 9)
  assert.equal(state.bait, '玉米')
  game.press()
  game.update(0.6)
  assert(Math.abs(state.power - 0.5) < 0.01)
  game.release()
  assert(Math.abs(state.castDistance - 6.75) < 0.02)
  game.update(0.25)
  assert(state.distance > 0 && state.distance < state.castDistance)
  assert(!game.select('活虾'))
  game.reset('草湾', 9)
  assert(!state.held && !state.distance && !state.power && !state.fish)
  cast(game, 3)
  assert.equal(state.castDistance, 9)
  game.reset('深水')
  cast(game, 0)
  assert.equal(state.castDistance, 4.5)
})

test('试口时误提、错过黑漂和长久松线，均会脱钩且不录入图鉴', () => {
  const game = play(() => 0, () => null)
  const { state } = game
  game.press()
  game.release()
  game.update(3.5)
  assert.equal(state.phase, 'nibble')
  game.press()
  game.release()
  assert.equal(state.phase, 'lost')
  assert.match(state.reason, /过早/)
  cast(game)
  game.update(state.window)
  assert.equal(state.phase, 'lost')
  assert.match(state.reason, /错过/)
  cast(game)
  game.press()
  game.release()
  game.update(3)
  assert.equal(state.phase, 'lost')
  assert.match(state.reason, /太松/)
  assert.equal(state.slack, 1)
  assert.deepEqual(game.records, {})
})

test('各钓点首次鱼获保持易钓，新手提竿后持续按住即能成功', () => {
  const random = seeded()
  for (const zone of zones) {
    for (const bait of baits) {
      const game = play(random, () => null)
      game.reset(zone)
      game.select(bait)
      cast(game, 1.2 * random())
      assert(game.state.window > 1.5)
      const t = reel(game, false)
      assert.equal(game.state.phase, 'caught')
      assert(game.state.fish.species.difficulty <= 2 && t < 6)
      assert(game.state.first && game.state.record)
    }
  }
})

test('上鱼后锁定展示，收线余下的输入和等待不会跳过鱼获或重复记账，放流后才可抛投', () => {
  const saves = []
  const game = play(() => 0, () => null, (s) => saves.push(JSON.parse(s)))
  const { state } = game
  game.reset('草湾', 9)
  game.select('玉米')
  cast(game)
  game.press()
  assert.equal(game.releaseCatch(), false)
  assert.equal(state.phase, 'fight')
  game.update(8)
  assert.equal(state.phase, 'caught')
  assert.equal(state.held, false)
  const fish = state.fish
  assert(fish && state.first && state.record)
  for (let i = 0; i < 4; i++) {
    game.release()
    game.press()
    assert.equal(game.select('活虾'), false)
    game.update(60)
    assert.equal(state.phase, 'caught')
    assert.equal(state.fish, fish)
    assert.equal(state.held, false)
  }
  assert.equal(saves.length, 1)
  assert.equal(saves[0][fish.species.id].count, 1)
  assert.equal(game.releaseCatch(), true)
  assert.equal(game.releaseCatch(), false)
  game.release()
  assert.equal(state.phase, 'ready')
  assert.equal(state.zone, '草湾')
  assert.equal(state.bait, '玉米')
  assert.equal(state.fish, null)
  assert(!state.first && !state.record)
  assert.equal(saves.length, 1)
  cast(game, 1.5)
  assert.equal(state.castDistance, 9)
  reel(game)
  assert.equal(state.phase, 'caught')
  assert.equal(saves.length, 2)
  assert.equal(saves[1][fish.species.id].count, 2)
})

test('五星大鱼冲刺时一直拉紧会断线，按张力收放可钓起，低帧率下同样有效', () => {
  const game = play(() => 0.999)
  cast(game)
  assert(game.state.window < 1.25)
  reel(game, false)
  assert.equal(game.state.fish.species.difficulty, 5)
  assert.equal(game.state.phase, 'lost')
  assert.match(game.state.reason, /断/)
  const times = []
  for (const dt of [1 / 60, 0.1]) {
    if (game.state.phase === 'caught') game.releaseCatch()
    cast(game, 1.1, dt)
    times.push(reel(game, true, dt))
    assert.equal(game.state.phase, 'caught')
    assert(game.state.fish.percent > 98)
  }
  assert(Math.min(...times) > 10 && Math.abs(times[0] - times[1]) < 1)
  assert.equal(game.records[game.state.fish.species.id].count, 2)
})

test('逐个钓点与饵料可钓齐全部鱼种，习性影响上钩概率，个体身长体重在鱼种范围内', () => {
  const random = seeded()
  const game = play(random)
  const caught = new Set()
  assert(fishSpecies.length >= 20)
  for (const zone of zones) {
    for (const bait of baits) {
      game.reset(zone)
      game.select(bait)
      let preferred = 0
      for (let i = 0; i < 20; i++) {
        cast(game, random() * 1.2)
        reel(game)
        const { species, length, weight } = game.state.fish
        assert.equal(game.state.phase, 'caught', species.name)
        assert(length >= species.length[0] && length <= species.length[1])
        assert(weight >= species.weight[0] && weight <= species.weight[1])
        if (species.zone === zone && species.bait === bait) preferred++
        caught.add(species.id)
        game.releaseCatch()
      }
      assert(preferred >= 9)
    }
  }
  assert.equal(caught.size, fishSpecies.length)
})

test('图鉴按种记录总数与最重个体，刷新、破损数据和禁用本地存储均能处理', () => {
  let data = '{"broken":'
  const open = (size) => {
    let draws = 0
    return play(() => ++draws === 2 ? size : 0, () => data, (s) => { data = s })
  }
  let previous
  for (const size of [0.35, 0.95, 0.1]) {
    const game = open(size)
    cast(game)
    reel(game)
    const { fish, first, record } = game.state
    assert.equal(first, !previous)
    assert.equal(record, !previous || fish.weight > previous.weight)
    if (record) previous = fish
    game.update(5)
  }
  assert.deepEqual(open(0).records[previous.species.id], {
    count: 3, weight: previous.weight, length: previous.length,
  })
  data = '{"unknown":{"count":5},"bleak":{"count":1,"weight":5000,"length":9}}'
  assert.deepEqual(open(0).records, {})
  const unavailable = () => { throw new Error('Storage unavailable') }
  const game = play(() => 0.8, unavailable, unavailable)
  cast(game)
  reel(game)
  assert.equal(game.records[game.state.fish.species.id].count, 1)
})
