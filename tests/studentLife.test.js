import test from 'node:test'
import assert from 'node:assert/strict'
import { studentLife, studentKey, yuan, wage, todayScore, achievements } from '../src/studentLife.js'
import { missions } from '../src/missionJournal.js'

function store(value) {
  const blob = new Map([
    [studentKey, value],
    ['zhoushan.services.1', '{"study":271}'],
  ])
  return { getItem: (k) => blob.get(k), setItem: (k, v) => blob.set(k, v) }
}

test('图书馆首轮、重复归架和七项舟山委托都能获得报酬，旧存档独立', () => {
  const db = store(),
    m = studentLife(db)
  assert.equal(m.s.cash, 5000)
  assert.equal(m.shelve(), 20)
  assert.equal(m.shelve(), 6)
  for (const job of missions) {
    assert.equal(m.mission(job), wage(job))
  }
  const next = studentLife(db)
  assert.equal(next.s.cash, 7600 + missions.reduce((sum, j) => sum + wage(j) * 100, 0))
  assert.equal(next.s.earned, next.s.cash - 5000)
  assert.equal(db.getItem('zhoushan.services.1'), '{"study":271}')
  assert.equal(next.s.badged.first, 1)
  assert.equal(next.s.badged.earned, 1)
  assert.equal(next.shelve(), 6)
  next.sleep()
  assert.equal(next.shelve(), 20)
})
test('按分支付，堂食吃到一半后刷新还能接着吃，拒绝透支、重复取餐及无效金额', () => {
  const db = store(),
    m = studentLife(db)
  const drink = m.purchase('coffee', '美式', 9.9, 4)
  assert.equal(yuan(m.s.cash), '¥40.10')
  assert.equal(m.s.food, 74)
  assert.equal(m.eat(drink), true)
  assert.equal(m.s.food, 78)
  assert.equal(m.s.spirit, 86)
  assert.equal(m.s.fatigue, 0)
  assert.equal(m.eat(drink), false)
  const pack = m.purchase('meal', '海鲜', 40, 36)
  assert(m.eat(pack))
  assert.equal(m.s.food, 90)
  const next = studentLife(db)
  assert.equal(next.s.cash, 10)
  for (const n of [5, -1, 0, NaN, Infinity]) assert(!next.purchase('snack', '牛奶', n, 15))
  assert.equal(next.s.cash, 10)
  assert.equal(next.s.bag.length, 1)
  assert.equal(next.s.bag[0].left, 2)
  assert(!next.eat(pack))
  assert(next.eat(next.s.bag[0]))
  assert(next.eat(next.s.bag[0]))
  assert.equal(next.s.food, 100)
  assert.equal(next.s.badged.dinner, 1)
  assert.equal(next.s.bag.length, 0)
  assert.equal(next.s.history.length, 2)
})
test('步行和运动消耗饱腹、振奋精神并积累疲劳，长途骑电瓶车不算运动', () => {
  const db = store(),
    badges = [],
    m = studentLife(db, (n) => badges.push(n))
  m.tick(100, 0, 18, true)
  assert.equal(m.s.distance, 500)
  assert.equal(m.s.motion, 0)
  assert.equal(m.s.food, 74)
  m.tick(45, 1)
  assert(m.s.food < 74 && m.s.spirit > 70 && m.s.fatigue > 8)
  assert.equal(m.s.badged.fit, 1)
  m.tick(1000, 1, 0, true)
  assert.equal(m.s.food, 0)
  assert.equal(m.s.fatigue, 100)
  assert(m.stamina < 1)
  m.sleep()
  assert.equal(m.s.fatigue, 0)
  assert.equal(m.s.motion, 0)
  assert.deepEqual(
    badges,
    ['ride', 'passenger', 'fit', 'rest'].map((k) => achievements[k][0]),
  )
})
for (const n of [7, 15])
  test(n + ' 天考核按逐日成绩评分，读档、连续学习和下一期不重置成就', () => {
    const db = store()
    let m = studentLife(db)
    assert(!m.enroll(8))
    assert(m.enroll(n))
    for (let day = 1; day <= n; day++) {
      m = studentLife(db)
      assert(!m.enroll(7))
      assert.equal(m.s.days.length, day - 1)
      m.study(30, true)
      m.exercise(45)
      m.shelve()
      m.eat(m.purchase('snack', '早餐', 6, 42))
      assert.deepEqual(todayScore(m.s), [40, 15, 15, 10, 10, 10])
      const { report } = m.sleep()
      if (day === n) {
        assert.equal(report.score, 100)
        assert.equal(report.days.length, n)
      } else assert(!report)
      assert.equal(m.s.study, 0)
    }
    m = studentLife(db)
    assert.equal(m.s.badged.reader, 3)
    assert.equal(m.s.badged.private, 1)
    assert.equal(m.s.badged.star, n)
    assert.equal(m.s.badged[n === 7 ? 'week' : 'fortnight'], n)
    assert.equal(m.s.records.length, 1)
    assert(m.enroll(7))
    for (let day = 0; day < 7; day++) m.sleep()
    assert.equal(m.s.records.length, 2)
    assert(m.s.records[0].score < 40)
    assert.equal(m.s.streak, 0)
    assert.equal(m.s.badged.star, n)
  })
test('另一个标签页旧的运动数据不会覆盖已结算的考核、余额和成就', () => {
  const db = store()
  const a = studentLife(db),
    b = studentLife(db)
  a.shelve()
  a.enroll(15)
  a.study(30, true)
  a.sleep()
  b.tick(2, 1)
  assert.deepEqual(studentLife(db).s, a.s)
  assert.equal(b.s.day, 2)
  assert.equal(b.s.cash, 7000)
  b.eat(b.purchase('coffee', '拿铁', 11.9, 4))
  a.sync()
  assert.equal(a.s.cups, 1)
  assert.equal(a.s.totalStudy, 30)
  assert.equal(a.s.cash, 5810)
})
test('保存遇到临时错误后可重试', () => {
  const db = store(),
    write = db.setItem
  const a = studentLife(db)
  db.setItem = () => {
    throw Error('busy')
  }
  a.shelve()
  assert(!a.canSave)
  db.setItem = write
  a.flush()
  assert(a.canSave)
  assert.equal(studentLife(db).s.cash, 7000)
})
test('异常数据或禁止本地存储时可继续游玩，餐袋满时拒绝新订单', () => {
  const db = store('{"day":-1,"cash":"12","food":120,"history":true,"duration":4,"badged":{"invalid":1},"bag":[null]}')
  const m = studentLife(db)
  assert.equal(m.s.day, 1)
  assert.equal(m.s.cash, 5000)
  assert.equal(m.s.food, 100)
  assert.deepEqual(m.s.badged, {})
  assert.equal(m.s.duration, 0)
  for (let i = 0; i < 8; i++) assert(m.purchase('snack', '饭团', 5, 26))
  assert(!m.purchase('coffee', '美式', 9.9, 4))
  assert.equal(m.s.cash, 1000)
  assert.equal(studentLife(store('not-json')).s.food, 74)
  const guest = studentLife()
  guest.pet()
  assert(!guest.canSave)
  assert.equal(guest.s.badged.cat, 1)
})
