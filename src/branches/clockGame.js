const keys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']
const labels = ['上', '右', '下', '左']
const numerals = ['XII', 'III', 'VI', 'IX']

let bellEnabled = true

// A single bronze strike, with rapidly fading, inharmonic upper partials.
// Reuse the same short buffer for every direction, only during observation.
function createBell(toggle) {
  const Audio = window.AudioContext || window.webkitAudioContext
  let context, strike, source
  function stop() {
    source?.stop()
    source?.disconnect()
    source = null
  }
  function close() {
    stop()
    context?.close().catch(() => {})
    context = strike = null
  }
  function display() {
    toggle.setAttribute('aria-pressed', String(bellEnabled && !toggle.disabled))
    toggle.title = toggle.disabled ? '当前浏览器无法播放钟声' : bellEnabled ? '关闭钟声' : '开启钟声'
  }
  function unavailable() {
    close()
    toggle.disabled = true
    display()
  }
  function activate() {
    if (!bellEnabled || toggle.disabled) return
    try {
      context ??= new Audio()
      if (context.state === 'suspended') context.resume().catch(unavailable)
      if (strike) return
      const rate = context.sampleRate
      strike = context.createBuffer(1, Math.floor(rate * 0.66), rate)
      const data = strike.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        const t = i / rate
        const phase = 2 * Math.PI * 368 * t
        data[i] =
          Math.min(1, t / 0.005) *
          (0.077 * Math.sin(phase) * Math.exp(-9 * t) +
            0.032 * Math.sin(2.04 * phase) * Math.exp(-14 * t) +
            0.017 * Math.sin(3.18 * phase) * Math.exp(-27 * t) +
            0.008 * Math.sin(5.43 * phase) * Math.exp(-45 * t))
      }
    } catch {
      unavailable()
    }
  }
  toggle.disabled = !Audio
  display()
  toggle.onclick = () => {
    bellEnabled = !bellEnabled
    display()
    if (bellEnabled) activate()
    else stop()
  }
  return {
    activate,
    close,
    ring() {
      if (!bellEnabled || !strike) return
      try {
        stop()
        const next = context.createBufferSource()
        next.buffer = strike
        next.connect(context.destination)
        next.start()
        source = next
      } catch {
        unavailable()
      }
    },
  }
}

// Skip the preceding direction so that two flashes never read as one long flash.
export function clockGame(level, random = Math.random) {
  const sequence = [Math.floor(random() * 4)]
  while (sequence.length < 3 + level) {
    sequence.push((sequence.at(-1) + 1 + Math.floor(random() * 3)) % 4)
  }
  let phase = 'ready',
    next = 0,
    points = 100
  const charge = (cost) => {
    points = Math.max(1, points - cost)
  }
  return {
    sequence,
    get next() {
      return next
    },
    get points() {
      return points
    },
    get phase() {
      return phase
    },
    watch() {
      if (phase === 'watching' || phase === 'done') return false
      if (phase === 'answer') charge(10)
      phase = 'watching'
      return true
    },
    ready() {
      if (phase === 'watching') phase = 'answer'
    },
    press(i) {
      if (phase !== 'answer' || !Number.isInteger(i) || !keys[i]) return
      if (sequence[next] !== i) {
        charge(5)
        return false
      }
      if (++next === sequence.length) phase = 'done'
      return true
    },
  }
}

const marks = Array.from(
  { length: 60 },
  (_, n) =>
    `<path transform="rotate(${n * 6})" d="M0 -138v${n % 5 ? 4 : 10}" stroke-width="${n % 5 ? 1 : 2.8}"/>`,
).join('')

const dial = `
  <svg viewBox="-160 -160 320 320" aria-hidden="true">
    <circle r="151" fill="#473525" stroke="#bc8850" stroke-width="3"/>
    <circle r="145" fill="#fbefcc" stroke="#f6d798" stroke-width="5"/>
    <circle r="140" stroke="#ad844c" fill="none"/>
    <g stroke="#845531">${marks}</g>
    <circle r="122" fill="none" stroke="#b4874b"/>
    <circle r="55" stroke="#be975e" fill="#efdfb8"/>
    <circle r="51" stroke="#caab76" fill="none"/>
    ${[45, 135, 225, 315]
      .map(
        (angle) => `
      <g transform="rotate(${angle})" fill="#a77b47">
        <path d="M0 -74l-5 -20 5 -19 5 19z"/>
        <circle cy="-66" r="2.5"/>
        <path d="M-8 -89l-6 -10 2 14 9 5zM8 -89l6 -10-2 14-9 5z"/>
      </g>`,
      )
      .join('')}
    <g class="echoHand">
      <path d="M0 -48L6 -27 2 -21 2 23 0 33-2 23-2 -21-6 -27Z" fill="#763e23"/>
      <circle r="9" fill="#a5642f" stroke="#57381c" stroke-width="2"/>
      <circle r="3.5" fill="#fff0ae"/>
    </g>
  </svg>`

export function playClock(area, level, story, finish) {
  const game = clockGame(level)
  const length = game.sequence.length
  area.innerHTML = `
    <p>${story.rules}</p>
    <div class="echoDial" role="group" aria-label="钟盘">
      ${dial}
      ${numerals
        .map(
          (label, i) => `<button data-direction="${i}" aria-label="${labels[i]} · ${label}" disabled>
        <span>${label}</span><i aria-hidden="true"></i></button>`,
        )
        .join('')}
    </div>
    <div class="echoTrail" aria-hidden="true">${'<span></span>'.repeat(length)}</div>
    <div class="gameTools">
      <div><small class="echoScore"></small><div role="status">准备好后开始观察</div></div>
      <button class="echoBell" aria-label="钟声音效">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 2v2M5.5 11a6.5 6.5 0 0 1 13 0c0 5 2 5 2 7h-17c0-2 2-2 2-7M10 21q2 2 4 0"/>
          <path class="muted" d="M3 3l18 18"/>
        </svg>
      </button>
      <button class="clue">开始观察</button>
    </div>`

  const tip = area.querySelector('[role=status]')
  const score = area.querySelector('.echoScore')
  const toggle = area.querySelector('.echoBell')
  const bell = createBell(toggle)
  const start = area.querySelector('.clue')
  const hand = area.querySelector('.echoHand')
  const buttons = area.querySelectorAll('[data-direction]')
  const slots = area.querySelectorAll('.echoTrail span')
  let timer
  function point(i, state) {
    hand.setAttribute('transform', `rotate(${i === null ? -45 : i * 90})`)
    buttons.forEach((button, n) => {
      button.className = n === i ? state : ''
    })
  }
  function progress() {
    score.textContent = `${game.next} / ${length} 次　·　${game.points} 分`
    slots.forEach((slot, i) => {
      slot.className = i < game.next ? 'filled' : ''
      slot.textContent = i < game.next ? numerals[game.sequence[i]] : ''
    })
  }
  function prompt() {
    tip.textContent = `轮到你了，按第 ${game.next + 1} 个方位`
  }
  function watch() {
    if (!game.watch()) return
    bell.activate()
    clearTimeout(timer)
    area.focus({ preventScroll: true })
    start.disabled = true
    start.textContent = '观察中'
    buttons.forEach((b) => {
      b.disabled = true
    })
    progress()
    function flash(index) {
      if (index === length) {
        game.ready()
        start.textContent = '重播 −10'
        start.disabled = false
        buttons.forEach((b) => {
          b.disabled = false
        })
        return prompt()
      }
      const i = game.sequence[index]
      tip.textContent = `第 ${index + 1} 次亮起 · ${labels[i]} ${numerals[i]}`
      point(i, 'lit')
      bell.ring()
      timer = setTimeout(
        () => {
          point(null)
          timer = setTimeout(() => flash(index + 1), 190)
        },
        720 - level * 75,
      )
    }
    flash(0)
  }
  function choose(i) {
    const correct = game.press(i)
    if (correct === undefined) return
    clearTimeout(timer)
    if (game.phase === 'done') return finish(game.points)
    point(i, correct ? 'correct' : 'wrong')
    progress()
    if (correct) prompt()
    else tip.textContent = `再试第 ${game.next + 1} 个方位 −5`
    timer = setTimeout(() => point(null), 320)
  }
  progress()
  point(null)
  start.onclick = watch
  buttons.forEach((b, i) => {
    b.onclick = () => choose(i)
  })
  area.onkeydown = (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return
    const i = keys.indexOf(event.key)
    if (i >= 0) {
      event.preventDefault()
      if (!event.repeat) choose(i)
    } else if (event.target !== toggle && game.phase === 'ready' && ['Enter', 'Space'].includes(event.code)) {
      event.preventDefault()
      if (!event.repeat) watch()
    }
  }
  return () => {
    clearTimeout(timer)
    bell.close()
  }
}
