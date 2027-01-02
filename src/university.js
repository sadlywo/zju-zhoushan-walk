import { expeditions } from './blueExpedition.js'
import {
  yearNames,
  yearFocus,
  schoolCalendar,
  calendarEvents,
  beginDegree,
  claimActivity,
  recordCampus,
  applyInternship,
  internships,
  internshipChecks,
  passPlacement,
  meanStudy,
  petition,
  recommendation,
  readyToGraduate,
  confer,
} from './degree.js'
import {
  gear,
  projects,
  routes,
  routeOK,
  completeLog,
  cruiseRecorder,
  researchQuestions,
  submitPaper,
  defenseQuestions,
  defend,
} from './researchLog.js'
import { stations } from './expedition.js'
import './university.css'
const btn = (id, label, tone = '') => `<button data-uni="${id}" class="${tone}">${label}</button>`
const go = (id, label) => btn(id, label, 'uniGo')
const section = (title, copy, links = '') =>
  `<section><h3>${title}</h3>${copy ? '<p>' + copy + '</p>' : ''}${links ? '<div class="uniRow">' + links + '</div>' : ''}</section>`
const badge = (done, title) => `<span class="uniCheck ${done ? 'ok' : ''}">${done ? '✓' : '○'}　${title}</span>`
const safe = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const names = {
  career: '四年生涯',
  events: '今日校园',
  practice: '专业实习',
  future: '毕业与去向',
  research: '海洋科研',
  analysis: '数据工作站',
  defense: '毕业答辩',
  paper: '成果档案',
}
const titles = ['选题', '计划', '出海', '分析', '结题']
const stationPosition = (i) => [235 + stations[i].u, 260 - stations[i].v]
function chartMap(q) {
  const points = stations.slice(0, q.route === 1 ? 4 : 2).map((s, i) => stationPosition(i))
  return `<svg class="uniChart" viewBox="0 0 450 310" role="img" aria-label="科考航线与观测站">
 <defs><pattern id="transect" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" stroke="#417183" stroke-width="1" fill="none"/></pattern></defs>
 <rect width="450" height="310" fill="url(#transect)"/><path d="M0 255Q90 241 155 272L235 270L254 252Q338 272 450 210V310H0" fill="#477969"/>
 <polyline stroke="#ffd17d" stroke-width="2" stroke-dasharray="6 5" points="235,260 ${points.map((a) => a.join(',')).join(' ')}" fill="none"/>
 ${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" fill="${q.readings[i] ? '#90efb9' : '#ffcc64'}"/><text x="${x > 310 ? x - 103 : x + 12}" y="${y - 9}">${i + 1} · ${['测深', '温盐', '流速', '取样'][i]}</text>`).join('')}
 <circle cx="235" cy="260" r="5" fill="white"/><text x="175" y="292">惠民桥码头</text><text x="332" y="27">模拟测线</text></svg>`
}
function graph(samples, col) {
  const a = samples.map((r) => r[col]),
    min = Math.min(...a),
    max = Math.max(...a)
  const points = samples.map((r) => [
    60 + ((r[col] - min) / Math.max(max - min, 0.01)) * 214,
    46 + (145 * r[0]) / Math.max(1, samples.at(-1)[0]),
  ])
  return `<svg viewBox="0 0 320 222" class="uniProfile" aria-label="实测温盐剖面" role="img">
    <text x="49" y="24">${min.toFixed(2)}</text><text x="128" y="24">${col === 1 ? '温度 °C' : '实用盐度'}</text><text x="248" y="24">${max.toFixed(2)}</text>
    ${[0, 0.25, 0.5, 0.75, 1].map((t) => `<path stroke="#cee1e4" d="M60 ${46 + t * 145}H274"/><text x="8" y="${49 + t * 145}">${Math.round(samples.at(-1)[0] * t)} m</text>`).join('')}
    <polyline fill="none" stroke="${col === 1 ? '#ce6634' : '#047870'}" stroke-width="3" points="${points.map((p) => p.join(',')).join(' ')}"/>
    ${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#143957"/>`).join('')}</svg>`
}
function observations(q) {
  const a = q.readings,
    x = a[1]?.samples
  return Object.entries(a)
    .map(
      ([i, d]) =>
        section(
          Number(i) + 1 + '　' + stations[i].name + ' · 校园日 ' + d.day,
          `船位 (${d.u.toFixed(1)}, ${d.v.toFixed(1)}) m　航程 ${Math.round(d.log)} m<br>${
            [
              '回声往返 ' + d.delay + ' ms　声速 1,500 m/s',
              '采集 ' + d.samples.length + ' 个水层，深度向下增加',
              '流速 ' + d.speed + ' m/s　流向 ' + d.bearing + '°',
              '贯入深度 ' + d.penetration + ' m　水深 ' + d.bottom + ' m',
            ][i]
          }`,
        ) +
        (i === '1' && x.length
          ? `<div class="uniProfiles">${graph(x, 1) + graph(x, 2)}</div><details><summary>展开原始记录</summary><table><thead><tr><th>深度 m</th><th>温度 °C</th><th>实用盐度</th></tr></thead><tbody>${x.map((r) => '<tr>' + r.map((v) => '<td>' + v.toFixed(2) + '</td>').join('') + '</tr>').join('')}</tbody></table></details>`
          : ''),
    )
    .join('')
}

export function createUniversity({ student, clock, phone, term, travel, notify, launch }) {
  const { s } = student
  const panel = document.createElement('dialog')
  panel.id = 'university'
  panel.setAttribute('aria-label', '舟山校历与科研')
  document.body.append(panel)
  let page = 'career',
    note = '',
    memo = '',
    notice = '',
    queued,
    noticeTimer = 0,
    dayKey
  const record = cruiseRecorder()
  const cal = () => schoolCalendar(s, clock.s.key)
  function overview() {
    const p = s.program,
      q = s.survey,
      c = cal(),
      n = p.years.length
    const path = yearNames
      .map((y, i) => {
        const a = p.years[i]
        return `<div class="${a ? 'done' : n === i ? 'current' : ''}"><b>${a ? '✓' : i + 1}</b><span>${y}　${yearFocus[i]}</span><small>${a ? '学业 ' + a.values[0] + ' · 到课 ' + a.attend + ' 次' : i === n && p.active ? '第 ' + c.day + ' 天' : '　'}</small></div>`
      })
      .join('')
    const enroll = p.active
      ? go('semester', '打开课表与今日任务')
      : n === 4
        ? go('future', '前往毕业中心')
        : s.duration
          ? go('start' + s.duration, '接续本期 ' + s.duration + ' 天考核')
          : go('start7', c.year + ' · 七天') + btn('start15', c.year + ' · 十五天')
    return (
      '<div class="uniYears">' +
      path +
      '</div>' +
      section(
        p.graduated
          ? '毕业纪念册'
          : p.active
            ? c.year + ' · ' + c.seasonName + '季学期'
            : n < 4
              ? '新学年报到'
              : '四年修读完成',
        p.graduated
          ? '毕业日 ' +
              p.graduated +
              '　·　学业均分 ' +
              meanStudy(p) +
              '　·　' +
              (p.application === 'offer' ? '推免录取' : '就业启程')
          : p.active
            ? '先完成选课。学年至少到课一次，期末五题全部交卷后过夜升年级。漏考可重修。'
            : '每学年浓缩为 7 或 15 个校园日。校历从秋季开始，回寝过夜才推进日期。单独的短学期依然可玩。',
        enroll,
      ) +
      section(
        '本学年实践',
        badge(p.practice, '实习结业') + badge(q.paper, '完成航次报告') + badge(p.defense === 3, '通过答辩'),
        btn('practice', '实习中心') + btn('research', '导师课题') + btn('future', '推免与毕业'),
      ) +
      section(
        calendarEvents[c.kind][0],
        calendarEvents[c.kind][1],
        btn('events', '参加今日活动') + btn('semester', '大学生涯'),
      )
    )
  }
  function events() {
    const p = s.program,
      k = p.taskDay === s.day ? p.dayTask : cal().kind
    const [title, text] = calendarEvents[k],
      done = p.rewardDay === s.day
    return (
      section(
        title,
        text + (k === 'storm' && s.semester?.attendance.includes(s.days.length) ? ' 今天已到课。' : ''),
        done
          ? btn('career', '已领取 · 返回校历')
          : p.taskDay !== s.day
            ? go('accept', '报名参加')
            : p.lastFair === s.day
              ? go('claim', '领取活动补贴 ¥8')
              : go('goEvent', k === 'fair' && !s.semester?.club ? '先加入社团' : '前往活动'),
      ) +
      section(
        '校园纪念章',
        Object.entries(calendarEvents)
          .map(([id, a]) => badge(p.badges.includes(id), a[0]))
          .join(''),
        btn('career', '四年生涯'),
      )
    )
  }
  function practice() {
    const p = s.program,
      i = p.placement
    if (!p.years.length)
      return section('大二开放实习', '大一结业后，选择一个岗位并完成现场任务。', btn('career', '查看升学进度'))
    if (i < 0)
      return internships
        .map((a, j) => section(a.title, a.place + ' · ' + a.goal, go('post' + j, '选择该岗位')))
        .join('')
    const a = internships[i],
      check = internshipChecks[i]
    if (p.practice)
      return section(
        '实习鉴定 · 通过',
        a.title + '　' + a.place + '已给出结业评价，补贴 ¥35 已到账。',
        btn('future', '查看去向'),
      )
    if (p.shifts < 2) {
      if (page === 'practice' && queued === 'onsite' && i === 0) {
        const sets = [
          ['0、5、10、10、20 米，哪个位置需要回看？', ['第 4 点', '第 2 点', '第 5 点'], 0],
          [
            '水温原始值 22.80、22.71、2270.00 °C，第三个点怎么处理？',
            ['直接取均值', '标记异常，回查单位与原始文件', '直接删除整条测线'],
            1,
          ],
        ]
        const a = sets[p.shifts]
        return section('质控 · ' + (p.shifts + 1) + '/2', a[0], a[1].map((v, j) => btn('qc' + j, v)).join(''))
      }
      return section(a.title, a.goal + '　·　进度 ' + p.shifts + '/2', go('shift', '去' + a.place))
    }
    return section('实习汇报 · ' + a.title, check[0], check[1].map((v, j) => btn('check' + j, v)).join(''))
  }
  function future() {
    const p = s.program
    if (page === 'defense' && p.defense < 3 && p.years.length >= 3 && s.survey.paper) {
      const [label, text, choices] = defenseQuestions[p.defense]
      return section(label, text, choices.map((v, j) => btn('oral' + j, v)).join('')) + btn('paper', '查阅本人报告')
    }
    return (
      section(
        '实习与毕业设计',
        badge(p.practice, '实习通过') +
          badge(s.survey.paper, '航次成果归档') +
          badge(p.defense === 3, '毕业答辩 · ' + p.defense + '/3'),
        btn('practice', '实习') +
          btn('research', '科研') +
          (p.years.length >= 3 && s.survey.paper && p.defense < 3 ? go('defense', '进入答辩') : ''),
      ) +
      section(
        '毕业去向 · 游戏规则',
        '大三结业后申请。推免需学业均分 75、科研报告 75 分及完成实习。当前均分 ' +
          meanStudy(p) +
          '。<br>' +
          ({ job: '已选择就业', offer: '已通过推免', review: '材料未达标，满足条件后可重新申请' }[p.application] ||
            '尚未选择去向'),
        p.years.length >= 3 && !p.graduated ? btn('job', '就业') + btn('offer', '申请推免') : '',
      ) +
      section(
        '毕业典礼',
        p.years.length + '/4 学年结业。毕业前完成实习、科研、答辩和去向登记。',
        btn('career', '返回校历') +
          (readyToGraduate(s) ? go('celebrate', p.graduated ? '重温典礼' : '去参加典礼') : ''),
      )
    )
  }
  function oceanLog() {
    const q = s.survey
    return section(
      '海洋探索 · ' + q.missions.length + ' / 6',
      '已归档的海岸样本 ' +
        q.observations.length +
        ' 项。选一个专项前往调查站。' +
        (q.paper ? '报告已归档，后续探索保留在个人记录中。' : '完成专项后，每项可为航次报告增加 3 分。'),
      Object.entries(expeditions)
        .map(([id, m]) => btn('deep-' + id, (q.missions.includes(id) ? '✓ ' : '') + m.name))
        .join(''),
    )
  }
  function study() {
    const q = s.survey,
      p = projects[q.project]
    if (!p)
      return (
        section(
          '林老师 · 新航次',
          '选择一个课题，规划测线、核对仪器。完成实验后带着你自己的观测数据到东海实验室分析。',
        ) + projects.map((a, i) => section(a.title, a.brief, go('project' + i, '选择课题'))).join('')
      )
    const step = q.paper ? 4 : completeLog(q) ? 3 : q.departed ? 2 : 1
    const track =
      '<div class="uniSteps">' +
      titles
        .map((v, i) => '<span class="' + (step === i ? 'current' : i < step ? 'done' : '') + '">' + v + '</span>')
        .join('') +
      '</div>'
    if (q.paper)
      return (
        track +
        section(
          p.title + ' · ' + q.paper.score + ' 分',
          '第 ' + q.paper.day + ' 天　·　' + safe(q.paper.caption),
          btn('future', '毕业答辩') + btn('export', '导出报告与数据'),
        ) +
        observations(q)
      )
    if (page === 'analysis' && completeLog(q)) {
      const items = researchQuestions(q)
      const k = q.answers.length
      if (k === 3)
        return (
          section('撰写结论', p.title + ' · 用至少六个字说明观察结果或局限。') +
          '<textarea maxlength="180" aria-label="研究结论" placeholder="根据本次测线……">' +
          safe(memo) +
          '</textarea>' +
          go('submit', '归档报告') +
          observations(q)
        )
      return (
        track +
        section(
          '读图与分析 · ' + (k + 1) + '/3',
          items[k][0],
          items[k][1].map((v, i) => btn('response' + i, v)).join(''),
        ) +
        observations(q)
      )
    }
    if (!q.departed)
      return (
        track +
        section(p.title, p.brief, btn('reselect', '重选课题')) +
        section(
          '测线规划',
          q.route === -1 ? '请选择西线或全线。' : routes[q.route],
          routes.map((x, i) => btn('route' + i, x, q.route === i ? 'uniGo' : '')).join(''),
        ) +
        (q.route === -1 ? '' : chartMap(q)) +
        section(
          '设备核验',
          '带好救生圈，按课题准备 ' + p.kit.map((k) => gear[k]).join('、') + '。',
          gear
            .map((x, i) =>
              btn('kit' + i, (q.equipment.includes(i) ? '✓ ' : '') + x, q.equipment.includes(i) ? 'selected' : ''),
            )
            .join(''),
        ) +
        go('sail', '确认计划并登船')
      )
    return (
      track +
      section(
        p.title,
        p.brief + '<br>' + routes[q.route] + ' · 每站通过实验题才归档。下船后可以再出航，缺失的测站需重新完成。',
      ) +
      chartMap(q) +
      section(
        '航次进度',
        stations
          .slice(0, q.route === 1 ? 4 : 2)
          .map((x, i) => badge(q.readings[i], x.name))
          .join('') +
          (q.project === 2 ? badge(q.observations.length >= 2, '实地调查 ' + q.observations.length + '/2') : ''),
        (completeLog(q) ? go('lab', '到东海实验室分析') : go('sail', '登船采集')) + btn('coast', '海岸调查'),
      ) +
      observations(q)
    )
  }
  function render() {
    const c = cal()
    const body =
      page === 'career'
        ? overview()
        : page === 'events'
          ? events()
          : page === 'practice'
            ? practice()
            : page === 'future' || page === 'defense'
              ? future()
              : study() + (page === 'analysis' ? '' : oceanLog())
    panel.innerHTML = `<header><div><small>舟山　·　${c.year}　/　${c.seasonName}季　第 ${c.day} 天</small><h2>${names[page]}</h2></div>${btn('career', '校历')}${btn('close', '关闭')}</header><main>${note ? '<aside role="status">' + note + '</aside>' : ''}${body}</main>`
    if (!panel.open) panel.showModal()
    panel.scrollTop = 0
  }
  function open(to = 'career') {
    student.sync()
    page = to
    note = ''
    render()
  }
  function event(id, value) {
    student.sync()
    const q = s.survey
    if (id === 'sample' && q.departed && !q.paper && !q.observations.includes(value)) q.observations.push(value)
    if (id === 'explore' && !q.missions.includes(value)) q.missions.push(value)
    recordCampus(s, id, value)
    student.save()
  }
  function spot(room) {
    if (room?.e.kind !== 'dhData' || room.z > -5 || room.z < -14 || room.x < 2.3) return
    if (queued === 'lab' && completeLog(s.survey)) return { id: 'uniLab', name: '分析航次数据' }
    if (queued === 'qc') return { id: 'uniLab', name: '核对实习记录' }
  }
  function enter() {
    if (queued === 'qc') {
      queued = 'onsite'
      open('practice')
    } else {
      queued = null
      open('analysis')
    }
  }
  function take(action) {
    panel.close()
    if (action === 'semester') return term.open()
    if (action === 'lab' || action === 'qc') {
      queued = action
      travel('lab')
      notify('按 E · 使用右侧科研工作站')
      return
    }
    travel(action)
  }
  function action(op) {
    if (op === 'close') return panel.close()
    if (student.sync()) return open()
    note = ''
    const p = s.program,
      q = s.survey,
      n = Number(op.at(-1))
    if (op.startsWith('start')) {
      if (beginDegree(s, +op.slice(5))) student.save()
      return take('semester')
    }
    if (op.startsWith('deep-') && Object.hasOwn(expeditions, op.slice(5))) return take(op.slice(5))
    if (op === 'semester' || op === 'coast' || op === 'lab') return take(op)
    if (op === 'accept') {
      p.dayTask = cal().kind
      p.taskDay = s.day
      recordCampus(s, 'accept')
      if (p.dayTask === 'storm' && s.semester?.attendance.includes(s.days.length)) p.lastFair = s.day
    } else if (op === 'claim' && claimActivity(s)) student.reward('校园活动', 8)
    else if (op === 'goEvent') {
      if (p.dayTask === 'fair' && s.semester?.club) {
        travel('fair')
        recordCampus(s, 'fair')
        note = '在南门签到成功，欢迎加入' + s.semester.club
      } else
        return take(
          {
            fair: 'semester',
            storm: 'semester',
            calm: 'study',
            market: 'shelve',
            seniors: 'graduationPhoto',
            meet: 'race',
            field: 'coast',
          }[p.dayTask],
        )
    } else if (op.startsWith('post')) applyInternship(s, n)
    else if (op === 'shift') return take(['qc', 'coast', 'shelve'][p.placement])
    else if (op.startsWith('qc') && queued === 'onsite') {
      if (n === p.shifts) p.shifts++
      else note = '请复核相邻深度和单位。'
      if (p.shifts === 2) queued = null
    } else if (op.startsWith('check')) {
      if (passPlacement(s, n)) student.reward('专业实习补贴', 35)
      else note = '再看看岗位记录。'
    } else if (op === 'job' || op === 'offer') petition(s, op)
    else if (op.startsWith('oral')) {
      if (!defend(s, n)) note = '请回看实测记录，再回答。'
      else if (p.defense === 3) {
        page = 'future'
        note = '答辩通过，毕业设计已归档。'
      }
    } else if (op === 'celebrate' && readyToGraduate(s)) {
      panel.close()
      return launch()
    } else if (op.startsWith('project') && !q.departed) q.project = n
    else if (op === 'reselect' && !q.departed) q.project = -1
    else if (op.startsWith('route') && !q.departed) q.route = n
    else if (op.startsWith('kit') && !q.departed) {
      q.equipment = q.equipment.includes(n) ? q.equipment.filter((k) => k !== n) : q.equipment.concat(n)
    } else if (op === 'sail') {
      if (!routeOK(q)) note = '请核对测线是否覆盖所需站点、设备是否齐备。'
      else {
        q.departed = true
        student.save()
        return take('sail')
      }
    } else if (op.startsWith('response')) {
      const tests = researchQuestions(q)
      if (tests[q.answers.length]?.[2] !== n) note = '对照下方航次实测数据，核对量纲后重试。'
      else q.answers.push(n)
    } else if (op === 'submit') {
      memo = panel.querySelector('textarea')?.value || ''
      if (submitPaper(s, memo)) {
        page = 'paper'
        student.reward('科研报告', 55)
        note = '林老师已签收。科研补助 ¥55 已到账。'
      } else note = '请写下至少六个字的结论。'
    } else if (op === 'export' && q.paper) {
      const a = document.createElement('a'),
        url = URL.createObjectURL(
          new Blob([JSON.stringify({ title: projects[q.project].title, ...q }, null, 2)], { type: 'application/json' }),
        )
      a.href = url
      a.download = '紫金港号-模拟调查记录.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      return
    } else if (Object.hasOwn(names, op)) page = op
    student.save()
    const pos = panel.scrollTop
    render()
    if (op.startsWith('kit')) panel.scrollTop = pos
  }
  panel.onclick = (e) => {
    const op = e.target.closest('button')?.dataset.uni
    if (op) action(op)
  }
  phone.register('career', '四年生涯', 'graduate', () => open())
  phone.register('research', '海洋科研', 'rover', () => open('research'))
  phone.register('events', '今日校园', 'tasks', () => open('events'))
  return {
    open,
    enter,
    spot,
    event,
    get calendar() {
      return cal()
    },
    get season() {
      return cal().season
    },
    get closed() {
      return cal().kind === 'storm'
    },
    atSea(run) {
      const result = record(s, run, clock.s.hour)
      if (result) {
        student.save()
        notify('科研日志 · ' + stations.find((a) => a.id === result.id).name + ' 已写入')
      }
    },
    confer() {
      if (confer(s)) {
        student.reward('毕业奖学金', 100)
        student.save()
      }
    },
    tick(dt) {
      const c = cal()
      if (c.kind === 'storm' && s.program.stormDay !== s.day) {
        s.program.stormDay = s.day
        student.save()
      }
      if (dayKey !== s.day + '-' + c.kind) {
        dayKey = s.day + '-' + c.kind
        notice = c.year + ' · ' + c.seasonName + '季　' + calendarEvents[c.kind][0] + '　/　手机「今日校园」'
        noticeTimer = 4.3
      }
      if (noticeTimer > 0 && (noticeTimer -= dt) <= 0) notify(notice)
    },
  }
}
