import { billiardsMatch, shotLimit } from './billiards.js'
import { billiardsRoom } from './billiardsRoom.js'
import { swimmingMatch, rivalTime, raceLength, turnWindow } from './swimming.js'
import { swimmingPool } from './swimmingPool.js'
import { gymMatchPanel } from './gymMatchPanel.js'
import './gymGames.css'

function soundEffects() {
  let audio,
    last = -1
  function enable() {
    if (!window.AudioContext) return
    try {
      audio ??= new AudioContext()
      if (audio.state === 'suspended') audio.resume()
    } catch {}
  }
  function hit(kind, speed) {
    if (!audio || audio.state !== 'running') return
    const t = audio.currentTime
    if (t - last < 0.029 && kind === 'clack') return
    last = t
    const oscillator = audio.createOscillator(),
      level = audio.createGain()
    const freq = { cue: 483, clack: 932, bank: 281, drop: 144, stroke: 321, push: 180 }[kind]
    const duration = kind === 'stroke' || kind === 'push' ? 0.14 : kind === 'drop' ? 0.112 : 0.058
    oscillator.type = kind === 'clack' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(freq, t)
    oscillator.frequency.exponentialRampToValueAtTime(freq * 0.23, t + duration)
    level.gain.setValueAtTime(Math.min(0.097, speed * 0.062), t)
    level.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    oscillator.connect(level).connect(audio.destination)
    oscillator.start()
    oscillator.stop(t + duration)
  }
  return { enable, hit }
}
const codeFor = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1, Space: 0 }
export function createGymGames({ scene, entry, onExit, net, notify, join }) {
  const ui = document.createElement('section')
  ui.id = 'gymGames'
  ui.hidden = true
  ui.setAttribute('aria-label', '体育馆练习')
  ui.innerHTML = `
    <div class="ggAim"></div>
    <aside class="ggBoard">
      <span></span><b></b><small></small>
      <div class="ggRace"><i></i><i></i></div>
    </aside>
    <div class="ggButtons">
      <button data-gg="league" hidden>联机比赛</button>
      <button data-gg="view"></button><button data-gg="retry">重来</button><button data-gg="exit">退出 <kbd>E</kbd></button>
    </div>
    <div class="ggPrompt"><b role="status"></b><span></span><div class="ggMeter"><i></i></div></div>
    <div class="ggInputs">
      <button data-axis="-1"><span></span><kbd>A</kbd></button>
      <button data-axis="0"><span></span><kbd>空格</kbd></button>
      <button data-axis="1"><span></span><kbd>D</kbd></button>
    </div>
    <div class="ggLanes" hidden></div>
    <div class="ggLobby" hidden></div>
    <div class="ggFinish" hidden><b></b><strong></strong><p></p><small></small>
     <div><button data-gg="retry">再来一次</button><button data-gg="exit">回到门厅</button></div>
    </div>`
  document.body.append(ui)
  const view = (q) => ui.querySelector(q),
    input = (n) => view('[data-axis="' + n + '"]')
  const end = view('.ggFinish'),
    meter = view('.ggMeter i'),
    race = view('.ggRace'),
    aim = view('.ggAim')
  const sound = soundEffects(),
    held = new Map(),
    rooms = {}
  let game,
    room,
    swim,
    camera,
    fov,
    angleAge = 0,
    mode = 0,
    chargeOwner
  const online = gymMatchPanel(ui, net, {
    notify,
    join,
    clear,
    reset,
    sound: sound.hit,
    activate(newGame, race) {
      held.clear()
      if (race) {
        room.root.visible = false
        rooms.league ??= swimmingPool(scene, entry, true)
        room = rooms.league
        room.root.visible = true
      }
      game = newGame
      mode = 0
      draw()
    },
  })
  const channel = online.channel
  function show(selector, t) {
    const el = view(selector)
    if (el.textContent !== t) el.textContent = t
  }
  function clear() {
    held.clear()
    chargeOwner = null
    game?.cancel?.()
    angleAge = 0
  }
  function reset() {
    clear()
    if (swim && room !== rooms.swim) {
      room.root.visible = false
      room = rooms.swim
      room.root.visible = true
    }
    race.hidden = !swim
    show('.ggBoard span', swim ? '自由泳　/　50 米折返' : '台球室　/　清台挑战')
    game = swim ? swimmingMatch(sound.hit) : billiardsMatch(sound.hit)
    mode = 0
    end.hidden = true
    draw()
  }
  function start(id) {
    swim = id === 'swim'
    rooms[id] ??= swim ? swimmingPool(scene, entry) : billiardsRoom(scene, entry)
    room = rooms[id]
    room.root.visible = true
    ui.hidden = false
    ui.dataset.sport = id
    aim.hidden = swim
    for (const i of [-1, 1])
      input(i).firstElementChild.textContent = swim ? (i < 0 ? '左划' : '右划') : i < 0 ? '↶ 左转' : '右转 ↷'
    reset()
  }
  function stop() {
    clear()
    if (camera) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (room) room.root.visible = false
    ui.hidden = true
    online.stop()
    room = camera = game = null
  }
  function press(id, n) {
    if (!game || !end.hidden || online.blocked()) return
    sound.enable()
    if (swim && channel.session) channel.session.match.stroke(n)
    else if (swim) n === 0 ? game.push() : game.paddle(n)
    else if (!n) {
      if (game.s.phase !== 'ready') return
      chargeOwner = id
      game.charge()
    } else if (game.s.phase === 'ready') {
      held.set(id, n)
      game.s.angle += n * 0.009
    }
    draw()
  }
  function release(id, cancel = false) {
    if (!game) return
    held.delete(id)
    if (!held.size) angleAge = 0
    if (chargeOwner === id) {
      chargeOwner = null
      if (cancel || online.blocked()) game.cancel()
      else if (channel.session) channel.session.match.strike()
      else game.strike()
    }
    draw()
  }
  function key(e) {
    if (!game) return false
    const k = e.code
    if (!(Object.hasOwn(codeFor, k) || k === 'KeyV' || k === 'KeyR')) return false
    e.preventDefault()
    if (!e.repeat) {
      if (k === 'KeyV') {
        mode = 1 - mode
        draw()
      } else if (k === 'KeyR' || (k === 'Space' && !end.hidden)) retry()
      else press(k, codeFor[k])
    }
    return true
  }
  window.addEventListener('keyup', (e) => {
    if (game && Object.hasOwn(codeFor, e.code)) release(e.code)
  })
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear()
  })
  function point(e) {
    if (!game || swim || mode === 1 || online.blocked()) return
    room.aimAt(game.s, camera, e.clientX / innerWidth, e.clientY / innerHeight)
  }
  aim.onpointerdown = (e) => {
    aim.setPointerCapture(e.pointerId)
    point(e)
  }
  aim.onpointermove = (e) => {
    if (aim.hasPointerCapture(e.pointerId)) point(e)
  }
  ui.oncontextmenu = (e) => e.preventDefault()
  for (const b of ui.querySelectorAll('[data-axis]')) {
    b.onpointerdown = (e) => {
      if (e.button !== 0) return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      press(e.pointerId, +b.dataset.axis)
    }
    b.onpointerup = (e) => release(e.pointerId)
    b.onlostpointercapture = (e) => release(e.pointerId, true)
  }
  function retry() {
    if (channel.session?.phase === 'ended') channel.leave()
    else if (!channel.session && !online.suspended()) reset()
  }
  ui.onclick = (e) => {
    const op = e.target.closest('button')?.dataset.gg
    if (op === 'exit') onExit()
    if (op === 'retry') retry()
    if (op === 'view') {
      mode = 1 - mode
      draw()
    }
  }
  function finish(s) {
    if (!end.hidden) return
    end.hidden = false
    clear()
    const score = swim ? +s.elapsed.toFixed(2) : s.score
    const key = 'zhoushan.gym.' + ui.dataset.sport
    let best = score
    try {
      const old = Number(localStorage.getItem(key))
      if (old > 0 && Number.isFinite(old)) best = (swim ? Math.min : Math.max)(old, score)
      localStorage.setItem(key, '' + best)
    } catch {}
    show('.ggFinish b', s.text)
    show('.ggFinish strong', score + (swim ? ' 秒' : ' 分'))
    show(
      '.ggFinish p',
      swim
        ? '折返 ' + s.split.toFixed(1) + ' 秒 · 连续命中 ' + s.best + ' 拍'
        : '进球 ' + (5 - s.remaining + (s.phase === 'won' ? 1 : 0)) + ' 颗 · 共 ' + s.shots + ' 杆',
    )
    show('.ggFinish small', '个人最佳 ' + best + (swim ? ' 秒' : ' 分'))
  }
  function draw() {
    const s = game.s
    if (ui.dataset.phase !== s.phase) ui.dataset.phase = s.phase
    if (!channel.session && (s.phase === 'won' || s.phase === 'lost')) return finish(s)
    if (channel.session?.phase === 'ended') return online.draw()
    show(
      '[data-gg="view"]',
      swim ? (mode ? '跟随' : channel.session?.match ? '全景' : '侧视') : mode ? '俯视' : '杆视角',
    )
    show('.ggPrompt b', s.text)
    if (swim) {
      const turn = s.phase === 'turn'
      show('.ggBoard b', s.travel.toFixed(1) + ' m　' + s.elapsed.toFixed(1) + ' s')
      show('.ggBoard small', '陪练 ' + s.rival.toFixed(1) + ' m　·　目标 ' + rivalTime + ' 秒')
      race.children[0].style.width = (s.travel / raceLength) * 100 + '%'
      race.children[1].style.width = (s.rival / raceLength) * 100 + '%'
      show('.ggPrompt span', turn ? '在金色指示条消失前蹬壁' : '左右交替 · 指示线进入绿色区域时再划下一次')
      for (const j of [-1, 1]) input(j).classList.toggle('ggNow', !turn && (!s.last || s.last !== j))
      input(0).classList.toggle('ggNow', turn)
      input(0).disabled = !turn
      for (const i of [-1, 1]) input(i).disabled = turn
      input(0).firstElementChild.textContent = turn ? '蹬壁' : '转身'
      meter.style.width = turn ? Math.max(0, 1 - s.age / turnWindow) * 100 + '%' : Math.min(1, s.age / 1.05) * 100 + '%'
    } else {
      show('.ggBoard b', s.score + ' 分　' + s.shots + ' / ' + shotLimit + ' 杆')
      show('.ggBoard small', '剩余彩球 ' + s.remaining + '　·　黑 8 最后进袋')
      const rolling = s.phase === 'rolling',
        power = s.phase === 'charging'
      show(
        '.ggPrompt span',
        power
          ? '松开击球 · 力量 ' + Math.floor(100 * s.power) + '%'
          : rolling
            ? '等待所有球停稳'
            : mode
              ? '左右微调 · 按住蓄力，松开击球'
              : '点球桌瞄准或左右微调 · 按住蓄力，松开击球',
      )
      input(0).firstElementChild.textContent = power ? '松开击球' : rolling ? '走球中' : '按住蓄力'
      for (const i of [-1, 0, 1]) input(i).disabled = rolling
      meter.style.width = s.power * 100 + '%'
    }
    online.draw()
  }
  function update(dt, lens) {
    if (!camera) {
      camera = lens
      fov = lens.fov
    }
    channel.update()
    if (online.blocked()) clear()
    if (!swim && held.size && game.s.phase === 'ready') {
      angleAge += dt
      let dx = 0
      for (const v of held.values()) dx += v
      game.s.angle += dt * Math.sign(dx) * Math.min(1.68, 0.115 + angleAge ** 2 * 2.12)
    }
    if (!channel.session && !online.suspended()) game.update(dt)
    room.render(game.s, lens, dt, mode, channel.session?.match?.lanes)
    draw()
  }
  return {
    start,
    stop,
    update,
    key,
    receive: channel.receive,
    get effort() {
      if (!game || !end.hidden || online.blocked()) return 0
      return swim ? (game.s.speed > 0.18 ? 1.54 : 0) : game.s.phase !== 'ready' || held.size ? 0.28 : 0
    },
  }
}
