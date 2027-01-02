import { test } from 'node:test'
import assert from 'node:assert/strict'
import { studentLife } from '../src/studentLife.js'
import {
  beginDegree,
  applyInternship,
  passPlacement,
  recordCampus,
  claimActivity,
  schoolCalendar,
  petition,
  confer,
} from '../src/degree.js'
import { cruiseRecorder, completeLog, defend, submitPaper, researchQuestions } from '../src/researchLog.js'
import { applyOrder, newCruise, tickCruise, stations } from '../src/expedition.js'
import { currentCourses, question, answer } from '../src/semester.js'
const storage = () => {
  let text
  return { getItem: () => text, setItem: (key, v) => (text = v) }
}
function collect(m, n = 4) {
  const s = m.s,
    q = s.survey
  Object.assign(q, { project: n === 4 ? 1 : 0, equipment: [0, 1, 2, 3, 5], departed: true, route: n === 4 ? 1 : 0 })
  const record = cruiseRecorder(),
    run = newCruise()
  const order = (type, value) => assert.ok(applyOrder(run, { type, value, revision: run.revision }))
  order('begin', 0)
  for (const station of stations.slice(0, n)) {
    Object.assign(run.boat, { u: station.u + 1, v: station.v + 1, speed: 0 })
    order('deploy')
    for (let i = 0; i < 4; i++) {
      while (run.progress < 1) {
        tickCruise(run, 0.1, [0, 0, false])
        record(s, run, 12)
      }
      if (i < 3) order('advance')
    }
    order('answer', (station.answer + 1) % station.choices.length)
    assert.equal(record(s, run, 12), undefined)
    order('answer', station.answer)
    const data = record(s, run, 12)
    assert.equal(data.id, station.id)
    assert.equal(record(s, run, 12), undefined)
    order('resume')
  }
  assert.equal(completeLog(q), true)
  assert.equal(q.readings[0].delay, 24)
  assert.equal(q.readings[1].samples.at(-1)[0], 24)
  assert.equal(q.readings[1].u, stations[1].u + 1)
  if (n === 4) assert.equal(q.readings[3].penetration, 0.85)
  assert.equal(submitPaper(s, '简述'), false)
  q.answers = researchQuestions(q).map((x) => x[2])
  assert.equal(submitPaper(s, '温度随深度降低，单次测线不足以反映全年变化'), true)
  assert.equal(submitPaper(s, '温度随深度降低'), false)
  m.save()
}
test('a report without an observed cast is ignored, unlike a completed four-station transect', () => {
  const m = studentLife(storage())
  m.s.survey.departed = true
  cruiseRecorder()(m.s, { index: 1, phase: -1, report: true }, 10)
  assert.deepEqual(m.s.survey.readings, {})
  collect(m)
})
for (const n of [7, 15])
  test('four years of ' + n + ' campus days, seasons, thesis, practice, offer and ceremony', () => {
    const store = storage()
    let m = studentLife(store)
    for (let year = 0; year < 4; year++) {
      const ss = new Set()
      assert.ok(beginDegree(m.s, n))
      const catalog = currentCourses(m.s)
      assert.equal(catalog.length, 3 + year)
      Object.assign(m.s.semester, { courses: [1, 2 + year], met: 1, card: true })
      assert.equal(catalog[2 + year].questions.length, 6)
      for (let i = 0; i < n; i++) {
        const s = m.s
        ss.add(schoolCalendar(s).season)
        for (const kind of ['lesson', 'work', 'mid', 'final']) {
          let q
          while ((q = question(s, kind))) assert.equal(answer(s, kind, q.token, q.key), true)
        }
        m.study(30, false)
        m.sleep()
        m = studentLife(store)
      }
      assert.deepEqual([...ss], ['autumn', 'winter', 'spring', 'summer'])
      assert.equal(m.s.program.years.length, year + 1)
      if (!year) {
        assert.ok(applyInternship(m.s, 2))
        m.shelve()
        m.shelve()
        assert.ok(passPlacement(m.s, 2))
        assert.equal(passPlacement(m.s, 2), false)
        collect(m, 2)
      }
      if (year === 2) {
        assert.equal(defend(m.s, 0), false)
        for (const choice of [1, 0, 2]) assert.ok(defend(m.s, choice))
        assert.ok(petition(m.s, 'offer'))
        assert.equal(m.s.program.application, 'offer')
        assert.equal(confer(m.s), false)
      }
    }
    assert.ok(confer(m.s))
    m.save()
    const graduated = studentLife(store).s
    assert.equal(graduated.program.graduated, n * 4 + 1)
    assert.equal(graduated.program.history.length, 1)
    assert.equal(confer(graduated), false)
  })
test('an incomplete year can be repeated, no credit is invented for sleeping through exams', () => {
  const m = studentLife(storage())
  m.enroll(7)
  m.sleep()
  assert.ok(beginDegree(m.s, 15))
  assert.equal(m.s.duration, 7)
  for (let i = 0; i < 6; i++) m.sleep()
  assert.equal(m.s.program.years.length, 0)
  assert.equal(m.s.records.length, 1)
  assert.ok(beginDegree(m.s, 7))
  assert.equal(schoolCalendar(m.s, 'storm').kind, 'storm')
})
test('activities require the matching visit, cannot be claimed twice or after a day change', () => {
  const m = studentLife(storage())
  const s = m.s,
    p = s.program
  p.dayTask = 'field'
  p.taskDay = 1
  recordCampus(s, 'shelve')
  assert.equal(claimActivity(s), false)
  recordCampus(s, 'sample', 'urchin')
  assert.ok(claimActivity(s))
  assert.equal(claimActivity(s), false)
  m.sleep()
  assert.equal(claimActivity(s), false)
})
