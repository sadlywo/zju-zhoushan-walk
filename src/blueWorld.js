import { blueStations, nearStation, fieldKey, models, surveys, readNotes, startSurvey, tideAt } from './blueMission.js'
import { blueSigns, fieldScene } from './blueScene.js'
import './blueWorld.css'

export { blueStations }
const button = (action, label, cls = '') =>
  '<button type="button" class="' + cls + '" data-blue="' + action + '">' + label + '</button>'
const metres = (x) => x.toFixed(1) + ' m'
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const width = 148
const kitHints = {
  tide: '留意沙面的潮线。低潮时暴露的沙地更宽，海星在较低的位置。观察活体后原地放归，空壳可收集。',
  dive: '穿戴面镜、气瓶和脚蹼。潜水时消耗模拟气量，水面补给。下潜找到四种底栖动物，再拍摄识别照。',
  rov: '机器人配有推进器、探灯和机械臂。留意剩余电量和高度，向黄色目标下潜，近距离执行回收。',
}
const modes = Object.keys(surveys)
const tag = (n) => String(n).padStart(2, '0')
const timestamp = (h) => tag(Math.floor(h)) + ':' + tag(Math.floor(h * 60) % 60)
const selectors = Object.fromEntries(models.map((p) => [p.id, p]))
const keyOps = {
  KeyF: 'scan',
  Space: 'scan',
  KeyV: 'view',
  KeyN: 'next',
  KeyL: 'lamp',
  KeyT: 'low',
  KeyB: 'journal',
  KeyH: 'help',
  KeyC: 'look',
  KeyX: 'base',
}
const moveKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyR', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
const goalText = { tide: '退潮寻迹', dive: '浅海摄影', rov: '深水回收' }

export function createBlueWorld({ scene, camera, student, notify, clock, onExit, onSample }) {
  blueSigns(scene)
  const stage = fieldScene(scene, camera)
  const panel = document.createElement('section')
  panel.id = 'blueWorld'
  panel.hidden = true
  panel.setAttribute('aria-label', '舟山海洋调查站')
  panel.innerHTML = `
   <div class="bwTop">
     <div class="bwMeter bwGlass">
       <span class="bwEyebrow"></span>
       <strong></strong>
       <small></small>
       <progress max="100"></progress>
     </div>
     <div class="bwBtns">
       ${button('journal', '图鉴')}${button('help', '教学')}${button('view', '视角')}${button('exit', '离开')}
     </div>
   </div>
   <div class="bwMenu bwGlass" hidden></div>
   <div class="bwActions">
     <div class="bwCompass bwGlass">
       <canvas width="296" height="296" aria-label="调查雷达"></canvas>
       ${button('next', '切换目标 <kbd>N</kbd>')}
     </div>
     <div class="bwCard bwGlass">
       <div class="bwTitle"><span></span><b></b></div>
       <div class="bwGuide"></div>
       <div class="bwProgress"><i></i></div>
       <div class="bwPrimary">
         ${button('look', '对准 <kbd>C</kbd>')}${button('scan', '调查', 'bwBright')}
       </div>
     </div>
     <div class="bwTools">
       ${button('low', '低潮模拟')}${button('lamp', '探照灯')}${button('base', '返回起点')}
       <div class="bwDepth">${button('rise', '上浮 <kbd>R</kbd>')}${button('sink', '下潜 <kbd>Q</kbd>')}</div>
     </div>
     <div class="bwStick"><i></i></div>
   </div>
   <aside class="bwSample bwGlass" hidden></aside>
   <output class="bwNotice bwGlass" hidden></output>
 `
  document.body.append(panel)
  const get = (sel) => panel.querySelector(sel)
  const touch = matchMedia('(pointer:coarse)').matches
  const action = (id) => get('[data-blue="' + id + '"]')
  const canvas = get('canvas'),
    pen = canvas.getContext('2d')
  const menu = get('.bwMenu'),
    review = get('.bwSample'),
    meter = get('.bwMeter'),
    progress = get('.bwProgress i')
  const stick = get('.bwStick'),
    note = get('.bwNotice')
  const held = new Set(),
    touches = new Map()
  const icon = action('journal')
  const push = (el, value) => {
    if (el.textContent !== value) el.textContent = value
  }
  let game,
    s,
    notes,
    storage,
    timer,
    overlay,
    drag,
    turnAngle,
    stickDrag,
    lastDraw,
    dirty = false
  const joy = { x: 0, y: 0 }
  try {
    storage = window.localStorage
  } catch {}
  notes = readNotes(storage)
  function resetControls() {
    held.clear()
    touches.clear()
    joy.x = joy.y = 0
    stickDrag = drag = null
    stick.firstElementChild.style.transform = ''
  }
  function message(text, seconds = 3.4) {
    note.textContent = text
    note.hidden = false
    timer = seconds
  }
  function saveNew() {
    const p = s.opened
    dirty = true
    try {
      storage.setItem(fieldKey, JSON.stringify(notes))
      dirty = false
    } catch {}
    student?.reward?.('海洋调查 · ' + p.title, surveys[s.mode].fee)
  }
  function clearPanel() {
    resetControls()
    review.hidden = menu.hidden = note.hidden = true
    overlay = ''
    if (s) s.paused = false
    if (s) s.opened = null
    panel.classList.remove('bwReport', 'bwOpen')
  }
  function start(mode) {
    if (!Object.hasOwn(surveys, mode)) mode = 'tide'
    clearPanel()
    if (!dirty) notes = readNotes(storage)
    game = startSurvey(mode, notes, clock?.s.hour)
    s = game.s
    panel.hidden = false
    panel.dataset.mode = mode
    stage.enter(s)
    const land = mode === 'tide'
    meter.querySelector('.bwEyebrow').textContent = '舟山海洋调查站   /   0' + (modes.indexOf(mode) + 1)
    meter.querySelector('progress').hidden = land
    action('low').hidden = !land
    get('.bwDepth').hidden = action('lamp').hidden = land
    action('view').textContent = '近景'
    lastDraw = -Infinity
    draw()
    const tip = touch ? '推摇杆移动，拖动转向。' + kitHints[mode] : surveys[mode].hint + '　WASD 移动，拖动转向。'
    message(surveys[mode].tool + '　·　' + tip, 5.3)
  }
  function stop() {
    if (!game) return
    resetControls()
    stage.exit()
    panel.hidden = true
    if (dirty) notify?.('当前浏览器无法写入调查记录，本次漫游内仍可查看。')
    s = game = null
  }
  function records() {
    const n = Object.keys(notes).length
    let out =
      '<h2>海岸调查图鉴　' +
      n +
      ' / 12</h2><p>' +
      (n === 12
        ? '三条样线调查完毕。可随时重新查看全部模型和记录。'
        : '每种样本首次记录计入个人图鉴。点击已登记的条目可以旋转观察。') +
      '</p>'
    for (const mode of modes) {
      out += '<h3>' + surveys[mode].area + '</h3><div class="bwEntry">'
      for (const m of models.filter((p) => p.mode === mode)) {
        out += notes[m.id]
          ? button('inspect-' + m.id, m.title + '<small>' + metres(notes[m.id].depth) + '</small>')
          : '<span>' + m.title + '<small>待调查</small></span>'
      }
      out += '</div>'
    }
    return out
  }
  function help() {
    return (
      '<h2>海洋实习手册</h2><h3>' +
      surveys[s.mode].area +
      '　·　' +
      goalText[s.mode] +
      '</h3><p>' +
      kitHints[s.mode] +
      '</p>' +
      '<p>黄色菱形是当前目标。点击「对准」后，按住 W 或向上推摇杆靠近目标。拖动画面转向。用 N 切换样本，按 F 或空格开始调查。</p>' +
      '<p>用 WASD 移动，左右方向键转向，V 换视角，B 打开图鉴。水下可用 Q 下潜、R 上浮，L 控制探灯。按 X 返回起点补给。</p>' +
      '<p>三条样线各有四个调查目标，完成首次登记可获得校园卡奖励。场景、潮位与装备余量均为游戏模拟。</p>'
    )
  }
  function drawer(kind) {
    if (overlay === kind) {
      clearPanel()
      return
    }
    resetControls()
    overlay = kind
    s.paused = true
    s.scan = 0
    menu.hidden = false
    note.hidden = true
    panel.classList.add('bwOpen')
    menu.innerHTML =
      '<div class="bwMenuHead"><span>海洋调查站　 /　惠民桥</span>' +
      button('resume', '关闭 ×') +
      '</div>' +
      (kind === 'journal' ? records() : help()) +
      '<h3>切换样线</h3><div class="bwRoutes">' +
      modes.map((m) => button('switch-' + m, surveys[m].name, s.mode === m ? 'bwBright' : '')).join('') +
      '</div>'
    menu.scrollTop = 0
  }
  function report(m, lookup) {
    resetControls()
    s.opened = m
    s.paused = true
    turnAngle = 0.38
    overlay = lookup ? 'entry' : 'report'
    panel.classList.remove('bwOpen')
    panel.classList.add('bwReport')
    review.hidden = false
    note.hidden = menu.hidden = true
    const result = lookup ? notes[m.id] : { ...notes[m.id], hour: s.hour, preview: s.preview }
    const n = Object.keys(notes).length
    const cost = surveys[m.mode].fee
    const label = lookup ? '图鉴回看' : s.first ? '新记录' + (student?.reward ? '　＋¥' + cost : '') : '已登记'
    review.innerHTML =
      '<div class="bwEyebrow">' +
      label +
      '　/　' +
      n +
      ' 项</div><h2>' +
      m.title +
      '</h2>' +
      '<p class="bwCaption">' +
      surveys[m.mode].area +
      '　·　' +
      m.method +
      '</p>' +
      '<div class="bwReadings"><span>样本号 <b>' +
      tag(m.number) +
      '</b></span><span>' +
      (m.mode === 'tide' ? '潮位' : '水深') +
      ' <b>' +
      (m.mode === 'tide' ? tideAtLabel(result) : metres(result.depth)) +
      '</b></span><span>时刻 <b>' +
      timestamp(result.hour) +
      '</b></span></div>' +
      '<p>' +
      m.text +
      '</p><p class="bwTip">拖动模型旋转查看' +
      (dirty ? '　·　记录暂存于本次漫游' : '') +
      '</p>' +
      (n === 12 && !lookup && s.first ? '<h3>三条样线完结，12 项调查记录已齐。</h3>' : '') +
      '<div class="bwRoutes">' +
      (lookup ? '' : button('book', '图鉴')) +
      button('resume', lookup ? '返回图鉴' : '继续调查', 'bwBright') +
      '</div>'
  }
  function tideAtLabel(rec) {
    return rec.preview ? '模拟低潮' : tideAt(rec.hour).label
  }
  function closeLayer(book = false) {
    const entry = book || overlay === 'entry'
    const resume = overlay === 'report'
    clearPanel()
    if (resume) {
      game.resume()
      const n = s.samples.filter((p) => notes[p.id]).length
      if (n === 4 && Object.keys(notes).length < 12) {
        const next = modes.find((m) => models.some((p) => p.mode === m && !notes[p.id]))
        message('本样线已完成。在图鉴中切换到' + surveys[next].area + '继续调查。', 5)
      }
    }
    if (entry) drawer('journal')
    lastDraw = -Infinity
  }
  function perform(cmd) {
    if (!game) return
    if (cmd === 'exit') return onExit()
    if (cmd === 'resume' || cmd === 'book') return closeLayer(cmd === 'book')
    if (cmd.startsWith('switch-')) return start(cmd.slice(7))
    if (cmd.startsWith('inspect-')) {
      const p = selectors[cmd.slice(8)]
      if (p && notes[p.id]) report(p, true)
      return
    }
    if (s.opened) return
    if (cmd === 'help' || cmd === 'journal') return drawer(cmd)
    if (overlay || s.scan > 0) return
    if (cmd === 'look') game.look()
    if (cmd === 'view') {
      s.view = !s.view
      action('view').textContent = s.view ? '跟随' : '近景'
      game.look()
    }
    if (cmd === 'low' && s.mode === 'tide') {
      game.drawPreview()
      message(s.preview ? '已切至局部低潮模拟。校园时钟不受影响。' : '已恢复校园潮位。')
    }
    if (cmd === 'lamp' && s.mode !== 'tide') s.light = !s.light
    if (cmd === 'next') game.select()
    if (cmd === 'base') {
      game.spawn()
      game.look()
      message('已回到调查起点。')
    }
    if (cmd === 'scan') {
      const issue = game.scan()
      if (issue === 'covered') message('目标已被海水覆盖，请等待退潮或开启低潮模拟。')
      else if (issue === 'far') {
        game.look()
        message('已对准样本，请靠近到 2.7 米以内。')
      } else {
        resetControls()
        note.hidden = true
      }
    }
    lastDraw = -Infinity
  }
  function draw() {
    const land = s.mode === 'tide',
      ship = s.mode === 'rov'
    const n = s.samples.filter((p) => notes[p.id]).length
    const item = s.target,
      d = game.range(item),
      dry = game.exposed(item)
    const near = d <= 2.7 && dry
    const rise = s.y - item.y
    const bearing = Math.atan2(item.x - s.x, s.z - item.z) - s.yaw
    const angle = Math.atan2(Math.sin(bearing), Math.cos(bearing))
    const move = Math.abs(angle) > 2.56 ? '在后方' : angle < -0.22 ? '向左转' : angle > 0.22 ? '向右转' : '向前'
    const suggestion =
      land && !dry
        ? '潮水覆盖，切换至低潮'
        : s.scan > 0
          ? '正在记录，保持位置'
          : near
            ? '已进入调查范围'
            : !land && Math.abs(rise) > 1.82 && Math.hypot(item.x - s.x, item.z - s.z) < 3.7
              ? (rise > 0 ? '向下潜' : '向上浮') + ' ' + metres(Math.abs(rise))
              : move + ' · ' + metres(d)
    push(meter.querySelector('strong'), surveys[s.mode].area + '　' + n + ' / 4')
    push(
      meter.querySelector('small'),
      land
        ? s.tide.label + '　' + metres(s.tide.height) + '　' + timestamp(s.hour)
        : '深度 ' + metres(-s.y) + '　' + (ship ? '电池 ' : '气量 ') + Math.ceil(s.resource) + '%',
    )
    meter.querySelector('progress').value = s.resource
    push(icon, '图鉴 ' + Object.keys(notes).length + '/12')
    push(action('low'), s.preview ? '恢复潮位' : '低潮模拟')
    push(action('lamp'), s.light ? '关闭探灯' : '打开探灯')
    push(get('.bwTitle span'), item.title)
    push(get('.bwTitle b'), tag(item.number) + '　/　' + goalText[s.mode])
    push(get('.bwGuide'), suggestion)
    push(action('scan'), s.scan > 0 ? '调查中' : (near ? item.method : '调查') + (touch ? '' : '  F'))
    pen.clearRect(0, 0, width, width)
    pen.save()
    pen.translate(74, 74)
    pen.strokeStyle = 'rgba(195,233,238,.32)'
    for (const r of [22, 44, 66]) {
      pen.beginPath()
      pen.arc(0, 0, r, 0, Math.PI * 2)
      pen.stroke()
    }
    pen.fillStyle = 'rgba(83,226,209,.2)'
    pen.beginPath()
    pen.moveTo(0, 0)
    pen.arc(0, 0, 65, -2.13, -1.01)
    pen.fill()
    pen.fillStyle = '#ffffee'
    pen.beginPath()
    pen.moveTo(0, -8)
    pen.lineTo(-5, 5)
    pen.lineTo(0, 2)
    pen.lineTo(5, 5)
    pen.fill()
    pen.rotate(-s.yaw)
    for (const sample of s.samples) {
      const selected = sample === s.target
      const u = sample.x - s.x,
        v = sample.z - s.z
      const scale = Math.min(4, 61 / Math.max(0.001, Math.hypot(u, v)))
      pen.fillStyle = selected ? '#ffd272' : notes[sample.id] ? '#93a7a8' : '#65ffd3'
      pen.beginPath()
      pen.arc(u * scale, v * scale, selected ? 5 : 3.6, 0, Math.PI * 2)
      pen.fill()
      if (selected) {
        pen.strokeStyle = '#ffeab1'
        pen.beginPath()
        pen.arc(u * scale, v * scale, 8, 0, Math.PI * 2)
        pen.stroke()
      }
    }
    pen.restore()
    lastDraw = s.sceneTime
  }
  pen.scale(2, 2)
  function key(event) {
    if (!game) return false
    const c = event.code
    if ((c === 'Escape' || c === 'KeyE') && overlay) {
      if (!event.repeat) closeLayer()
      return true
    }
    if (c === 'Escape' || c === 'KeyE') return false
    if (!moveKeys.includes(c) && !Object.hasOwn(keyOps, c)) return false
    event.preventDefault()
    if (event.repeat) return true
    if (overlay && (c === 'Space' || c === 'KeyF')) closeLayer()
    else if (keyOps[c]) perform(keyOps[c])
    else if (!overlay) held.add(c)
    return true
  }
  const pressed = (a, b) => Number(held.has(a) || held.has(b))
  function update(dt) {
    if (!game) return
    if (timer > 0 && (timer -= dt) <= 0) note.hidden = true
    const heldButtons = Array.from(touches.values())
    const input = {
      forward: joy.y + pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown'),
      side: joy.x + Number(held.has('KeyD')) - Number(held.has('KeyA')),
      turn: Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft')),
      lift:
        Number(held.has('KeyR') || heldButtons.includes('rise')) -
        Number(held.has('KeyQ') || heldButtons.includes('sink')),
    }
    const op = game.tick(dt, input, clock?.s.hour)
    if (op === 'empty') message('设备余量不足，已自动回站补给。')
    if (op === 'lost') message('目标超出调查范围，请重新靠近。')
    if (op === 'sample' || op === 'repeat') {
      const p = s.opened
      if (op === 'sample') saveNew()
      // The journal is lifelong, while the semester counts actual field visits
      // again after a reset. Looking at a saved entry never reaches this branch.
      onSample?.({
        id: p.id,
        title: p.title,
        mode: p.mode,
        method: p.method,
        depth: notes[p.id].depth,
        hour: s.hour,
        preview: s.preview,
        first: s.first,
      })
      report(p, false)
    }
    if (!overlay && s.sceneTime - lastDraw > 0.099) draw()
    progress.style.transform = 'scaleX(' + s.scan + ')'

    if (s.opened && !drag) turnAngle += dt * 0.528
    stage.draw(s, dt, turnAngle)
  }
  panel.onclick = (e) => {
    const cmd = e.target.closest('[data-blue]')?.dataset.blue
    if (cmd) perform(cmd)
  }
  function joystick(e) {
    const box = stick.getBoundingClientRect()
    const dx = e.clientX - box.left - box.width * 0.5,
      dy = e.clientY - box.top - box.height * 0.5
    const r = box.width * 0.33,
      d = Math.max(r, Math.hypot(dx, dy))
    joy.x = dx / d
    joy.y = -dy / d
    stick.firstElementChild.style.transform = 'translate(' + joy.x * r + 'px,' + -joy.y * r + 'px)'
  }
  panel.onpointerdown = (e) => {
    if (!game) return
    const cmd = e.target.closest('[data-blue]')?.dataset.blue
    if (cmd === 'rise' || cmd === 'sink') {
      touches.set(e.pointerId, cmd)
      e.target.setPointerCapture(e.pointerId)
    } else if (e.target.closest('.bwStick')) {
      stickDrag = e.pointerId
      stick.setPointerCapture(e.pointerId)
      joystick(e)
    } else if (e.target === panel && (!s.paused || s.opened)) {
      panel.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
  }
  panel.onpointermove = (e) => {
    if (stickDrag === e.pointerId) return joystick(e)
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    if (s.opened) turnAngle += dx * 0.014
    else {
      s.yaw += dx * 0.0058
      s.pitch = clamp(s.pitch + dy * 0.0047, -0.42, 1.02)
    }
  }
  panel.onpointerup =
    panel.onpointercancel =
    panel.onlostpointercapture =
      (e) => {
        touches.delete(e.pointerId)
        if (drag?.id === e.pointerId) drag = null
        if (stickDrag === e.pointerId) {
          stickDrag = null
          joy.x = joy.y = 0
          stick.firstElementChild.style.transform = ''
        }
      }
  window.addEventListener('keyup', (e) => held.delete(e.code))
  window.addEventListener('blur', resetControls)
  return {
    near: nearStation,
    start,
    key,
    update,
    stop,
    get effort() {
      return !s || s.paused ? 0 : s.effort
    },
    get records() {
      return Object.keys(notes).length
    },
  }
}
