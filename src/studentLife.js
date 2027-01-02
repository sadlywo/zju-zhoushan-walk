import {readTerm,readDiplomas,closeTermDay,termEvent} from './semester.js'
import {restoreDegree,recordCampus,yearResult} from './degree.js'
import {restoreSurvey} from './researchLog.js'
export const studentKey = 'zhoushan.student.1'
export const studyGoal = 30
export const motionGoal = 45
export const snacks = [
  ['饭团', 5, 26],
  ['水果杯', 6, 20],
  ['牛奶', 3, 15],
]
export const achievements = {
  books: ['书海领航', '完成一轮图书归架'],
  first: ['第一份报酬', '完成一项舟山委托'],
  earned: ['勤工俭学', '累计赚取 100 元'],
  dinner: ['光盘行动', '吃完一份知味馆餐食'],
  coffee: ['岛上咖啡师', '喝完一杯库迪咖啡'],
  private: ['一方书桌', '在单人静室专注 30 秒'],
  reader: ['日日精进', '连续三天完成学习目标'],
  fit: ['活力海岛', '一天运动满 45 秒'],
  cat: ['毛茸茸的朋友', '在校园里撸猫'],
  ride: ['追风少年', '骑电瓶车累计行驶 500 米'],
  passenger: ['顺路同行', '和队友同乘一辆汽车'],
  rest: ['晚安舟山', '回到自己的床位过夜'],
  week: ['七日海风', '完成 7 天考核'],
  fortnight: ['半月潮汐', '完成 15 天考核'],
  star: ['全面发展', '考核达到 90 分'],
}
const cap = (n, max = 100) => Math.max(0, Math.min(max, n))
const num = (v, d = 0, max = 1e8) => (Number.isFinite(v) ? cap(v, max) : d)
const integer = (v, d = 0, max) => Math.floor(num(v, d, max))
const types = ['meal', 'coffee', 'snack']
const string = (s) => (typeof s === 'string' ? s.slice(0, 32) : '')
export const yuan = (fen) => '¥' + (fen / 100).toFixed(fen % 100 ? 2 : 0)
export function wage(job) {
  return Math.round(job.reward / 5)
}
export function todayScore(s) {
  return [
    Math.floor(40 * cap(s.study / studyGoal, 1)),
    Math.floor(15 * cap(s.motion / motionGoal, 1)),
    Math.floor(15 * cap(s.food / 65, 1)),
    Math.floor(10 * cap(s.spirit / 80, 1)),
    Math.floor(10 * cap((100 - s.fatigue) / 45, 1)),
    Math.floor(10 * cap(s.income / 2000, 1)),
  ]
}
const total = (a) => a.reduce((n, x) => n + x, 0)
export const average = (days) => Math.round(days.reduce((n, d) => n + d.score, 0) / Math.max(1, days.length))
function readDays(list, n) {
  if (!Array.isArray(list)) return []
  return list
    .slice(0, n)
    .filter((d) => d && Number.isFinite(d.score))
    .map((d) => ({
      score: integer(d.score, 0, 100),
      study: integer(d.study),
      motion: integer(d.motion),
      income: integer(d.income),
    }))
}
function restore(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {}
  const r = raw || {}
  const duration = [7, 15].includes(r.duration) ? r.duration : 0
  const s = {
    cash: integer(r.cash, 5000),
    food: num(r.food, 74, 100),
    spirit: num(r.spirit, 70, 100),
    fatigue: num(r.fatigue, 8, 100),
    day: integer(r.day, 1) || 1,
    study: num(r.study),
    motion: num(r.motion),
    income: integer(r.income),
    rounds: integer(r.rounds),
    totalStudy: num(r.totalStudy),
    cups: integer(r.cups),
    earned: integer(r.earned),
    streak: integer(r.streak),
    quiet: num(r.quiet),
    distance: num(r.distance),
    duration,
    semester:readTerm(r.semester,duration),
    program:restoreDegree(r.program),
    bounties:[0,1,2].map(i=>integer(r.bounties?.[i])),
    survey:restoreSurvey(r.survey),
    diplomas:readDiplomas(r.diplomas),
    days: duration ? readDays(r.days, duration - 1) : [],
    records: [],
    badged: {},
    history: [],
    bag: [],
  }
  for (const [k] of Object.entries(achievements)) if (integer(r.badged?.[k])) s.badged[k] = integer(r.badged[k])
  if (Array.isArray(r.history))
    for (const row of r.history.slice(0, 10))
      if (row && Number.isSafeInteger(row.delta))
        s.history.push({ title: string(row.title), delta: row.delta, day: integer(row.day) })
  if (Array.isArray(r.records))
    for (const rec of r.records.slice(0, 10)) {
      const days = readDays(rec?.days, 15)
      if ([7, 15].includes(days.length)) s.records.push({ days, score: average(days), day: integer(rec.day) })
    }
  if (Array.isArray(r.bag))
    for (const item of r.bag.slice(0, 8)) {
      if (types.includes(item?.type) && integer(item.left, 0, 3))
        s.bag.push({
          title: string(item.title),
          type: item.type,
          food: integer(item.food, 0, 100),
          left: integer(item.left, 0, item.type === 'meal' ? 3 : 1),
        })
    }
  return s
}
export function studentLife(storage, onUnlock = () => {}, onNotice = () => {}) {
  let base,
    dirty = false,
    clock = 0,
    canSave = true
  try {
    base = storage?.getItem(studentKey)
  } catch {}
  const s = restore(base)
  // A second tab may have finished a day or paid for food while this tab was
  // asleep. Adopt its snapshot instead of committing our older whole save.
  function sync() {
    let text
    try {
      text = storage?.getItem(studentKey)
    } catch {
      return false
    }
    if (!text || text === base) return false
    const next = restore(text)
    if (JSON.stringify(next.bag) === JSON.stringify(s.bag)) next.bag = s.bag
    Object.assign(s, next)
    base = text
    dirty = false
    return true
  }
  function save() {
    dirty = true
    try {
      if (!storage) throw Error()
      if (sync()) {
        onNotice('其他页面进度有变化，已读取最新校园卡')
        return
      }
      const value = JSON.stringify(s)
      storage.setItem(studentKey, value)
      base = value
      dirty = false
      canSave = true
    } catch {
      if (canSave) onNotice('无法保存校园卡，请允许浏览器使用本地存储')
      canSave = false
    }
  }
  function grant(k) {
    if (!Object.hasOwn(achievements, k) || s.badged[k]) return false
    s.badged[k] = s.day
    onUnlock(achievements[k][0])
    dirty = true
    return true
  }
  function adjust(food, spirit, fatigue) {
    const hungry = s.food <= 20,
      tired = s.fatigue >= 80
    s.food = cap(s.food + food)
    s.spirit = cap(s.spirit + spirit)
    s.fatigue = cap(s.fatigue + fatigue)
    dirty = true
    if (!hungry && s.food <= 20) onNotice('肚子饿了 · 按 Z 找吃的，空腹会影响奔跑')
    if (!tired && s.fatigue >= 80) onNotice('疲劳较高 · 按 Z 回寝休息')
  }
  function transact(title, delta) {
    s.cash += delta
    if (delta > 0) {
      s.earned += delta
      s.income += delta
      if (s.earned >= 10000) grant('earned')
    }
    s.history.unshift({ title, delta, day: s.day })
    s.history.length = Math.min(s.history.length, 10)
    save()
  }
  // Campus shops receive prices in yuan. Persist the balance, day totals and
  // statement together in the existing card, including purchases from a second tab.
  function transfer(title, amount, dir) {
    sync()
    const value=Math.round(amount*100)
    if(!Number.isSafeInteger(value)||value<=0||typeof title!=='string'||!title.trim())return false
    if(dir<0 && value>s.cash){onNotice('余额不足 · 按 Z 找勤工助学');return false}
    if(!Number.isSafeInteger(s.cash+dir*value))return false
    if(dir>0)grant('first')
    transact(title.slice(0,34),dir*value)
    return true
  }
  function mission(job) {
    sync()
    const pay = wage(job)
    if (!Number.isSafeInteger(pay) || pay <= 0) return 0
    grant('first')
    adjust(0, 6, 2)
    transact(job.title, pay * 100)
    return pay
  }
  function shelve() {
    sync()
    const pay = s.rounds++ === 0 ? 20 : 6
    grant('books')
    recordCampus(s,'shelve')
    adjust(-2, 4, 3)
    transact('图书馆归架', pay * 100)
    return pay
  }
  function purchase(type, title, price, food) {
    sync()
    const cost = Math.round(price * 100)
    if (
      !types.includes(type) ||
      !Number.isSafeInteger(cost) ||
      cost <= 0 ||
      !Number.isInteger(food) ||
      food < 0 ||
      food > 100
    )
      return
    if (cost > s.cash) {
      onNotice('余额不足 · 按 Z 去图书馆赚取报酬')
      return
    }
    if (s.bag.length >= 8) {
      onNotice('餐袋已满 · 按 Z 享用已购食品')
      return
    }
    const pack = { title, type, food, left: type === 'meal' ? 3 : 1 }
    s.bag.push(pack)
    transact(title, -cost)
    return pack
  }
  function eat(pack) {
    sync()
    const i = s.bag.indexOf(pack)
    if (i < 0) return false
    const meal = pack.type === 'meal',
      coffee = pack.type === 'coffee'
    adjust(pack.food / (meal ? 3 : 1), coffee ? 16 : 3, coffee ? -9 : 0)
    if (--pack.left === 0) {
      s.bag.splice(i, 1)
      if (coffee) s.cups++
      if (meal || coffee) grant(meal ? 'dinner' : 'coffee')
    }
    save()
    return true
  }
  function study(dt, quiet) {
    if (!(dt > 0 && Number.isFinite(dt))) return
    const met = s.study >= studyGoal
    s.totalStudy += dt
    s.study += dt
    if(!met&&s.study>=studyGoal)recordCampus(s,'read')
    if (quiet) {
      s.quiet += dt
      if (s.quiet >= 30) grant('private')
    }
    adjust(-0.08 * dt, 0.04 * dt, 0.18 * dt)
    if (!met && s.study >= studyGoal) {
      onNotice('今日学习目标已达成')
      save()
    }
  }
  function exercise(t) {
    if (!(t > 0 && Number.isFinite(t))) return
    if(s.semester?.met===2&&s.motion<30&&s.motion+t>=30)adjust(0,4,0)
    s.motion += t
    const spent = s.food < 20 || s.fatigue >= 80
    adjust(-0.39 * t, (spent ? -0.18 : 0.25) * t, 0.53 * t)
    if (s.motion>=30 && s.semester)termEvent(s,'motion')
    if (s.motion >= motionGoal) grant('fit')
  }
  function tick(dt, effort = 0, kmh = 0, sharing = false) {
    if (effort > 0) exercise(dt * effort)
    if (kmh > 0) {
      s.distance += (kmh * dt) / 3.6
      dirty = true
      if (s.distance >= 500) grant('ride')
    }
    if (sharing && grant('passenger')) save()
    clock += dt
    if (clock >= 2) {
      clock = 0
      if (dirty) save()
    }
  }
  function pet() {
    termEvent(s,'pet')
    grant('cat')
    adjust(-1, 5, 1)
    save()
  }
  function enroll(n) {
    sync()
    if (s.duration || ![7, 15].includes(n)) return false
    s.duration = n
    s.days = []
    save()
    return true
  }
  function sleep(friendship) {
    if (sync()) return null
    termEvent(s,'friends',friendship)
    const entry = {
      score: total(todayScore(s)),
      study: Math.floor(s.study),
      motion: Math.floor(s.motion),
      income: s.income,
    }
    grant('rest')
    s.streak = s.study >= studyGoal ? s.streak + 1 : 0
    if (s.streak >= 3) grant('reader')
    let report
    if (s.duration) {
      s.days.push(entry)
      if (s.days.length === s.duration) {
        report = { days: s.days, score: average(s.days), day: s.day }
        s.records.unshift(report)
        s.records.length = Math.min(s.records.length, 10)
        grant(s.duration === 7 ? 'week' : 'fortnight')
        if (report.score >= 90) grant('star')
        s.days = []
        s.duration = 0
      }
    }
    const retiring=s.semester
    closeTermDay(s,report)
    yearResult(s,report,retiring)
    s.day++
    s.study = s.motion = s.income = s.rounds = 0
    adjust(-12, 14, -100)
    save()
    return { report, entry }
  }
  return {
    s,
    sync,
    save,
    pay:(name,price)=>transfer(name,price,-1),
    reward:(name,price)=>transfer(name,price,1),
    adjust,
    mission,
    shelve,
    purchase,
    eat,
    study,
    exercise,
    pet,
    tick,
    enroll,
    sleep,
    flush() {
      if (dirty) save()
    },
    get canSave() {
      return canSave
    },
    get stamina() {
      return (s.food <= 20 ? 0.82 : 1) * (s.fatigue >= 80 ? 0.83 : 1)
    },
  }
}
