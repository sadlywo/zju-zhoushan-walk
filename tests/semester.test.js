import test from 'node:test'
import assert from 'node:assert/strict'
import { studentLife, studentKey } from '../src/studentLife.js'
import { question, answer, termEvent, readTerm, clubs, midDay, transcript, schedule } from '../src/semester.js'
import { waterProfile } from '../src/expedition.js'
function memory(raw) {
  const data = new Map([[studentKey, raw]])
  return { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) }
}
function term(student, n = 7) {
  student.enroll(n)
  const s = student.s
  s.semester = readTerm({ duration: n, met: 1, card: true, courses: [2, 1], club: clubs[0] }, n)
  student.save()
  return s
}
for (const n of [7, 15])
  test(n + ' days of classes, assignment, exams and sleep survive reloads and produce one transcript', () => {
    const store = memory()
    const first = studentLife(store)
    term(first, n)
    for (let i = 0; i < n; i++) {
      const model = studentLife(store),
        s = model.s
      const current = s.semester
      assert.equal(schedule(s).course, i % 2 ? 1 : 2)
      assert.equal(schedule(s).hour, i % 2 ? 14 : 9)
      const solve = (kind) => {
        const q = question(s, kind)
        assert.equal(answer(s, kind, 'stale', 0), undefined)
        assert.equal(answer(s, kind, q.token, q.key), true)
        assert.equal(answer(s, kind, q.token, q.key), undefined)
      }
      assert.equal(question(s, 'work'), undefined)
      solve('lesson')
      solve('work')
      assert.equal(question(s, 'lesson'), undefined)
      if (i === midDay(n) - 1) for (let j = 0; j < 3; j++) solve('mid')
      assert.equal(question(s, 'mid'), undefined)
      if (i === n - 1) for (let j = 0; j < 5; j++) solve('final')
      assert.equal(question(s, 'final'), undefined)
      model.study(30, false)
      model.exercise(31)
      assert.equal(current.visits.length, i + 1)
      model.sleep()
    }
    const { s } = studentLife(store)
    assert.equal(s.day, n + 1)
    assert.equal(s.semester, null)
    assert.equal(s.duration, 0)
    assert.equal(s.records.length, 1)
    assert.equal(s.diplomas.length, 1)
    const r = s.diplomas[0]
    assert.deepEqual([r.ending, r.attend, r.mid, r.final, r.values[0]], ['scholar', n, 3, 5, 100])
    assert.equal(r.values[2], 69)
    assert.equal(s.badged[n === 7 ? 'week' : 'fortnight'], n)
  })
test('a poor mark stays recorded and a late exam can be taken on the last day', () => {
  const storage = memory()
  const m = studentLife(storage),
    s = term(m)
  const q = question(s, 'lesson')
  assert.equal(answer(s, 'lesson', q.token, (q.key + 1) % 3), false)
  assert.equal(question(s, 'lesson'), undefined)
  const old = studentLife(storage)
  for (let i = 0; i < 6; i++) m.sleep()
  assert.ok(question(s, 'mid'))
  assert.ok(question(s, 'final'))
  old.save()
  assert.equal(old.s.day, 7)
  m.sleep()
  assert.equal(studentLife(storage).s.diplomas[0].attend, 1)
})
test('unregistered cards keep prior scores, achievements, days and balance without a degree', () => {
  const store = memory(
    JSON.stringify({
      day: 5,
      duration: 7,
      cash: 3178,
      days: [{ score: 58 }],
      badged: { cat: 1 },
      records: [{ days: Array(7).fill({ score: 74 }) }],
    }),
  )
  const m = studentLife(store),
    s = m.s
  assert.equal(s.semester, null)
  assert.equal(s.days[0].score, 58)
  assert.equal(s.records[0].score, 74)
  m.sleep()
  assert.equal(s.day, 6)
  assert.equal(s.badged.cat, 1)
  assert.equal(s.cash, 3178)
  assert.equal(s.diplomas.length, 0)
})
test('coastal samples, completed stations and clubs count once per unique entry and lead to distinct endings', () => {
  const student = studentLife(memory()),
    s = term(student)
  const t = s.semester
  t.club = clubs[2]
  for (let i = 0; i < 3; i++) {
    termEvent(s, 'sample', 'crab')
    termEvent(s, 'station', 0)
  }
  assert.deepEqual([t.stations, t.samples, t.visits], [[0], ['crab'], [0]])
  const diffs = Array.from(
    { length: 4 },
    (_, i) => waterProfile(i * 5).temperature - waterProfile(i * 5 + 5).temperature,
  )
  assert.equal(diffs.indexOf(Math.max(...diffs)), 2)
  t.depths = [0, 1, 2, 3, 4]
  t.analysis = true
  termEvent(s, 'sample', 'octopus')
  assert.equal(transcript(s).ending, 'scientist')
  for (let i = 0; i < 3; i++) termEvent(s, 'race')
  assert.equal(transcript(s).ending, 'racer')
  for (let i = 0; i < 7; i++) termEvent(s, 'catch')
  assert.equal(transcript(s).ending, 'angler')
})
test('the last conversation before sleeping contributes even if the player does not reopen their timetable', () => {
  const m = studentLife(memory()),
    s = term(m)
  for (let i = 0; i < 6; i++) m.sleep()
  m.sleep(80)
  assert.equal(s.diplomas[0].values[4], 95)
  assert.equal(s.diplomas[0].ending, 'companion')
})
test('invalid legacy data cannot insert HTML, extra courses or exam answers into the diploma', () => {
  const s = studentLife(
    memory(
      JSON.stringify({
        duration: 7,
        semester: {
          duration: 7,
          courses: [-1, 1, 1, 0, 2],
          mid: [1, 1, 1, 1],
          club: '<img>',
          samples: [null, '<img>'],
        },
        diplomas: [{ duration: 7, ending: '__proto__', values: [] }],
      }),
    ),
  ).s
  assert.deepEqual(s.semester.courses, [1, 0])
  assert.deepEqual(s.semester.samples, [])
  assert.equal(s.semester.club, '')
  assert.equal(s.semester.mid.length, 3)
  assert.equal(s.diplomas.length, 0)
})
