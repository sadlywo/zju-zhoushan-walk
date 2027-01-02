import assert from 'node:assert/strict'
import test from 'node:test'
import { createAngling, fishWeight } from '../src/angling.js'
import { fishSpecies } from '../src/fishSpecies.js'
import { createFishingRanks } from '../src/fishingRanks.js'
import sites from '../src/lakeSites.json' with { type: 'json' }

function fixture() {
  const roster = new Map()
  const messages = []
  function drain() {
    let sends = 0
    while (messages.length) {
      assert.ok(++sends < 80)
      const [from, data] = messages.shift()
      for (const [id, c] of roster) if (id !== from) c.league.receive(from, structuredClone(data))
    }
  }
  function sync() {
    for (const { league } of roster.values()) league.sync()
    drain()
  }
  function add(id) {
    const net = {
      id,
      code: 'zju',
      connected: true,
      get names() {
        return new Map([...roster.keys()].map((n) => [n, n.toUpperCase()]))
      },
      get peers() {
        return [...roster.keys()].filter((peer) => id !== peer)
      },
      send(data) {
        const wire = JSON.stringify(data)
        assert.ok(Buffer.byteLength(wire) < 8100)
        messages.push([id, JSON.parse(wire)])
      },
    }
    const league = createFishingRanks(net)
    roster.set(id, { net, league })
    sync()
    return league
  }
  return { roster, messages, drain, sync, add }
}
function fish(i, f = 1) {
  const species = fishSpecies[i]
  const [a, b] = species.length
  const length = Math.round((a + (b - a) * f) * 10) / 10
  return { species, length, weight: fishWeight(species, length) }
}

test('实钓仅记一次，放流和图鉴历史不会重复加分', () => {
  const board = createFishingRanks()
  const rod = createAngling({ random: () => 0.1, read: () => null, write: () => {} })
  const s = rod.state
  rod.press()
  rod.update(0.45)
  rod.release()
  for (let t = 0; t < 90 && s.phase !== 'bite'; t++) rod.update(0.1)
  rod.press()
  for (let t = 0; t < 320 && s.phase === 'fight'; t++) {
    if (s.held && s.tension > 0.71) rod.release()
    else if (!s.held && s.tension < 0.39) rod.press()
    rod.update(0.08)
  }
  assert.equal(s.phase, 'caught')
  assert.ok(board.catch(s.fish, sites[0]))
  assert.ok(!board.catch(s.fish, sites[0]))
  const grams = Math.round(s.fish.weight * 1000)
  rod.releaseCatch()
  const [mine] = board.standings()
  assert.equal(mine.count, 1)
  assert.equal(mine.best, grams)
  assert.equal(mine.trophy.site, sites[0])
  assert.equal(mine.total, grams)
})
test('全湖尾数、单尾、总重和鱼种各自排名，按真实钓台筛选', () => {
  const { add, drain } = fixture()
  const a = add('a'),
    b = add('b'),
    c = add('c')
  a.catch(fish(0), sites[2])
  a.catch(fish(0), sites[2])
  a.catch(fish(0), sites[2])
  b.catch(fish(19), sites[1])
  c.catch(fish(21), sites[2])
  c.catch(fish(23), sites[0])
  drain()
  for (const q of [a, b, c]) {
    assert.equal(q.standings()[0].id, 'a')
    assert.equal(q.standings('best')[0].id, 'b')
    assert.equal(q.standings('total')[0].id, 'c')
    assert.equal(q.standings('types')[0].id, 'c')
    assert.equal(q.standings('types')[2].rank, 2)
    const own = q.standings('count', '深水')[0]
    assert.equal(own.id, 'a')
    assert.equal(own.count, 3)
    assert.equal(own.best, 110)
    assert.equal(own.total, 330)
    assert.equal(q.standings('best', '草湾')[0].id, 'b')
    assert.equal(q.standings('best', '草湾')[2].rank, 0)
  }
})
test('24 种鱼获按毫米和克传输，迟到队友能分批恢复且拒绝重发', () => {
  const { add, messages, drain } = fixture()
  const a = add('a')
  for (let n = 0; n < 11; n++) for (const i of fishSpecies.keys()) assert.ok(a.catch(fish(i, n / 10), sites[n % 3]))
  drain()
  const b = add('b')
  const board = b.standings()[0]
  assert.equal(board.count, 264)
  assert.equal(board.types, 24)
  assert.equal(board.total, a.standings()[0].total)
  a.catch(fish(0), sites[0])
  messages.push(structuredClone(messages[0]))
  drain()
  assert.equal(b.standings()[0].count, 265)
  a.catch(fish(1), sites[0])
  a.catch(fish(2), sites[0])
  messages.shift()
  drain()
  assert.equal(b.standings()[0].count, 267)
})
test('异常长度、伪造重量和错误房间不入榜，离队及换房会清空本轮比分', () => {
  const { roster, sync, add, drain } = fixture()
  const a = add('a'),
    b = add('b')
  const sample = { kind: 'angling', op: 'land', room: 'zju', start: 0, rows: [[0, 150, 1]] }
  for (const bad of [
    { room: 'old' },
    { start: -1 },
    { rows: [[22, 12778, 2]] },
    { rows: [[0, 150, 9]] },
    { rows: [[-1, 100, 0]] },
    { rows: [[0, 101, 2, 25000]] },
    { rows: null },
  ]) {
    a.receive('b', { ...sample, ...bad })
  }
  a.receive('unknown', sample)
  assert.ok(!a.catch({ ...fish(0), weight: 25 }, sites[1]))
  assert.equal(a.standings()[0].count, 0)
  b.catch(fish(11), sites[0])
  drain()
  assert.equal(a.standings()[0].id, 'b')
  roster.delete('b')
  sync()
  assert.equal(a.standings().length, 1)
  a.catch(fish(2), sites[0])
  roster.get('a').net.code = 'new'
  sync()
  assert.equal(a.standings()[0].count, 0)
})
