import { studyGoal, yuan } from './studentLife.js'
import { drinks, programs, serviceSpot, serviceData, serviceStarts } from './serviceSession.js'
import { serviceScene } from './serviceScene.js'
import './services.css'
export { serviceStarts }

const meta = {
  parcel: ['菜鸟驿站', '自助取件'],
  laundry: ['宿舍生活区', '自助洗衣房'],
  study: ['东海实验室', '学生休息交流室'],
  coffee: ['教育超市', '库迪小站'],
}
const button = (op, text, cls = '') => '<button class="' + cls + '" data-serve="' + op + '">' + text + '</button>'
const choices = (op, items, index) =>
  '<div class="svChoice">' +
  items.map((title, i) => button(op + i, title, index === i ? 'chosen' : '')).join('') +
  '</div>'
const clock = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const caption = (t) => '<p>' + t + '</p>'
const primary = (op, t) => button(op, t, 'svPrimary')
const stageTime = { scan: 1.45, brew: 2.38, sip: 2.21 }
export function createServices({ scene, walker, notify, end, student }) {
  const stage = serviceScene(scene, walker)
  let storage
  try {
    storage = window.localStorage
  } catch {}
  const data = serviceData(storage),
    counts = data.record
  student.s.totalStudy = Math.max(student.s.totalStudy, counts.study)
  student.s.cups = Math.max(student.s.cups, counts.coffee)
  const panel = document.createElement('section')
  panel.id = 'campusService'
  panel.hidden = true
  panel.setAttribute('aria-label', '校园生活')
  document.body.append(panel)
  let m
  const spot = (room) => {
    const s = serviceSpot(room)
    if (s?.id === 'laundry' && counts.wash) s.name = counts.wash.ends <= Date.now() ? '取回衣物' : '查看洗涤进度'
    return s
  }
  function start(s) {
    m = {
      ...s,
      time: 0,
      elapsed: 0,
      stage: 'menu',
      blend: 0,
      phase: 0,
      drink: 1,
      iced: false,
      parcel: data.code,
      program: 0,
      study: 0,
    }
    if (s.id === 'laundry' && counts.wash) {
      m.index = counts.wash.index
      m.stage = 'wash'
    }
    stage.open(s.e)
    panel.hidden = false
    draw()
  }
  document.addEventListener('visibilitychange', () => {
    if (m?.stage === 'reading') m.tick = performance.now()
  })
  function change(next) {
    if (next === 'reading') m.tick = performance.now()
    m.stage = next
    m.elapsed = m.blend = 0
    draw()
  }
  function draw() {
    const { id, index, stage: step, parcel, drink, iced, program } = m
    const library=m.e.libraryLevel===4
    const [place, title] = library ? ['图书馆　/　4F','四楼自习室'] : id === 'study' && index === 5 ? ['东海实验室　/　资料室', '单人静室'] : meta[id]
    let body = ''
    const finish = primary('out', '完成')
    const progress = '<progress max="1"></progress>'
    if (id === 'study') {
      if (step === 'menu')
        body =
          caption(library&&walker.root.userData.studyBuddy ? walker.root.userData.studyBuddy.name+'在等你。选 01–04 入座，结伴专注 15 秒。' : index === 5 ? '单人位 · 静下心整理潮位观测数据。' : '选一把椅子，坐下来做一段海洋观测笔记。') +
          choices('chair', ['01', '02', '03', '04', '05'], index) +
          (library?'':'<div class="svChoice">' +
          button('chair5', '单人静室 · 06', index === 5 ? 'chosen' : '') +
          '</div>') +
          primary('read', '开始自习') +
          caption(
            '今日 ' + Math.floor(student.s.study) + ' / ' + studyGoal + ' 秒　·　累计 ' + clock(student.s.totalStudy),
          )
      else if (step === 'reading' || step === 'pause') {
        body =
          caption((index === 5 ? '静室 06' : '座位 0' + (index + 1)) + '　/　海洋观测笔记') +
          '<output>' +
          clock(m.study) +
          '</output><small id="todayStudy">今日学习 ' +
          Math.floor(student.s.study) +
          ' / ' +
          studyGoal +
          ' 秒</small>' +
          caption(
            [
              '整理温盐剖面的变化趋势。',
              '对比不同深度采水瓶的读数。',
              '在断面图上标注流速和流向。',
              '记录岩芯长度与沉积物特征。',
            ][Math.floor(m.study / 30) % 4],
          ) +
          button(step === 'reading' ? 'pause' : 'read', step === 'reading' ? '暂停' : '继续') +
          primary('save', '结束自习')
      } else body = caption('本次自习　' + clock(m.study) + '　·　累计　' + clock(student.s.totalStudy)) + finish
    } else if (id === 'coffee') {
      const label = (iced ? '冰' : '热') + drinks[drink][0]
      if (step === 'menu') {
        body =
          choices(
            'drink',
            drinks.map(([n, p]) => n + '<small>¥ ' + p.toFixed(1) + '</small>'),
            drink,
          ) +
          choices('temp', ['热饮', '加冰'], Number(iced)) +
          primary('order', '购买' + label + '　¥ ' + drinks[drink][1].toFixed(1)) +
          caption('校园卡 ' + yuan(student.s.cash) + '　·　精神 +16　疲劳 −9') +
          caption(m.error || '中途离开，咖啡将保存在校园卡餐袋。')
      } else if (step === 'brew') body = caption('正在制作' + label + '，请稍候。') + progress
      else if (step === 'ready') body = caption('你的' + label + '好了，请取杯。') + primary('sip', '喝咖啡')
      else if (step === 'sip') body = caption('慢慢喝一口……') + progress
      else body = caption(label + '　·　已享用　/　累计 ' + student.s.cups + ' 杯') + finish
    } else if (id === 'parcel') {
      if (step !== 'done') body = '<output>' + parcel + '</output>'
      if (step === 'menu')
        body += caption('你的包裹已到站。取件码依次对应货架、层数和格口。') + primary('locate', '按取件码找包裹')
      else if (step === 'shelf')
        body +=
          caption(parcel[0] + ' 架　第 ' + parcel[2] + ' 层　第 ' + parcel.slice(-2) + ' 格') +
          primary('pick', '拿到取件台')
      else if (step === 'counter') body += caption('请将面单朝上，扫描条形码。') + primary('scan', '扫码取件')
      else if (step === 'scan') body += caption('正在核验运单……') + progress
      else body += caption('已取出包裹 ' + parcel + '，累计取件 ' + counts.parcel + ' 件。') + finish
    } else {
      const drying = index >= 4
      if (step === 'menu') {
        body = choices('machine', ['洗衣 01', '02', '03', '04', '烘干 05', '06', '07', '08'], index)
        if (!drying)
          body += choices(
            'wash',
            programs.map(([t, n]) => t + '<small>' + n + ' 秒</small>'),
            program,
          )
        body +=
          primary('load', drying ? '放入衣物 · 烘干 10 秒' : '放入衣物 · 开始洗涤') +
          caption('游戏计时已加快。运行中可以离开，稍后回来取衣。')
      } else if (step === 'wash')
        body =
          caption(
            '0' +
              (index + 1) +
              ' 号机　/　' +
              (drying ? '热风烘干' : m.phase < 0.52 ? '滚筒洗涤' : m.phase < 0.74 ? '漂洗' : '脱水'),
          ) +
          '<output></output>' +
          progress +
          primary('out', '先离开，稍后取衣')
      else if (step === 'clean')
        body = caption('0' + (index + 1) + ' 号机已结束，请及时取衣。') + primary('take', '取回衣物')
      else body = caption('衣物已经取回。累计完成 ' + counts.laundry + ' 次洗护。') + finish
    }
    panel.innerHTML =
      '<div class="svTop"><small>' +
      place +
      '</small>' +
      button('out', '离开 ×') +
      '</div><h2>' +
      title +
      '</h2>' +
      body
  }
  function saveStudy() {
    student.flush()
    counts.study = Math.floor(student.s.totalStudy)
    data.save()
  }
  function act(op) {
    if (!m) return
    if (op === 'out') return end()
    if (op === 'save') {
      saveStudy()
      return change('done')
    }
    if (op === 'load') {
      if (data.start(m.index, m.program, Date.now())) change('wash')
      return
    }
    if (op === 'take' && data.collect(Date.now())) return change('done')
    if (op === 'order') {
      if (m.stage !== 'menu') return
      const [name, price] = drinks[m.drink]
      m.pack = student.purchase('coffee', (m.iced ? '冰' : '热') + name, price, 4)
      if (!m.pack) {
        m.error = student.s.bag.length >= 8 ? '餐袋已满，请离开后按 Z 打开餐袋。' : '余额不足，去图书馆归架可赚取报酬。'
        return draw()
      }
      return change('brew')
    }
    const next = { locate: 'shelf', pick: 'counter', scan: 'scan', read: 'reading', pause: 'pause', sip: 'sip' }
    if (next[op]) return change(next[op])
    const match = /^(machine|chair|drink|wash|temp)(\d)$/.exec(op)
    if (!match) return
    const [, key, n] = match
    if (key === 'temp') m.iced = n === '1'
    else m[key === 'drink' ? 'drink' : key === 'wash' ? 'program' : 'index'] = Number(n)
    draw()
  }
  panel.onclick = (e) => {
    const b = e.target.closest('button[data-serve]')
    if (b) act(b.dataset.serve)
  }
  function key(e) {
    if (e.code !== 'Space' && e.code !== 'Enter') return false
    e.preventDefault()
    if (!e.repeat) panel.querySelector('.svPrimary')?.click()
    return true
  }
  function update(dt, camera) {
    m.time += dt
    m.elapsed += dt
    if (stageTime[m.stage]) {
      m.blend = Math.min(1, m.elapsed / stageTime[m.stage])
      if (m.blend >= 1) {
        if (m.stage === 'brew') change('ready')
        else {
          if (m.stage === 'sip') {
            student.eat(m.pack)
            counts.coffee = student.s.cups
          } else counts[m.id]++
          data.save()
          change(m.stage === 'scan' ? 'done' : 'finish')
        }
      }
    } else if (m.stage === 'wash') {
      const prev = m.phase,
        remaining = (counts.wash.ends - Date.now()) / 1000
      m.phase = Math.max(0, 1 - remaining / counts.wash.seconds)
      if (remaining <= 0) change('clean')
      else {
        if ([0.52, 0.74].some((x) => prev < x && m.phase >= x)) draw()
        panel.querySelector('output').textContent = clock(Math.ceil(remaining))
      }
    } else if (m.stage === 'reading') {
      const prev = Math.floor(m.study / 30)
      const seconds = Math.max(0, Math.min(0.5, (performance.now() - m.tick) / 1000))
      m.study += seconds
      student.study(seconds, m.index === 5)
      if (Math.floor(m.study / 30) !== prev) draw()
      const daily = panel.querySelector('#todayStudy')
      daily.textContent =
        student.s.study >= studyGoal
          ? '今日已达标 · ' + Math.floor(student.s.study) + ' 秒'
          : '今日学习 ' + Math.floor(student.s.study) + ' / ' + studyGoal + ' 秒'
      panel.querySelector('output').textContent = clock(m.study)
    }
    m.tick = performance.now()
    const p = panel.querySelector('progress')
    if (p) p.value = m.stage === 'wash' ? m.phase : m.blend
    stage.render(camera, m)
  }
  function stop() {
    if (m.stage === 'reading' || m.stage === 'pause') saveStudy()
    if (m.id === 'coffee' && m.pack?.left) notify('咖啡已打包 · 按 Z 查看餐袋')
    if (m.id === 'laundry' && counts.wash) notify('0' + (m.index + 1) + ' 号机 · 稍后回洗衣房取衣')
    panel.hidden = true
    m = null
    stage.close()
  }
  let lastNotice = 0
  function remind() {
    const w = counts.wash
    if (!w || lastNotice === w.ends || Date.now() < w.ends) return
    lastNotice = w.ends
    notify('0' + (w.index + 1) + ' 号机已完成 · M 选自助洗衣房取衣')
  }
  return {
    start,
    key,
    update,
    stop,
    spot,
    remind,
    get privateReading() {
      return m?.id === 'study' && m.index === 5
    },
  }
}
