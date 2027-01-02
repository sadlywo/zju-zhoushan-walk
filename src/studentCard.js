import {
  studentKey,
  achievements,
  studentLife,
  studyGoal,
  motionGoal,
  todayScore,
  average,
  snacks,
  yuan,
} from './studentLife.js'
import './student.css'

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const percent = (n) => Math.floor(n) + '%'
const titles = ['学习', '运动', '饱腹', '精神', '休息', '勤工']
const tabs = ['今日', '餐袋与账单', '成就', '考核']
const taskBooks = [
  ['P 731', '海洋环流', '物理海洋学'],
  ['Q 178', '潮间带生物', '海洋生态学'],
  ['U 66', '船舶设计', '船舶工程'],
  ['P 733', '海水化学', '海洋化学'],
  ['Q 959', '东海鱼类志', '鱼类学'],
  ['U 675', '航海图解', '航海技术'],
]
const btn = (action, title, cls = '') => '<button class="' + cls + '" data-card="' + action + '">' + title + '</button>'
const panel = (label, body) => '<section><h3>' + label + '</h3>' + body + '</section>'
const note = (text) => '<p>' + text + '</p>'
const bar = (value, tone) => '<i style="--percent:' + percent(Math.min(100, value)) + ';--tone:' + tone + '"></i>'
const nextPay = (s) => (s.rounds ? 6 : 20)
const score = (s) => todayScore(s).reduce((a, b) => a + b, 0)
const progress = (s) =>
  s.duration ? '考核第 ' + (s.days.length + 1) + ' / ' + s.duration + ' 天' : '校园第 ' + s.day + ' 天'
function details(s) {
  return (
    '<div class="scPoints">' +
    todayScore(s)
      .map((p, i) => '<div>' + titles[i] + '<b>' + p + '</b></div>')
      .join('') +
    '</div>'
  )
}
function reportTable(days) {
  return (
    '<div class="scList"><div><span>天数</span><span>学习</span><span>运动</span><span>收入</span><span>得分</span></div>' +
    days
      .map(
        (d, i) =>
          '<div><span>' +
          (i + 1) +
          '</span><span>' +
          d.study +
          ' 秒</span><span>' +
          d.motion +
          ' 秒</span><span>' +
          yuan(d.income) +
          '</span><b>' +
          d.score +
          '</b></div>',
      )
      .join('') +
    '</div>'
  )
}
export function createStudentCard({ hud, notify, travel, sunrise, home, friendship }) {
  const toggle = document.createElement('button')
  toggle.id = 'studentToggle'
  toggle.title = '校园卡 · 饱腹、精神、疲劳与成就（Z）'
  toggle.className = 'glass'
  hud.append(toggle)
  const dlg = document.createElement('dialog')
  dlg.id = 'studentCard'
  dlg.className = 'panel'
  dlg.setAttribute('aria-label', '校园卡')
  document.body.append(dlg)
  const toast = document.createElement('div')
  toast.id = 'badgeNotice'
  toast.role = 'status'
  toast.hidden = true
  document.body.append(toast)
  const queue = []
  let timer, storage
  function announce() {
    if (timer || !queue.length || document.querySelector('dialog[open]') || document.hidden) return
    toast.textContent = '✦  成就解锁　' + queue.shift()
    toast.hidden = false
    timer = setTimeout(() => {
      timer = 0
      toast.hidden = true
      announce()
    }, 2800)
  }
  try {
    storage = window.localStorage
  } catch {}
  const model = studentLife(storage, (name) => queue.push(name), notify)
  const { s } = model
  let page = 0,
    last = '',
    books = [],
    sorted = 0,
    tip = ''
  const color = ['#f6ba62', '#51c7ae', '#f18276']
  const stats = () => [
    ['饱腹度', s.food],
    ['精神值', s.spirit],
    ['疲劳度', s.fatigue],
  ]
  function refresh() {
    if (queue.length) announce()
    const small = stats()
    const state = [
      ...small.map((x) => Math.floor(x[1])),
      s.cash,
      s.day,
      s.duration,
      Math.floor(s.study),
      s.bag.length,
    ].join('|')
    if (last === state) return
    last = state
    toggle.innerHTML =
      '<span><b>校园卡</b> ' +
      yuan(s.cash) +
      ' <kbd>Z</kbd></span><span>' +
      small.map(([name, n], i) => bar(n, color[i])).join('') +
      '</span><small>' +
      (s.duration ? '第' + (s.days.length + 1) + '/' + s.duration + '天 ' : '') +
      '学习 ' +
      Math.floor(s.study) +
      '/' +
      studyGoal +
      ' 秒</small>'
    toggle.setAttribute(
      'aria-label',
      toggle.title + ' ' + small.map(([k, v]) => k + Math.floor(v)).join(' ') + ' ' + yuan(s.cash),
    )
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) model.flush()
  })
  window.addEventListener('pagehide', model.flush)
  window.addEventListener('storage', (event) => {
    if (event.key !== studentKey) return
    const day = s.day,
      term = s.duration
    if (!model.sync()) return
    if (dlg.open) {
      if (day !== s.day || term !== s.duration) open()
      else draw()
    }
    refresh()
  })
  const go = (id, title, sub) => btn('go-' + id, '<span>' + title + '<small>' + sub + '</small></span>↗', 'scLink')
  function daily() {
    const meters = [...stats(), ['今日学习', s.study], ['有效运动', s.motion]]
    return (
      '<div class="scVitals">' +
      meters
        .map(([name, n], i) => {
          const target = [100, 100, 100, studyGoal, motionGoal][i]
          return (
            '<div>' +
            name +
            '<b>' +
            Math.floor(n) +
            (i > 2 ? '<small> / ' + target + ' 秒</small>' : '') +
            '</b>' +
            bar((n / target) * 100, color[i] || '#258290') +
            '</div>'
          )
        })
        .join('') +
      '</div>' +
      (s.food <= 20 || s.fatigue >= 80 ? note('体力偏低，奔跑会减速。先补充食物或回寝休息。') : '') +
      (s.bag.length ? btn('tab1', '餐袋有 ' + s.bag.length + ' 份可享用的食品　→', 'scWide') : '') +
      '<div class="scLinks">' +
      go('wardrobe','校园衣橱','换装与购买')+
      go('books', '图书馆归架', '本轮 +¥' + nextPay(s)) +
      go('quiet', '单人静室', '东海实验室') +
      go('sport', '力量训练', '体育馆一楼') +
      go('seafood', '知味馆', '点菜用餐') +
      go('shop', '教超食品', '¥3 起') +
      go('coffee', '库迪小站', '¥9.9 起') +
      go('study4', '图书馆自习', '四楼 · 五席') +
      go('makers', '海创空间', '知味馆连廊') +
      go('maxwell', '麦斯威', '拿铁 · 甜品') +
      '</div>' +
      '<div class="scRow">' +
      btn('go-jobs', '舟山委托 · 赚取报酬') +
      btn('go-bed', home() ? '回寝休息 →' : '办理入住 →', 'scMain') +
      '</div>' +
      (s.duration ? note('今日预计 ' + score(s) + ' 分。回寝过夜时结算，明天的学习和运动重新计时。') : choice())
    )
  }
  function choice() {
    return (
      '<section class="scChoice"><div><b>参加校园生活考核</b><p>今天算第 1 天，回寝过夜才换日。</p></div><div>' +
      btn('join7', '7 天') +
      btn('join15', '15 天') +
      '</div></section>'
    )
  }
  function wallet() {
    return (
      panel(
        '随身餐袋 · ' + s.bag.length + ' / 8',
        s.bag
          .map(
            (p, i) =>
              '<div class="scLine"><span>' +
              escape(p.title) +
              '<small>' +
              (p.type === 'coffee'
                ? '精神 +16 · 疲劳 −9'
                : p.type === 'meal'
                  ? '还剩 ' + p.left + ' 口'
                  : '饱腹 +' + p.food) +
              '</small></span>' +
              btn('eat' + i, p.type === 'coffee' ? '喝咖啡' : '吃一口', 'scMain') +
              '</div>',
          )
          .join('') || note('堂食或咖啡中途离开，剩余部分会自动打包。'),
      ) +
      panel(
        '最近收支 · 累计赚取 ' + yuan(s.earned),
        s.history
          .map(
            (r) =>
              '<div class="scLine"><small>第 ' +
              r.day +
              ' 天</small><span>' +
              escape(r.title) +
              '</span><b>' +
              (r.delta > 0 ? '+' : '−') +
              yuan(Math.abs(r.delta)) +
              '</b></div>',
          )
          .join('') || note('初始生活费 ¥50。去图书馆帮忙，或按 N 接取委托赚取报酬。'),
      )
    )
  }
  function medals() {
    return (
      '<div class="scAwards">' +
      Object.entries(achievements)
        .map(
          ([key, [title, text]]) =>
            '<article class="' +
            (s.badged[key] ? 'won' : '') +
            '"><b>' +
            (s.badged[key] ? '✦' : '◇') +
            '</b><div><strong>' +
            title +
            '</strong><small>' +
            text +
            '</small></div></article>',
        )
        .join('') +
      '</div>'
    )
  }
  function marks() {
    const history = s.records
      .map(
        ({ days, score, day }, i) =>
          '<details><summary>' +
          days.length +
          ' 天考核　' +
          score +
          ' 分　·　第 ' +
          day +
          ' 天完成</summary>' +
          reportTable(days) +
          '</details>',
      )
      .join('')
    return (
      panel(
        '今天预计 ' + score(s) + ' / 100',
        details(s) +
          btn('go-semester',s.semester?'继续大学生涯':'大学生涯 · 选课与学期成绩','scMain')+
          note(
            '每天学习 30 秒得 40 分，有效运动 45 秒得 15 分，收入 20 元得 10 分。睡前饱腹 ≥65 得 15 分，精神 ≥80 得 10 分，疲劳 ≤55 得 10 分。未达标按比例折算，取整数。',
          ) +
          note(
            '运动能振作精神，也会消耗饱腹度并增加疲劳。过饿或过劳时继续运动会降低精神。每天回寝过夜恢复精神、清空疲劳，饱腹减少 12。总评取每天得分的平均值。',
          ),
      ) +
      (s.duration
        ? panel(
            '已结算 ' +
              s.days.length +
              ' / ' +
              s.duration +
              ' 天' +
              (s.days.length ? '　·　均分 ' + average(s.days) : ''),
            s.days.length ? reportTable(s.days) : note('今晚回寝过夜后会有第一份记录。'),
          )
        : choice()) +
      (history ? panel('往期成绩', history) : '')
    )
  }
  function shelving() {
    if (sorted === 3)
      return panel('归架完成', note(tip) + btn('again', '再整理一轮 · +¥6') + btn('close', '收工', 'scMain'))
    const [code, title, topic] = books[sorted]
    return panel(
      '图书馆　/　归架 ' + (sorted + 1) + ' · 3',
      note('按书脊上的索书号首字母，选择对应书架。今日首轮 ¥20，此后每轮 ¥6。') +
        '<div class="scBook"><small>' +
        topic +
        '</small><h2>' +
        title +
        '</h2><b>' +
        code +
        '</b></div><div class="scRacks">' +
        ['P 海洋科学', 'Q 生物科学', 'U 水路运输'].map((n) => btn('rack' + n[0], n)).join('') +
        '</div>' +
        note(tip || '请将这本书归入正确的书架。'),
    )
  }
  function shop() {
    return panel(
      '教育超市　/　即食食品',
      note('购买后可直接享用，也可以留在餐袋里。') +
        snacks
          .map(
            ([name, price, food], i) =>
              '<div class="scLine"><span>' +
              name +
              '<small>饱腹度 +' +
              food +
              '</small></span>' +
              btn('buy' + i, '购买 ¥' + price, 'scMain') +
              '</div>',
          )
          .join('') +
        note(tip),
    )
  }
  function draw() {
    const term=s.semester
    const lessonWarning=term?.courses.length===2 && (
      s.days.length===s.duration-1&&term.final.length<5?'今天是最后一天，期末试卷尚未答完。':
      s.days.length>=Math.floor(s.duration/2)&&term.mid.length<3?'期中试卷尚未答完。':
      !term.attendance.includes(s.days.length)?'今天还没上课。':!term.homework.includes(s.days.length)?'今天的作业还没交。':'')
    const content =
      page === 0
        ? daily()
        : page === 1
          ? wallet()
          : page === 2
            ? medals()
            : page === 3
              ? marks()
              : page === 'books'
                ? shelving()
                : page === 'shop'
                  ? shop()
                  : page === 'report'
                    ? panel(
                        s.records[0].days.length + ' 天考核完成　·　总评 ' + s.records[0].score + ' 分',
                        (s.diplomas[0]?.day===s.day-1?btn('go-semester','查看学期结局','scMain'):'') +
                        reportTable(s.records[0].days) + btn('tab3', '查看历次成绩', 'scMain'),
                      )
                    : panel(
                        '回床休息　/　今日 ' + score(s) + ' 分',
                        details(s) +
                          note(
                            '已学习 ' +
                              Math.floor(s.study) +
                              ' 秒，运动 ' +
                              Math.floor(s.motion) +
                              ' 秒。' +
                              (s.study < studyGoal
                                ? '还差 ' + Math.ceil(studyGoal - s.study) + ' 秒达到今日学习目标。'
                                : '学习目标已达成。'),
                          ) +
                          note(
                            '过夜会结束今天。疲劳归零，精神 +14，饱腹 −12。' +
                              (s.duration ? '今天的分数将计入考核。' : ''),
                          ) +
                          '<div class="scRow">' +
                          (lessonWarning?note(lessonWarning)+btn('go-semester','先去大学生涯'):'')+
                          btn('close', '稍后再睡') +
                          btn(
                            'sleep',
                            s.duration && s.days.length + 1 === s.duration ? '过夜并查看总评' : '睡到明天',
                            'scMain',
                          ) +
                          '</div>',
                      )
    dlg.innerHTML =
      '<div class="scHead"><div><small>浙江大学　·　舟山校区</small><h2>校园卡　<span>' +
      progress(s) +
      '</span></h2></div><b>' +
      yuan(s.cash) +
      '</b>' +
      btn('close', '×', 'scClose') +
      '</div>' +
      (typeof page === 'number'
        ? '<div class="scNav">' +
          tabs
            .map((name, i) =>
              btn(
                'tab' + i,
                name + (i === 2 ? ' ' + Object.keys(s.badged).length + '/' + Object.keys(achievements).length : ''),
                page === i ? 'current' : '',
              ),
            )
            .join('') +
          '</div>'
        : '') +
      '<div class="scSheet">' +
      content +
      '</div><footer>' +
      (model.canSave ? '个人存档 · 仅保存于此浏览器' : '当前浏览器无法保存，退出后本次进度会丢失') +
      '</footer>'
    refresh()
  }
  function open(next = 0) {
    page = next
    tip = ''
    if (next === 'books') {
      sorted = 0
      const left = taskBooks.slice()
      books = Array.from({ length: 3 }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0])
    }
    draw()
    if (!dlg.open) dlg.showModal()
    dlg.scrollTop = 0
  }
  toggle.onclick = () => open()
  dlg.onclick = (e) => {
    const op = e.target.closest('button')?.dataset.card
    if (!op) return
    if (op === 'close') return dlg.close()
    if (op.startsWith('tab')) return open(+op.slice(-1))
    if (op.startsWith('go-')) {
      dlg.close()
      return travel(op.slice(3))
    }
    if (op.startsWith('join')) {
      model.enroll(+op.slice(4))
      return open(3)
    }
    if (op === 'sleep' && page === 'sleep') {
      const result = model.sleep(friendship?.())
      if (!result) return open()
      const { report, entry } = result
      sunrise()
      refresh()
      if (report) return open('report')
      dlg.close()
      notify('早上好 · 昨日 ' + entry.score + ' 分，今天重新出发')
      return
    }
    if (op === 'again') return open('books')
    if (op.startsWith('rack') && sorted < 3) {
      if (op.slice(-1) !== books[sorted][0][0]) tip = '这排书架不匹配，再看看索书号。'
      else if (++sorted === 3) tip = '三本书已归位，收到报酬 ¥' + model.shelve() + '。'
      else tip = '归架正确，继续下一本。'
    }
    if (op.startsWith('eat')) model.eat(s.bag[+op.slice(-1)])
    if (op.startsWith('buy')) {
      const [n, cost, food] = snacks[+op.slice(-1)]
      if (model.purchase('snack', n, cost, food)) return open(1)
      tip = s.bag.length >= 8 ? '餐袋已满，先吃点东西吧。' : '余额不足，去图书馆帮忙赚点餐费吧。'
    }
    draw()
  }
  dlg.addEventListener('keydown', (e) => {
    if (e.code === 'KeyZ') {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) dlg.close()
    }
  })
  refresh()
  return { model, open, refresh }
}
