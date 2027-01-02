import { roadCourses, raceClock, createHeat, bestRun } from './roadRaceCourse.js'
import { roadRaceScene } from './roadRaceScene.js'
import { driving } from './traffic.js'
import './roadRace.css'

const eligible = (car) => car && !car.kayak && !car.bike && car.type !== 'bus'
const pad = (n) => String(n).padStart(2, '0')
const km = (r) => (r.length / 1000).toFixed(2) + ' km'
const routeMap = (course) => {
  const point = (p) => ((p.x + 172) * 0.26).toFixed(1) + ',' + ((p.z - 310) * 0.26).toFixed(1)
  const path = course.path
    .filter((p, i) => i % 14 === 0)
    .map(point)
    .join(' ')
  return (
    '<svg viewBox="0 0 174 196" aria-hidden="true"><polyline fill="none" points="' +
    path +
    '"/>' +
    [course.path[0], course.path.at(-1)]
      .map((p) => '<circle cx="' + (p.x + 172) * 0.26 + '" cy="' + (p.z - 310) * 0.26 + '" r="6"/>')
      .join('') +
    '</svg>'
  )
}
const entry = (type, text, style = '') => '<button data-race="' + type + '" class="' + style + '">' + text + '</button>'

export function createRoadRace({ scene, hud, rides, notify, pos, setMode, colliders, canOpen, hasPassenger }) {
  // The normal SAT collision test is also used to keep parked cars clear of
  // the start grid and recovery positions. Track samples all lie on asphalt.
  const { blocked } = driving({ colliders }, { drivable: () => true }, () => 0.075, [])
  const launch = document.createElement('button')
  launch.id = 'roadRaceOpen'
  launch.innerHTML = '码头竞速 <kbd>Q</kbd>'
  launch.hidden = true
  document.querySelector('#rideStatus').append(launch)
  const panel = document.createElement('dialog')
  panel.id = 'roadRaceMenu'
  panel.className = 'panel'
  panel.setAttribute('aria-label', '惠民桥码头竞速')
  document.body.append(panel)
  const strip = document.createElement('div')
  strip.id = 'roadRaceHUD'
  strip.hidden = true
  strip.innerHTML =
    '<section><div class="rrtop"><span>码头竞速</span><time></time><b></b></div>' +
    '<div class="rrbar"><i></i><em></em></div><div class="rrbottom"><strong></strong><span></span></div>' +
    '<div class="rrbuttons">' +
    entry('recover', '复位 <kbd>R</kbd>') +
    entry('quit', '退赛') +
    entry('pulse', '穿门 <kbd>Q</kbd>') +
    '</div></section>' +
    '<div class="rrnotice" role="status" aria-live="polite"></div>'
  hud.append(strip)
  const get = (q) => strip.querySelector(q)
  const timer = get('time'),
    delta = get('.rrtop b'),
    nav = get('.rrbottom strong'),
    gate = get('.rrbottom span')
  const note = get('.rrnotice'),
    progress = get('i'),
    rival = get('em'),
    pulse = get('[data-race=pulse]'),
    restore = get('[data-race=recover]')
  const text = (node, x) => {
    if (node.textContent !== x) node.textContent = x
  }
  let graphics,
    heat,
    car,
    storage,
    chosen = 0,
    assist = true,
    driver
  try {
    storage = window.localStorage
  } catch {}
  function menu(body) {
    panel.innerHTML =
      '<div class="rrhead"><span>舟山校区　/　港湾赛道</span>' + entry('back', '关闭 ×') + '</div>' + body
    if (!panel.open) panel.showModal()
    panel.scrollTop = 0
  }
  function choose() {
    const road = roadCourses[chosen]
    const record = bestRun(storage, road, car.sport?car.type+'-sport':car.type, assist).best
    const cards = roadCourses
      .map((r, i) =>
        entry(
          'route' + i,
          routeMap(r) + '<div><b>' + r.title + '</b><span>' + km(r) + '　·　' + r.gates.length + ' 道门</span></div>',
          chosen === i ? 'selected' : '',
        ),
      )
      .join('')
    menu(
      '<h2>南门 → 惠民桥码头</h2><p>' +
        car.name +
        '　·　与领航幻影比拼用时</p><div class="rrroutes">' +
        cards +
        '</div><div class="rrlevel">' +
        entry('guided', '辅助驾驶', assist ? 'selected' : '') +
        entry('manual', '手动驾驶', !assist ? 'selected' : '') +
        '</div>' +
        '<p>' +
        (assist
          ? '按住 W 或向前推摇杆，车辆辅助转向和过弯减速。左右操作可接管转向。'
          : 'W / S 前进与倒车，A / D 转向，空格刹车。手机用摇杆，黄色箭头提示弯前减速。') +
        '</p>' +
        '<p>每道门前，穿门键亮绿时按 Q 或点按一次，穿过后减 0.8 秒。复位加 3 秒。按 Esc 退赛。</p>' +
        '<div class="rrfoot"><span>最佳用时<b>' +
        (record ? raceClock(record) : '暂无记录') +
        '</b></span>' +
        entry('start', '前往起点 · 发车', 'rrprimary') +
        '</div>',
    )
  }
  function open() {
    if (!eligible(rides.vehicle) || !canOpen()) return false
    if (heat) {
      heat.pulse()
      return true
    }
    if (hasPassenger()) {
      notify('码头竞速为单人计时，请先让队友下车')
      return true
    }
    car = rides.vehicle
    choose()
    return true
  }
  function end(message) {
    heat = driver = null
    strip.hidden = true
    hud.classList.remove('racing')
    graphics?.hide()
    if (message) notify(message)
  }
  function restoreAt(s) {
    const road = heat.state.road,
      b = driver.body
    const probe = { w: b.w + 0.12, d: b.d + 0.12, y: 0.075 }
    for (const delta of s === 0 ? [0] : [0, -6, 6, -12, 12]) {
      const p = road.at(s + delta)
      // Do not skip a timing gate during recovery.
      if (p.s >= road.gates[heat.state.passed].s - 3) continue
      Object.assign(probe, { x: p.x, z: p.z, rot: p.rot })
      if (blocked(probe, b, [])) continue
      Object.assign(b, { x: p.x, z: p.z, rot: p.rot, y: 0.075 })
      Object.assign(driver, { speed: 0, signal: 0, lift: 0, steer: 0, brake: true, bump: null, yaw: Math.PI - p.rot })
      driver.position.set(p.x, 0.075, p.z)
      pos.copy(driver.position)
      heat.reset(p.s)
      setMode(0)
      return true
    }
    end('赛道被车辆挡住，请换条路线或先移走车辆')
    return false
  }
  function start() {
    panel.close()
    if (car !== rides.vehicle || !canOpen() || hasPassenger()) return notify('请驾驶汽车单人参赛')
    // A direct launch also boards the M4. Its normal parking tip would cover
    // the start lights and point back towards the campus.
    document.querySelector('#toast')?.classList.remove('show')
    driver = car
    heat = createHeat(roadCourses[chosen], driver, assist)
    if (!restoreAt(0)) return
    graphics ??= roadRaceScene(scene)
    graphics.show(heat.state.road)
    strip.hidden = false
    launch.hidden = true
    hud.classList.add('racing')
    render()
  }
  function recover() {
    const s = heat?.recover()
    if (s != null) restoreAt(s)
  }
  function finish() {
    const s = heat.state
    const { best, newBest, saved } = bestRun(storage, s.road, driver.sport?driver.type+'-sport':driver.type, s.assist, s.result)
    const diff = s.result - s.rival.total
    end()
    menu(
      '<h2>' +
        s.medal +
        '　' +
        raceClock(s.result) +
        '</h2><p>' +
        s.road.title +
        '　·　' +
        (s.assist ? '辅助' : '手动') +
        '　·　' +
        car.name +
        '</p>' +
        '<div class="rrsummary"><b>' +
        (diff < 0 ? '领先' : '落后') +
        '幻影 ' +
        Math.abs(diff).toFixed(2) +
        ' 秒</b><span>' +
        (newBest ? '个人新纪录' : saved ? '最佳 ' + raceClock(best) : '浏览器未保存') +
        '</span></div>' +
        '<div class="rrtimes"><span>实际用时<b>' +
        raceClock(s.t) +
        '</b></span><span>完美穿门 ' +
        s.perfect +
        '/' +
        s.passed +
        '<b>−' +
        (s.perfect * 0.8).toFixed(1) +
        ' 秒</b></span><span>复位 ' +
        s.resets +
        ' 次<b>+' +
        s.resets * 3 +
        ' 秒</b></span></div>' +
        '<p>最高车速 ' +
        s.topSpeed +
        ' km/h　·　金牌目标 ' +
        raceClock(s.plan.total - 1.5) +
        '</p>' +
        '<div class="rrfoot">' +
        entry('choose', '换路线') +
        entry('back', '留在码头') +
        entry('start', '再来一局', 'rrprimary') +
        '</div>',
    )
  }
  function render() {
    const s = heat.state,
      r = s.road,
      h = s.here,
      next = r.gates[s.passed]
    graphics.render(s)
    const gap = s.result - s.rival.elapsed(h.s)
    text(timer, raceClock(s.result))
    text(delta, (gap <= 0 ? '领先 ' : '落后 ') + Math.abs(gap).toFixed(1) + ' s')
    delta.classList.toggle('behind', gap > 0)
    progress.style.width = (h.s / r.length) * 100 + '%'
    rival.style.left = (s.rival.progress(s.t) / r.length) * 100 + '%'
    const bend = r.bends.find((b) => b.s > h.s + 1)
    const turn = bend && bend.s - h.s < Math.max(56, Math.abs(driver.speed) * 4.5)
    nav.classList.toggle('bend', !!turn)
    const headingError = driver.body.rot - h.rot
    text(
      nav,
      s.lost
        ? '偏离 · 复位'
        : Math.cos(headingError) < -0.2
          ? '↶ 逆向行驶'
          : turn
            ? (bend.angle > 0 ? '↰ 左转 ' : '↱ 右转 ') + Math.ceil(bend.s - h.s) + ' m'
            : '↑ ' + h.name,
    )
    const last = s.passed === r.gates.length - 1
    text(
      gate,
      (last ? '终点' : pad(s.passed + 1) + '/' + r.gates.length) + '　' + Math.max(0, Math.ceil(next.s - h.s)) + ' m',
    )
    restore.disabled = s.stage === 'lights'
    pulse.classList.toggle('ready', s.ready)
    pulse.disabled = s.stage === 'lights' || s.attempted === s.passed
    const message = s.count ? Math.ceil(s.count) + '' : s.ready ? '按 Q · 完美穿门' : s.until > s.t ? s.notice : ''
    text(note, message)
    note.classList.toggle('lights', !!s.count)
    note.hidden = !message
  }
  function update(dt, mode) {
    if (heat && (rides.vehicle !== driver || mode === 2 || hasPassenger())) end('已退出码头竞速')
    const hidden = !!heat || !eligible(rides.vehicle) || mode === 2
    if (launch.hidden !== hidden) launch.hidden = hidden
  }
  function drive(dt, v, u, brake, people) {
    if (!heat) return false
    const parts = Math.ceil(dt * 45)
    const move = (t, throttle, steer, b) => rides.drive(t, throttle, steer, b, people)
    for (let i = 0; i < parts; i++) {
      const op = heat.step(dt / parts, v, u, brake, move)
      if (op === 'finish') {
        finish()
        return true
      }
      if (op === 'recover') {
        recover()
        break
      }
    }
    if (heat) render()
    return true
  }
  function key(e) {
    if (!heat) return false
    if (e.code === 'KeyQ') heat.pulse()
    else if (e.code === 'KeyR') recover()
    else if (e.code === 'Escape') end('已退出码头竞速')
    else return false
    e.preventDefault()
    return true
  }
  function act(e) {
    const op = e.target.closest('button')?.dataset.race
    if (!op) return
    if (op === 'back') return panel.close()
    if (op === 'start') return start()
    if (op === 'quit') return end('已退出码头竞速')
    if (op === 'pulse') return heat?.pulse()
    if (op === 'recover') return recover()
    if (op.startsWith('route')) chosen = Number(op.slice(-1))
    if (op === 'guided' || op === 'manual') assist = op === 'guided'
    choose()
  }
  panel.onclick = strip.onclick = act
  launch.onclick = open
  return { open, update, drive, key, get active(){return !!heat} }
}
