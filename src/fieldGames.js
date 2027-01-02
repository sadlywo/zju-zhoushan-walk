import { MathUtils } from 'three'
import { createGesture, durations } from './gestures.js'
import { insideStadium } from './stadium.js'
import { fieldCoordinates, trackPlace, kickOff, formation, events, lengths } from './fieldMatch.js'
import { createFieldSession } from './fieldSession.js'
import { createPitch } from './fieldBall.js'
import './fieldGames.css'

const names = { race: '400 米竞跑', walk: '结伴散步', football: '足球' }
const secs = (t) => Math.max(0, t).toFixed(2) + ' s'
const bearing = (u, v, angle) => {
  const a = Math.atan2(v, u) - angle
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round((a * 4) / Math.PI) + 8) % 8]
}

export function createFieldGames({ scene, net, pos, setPosition, notify, hud, walker,onFinish }) {
  const session = createFieldSession(net, notify)
  const pitch = createPitch(scene)
  const ui = document.createElement('section')
  ui.id = 'fieldGames'
  ui.hidden = true
  ui.setAttribute('aria-label', '体育场活动')
  ui.innerHTML = `
    <div class="fgMenu"><b>体育场</b><button data-field="race">400 米竞跑</button>
      <button data-field="walk">结伴散步</button><button data-field="football">足球</button>
      <button data-field="team">组队</button></div>
    <div class="fgPlay" hidden>
      <div class="fgTop"><strong></strong><span></span><button data-field="leave">退出</button></div>
      <div class="fgMetrics"><b></b><output></output></div>
      <div class="fgRail"><i></i></div>
      <small></small><ol></ol>
      <div class="fgControls">
        <button data-field="team">邀请队友</button>
        <button data-field="start">发令　Enter</button>
        <button data-field="again">再来一次</button>
        <button data-field="go">自动跑</button>
        <button data-field="sprint">按住冲刺</button>
        <button data-field="pause">停下等候</button>
        <button data-field="pass">传球　R</button>
        <button data-field="shoot">蓄力射门　F</button>
      </div>
    </div>`
  hud.append(ui)
  const get = (q) => ui.querySelector(q),
    top = get('.fgTop strong'),
    label = get('.fgTop span')
  const title = get('.fgMetrics b'),
    meter = get('.fgMetrics output'),
    hint = get('small'),
    rows = get('ol')
  const fill = get('.fgRail i'),
    menu = get('.fgMenu'),
    panel = get('.fgPlay')
  const buttons = Array.from(ui.querySelectorAll('.fgControls button'))
  const button = (k) => buttons.find((b) => b.dataset.field === k)
  const display = (...ids) => {
    for (const b of buttons) b.hidden = !ids.includes(b.dataset.field)
  }
  const name = (id) => (id === net.id ? '你' : net.names.get(id) || '队友')
  const text = (node, value) => {
    if (node.textContent !== value) node.textContent = value
  }
  const bar = (value) => {
    fill.style.transform = 'scaleX(' + MathUtils.clamp(value, 0, 1) + ')'
  }
  let recorded=false
  let active = '',
    near = false,
    coords,
    lastPosition
  let pause = false,
    auto = false,
    sprint = false,
    charging = 0,
    shot,
    gesture
  let lastDistance = 0,
    lastUpdate = 0,
    ranks = '',
    restart = false
  const reserved = (walker.root.userData.trackLanes = new Set())
  const invite = new URLSearchParams(location.hash.slice(1))
  let invitation = invite.get('crew') && invite.get('event')
  function start(game) {
    if (!events.includes(game) || session.intent) return
    pause = auto = sprint = false
    lastDistance = 0
    session.command('join', { game })
  }
  function leave() {
    if (session.intent) session.command('leave')
    hud.classList.remove('fieldActive')
    shot = coords = lastPosition = undefined
    restart = false
    charging = 0
    active = ''
    gesture?.reset()
  }
  function suspend() {
    if (active || session.intent) leave()
    near = false
    ui.hidden = true
  }
  function teleport(m) {
    let target
    if (m.game === 'football') {
      target = kickOff(formation(session.state, m))
      target.pitch = -0.32
      coords = fieldCoordinates(target, target.yaw)
    } else {
      target = trackPlace(m)
      lastDistance = m.distance
    }
    setPosition({
      ...target,
      name:
        names[m.game] +
        ' · ' +
        (m.game === 'football'
          ? m.team > 0
            ? '青队'
            : '橙队'
          : m.game === 'walk'
            ? '沿跑道同行'
            : '第 ' + (m.slot + 1) + ' 道'),
    })
    active = m.game
    hud.classList.add('fieldActive')
  }
  const power = () => (charging ? Math.min(1, (performance.now() - charging) / 820) : 0)
  function kick(pass = false) {
    if (active !== 'football' || shot || !coords) return
    const b = session.state.ball
    if (b.wait || Math.hypot(coords.u - b.u, coords.v - b.v) > 1.65 || b.h > 0.85) {
      charging = 0
      notify('先靠近足球，等球落到脚边')
      return
    }
    shot = { type: pass ? 'pass' : 'shoot', power: pass ? 0 : power(), time: 0, kind: 'football' }
    charging = 0
  }
  function tap(kind) {
    if (kind === 'team') net.open()
    else if (events.includes(kind)) start(kind)
    else if (kind === 'leave') leave()
    else if (kind === 'start') session.command('start')
    else if (kind === 'again') {
      pause = auto = false
      session.command('again')
    } else if (kind === 'go') auto = !auto
    else if (kind === 'pause') pause = !pause
    else if (kind === 'pass') kick(true)
  }
  ui.onclick = (e) => {
    const target = e.target.closest('[data-field]')
    if (target) {
      tap(target.dataset.field)
      target.blur()
    }
  }
  function hold(kind, on) {
    if (kind === 'sprint') sprint = on
    if (kind !== 'shoot') return
    if (on) {
      if (!charging && !shot) charging = performance.now()
    } else if (charging) kick()
  }
  for (const kind of ['shoot', 'sprint']) {
    const el = button(kind)
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId)
      hold(kind, true)
    }
    el.onpointerup = () => hold(kind, false)
    el.onpointercancel = () => {
      charging = 0
      sprint = false
    }
  }
  const release = () => {
    sprint = false
    charging = 0
  }
  window.addEventListener('blur', release)
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active || hud.inert || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      const key = e.code
      const action =
        key === 'Escape'
          ? 'leave'
          : active === 'football'
            ? { KeyF: 'shoot', KeyR: 'pass' }[key]
            : key === 'Enter'
              ? active === 'walk'
                ? 'pause'
                : session.state.stage === 'lobby'
                  ? 'start'
                  : null
              : null
      if (!action) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (!e.repeat) action === 'shoot' ? hold('shoot', true) : tap(action)
    },
    true,
  )
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.code === 'KeyF' && charging) {
        if (document.querySelector('dialog[open]')) release()
        else hold('shoot', false)
      }
    },
    true,
  )
  function list(values) {
    const next = JSON.stringify(values)
    if (next === ranks) return
    ranks = next
    rows.replaceChildren(
      ...values.map(([who, status]) => {
        const li = document.createElement('li')
        const output = document.createElement('b')
        output.textContent = status
        li.append(who, output)
        return li
      }),
    )
  }
  function drawHUD(me) {
    const state = session.state
    const members = state.members
    const game = session.intent
    const friends = members.filter((p) => p.game === game)
    const leader = friends[0]?.id === net.id
    const connected = net.connected
    const show = !!me || !!game
    ui.hidden = !near && !show
    if (ui.hidden) return
    menu.hidden = show
    panel.hidden = !show
    if (!show) {
      for (const el of menu.querySelectorAll('[data-field]')) {
        const kind = el.dataset.field
        if (kind === 'team') {
          text(el, connected ? '队伍 ' + (net.peers.length + 1) : '组队')
          continue
        }
        const n = members.filter((p) => p.game === kind).length
        text(el, n ? names[kind] + ' · ' + n : names[kind])
      }
      return
    }
    text(top, names[game])
    text(label, connected ? '同场 ' + friends.length + ' 人' : '单人')
    ui.dataset.game = game
    if (!me) {
      text(title, '正在加入…')
      text(meter, '')
      text(hint, '')
      list([])
      bar(0)
      display()
      return
    }
    if (game === 'football') {
      const b = state.ball,
        team = me.team
      const u = b.u - coords.u,
        v = b.v - coords.v
      text(title, '青队 ' + b.score[0] + '  :  ' + b.score[1] + ' 橙队')
      const towards = 52.5 * team - coords.u
      const goal =
        bearing(towards, -coords.v, coords.angle) + ' 球门 ' + Math.round(Math.hypot(towards, coords.v)) + ' m'
      text(
        meter,
        b.goal
          ? b.goal > 0
            ? '青队进球！'
            : '橙队进球！'
          : b.wait
            ? '界外球'
            : b.owner === net.id
              ? goal
              : bearing(u, v, coords.angle) + ' 足球 ' + Math.round(Math.hypot(u, v)) + ' m',
      )
      text(
        hint,
        (team > 0 ? '你在青队' : '你在橙队') +
          ' · ' +
          (b.goal
            ? '即将回到中场重新开球'
            : charging
              ? '蓄力 ' + Math.round(power() * 100) + '%　松开射门'
              : b.owner === net.id
                ? '拖动视角瞄准高亮球门'
                : '跑近自动带球，长按射门'),
      )
      bar(charging ? power() : b.owner === net.id ? 1 : 0)
      list([])
      display('pass', 'shoot')
    } else if (game === 'walk') {
      const done = me.distance === lengths.walk
      const waiting = friends.find((p) => !p.moving || p.age > 0.95)
      text(title, done ? '同行完成' : pause ? '已停下' : waiting ? '等候 ' + name(waiting.id) : '并肩同行')
      text(meter, Math.floor(me.distance) + ' / 120 m')
      text(
        hint,
        done ? '本次散步已结束' : friends.length > 1 ? '任意一人暂停，全队一起等候' : '队友进入体育场选择散步即可同行',
      )
      text(button('pause'), pause ? '继续同行' : '停下等候')
      bar(me.distance / lengths.walk)
      list([])
      if (done) display(...(leader ? ['again'] : []))
      else display('pause', 'team')
    } else {
      const { stage, elapsed } = state
      const results = stage === 'results'
      const countdown = stage === 'countdown'
      const lobby = stage === 'lobby'
      text(
        title,
        lobby
          ? me.slot + 1 + ' 道 · 等待发令'
          : countdown
            ? '预备　' + Math.ceil(-elapsed)
            : me.result
              ? '已冲线'
              : results
                ? '比赛结束'
                : secs(elapsed),
      )
      text(meter, me.result ? secs(me.result) : Math.floor(me.distance) + ' / 400 m')
      text(
        hint,
        lobby
          ? leader
            ? '等队友加入后发令，也可单人计时'
            : '由 ' + name(friends[0].id) + ' 发令'
          : results
            ? '成绩按冲线用时排列'
            : me.result
              ? '等待队友冲线'
              : (me.tired ? '恢复体力中' : '体力 ' + Math.round(me.stamina * 100) + '%') + ' · W 前进，Shift 冲刺',
      )
      bar(lobby ? 0 : me.stamina)
      text(button('go'), auto ? '停跑' : '自动跑')
      if (lobby) display('team', ...(leader ? ['start'] : []))
      else if (results) display(...(leader ? ['again'] : []))
      else display(...(me.result ? [] : ['go', 'sprint']))
      friends.sort((a, b) => b.distance - a.distance || a.result - b.result)
      list(
        (lobby || results || friends.length > 1 ? friends : []).map((p, i) => [
          (lobby ? p.slot + 1 + ' 道' : i + 1 + '.') + ' ' + name(p.id),
          lobby ? '就位' : p.result ? secs(p.result) : results ? '未完赛' : Math.floor(p.distance) + ' m',
        ]),
      )
    }
  }
  function update(dt, { enabled, forward, fast, yaw }) {
    gesture?.reset()
    lastUpdate = performance.now()
    const me = session.me
    near = enabled && insideStadium(pos.x, pos.z, 7)
    if (invitation && net.connected && net.hostId !== net.id && near) {
      start(invitation)
      invitation = null
    }
    if (active && (!me || !near || (lastPosition && Math.hypot(pos.x - lastPosition.x, pos.z - lastPosition.z) > 5)))
      leave()
    if (!active && me && session.intent && near) teleport(me)
    if (!near && session.intent) leave()
    const playing = active && session.me
    let input
    if (playing) {
      if (active === 'football') {
        if (restart && !session.state.ball.goal) teleport(playing)
        restart = !!session.state.ball.goal
        coords = fieldCoordinates(pos, yaw)
        if (Math.abs(coords.v) > 40 || Math.abs(coords.u) > 60) {
          leave()
          notify('已离开足球场')
        } else {
          input = coords
          if (shot) {
            shot.time += dt
            if (!shot.done && shot.time >= 0.16) {
              shot.done = true
              session.command('input', coords)
              session.command(shot.type, { power: shot.power })
            }
            if (shot.time >= durations.football) shot = undefined
          }
        }
      } else
        input = {
          moving: active === 'walk' ? !pause : forward > 0.18 || auto,
          sprint: active === 'race' && (fast || sprint),
        }
    }
    session.step(dt, input)
    reserved.clear()
    for (const p of session.state.members) {
      if (p.game === 'race') reserved.add(p.slot + 1)
      if (p.game === 'walk') {
        const lane = 8 - (p.slot * 0.91) / 1.22
        reserved.add(Math.floor(lane))
        reserved.add(Math.ceil(lane))
      }
    }
    const current = session.me
    if(!current?.result)recorded=false
    else if(active==='race'&&!recorded){recorded=true;onFinish?.(current.result)}
    pitch.draw(dt, session.state.ball, active === 'football' && current, near, session.state.members)
    drawHUD(current)
    if (!current || !active) return
    if (active === 'football') {
      lastPosition = { x: pos.x, z: pos.z }
      return
    }
    // Smooth 12 Hz snapshots without letting a client decide its own finish.
    const delta = current.distance - lastDistance
    lastDistance += delta < 0 || delta > 2 || current.result ? delta : delta * (1 - Math.exp(-dt * 28))
    lastPosition = trackPlace(current, lastDistance)
    return lastPosition
  }
  // Menus pause the main loop. A host studying elsewhere still needs to
  // referee the field, and a guest who leaves a key held should slow down.
  setInterval(() => {
    if (!net.connected || !session.state.members.length) return
    const now = performance.now()
    if (now - lastUpdate < 115) return
    session.step(Math.min(0.25, (now - lastUpdate) / 1000))
    lastUpdate = now
  }, 100)
  function pose() {
    if (!shot || !walker?.root) return
    gesture ??= createGesture(walker.root)
    gesture.apply('football', shot.time)
  }
  return {
    start,
    update,
    receive: session.receive,
    suspend,
    pose,
    get gesture() {
      return shot
    },
  }
}
