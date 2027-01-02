import { upperCourses } from './upperCourses.js'
// Term records live with the campus card so sleeping, final grades and a cross-tab
// reload all operate on the same saved day. Enrolment is optional.
export const subjects = [
  {
    name: '海洋物理',
    intro: '剖面图的纵轴是深度，向下增大。比较等间距测点时，温度差最大的一段降温最快。',
    questions: [
      ['20 米测点在剖面图的哪一端？', '下方', '上方', '图外'],
      ['0、5、10 米分别为 24、23、19 °C，哪段降温最快？', '5 至 10 米', '0 至 5 米', '两段相同'],
      ['每隔 5 米测一次，从 0 米至 20 米一共几个点？', '5 个', '4 个', '3 个'],
      ['剖面图深度增加，温度曲线向左移，横轴从左向右升温。水温如何变化？', '降低', '升高', '不变'],
      ['20 米处比 10 米处低 2 °C，每下潜一米平均降温多少？', '0.2 °C', '2 °C', '0.02 °C'],
      ['相邻两层温度分别为 18、18 °C，能判断什么？', '两个测点温度相同', '两层盐度相同', '海底没有洋流'],
    ],
  },
  {
    name: '海洋工程',
    intro: '测深声呐记录往返时间。游戏海区采用 1500 米每秒的声速，水深等于声速乘往返秒数再除以二。',
    questions: [
      ['声波从船底到海底再回到船底，路程为水深的几倍？', '2 倍', '1 倍', '4 倍'],
      ['回波用时 0.04 秒，模拟水深多少？', '30 米', '60 米', '15 米'],
      ['水深 15 米，回波往返需要多久？', '0.02 秒', '0.01 秒', '0.2 秒'],
      ['同一声速下，水深翻倍，回波时间会怎样？', '翻倍', '减半', '不变'],
      ['回波用时 0.06 秒，模拟水深多少？', '45 米', '90 米', '30 米'],
      ['回波比上一站晚 0.01 秒，水深增加多少？', '7.5 米', '15 米', '1.5 米'],
    ],
  },
  {
    name: '近岸调查',
    intro: '每条样本要记地点、时间、深度和观察方法。比较潮滩时保持调查面积与潮位一致，活体原地放归。',
    questions: [
      ['记录海星时还需要哪些信息？', '位置、时间与方法', '只记外号', '只拍局部'],
      ['比较两个滩涂的贝类数量时应保持什么一致？', '观察面积和潮位', '相机颜色', '海星数量'],
      ['潮间带观察结束后怎么办？', '原地放归', '搬到另一片滩涂', '带回宿舍'],
      ['想比较同一位置不同水深的画面，最需要在画面上记录什么？', '深度', '设备颜色', '船号字体'],
      ['四平方米看见八只蟹，平均每平方米多少只？', '两只', '八只', '四只'],
      [
        '同一滩涂，两次调查潮位不同，可以直接按只数判断数量变化吗？',
        '不能，暴露面积可能不同',
        '可以，面积无关',
        '只看大的就行',
      ],
    ],
  },
]
export function currentCourses(s) {
  if (!s.program?.active || !s.program.years.length) return subjects
  return subjects.concat(upperCourses.slice(0, s.program.years.length))
}
export const clubs = ['跑团', '爱猫社', '海洋调查社', '赛车社', '垂钓社']
export const clubGoals = [
  '今天累计运动 30 秒',
  '今天在校园里撸一次猫',
  '完成船上实验或实地调查一个样本',
  '完成一次校园至码头竞速',
  '成功钓上一条鱼',
]
export const midDay = (n) => Math.ceil(n / 2)
export const topics = ['学业', '资产', '体能', '精神', '人际', '科研']
const int = (n, max = 1e6) => (Number.isSafeInteger(n) ? Math.max(0, Math.min(n, max)) : 0)
const list = (xs, max) =>
  Array.isArray(xs) ? [...new Set(xs.filter((x) => Number.isInteger(x) && x >= 0 && x < max))] : []
const scores = (xs, max) => (Array.isArray(xs) ? xs.slice(0, max).map((x) => +!!x) : [])
export function readTerm(raw, duration) {
  if (!raw || !duration || raw.duration !== duration) return null
  const courses = list(raw.courses, subjects.length + upperCourses.length).slice(0, 2)
  return {
    duration,
    met: int(raw.met, 2),
    card: !!raw.card,
    courses,
    club: clubs.includes(raw.club) ? raw.club : '',
    visits: list(raw.visits, duration),
    attendance: list(raw.attendance, duration),
    homework: list(raw.homework, duration),
    correct: list(raw.correct, duration),
    excellent: list(raw.excellent, duration),
    mid: scores(raw.mid, 3),
    final: scores(raw.final, 5),
    depths: list(raw.depths, 5),
    analysis: !!raw.analysis,
    stations: list(raw.stations, 4),
    samples: Array.isArray(raw.samples)
      ? [...new Set(raw.samples.filter((x) => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(x)))].slice(0, 40)
      : [],
    catches: int(raw.catches),
    races: int(raw.races),
    spirit: int(raw.spirit, 1500),
    friends: int(raw.friends, 100),
  }
}
const outcomes = {
  scientist: ['科研达人', '在甲板的夜风里，你收到了下一航次的邀请。'],
  scholar: ['学霸', '期末结束，图书馆的那盏台灯见证了你的坚持。'],
  racer: ['校园车神', '码头计时员把你的过弯路线画进了新生手册。'],
  angler: ['钓鱼大师', '你把启真湖的鱼种记录留给了下一届钓友。'],
  athlete: ['体育健将', '清晨的跑道上，队友等着你一起领跑。'],
  companion: ['校园挚友', '寝室的相片墙上，大家都留下了自己的笑脸。'],
  explorer: ['海岛漫游者', '沿着海岸线，你找到了自己的校园节奏。'],
}
export function readDiplomas(raw) {
  return Array.isArray(raw)
    ? raw
        .filter(
          (x) =>
            x &&
            [7, 15].includes(x.duration) &&
            Object.hasOwn(outcomes, x.ending) &&
            Array.isArray(x.values) &&
            x.values.length === 6,
        )
        .slice(0, 10)
        .map((x) => ({
          day: int(x.day),
          duration: x.duration,
          values: x.values.map((y) => int(y, 100)),
          ending: x.ending,
          total: int(x.total, 100),
          mid: int(x.mid, 3),
          final: int(x.final, 5),
          attend: int(x.attend, 15),
          homework: int(x.homework, 15),
        }))
    : []
}
export const outcome = (id) => outcomes[id]
const sum = (a) => a.reduce((v, n) => v + n, 0)
const cap = (x) => Math.max(0, Math.min(100, Math.round(x)))
export function transcript(s, days = s.days) {
  const t = s.semester
  const full = days.length === t.duration,
    n = Math.max(1, days.length + (full ? 0 : 1))
  const motion = sum(days.map((x) => Math.min(x.motion, 45))) + (full ? 0 : Math.min(s.motion, 45))
  const study = sum(days.map((x) => Math.min(x.study, 30))) + (full ? 0 : Math.min(s.study, 30))
  const mid = sum(t.mid),
    final = sum(t.final)
  const values = [
    (15 * t.attendance.length +
      10 * t.correct.length +
      10 * t.homework.length +
      10 * t.excellent.length +
      (15 * study) / 30) /
      n +
      5 * (mid + final),
    s.cash / 100,
    (100 * motion) / (45 * n),
    (t.spirit + (full ? 0 : s.spirit)) / n,
    t.friends + (t.met ? 15 : 0) + Math.min(35, 10 * t.visits.length),
    t.depths.length * 3 + (t.analysis ? 25 : 0) + 15 * t.stations.length + Math.min(45, t.samples.length * 9),
  ].map(cap)
  const [school, , fitness, , social, research] = values
  const ranked = [
    ['scientist', research, research >= 70 && t.analysis],
    ['scholar', school, school >= 80],
    ['athlete', fitness, fitness >= 80],
    ['companion', social, social >= 70],
    ['racer', Math.min(100, t.races * 30), t.races >= 3],
    ['angler', Math.min(100, t.catches * 15), t.catches >= 5],
  ]
  const affinity = ['athlete', 'companion', 'scientist', 'racer', 'angler'][clubs.indexOf(t.club)]
  const priority = ([path, weight]) => weight + (path === affinity ? 10 : 0)
  const best = ranked.filter((x) => x[2]).sort((a, b) => priority(b) - priority(a))[0]
  return {
    day: s.day,
    duration: t.duration,
    values,
    mid,
    final,
    attend: t.attendance.length,
    homework: t.homework.length,
    total: Math.round(sum(values) / 6),
    ending: best?.[0] || 'explorer',
  }
}
export function closeTermDay(s, report) {
  const t = s.semester
  if (!t) return
  t.spirit += Math.round(s.spirit)
  if (!report) return
  s.diplomas.unshift(transcript(s, report.days))
  s.diplomas.length = Math.min(10, s.diplomas.length)
  s.semester = null
}
export function schedule(s, i = s.days.length) {
  const t = s.semester,
    course = t.courses[i % 2]
  return {
    i,
    course,
    name: currentCourses(s)[course]?.name,
    hour: i % 2 ? 14 : 9,
    exam: i === t.duration - 1 ? 'final' : i === midDay(t.duration) - 1 ? 'mid' : null,
  }
}
export function question(s, kind) {
  const t = s.semester,
    { i, course } = schedule(s)
  if (!t.card || t.courses.length !== 2) return
  let index = (Math.floor(i / 2) * 2) % 6,
    c = course
  if (kind === 'lesson') {
    if (t.attendance.includes(i)) return
  } else if (kind === 'work') {
    if (!t.attendance.includes(i) || t.homework.includes(i)) return
    index++
  } else if (kind === 'mid' || kind === 'final') {
    const j = t[kind].length
    if (i < (kind === 'mid' ? midDay(t.duration) - 1 : t.duration - 1) || j >= (kind === 'mid' ? 3 : 5)) return
    c = t.courses[j % 2]
    index = (j + (kind === 'mid' ? 1 : 3)) % 6
  } else return
  const subject = currentCourses(s)[c] ?? subjects[c % subjects.length],
    [label, ...choices] = subject.questions[index],
    key = (index * 2 + c + i + 1) % 3
  return {
    token: [s.day, kind, index, c].join('-'),
    subject,
    label,
    choices: choices.map((_, j) => choices[(j + 3 - key) % 3]),
    key,
  }
}
export function answer(s, kind, token, option) {
  const q = question(s, kind)
  if (!q || token !== q.token || !Number.isInteger(option) || !q.choices[option]) return
  const t = s.semester,
    i = s.days.length,
    ok = option === q.key
  if (kind === 'lesson' || kind === 'work') {
    const lesson = kind === 'lesson'
    t[lesson ? 'attendance' : 'homework'].push(i)
    if (ok) t[lesson ? 'correct' : 'excellent'].push(i)
  } else t[kind].push(+ok)
  return ok
}
export function termEvent(s, id, value) {
  const t = s.semester
  if (!t) return false
  const i = s.days.length
  let changed = false
  if (id === 'race') {
    t.races++
    changed = true
  }
  if (id === 'catch') {
    t.catches++
    changed = true
  }
  if (id === 'sample' && typeof value === 'string' && !t.samples.includes(value) && t.samples.length < 40) {
    t.samples.push(value)
    changed = true
  }
  if (id === 'station' && Number.isInteger(value) && value >= 0 && value < 4 && !t.stations.includes(value)) {
    t.stations.push(value)
    changed = true
  }
  if (id === 'friends' && Number.isFinite(value) && value > t.friends) {
    t.friends = int(value, 100)
    changed = true
  }
  const joined = clubs.indexOf(t.club)
  if (
    !t.visits.includes(i) &&
    [s.motion >= 30, id === 'pet', id === 'sample' || id === 'station', id === 'race', id === 'catch'][joined]
  ) {
    t.visits.push(i)
    changed = true
  }
  return changed
}
