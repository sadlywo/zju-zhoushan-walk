import {
  readTerm,
  schedule,
  currentCourses,
  question,
  answer,
  termEvent,
  clubs,
  clubGoals,
  midDay,
  transcript,
  topics,
  outcome,
} from './semester.js'
import { findRoom, roommate } from './dormPlan.js'
import { waterProfile } from './expedition.js'
import { yuan } from './studentLife.js'
import './studentYear.css'
const button = (op, title, style = '') => `<button data-year="${op}" class="${style}">${title}</button>`
const panel = (heading, copy, actions = '') =>
  `<section><h3>${heading}</h3><p>${copy}</p><div class="yrRow">${actions}</div></section>`
const examName = { lesson: '课堂提问', work: '课后作业', mid: '期中测验', final: '期末考试' }
const marks = (r) =>
  `<div class="yrMarks">${r.values.map((v, i) => `<div>${topics[i]}<b>${v}</b><i style="--level:${v}%"></i></div>`).join('')}</div>`
function transcriptView(r) {
  const [title, story] = outcome(r.ending)
  return panel(
    title + ' · ' + r.total + ' 分',
    story +
      '<br>第 ' +
      r.day +
      ' 天结业 · ' +
      r.duration +
      ' 日学期 · 到课 ' +
      r.attend +
      ' 次 · 交作业 ' +
      r.homework +
      ' 次<br>期中 ' +
      r.mid +
      '/3　期末 ' +
      r.final +
      '/5' +
      marks(r),
  )
}
function chart(t) {
  const a = t.depths.slice().sort((a, b) => a - b)
  const plot = (label, k, min, max, color) => {
    const pairs = a.map((i) => [68 + (190 * (waterProfile(i * 5)[k] - min)) / (max - min), 40 + i * 36])
    return `<svg viewBox="0 0 310 210" role="img" aria-label="${label}随深度变化">
      <text x="61" y="21">${min}</text><text x="120" y="21">${label}</text><text x="251" y="21">${max}</text>
      ${[0, 1, 2, 3, 4].map((i) => `<path d="M68 ${40 + 36 * i}H258" stroke="#d2e2e2"/><text x="13" y="${45 + 36 * i}">${i * 5} m</text>`).join('')}
      <polyline points="${pairs.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2.5"/>
      ${pairs.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" fill="${color}"/><text x="${x + 6}" y="${y - 6}">${waterProfile(a[i] * 5)[k].toFixed(2)}</text>`).join('')}</svg>`
  }
  return (
    '<div class="yrCharts">' +
    plot('温度 °C', 'temperature', 18, 25, '#d36b42') +
    plot('实用盐度', 'salinity', 28, 32, '#007874') +
    '</div>'
  )
}
export function createStudentYear({ student, life, clock, changeWorld, travel, friendship, notify, degree }) {
  const { s } = student
  const dlg = document.createElement('dialog')
  dlg.id = 'studentYear'
  dlg.setAttribute('aria-label', '大学生涯')
  document.body.append(dlg)
  let page = 'home',
    tip = '',
    queued,
    token,
    lastStation,
    after
  function event(id, value) {
    if (!s.semester) return
    student.sync()
    if (termEvent(s, id, value)) student.save()
  }
  function today() {
    const t = s.semester
    if (!t) {
      return (
        (degree
          ? panel(
              '四年生涯',
              '经历四季、实习、科研与毕业典礼。也可单独体验下方的短学期。',
              button('career', s.program.started ? '继续四年生涯' : '进入四年生涯', 'primary'),
            )
          : '') +
        (s.diplomas.length ? transcriptView(s.diplomas[0]) : '') +
        panel(
          '新生报到',
          s.duration
            ? '校园卡考核进行中。接着第 ' +
                (s.days.length + 1) +
                ' 天开始，已过的课时记为缺席，学习和运动记录沿用校园卡。'
            : '选两门海洋课程，住进寝室，找一群志同道合的同学。每次回寝睡觉推进一天，夜景与天气变化不会催你交卷。',
          s.duration
            ? button('join' + s.duration, '继续现有 ' + s.duration + ' 日考核', 'primary')
            : button('join7', '报到 · 七天', 'primary') + button('join15', '报到 · 十五天'),
        ) +
        panel(
          '自由漫游',
          '未报名也能逛校园、做委托和出海。成绩单只记录报名的学期，已有的余额、寝室和收藏都会保留。',
          button('close', '继续漫游'),
        ) +
        s.diplomas.slice(1).map(transcriptView).join('')
      )
    }
    const home = findRoom(life.home)
    if (!home)
      return panel(
        '01　领取寝室钥匙',
        '先去宿管台挑选寝室与床位。办理入住后，从手机再次打开「大学生涯」。',
        button('desk', '到宿管台', 'primary'),
      )
    if (!t.met) {
      const friend = roommate(
        home,
        home.room.beds.find((b) => b.number !== home.bed.number),
        clock.s.hour,
      )
      if (page !== 'meet')
        return panel(
          '02　认识室友',
          '寝室 ' +
            home.room.number +
            ' · ' +
            home.bed.number +
            ' 号床。你的室友是' +
            friend.name +
            '，去寝室打个招呼。',
          button('meet', '回寝室', 'primary'),
        )
      return panel(
        '室友 · ' + friend.name,
        '“嗨，我住你隔壁床。刚好在整理这学期的安排，要不要一起行动？”',
        button('mate1', '约好一起上早课') + button('mate2', '约好黄昏去跑步'),
      )
    }
    if (!t.card)
      return panel(
        '03　激活校园卡',
        (t.met === 1 ? '与室友同班上第一节课，课后精神 +4。' : '和室友约好一起锻炼，每天累计运动满 30 秒精神 +4。') +
          '<br>寝室 ' +
          home.room.number +
          ' · ' +
          home.bed.number +
          ' 号床 · 可用余额 ' +
          yuan(s.cash) +
          '。使用原有校园卡，不重复发放初始资金。',
        button('issue', '绑定本学期', 'primary'),
      )
    if (t.courses.length < 2)
      return panel(
        '04　选两门课，隔日轮换',
        '第一门在上午 09:00，第二门在下午 14:00。到教室可以直接快进到上课时间。',
        currentCourses(s)
          .map((c, i) =>
            t.courses.includes(i) ? '<strong>已选 · ' + c.name + '</strong>' : button('course' + i, c.name),
          )
          .join(''),
      )
    const { i, hour, name } = schedule(s),
      n = t.duration,
      lesson = !t.attendance.includes(i),
      work = !t.homework.includes(i)
    const exams = ['mid', 'final']
      .map((kind, j) => {
        const d = j ? n : midDay(n),
          m = j ? 5 : 3
        return i < d - 1
          ? button('plan', examName[kind] + ' · 第 ' + d + ' 天')
          : t[kind].length < m
            ? button(kind, examName[kind] + ' · ' + t[kind].length + '/' + m, 'primary')
            : '<strong>' + examName[kind] + ' · ' + t[kind].reduce((a, b) => a + b, 0) + '/' + m + '</strong>'
      })
      .join('')
    return (
      panel(
        String(hour).padStart(2, '0') + ':00　' + name,
        (degree?.().closed ? '停课 · 寝室线上课堂　' : '教学楼 · 海洋物理教室　') +
          (lesson ? '待上课' : work ? '已到课，去图书馆完成作业。' : '作业已提交，今天的课程结束。'),
        lesson
          ? button('lesson', degree?.().closed ? '进入线上课堂' : '前往上课', 'primary')
          : work
            ? button('work', '四楼写作业', 'primary')
            : button('plan', '查看明日课表'),
      ) +
      panel(
        '考核与休息',
        '试卷每题一次，期中允许补考至期末。最后一晚睡前记得交卷。',
        exams + button('sleep', '回寝室休息'),
      ) +
      panel(
        '社团与科研',
        t.club
          ? t.club + ' · ' + (t.visits.includes(i) ? '今天已打卡' : clubGoals[clubs.indexOf(t.club)])
          : '选一个社团，参加活动能提升人际分。',
        (degree ? button('career', '四年生涯') + button('research', '导师课题') : '') +
          button('club', t.club || '加入社团') +
          button('lab', '东海实验室') +
          button('ship', '紫金港号') +
          button('coast', '赶海调查'),
      ) +
      panel('本学期表现', marks(transcript(s)), button('record', '成绩档案') + button('withdraw', '转回自由漫游'))
    )
  }
  function content() {
    const t = s.semester
    if (!t) return today()
    if (page === 'plan')
      return panel(
        '课程表 · 教学楼',
        Array.from({ length: t.duration }, (_, i) => {
          const x = schedule(s, i)
          return `<span class="yrLine ${i === s.days.length ? 'isToday' : ''}">第 ${i + 1} 天　${x.hour}:00　${x.name}　${x.exam ? examName[x.exam] + '　' : ''}${t.attendance.includes(i) ? '已到课' : i < s.days.length ? '缺席' : ''} ${t.homework.includes(i) ? '已交' : ''}</span>`
        }).join(''),
        button('home', '返回今天'),
      )
    if (page === 'record')
      return (
        panel(
          '本学期 · 六项平均 ' + transcript(s).total,
          marks(transcript(s)) +
            '学业由到课、作业、学习时长和考试组成。资产按校园卡余额计，体能按每日有效运动计，精神取睡前平均。人际取好友关系、室友与社团活动，科研看实验、调查和航次。<br>累计完赛 ' +
            t.races +
            ' 场 · 上鱼 ' +
            t.catches +
            ' 尾 · 调查 ' +
            t.samples.length +
            ' 种 · 完成船上实验 ' +
            t.stations.length +
            '/4',
          button('home', '返回今天'),
        ) + s.diplomas.map(transcriptView).join('')
      )
    if (page === 'club')
      return clubs
        .map((v, i) =>
          t.club && t.club !== v
            ? ''
            : panel(
                v,
                clubGoals[i] + '，每天计一次。已打卡 ' + t.visits.length + ' 天。',
                t.club ? button('clubgo' + i, '去参加活动') : button('clubpick' + i, '本学期加入'),
              ),
        )
        .join('')
    if (page === 'lab')
      return (
        panel(
          'CTD　模拟水柱剖面',
          '依次点击五个深度采样，再比较相邻点。深度从上到下增加。' + chart(t),
          [0, 1, 2, 3, 4].map((i) => button('depth' + i, (t.depths.includes(i) ? '✓ ' : '') + i * 5 + ' m')).join(''),
        ) +
        (t.depths.length !== 5
          ? ''
          : t.analysis
            ? panel(
                '报告已归档',
                '随深度增加，温度下降，盐度上升。10 至 15 米温度降幅最大。',
                button('ship', '登船做实测任务'),
              )
            : panel(
                '哪一层降温最多？',
                '比较相邻五米的温差。',
                [0, 1, 2, 3].map((i) => button('layer' + i, i * 5 + '–' + (i + 1) * 5 + ' m')).join(''),
              ))
      )
    if (page === 'withdraw')
      return panel(
        '退出本学期？',
        '本期课程记录将清除。已有成绩单、社团外的个人进度和正在进行的校园卡考核会保留。',
        button('home', '继续学期') + button('leave', '确认退出'),
      )
    if (page === 'answer')
      return panel('答题反馈', tip, button(after, after === 'home' ? '返回今天' : '下一题', 'primary'))
    if (Object.hasOwn(examName, page)) {
      const q = question(s, page)
      if (!q) return today()
      token = q.token
      return (
        panel(
          q.subject.name + '　/　' + examName[page],
          page === 'lesson' ? q.subject.intro : '提交后本题记分，不能修改。',
        ) + panel(q.label, '', q.choices.map((x, i) => button('answer' + i, x)).join(''))
      )
    }
    return today()
  }
  function draw() {
    const t = s.semester
    dlg.innerHTML = `<header><div><small>舟山校区　/　${t ? '第 ' + (s.days.length + 1) + ' 天，共 ' + t.duration + ' 天' : '个人档案'}</small><h2>大学生涯</h2></div>${t?.courses.length === 2 ? button('home', '今天') + button('plan', '课表') : ''}${button('close', '关闭')}</header><article>${page !== 'answer' && tip ? '<aside>' + tip + '</aside>' : ''}${content()}</article>`
    if (!dlg.open) dlg.showModal()
    dlg.scrollTop = 0
  }
  function open(to = 'home') {
    student.sync()
    event('friends', friendship())
    page = to
    tip = ''
    draw()
  }
  function visit(id) {
    dlg.close()
    if (['lab', 'lesson', 'work', 'mid', 'final'].includes(id)) {
      queued = id
      travel(id)
      notify('按 E · ' + (examName[id] || '采集水柱剖面'))
    } else travel(id)
  }
  function spot(room) {
    if (!room || !s.semester || s.semester.courses.length !== 2) return
    const { x, z, e } = room
    const classroom = e.kind === 'teaching' && x < -2.3 && z < -5
    let id = queued
    if (e.kind === 'dhData' && x < -2.4 && z < -5 && z > -14) id = 'lab'
    else if (classroom) id = queued === 'mid' || queued === 'final' ? queued : 'lesson'
    else if (e.kind !== 'library' || id !== 'work' || e.libraryLevel !== 4) return
    if (id === 'lesson' && degree?.().closed) return
    if (id !== 'lab' && !question(s, id)) return
    return { id: 'semester', action: id, name: examName[id] || '采集水柱剖面' }
  }
  function enter(id) {
    queued = null
    if (id === 'lesson') changeWorld({ hour: schedule(s).hour })
    open(id)
  }
  dlg.addEventListener('click', (e) => {
    const op = e.target.closest('button')?.dataset.year
    if (!op) return
    if (op === 'close') return dlg.close()
    if (op === 'career' || op === 'research') {
      dlg.close()
      return degree().open(op)
    }
    if (op === 'lesson' && degree?.().closed && life.home) {
      travel('meet')
      return enter('lesson')
    }
    if (student.sync()) return open()
    const t = s.semester,
      n = Number(op.slice(-1))
    tip = ''
    if (op.startsWith('join') && !t) {
      if (!s.duration && !student.enroll(+op.slice(4))) return open()
      s.semester = readTerm({ duration: s.duration, spirit: Math.round(s.spirit * s.days.length) }, s.duration)
    } else if (!t) return open()
    else if (op === 'leave') {
      s.semester = null
      s.program.active = false
      page = 'home'
      queued = null
    } else if (page === 'answer' && after === op) page = after
    else if (op === 'meet') {
      travel('meet')
      page = 'meet'
    } else if (op.startsWith('mate')) {
      t.met = n
      page = 'home'
    } else if (op === 'issue') t.card = true
    else if (op.startsWith('course') && currentCourses(s)[n] && !t.courses.includes(n) && t.courses.length < 2)
      t.courses.push(n)
    else if (op.startsWith('clubpick') && !t.club) {
      t.club = clubs[n]
      termEvent(s, 'club')
    } else if (op.startsWith('clubgo')) return visit(['sport', 'cat', 'ship', 'race', 'fish'][n])
    else if (op.startsWith('answer')) {
      const q = question(s, page)
      const good = answer(s, page, token, n)
      if (good === undefined) return open()
      if (page === 'lesson') degree?.().event('lesson')
      if (page === 'lesson' && t.met === 1 && t.attendance.length === 1) student.adjust(0, 4, 0)
      if (page === 'lesson' || page === 'work') student.study(page === 'lesson' ? 12 : 8, false)
      else student.adjust(-1, good ? 2 : 0, 1)
      tip = (good ? '答对了。' : '正确答案是「' + q.choices[q.key] + '」。') + ' ' + q.subject.intro
      after = question(s, page) ? page : 'home'
      page = 'answer'
    } else if (op.startsWith('depth')) {
      if (!t.depths.includes(n)) t.depths.push(n)
    } else if (op.startsWith('layer')) {
      if (n === 2) t.analysis = true
      else tip = '再比较一下，留意相邻温度的差值。'
    } else if (['desk', 'sleep', 'lab', 'ship', 'coast', 'work', 'lesson', 'mid', 'final'].includes(op))
      return visit(op)
    else page = op
    student.save()
    draw()
  })
  return {
    open,
    spot,
    enter,
    event,
    dawn() {
      queued = null
      if (s.diplomas[0]?.day === s.day - 1) notify('学期结束 · 手机「大学生涯」查看结局')
      else if (s.semester) notify('新的一天 · 手机「大学生涯」查看课表')
    },
    atSea(run) {
      if (run.report && run.index !== lastStation) event('station', run.index - 1)
      lastStation = run.report ? run.index : null
    },
  }
}
