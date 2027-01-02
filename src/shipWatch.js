// The ordered manifest is the authority's roster. Every duty always has an
// owner, including the moment a helmsman or technician leaves mid-cast.
export const duties = ['船长', '仪器员', '实验员', '记录员']
export const dutyNotes = [
  '操舵、确认就位与下一站',
  '布放设备、切换采集步骤',
  '核对采集、启动分析与回收',
  '汇总读数、提交全队答案',
]
const changes = [0, 1, 2, 3]
export function dutyIndex(i, count) {
  if (!count || !Number.isInteger(i) || i < 0 || i > 3) return -1
  if (i < count) return i
  if (count === 3) return 2
  return i % count
}
export function dutyFor(type, state) {
  if (type === 'deploy') return 1
  if (type === 'answer') return 3
  if (type === 'advance' || type === 'replay') return changes[state.phase] ?? 0
  return 0
}
export function responsible(people, type, state) {
  return people[dutyIndex(dutyFor(type, state), people.length)]
}
export function stationDuty(state) {
  if (state.report) return 'resume'
  if (state.phase === 3) return 'answer'
  if (state.phase >= 0) return 'advance'
  return 'deploy'
}
export function shipDutyName(people, id) {
  const jobs = duties.filter((_, i) => people[dutyIndex(i, people.length)] === id)
  return jobs.join(' / ') || '观测员'
}
export function swapDuty(people, assignment) {
  const slot = dutyIndex(assignment?.duty, people.length)
  const other = people.indexOf(assignment?.id)
  if (slot < 0 || other < 0 || slot === other) return false
  ;[people[slot], people[other]] = [people[other], people[slot]]
  return true
}
export function validRecommendations(votes, people, state, station) {
  if (!Array.isArray(votes) || votes.length !== people.length) return false
  return votes.every(
    (v, i) =>
      v === -1 ||
      (state.phase === 3 &&
        state.progress === 1 &&
        people[i] !== responsible(people, 'answer', state) &&
        Number.isInteger(v) &&
        v >= 0 &&
        v < station?.choices.length),
  )
}
