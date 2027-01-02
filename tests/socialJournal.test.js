import { test } from 'node:test'
import assert from 'node:assert/strict'
import { directory, socialBook, trio, classmates } from '../src/socialCampusBook.js'
import { journal, profile, dormContacts, escapeHtml, journalKey } from '../src/socialJournal.js'
import { makeDayRoute } from '../src/socialCampusRoutes.js'
import { socialDate } from '../src/socialDate.js'

function setup() {
  const values = new Map()
  const storage = { getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) }
  const student = { s: { day: 1, totalStudy: 0 } }
  const book = socialBook(student, storage)
  const today = () => ({ kind: 'storm', current: 1 })
  const read = () => journal(student, book, today, storage)
  return { storage, student, book, read, log: read() }
}
test('Social profiles, courses, storm schedule, lunch queue, stadium and roommates', () => {
  for (const c of directory) {
    const card = profile(c)
    assert.ok(card.plan && card.home && card.links.length === 2)
    assert.ok(card.links.every((p) => p !== c && p.name))
  }
  const entries = ['dorm', 'teaching', 'canteen', 'library', 'sport'].map((kind, i) => ({
    kind,
    x: i * 8,
    z: i * 31,
    rot: 0,
  }))
  const route = makeDayRoute(entries, 2)
  assert.equal(route.timetable(12.1).activity, '午餐排队')
  assert.equal(route.timetable(12.9).activity, '吃午饭')
  assert.equal(route.timetable(21.33).where, '体育场')
  const storm = makeDayRoute(entries, 2, true)
  assert.equal(storm.timetable(9).entry.kind, 'dorm')
  assert.equal(storm.timetable(12.3).entry.kind, 'canteen')
  assert.equal(dormContacts(null, 8).length, 0)
  const home = { kind: 'dorm', number: '101', bed: 1 }
  const mates = dormContacts(home, 10)
  assert.ok(mates.length && mates[0].place === '上课')
  assert.equal(dormContacts(home, 0)[0].place, '睡觉')
})
test('Phone messages are local, bounded, safely escaped and branch by topic', () => {
  const { storage, read, log } = setup()
  const c = classmates[0]
  log.send(c, '<img onerror="run"> 今天天气呢？', '宿舍')
  assert.ok(log.events.at(-1).text.includes('停'))
  assert.equal(escapeHtml(log.events[0].text).includes('<'), false)
  log.send(c, '现在在哪', '宿舍')
  assert.ok(read().events.at(-1).text.includes('宿舍'))
  for (let i = 0; i < 100; i++) log.add('post', 'p' + i, 'X'.repeat(400))
  assert.equal(read().events.filter((e) => e.type === 'post').length, 36)
  assert.equal(read().events.at(-1).text.length, 140)
  storage.setItem(journalKey, '[null,{"type":"post","tag":"<button>"}]')
  assert.deepEqual(read().events, [])
})
test('Trio follow-up stories and roommate choices only close on matching activities; bond awards once per day', () => {
  for (const i of [0, 1]) {
    const { student, book, log, read } = setup()
    for (const c of [...trio, ...dormContacts({ kind: 'dorm', number: '101', bed: 1 }, 11)]) {
      if (!c.room) {
        assert.equal(log.story(c), undefined)
        book.state[c.id].stage = 2
      }
      const key = log.choose(c, i)
      assert.ok(key)
      assert.equal(log.choose(c, 1 - i), undefined)
      assert.equal(log.complete(c, key === 'study' ? 'meal' : 'study').end, '')
      assert.ok(read().story(c).path)
      const win = log.complete(c, key)
      assert.ok(win.end)
      assert.ok(read().story(c).end)
      assert.equal(log.complete(c, key).gain, 0)
      student.s.day++
      assert.equal(log.complete(c, key).gain, c.room ? 0 : 8)
    }
  }
})
test('Eating, study and tennis use the invited contact and only count the correct session', () => {
  const { student, log, book } = setup()
  const data = {},
    c = classmates[0],
    actor = {}
  let court = false,
    busy = true
  const tennis = {
    start() {
      court = true
    },
    get active() {
      return court
    },
  }
  const dates = socialDate(
    {
      walker: { root: { userData: data } },
      student,
      entries: [{ kind: 'canteen' }],
      visit() {},
      tennis,
      isBusy: () => busy,
      notify() {},
    },
    { lookup: new Map([[c.id, actor]]), journal: log, study() {}, close() {} },
  )
  dates.start(c, 'meal')
  assert.equal(data.dinnerBuddy, undefined)
  busy = false
  dates.start(c, 'meal')
  const stale = data.dinnerBuddy
  dates.start(c, 'study')
  stale.onDone()
  assert.equal(book.state[c.id].bond, 0)
  assert.equal(data.studyBuddy.name, c.name)
  const read = { e: { libraryLevel: 4 } }
  busy = true
  student.s.totalStudy = 18
  dates.update(0.1, null)
  student.s.totalStudy = 30
  dates.update(0.1, read)
  assert.equal(book.state[c.id].bond, 0)
  student.s.totalStudy = 33
  dates.update(0.1, read)
  assert.equal(book.state[c.id].bond, 8)
  busy = false
  dates.update(0.1, read)
  assert.equal(data.studyBuddy, undefined)
  assert.equal(actor.invited, false)
  dates.start(c, 'tennis')
  assert.ok(court)
  data.tennisBuddy.onDone()
  assert.equal(book.state[c.id].bond, 16)
  court = false
  dates.update(0.1, null)
  dates.start(c, 'meal')
  data.dinnerBuddy.onDone()
  data.dinnerBuddy.onDone()
  assert.equal(book.state[c.id].bond, 24)
})
