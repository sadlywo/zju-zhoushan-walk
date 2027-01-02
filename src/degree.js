import { readTerm, readDiplomas } from './semester.js'

export const yearNames = ['大一', '大二', '大三', '大四']
export const yearFocus = [
  '初识舟山 · 选课与社团',
  '专业训练 · 认识实习',
  '海洋调查 · 科研实践',
  '毕业设计 · 答辩与去向',
]
export const seasons = ['autumn', 'winter', 'spring', 'summer']
export const seasonNames = ['秋', '冬', '春', '夏']
export const calendarEvents = {
  fair: ['百团招新', '到南门广场逛招新摊位。加入社团后，第一次来签到可领校园活动补贴。'],
  meet: ['春季运动会', '去田径场参加 400 米赛跑，完成一圈即可领取运动会纪念奖励。'],
  seniors: ['毕业季', '到图书馆大台阶拍照留念。即将毕业的同学可以查看答辩进度。'],
  storm: ['暴雨停课', '今天线下课堂暂停。打开大学生涯，在寝室参加线上补课。考试保留到场次。'],
  market: ['旧书交换', '到图书馆一楼做一次图书归架，帮学长学姐整理捐书。'],
  field: ['海岸志愿日', '到码头完成一次实地调查，帮助老师补充观察记录。'],
  calm: ['早读打卡', '今天累计自习 30 秒，完成校园阅读打卡。'],
}
const int = (n, max = 1e7) => (Number.isSafeInteger(n) && n >= 0 ? Math.min(n, max) : 0)
const select = (v, allowed, def = '') => (allowed.includes(v) ? v : def)
const oneOf = (a, k) => Object.hasOwn(a, k) && typeof k === 'string'
const ids = (v, c) => (Array.isArray(v) ? [...new Set(v.filter((k) => oneOf(c, k)))] : [])
export const internships = [
  { title: '温盐资料助理', place: '东海实验室', goal: '按水深从浅到深完成一组模拟剖面质控', action: 'desk' },
  { title: '海岸巡查员', place: '惠民桥码头', goal: '现场记录两个不同的样本，回站提交巡查结果', action: 'coast' },
  { title: '图书资料员', place: '图书馆', goal: '新完成两轮归架，给捐赠书补充分类标签', action: 'shelve' },
]
export const internshipChecks = [
  ['0、5、5、15、20 米。哪项需要核对？', ['第二条 5 米深度重复', '第一条不应记录', '20 米应该是负温度'], 0],
  ['同一地点复查海星，如何记录？', ['计为两个物种', '保留时间和潮位，关联原记录', '删掉旧记录'], 1],
  ['两册书名一样，能只据书名放在一起吗？', ['书名相同就可以', '按封面颜色分', '核对索书号再归架'], 2],
]
export function restoreDegree(raw) {
  const d = raw || {}
  const years = readDiplomas(d.years).slice(0, 4)
  const placement = Number.isInteger(d.placement) && internships[d.placement] ? d.placement : -1
  const p = {
    started: !!d.started,
    years,
    active: !!d.active && years.length < 4,
    yearLength: d.yearLength === 15 ? 15 : 7,
    placement,
    shifts: int(d.shifts, 2),
    practice: !!d.practice,
    sites: Array.isArray(d.sites)
      ? [...new Set(d.sites.filter((k) => typeof k === 'string' && /^[a-z0-9-]{1,30}$/i.test(k)))].slice(0, 2)
      : [],
    lastFair: int(d.lastFair),
    badges: ids(d.badges, calendarEvents),
    dayTask: select(d.dayTask, Object.keys(calendarEvents)),
    taskDay: int(d.taskDay),
    rewardDay: int(d.rewardDay),
    stormDay: int(d.stormDay),
    defense: int(d.defense, 3),
    application: select(d.application, ['offer', 'job', 'review']),
    track: int(d.track, 2),
    games: int(d.games),
    graduated: int(d.graduated),
    photos: int(d.photos),
    history: Array.isArray(d.history)
      ? d.history
          .filter((h) => h && int(h.day))
          .slice(0, 5)
          .map((h) => ({ day: int(h.day), score: int(h.score, 100), offer: !!h.offer }))
      : [],
  }
  if (p.graduated && years.length !== 4) p.graduated = 0
  return p
}
export function beginDegree(s, n) {
  const p = s.program
  if (!p || p.graduated || p.active || p.years.length >= 4 || ![7, 15].includes(n)) return false
  if (!s.duration) {
    s.duration = n
    s.days = []
  }
  p.started = p.active = true
  p.yearLength = s.duration
  s.semester ??= readTerm(
    {
      duration: s.duration,
      met: p.years.length ? 1 : 0,
      card: p.years.length > 0,
      spirit: Math.round(s.spirit * s.days.length),
    },
    s.duration,
  )
  return true
}
export function yearResult(s, report, term) {
  const p = s.program
  if (!report || !p.active) return
  const r = s.diplomas[0]
  if (r?.day === report.day && r.attend > 0 && term?.final.length === 5) {
    p.years.push({ ...r })
  }
  p.active = false
}
export function schoolCalendar(s, weather) {
  const p = s.program
  const length = s.duration || p.yearLength
  const day = s.duration ? s.days.length + 1 : 1 + ((s.day - 1) % length)
  const quarter = Math.min(3, Math.floor(((day - 1) * 4) / length))
  const season = seasons[quarter]
  let kind = ['calm', 'field', 'market', 'calm', 'field'][((Math.imul(s.day, 1664525) + 1013904223) >>> 10) % 5]
  if (day === 1) kind = 'fair'
  if (day === Math.ceil(length * 0.65)) kind = 'meet'
  if (day === length) kind = 'seniors'
  if (p.stormDay === s.day || weather === 'storm' || weather === 'rain') kind = 'storm'
  const current = p.years.length
  return { kind, day, season, seasonName: seasonNames[quarter], year: yearNames[current] || '毕业季', current }
}
export function recordCampus(s, id, value) {
  const p = s.program
  if (!p) return
  if (id === 'raceLap') p.games++
  if (id === 'photo') p.photos++
  if (
    p.placement === 1 &&
    id === 'sample' &&
    p.sites.length < 2 &&
    typeof value === 'string' &&
    !p.sites.includes(value)
  ) {
    p.sites.push(value)
    p.shifts = p.sites.length
  }
  if (p.placement === 2 && id === 'shelve') p.shifts = Math.min(2, p.shifts + 1)
  if (p.taskDay !== s.day || p.rewardDay === s.day) return
  const match = {
    fair: !!s.semester?.club && id === 'fair',
    meet: id === 'raceLap',
    seniors: id === 'photo',
    storm: id === 'lesson',
    market: id === 'shelve',
    field: id === 'sample',
    calm: s.study >= 30,
  }
  if (match[p.dayTask]) p.lastFair = s.day
}
export function claimActivity(s) {
  const p = s.program
  if (p.taskDay !== s.day || p.lastFair !== s.day || p.rewardDay === s.day) return false
  p.rewardDay = s.day
  if (!p.badges.includes(p.dayTask)) p.badges.push(p.dayTask)
  return true
}
export function applyInternship(s, index) {
  const p = s.program
  if (!p.years.length || p.placement !== -1 || !Number.isInteger(index) || !internships[index]) return false
  p.placement = index
  return true
}
export function passPlacement(s, option) {
  const p = s.program
  if (p.practice || p.placement < 0 || p.shifts < 2 || internshipChecks[p.placement][2] !== option) return false
  p.practice = true
  return true
}
export const meanStudy = (p) => Math.round(p.years.reduce((x, y) => x + y.values[0], 0) / Math.max(1, p.years.length))
export function recommendation(s) {
  const p = s.program
  return p.years.length >= 3 && meanStudy(p) >= 75 && p.practice && s.survey?.paper?.score >= 75
}
export function petition(s, choice) {
  const p = s.program
  if (p.graduated || p.years.length < 3 || !['offer', 'job'].includes(choice)) return false
  p.application = choice === 'offer' && !recommendation(s) ? 'review' : choice
  return true
}
export function readyToGraduate(s) {
  const p = s.program
  return (
    p.years.length === 4 && p.practice && s.survey?.paper && p.defense === 3 && ['offer', 'job'].includes(p.application)
  )
}
export function confer(s) {
  const p = s.program
  if (!readyToGraduate(s) || p.graduated) return false
  p.graduated = s.day
  p.history.unshift({ day: s.day, score: meanStudy(p), offer: p.application === 'offer' })
  p.history = p.history.slice(0, 5)
  return true
}
