import { stations, readLab } from './expedition.js'
export const projects = [
  { title: '港外水深与温盐分层', brief: '比较回声测深结果和 CTD 下放记录。', last: 1, kit: [0, 1] },
  { title: '水流输运与底质取样', brief: '利用流向、流速和沉积柱分析水团和底质。', last: 3, kit: [0, 1, 2, 3] },
  {
    title: '近岸生境联合调查',
    brief: '配准温盐剖面与水下观察。完成西线，再实地观察两种海岸样本。',
    last: 1,
    kit: [0, 1, 4],
  },
]
export const gear = ['声呐换能器', 'CTD 采水架', '四束流速计', '贯入取样管', '水下相机', '甲板救生圈']
export const instruments = ['往返时延', '水体分层', '水平流速', '沉积柱']
export const routes = ['西线 · 港外至温盐站', '全线 · 延伸至东侧取样站']
const round = (n) => Number(n.toFixed(3))
const asNum = (v, n = 100000) => (Number.isFinite(v) && v >= 0 && v <= n ? v : 0)
const id = (v) => typeof v === 'string' && /^[a-z0-9_-]{1,35}$/i.test(v)
const items = (v, n = 6) =>
  Array.isArray(v) ? [...new Set(v.filter((i) => Number.isInteger(i) && i >= 0 && i < n))] : []
const code = (n, max) => (Number.isInteger(n) && n >= 0 && n <= max ? n : -1)
export function restoreSurvey(v) {
  const q = v || {}
  const readings = {}
  for (const [i, station] of stations.entries()) {
    const r = q.readings?.[i]
    if (!r || r.id !== station.id || !Number.isInteger(r.day) || !Array.isArray(r.samples)) continue
    readings[i] = {
      id: r.id,
      day: asNum(r.day),
      hour: asNum(r.hour, 24),
      log: asNum(r.log, 1e8),
      u: asNum(r.u + 2000, 4000) - 2000,
      v: asNum(r.v, 1400),
      delay: asNum(r.delay),
      bottom: asNum(r.bottom),
      speed: asNum(r.speed),
      bearing: asNum(r.bearing),
      penetration: asNum(r.penetration),
      samples: r.samples
        .slice(0, 32)
        .filter((x) => Array.isArray(x) && x.length === 3 && x.every(Number.isFinite))
        .map((x) => x.map((y) => asNum(y, 100))),
    }
  }
  return {
    project: code(q.project, 2),
    route: code(q.route, 1),
    equipment: items(q.equipment),
    departed: q.departed === true,
    readings,
    observations: Array.isArray(q.observations) ? [...new Set(q.observations.filter(id))].slice(0, 80) : [],
    missions: Array.isArray(q.missions) ? [...new Set(q.missions.filter(id))].slice(0, 12) : [],
    answers: Array.isArray(q.answers) ? q.answers.slice(0, 3).map((x) => code(x, 2)) : [],
    paper:
      q.paper && asNum(q.paper.day)
        ? {
            score: asNum(q.paper.score, 100),
            day: asNum(q.paper.day),
            conclusion: code(q.paper.conclusion, 2),
            caption: typeof q.paper.caption === 'string' ? q.paper.caption.slice(0, 180) : '',
          }
        : null,
  }
}
export function routeOK(q) {
  const project = projects[q.project]
  return (
    project && q.route >= (project.last === 3 ? 1 : 0) && project.kit.concat(5).every((i) => q.equipment.includes(i))
  )
}
export function completeLog(q) {
  const project = projects[q.project]
  return !!(
    project &&
    q.departed &&
    routeOK(q) &&
    q.readings[1]?.samples.length >= 3 &&
    stations.slice(0, q.route === 1 ? 4 : 2).every((_, i) => q.readings[i]) &&
    (q.project !== 2 || q.observations.length >= 2)
  )
}
// Samples are drawn from the same downcast, time and boat snapshot being
// rendered. A completed quiz without an observed deployment cannot synthesize a profile.
export function cruiseRecorder() {
  let active = null
  function frame(s, run, hour) {
    const q = s.survey
    if (!run || !q?.departed || q.paper) {
      active = null
      return
    }
    const i = run.index
    if (run.phase < 0) {
      const a = active
      active = null
      if (!a || !run.report || a.i !== i - 1 || !a.done || q.readings[a.i] || (a.i === 1 && a.samples.size < 3)) return
      const r = { ...a.instant, samples: [...a.samples.values()].sort((x, y) => x[0] - y[0]) }
      q.readings[a.i] = r
      return r
    }
    const st = stations[i]
    if (!st || i >= (q.route === 1 ? 4 : 2)) {
      active = null
      return
    }
    if (!active || active.i !== i) active = { i, samples: new Map() }
    const d = readLab(st, run.phase, run.progress)
    if (!active.instant) {
      const { u, v, log } = run.boat
      active.instant = {
        id: st.id,
        day: s.day,
        hour: round(hour),
        u: round(u),
        v: round(v),
        log: round(log),
        delay: 0,
        bottom: d.bottom,
        speed: d.speed,
        bearing: d.bearing,
        penetration: 0,
      }
    }
    const r = active.instant
    r.delay = round(Math.max(r.delay, d.delay))
    r.penetration = round(Math.max(r.penetration, d.penetration))
    if (i === 1 && run.phase <= 1)
      active.samples.set(Math.round(d.depth), [round(d.depth), round(d.temperature), round(d.salinity)])
    if (run.phase === 3 && run.progress === 1) active.done = true
  }
  return frame
}
export function researchQuestions(q) {
  if (!completeLog(q)) return []
  const a = q.readings,
    x = a[1].samples,
    f = x[0],
    l = x.at(-1)
  const depth = Math.round((a[0].delay * 1.5) / 2)
  const sea = q.project === 1
  const diff = round(f[1] - l[1])
  return [
    [
      '回波往返 ' + a[0].delay + ' ms，声速 1500 m/s。水深约多少？',
      [depth * 2 + ' m', depth + ' m', depth / 2 + ' m'],
      1,
    ],
    ['比较剖面首末测点，温度降低约多少？', [diff.toFixed(2) + ' °C', (diff * 2).toFixed(2) + ' °C', '没有变化'], 0],
    sea
      ? [
          '按流速计记录，水团沿流向漂移 100 秒，估计走了多远？',
          ['6.2 m', '620 m', Math.round(a[2].speed * 100) + ' m'],
          2,
        ]
      : q.project === 2
        ? [
            '两个物种的目击记录能否估算整个海区的数量？',
            ['可以直接乘面积', '等于总物种数', '还要调查面积、重复样方和检出率'],
            2,
          ]
        : ['这次下放中，实用盐度随深度如何变化？', ['降低', '没有变化', l[2] > f[2] ? '升高' : '下降'], 2],
  ]
}
export function submitPaper(s, caption) {
  const q = s.survey,
    qs = researchQuestions(q)
  if (
    q.paper ||
    !qs.length ||
    q.answers.length !== qs.length ||
    typeof caption !== 'string' ||
    caption.trim().length < 6
  )
    return false
  const correct = qs.map((a, i) => q.answers[i] === a[2])
  if (!correct.every(Boolean)) return false
  q.paper = {
    day: s.day,
    score: Math.min(100, 80 + q.observations.length * 2 + q.missions.length * 3 + (q.route === 1 ? 8 : 0)),
    caption: caption.trim().slice(0, 180),
    conclusion: q.answers[2],
  }
  return true
}
export const defenseQuestions = [
  ['答辩一 · 证据', '报告中的温盐剖面来自哪里？', ['实验室示意图', '本航次 CTD 下放数据', '手机天气记录'], 1],
  ['答辩二 · 方法', '怎样复核回声测深？', ['声速乘往返时间再除以二', '声速直接除以水深', '读取甲板高度'], 0],
  [
    '答辩三 · 局限',
    '一次航次的结果可以代表全年的海况吗？',
    ['完全可以', '移除极值即可', '还需跨季节、跨潮位重复观测'],
    2,
  ],
]
export function defend(s, n) {
  const p = s.program
  if (p.years.length < 3 || !s.survey.paper || p.defense >= 3 || defenseQuestions[p.defense][3] !== n) return false
  p.defense++
  return true
}
