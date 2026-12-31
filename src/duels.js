import { makeId } from './crewLink.js'

const names = { tennis: '网球', pingpong: '乒乓球' }
const idle = [0, 0, false]
const validId = (value) => typeof value === 'string' && /^[A-HJ-NP-Z2-9]{12}$/.test(value)
const axis = (n) => n === -1 || n === 1 || n === 0
const validStick = (a) => Array.isArray(a) && a.length === 3 && axis(a[0]) && axis(a[1]) && typeof a[2] === 'boolean'
const count = (n) => Number.isSafeInteger(n) && n >= 0
const side = (n) => n === 1 || n === -1
const numbers = (obj, keys) => keys.every((k) => Number.isFinite(obj?.[k]) && Math.abs(obj[k]) < 1e5)
const point = (p) => numbers(p, ['x', 'y', 'z'])
const safeActor = (p) =>
  numbers(p, ['x', 'z', 'vx', 'vz', 'stroke']) && (p.stroke >= 1 || numbers(p, ['contactX', 'contactY', 'contactZ']))
const validSlot = (n) => Number.isInteger(n) && n >= 0 && n < 12
function outfit(o) {
  const index = (i) => (Number.isInteger(i) && i >= 0 && i < 32 ? i : 0)
  return { look: index(o?.look), face: index(o?.face), build: index(o?.build), pack: false }
}
function validState(s, sport) {
  if (
    !['ready', 'toss', 'live', 'point', 'final'].includes(s?.stage) ||
    ![s.rally, s.best, s.points, s.opponent].every(count) ||
    !side(s.server) ||
    !axis(s.winner) ||
    !numbers(s, ['age']) ||
    typeof s.cue !== 'boolean' ||
    !point(s.ball)
  )
    return false
  const b = s.ball
  if (s.stage === 'live' && (!count(b.bounces) || !numbers(b, ['vx', 'vy', 'vz']))) return false
  if (sport === 'tennis')
    return (
      s.difficulty === 'normal' &&
      safeActor(s.player) &&
      safeActor(s.cpu) &&
      side(b.side) &&
      typeof s.reason === 'string' &&
      s.reason.length < 32 &&
      (s.stage !== 'live' || numbers(b, ['xGoal', 'zGoal']))
    )
  return (
    s.level === 'normal' &&
    side(b.from) &&
    axis(s.spin) &&
    axis(s.aim) &&
    typeof s.result === 'string' &&
    s.result.length < 32 &&
    numbers(s, ['playerX', 'cpuX', 'swingAge', 'timeToHit']) &&
    (s.contact === null || (point(s.contact) && side(s.contact.from))) &&
    (s.stage !== 'live' || (numbers(b, ['goalX', 'goalZ']) && numbers(s, ['receiveX'])))
  )
}

// A 180 degree turn, not a reflection. Keep spin and local racket angles in the
// hitter's own frame, reverse the two horizontal world axes, then swap scores.
function rotate(p) {
  const q = { ...p }
  for (const k of ['x', 'z', 'vx', 'vz', 'side', 'from', 'xGoal', 'zGoal', 'goalX', 'goalZ', 'serviceBox'])
    if (k in q) q[k] = -p[k]
  return q
}
export function otherEnd(s) {
  const out = {
    ...s,
    points: s.opponent,
    opponent: s.points,
    server: -s.server,
    winner: s.winner === 0 ? 0 : -s.winner,
    ball: rotate(s.ball),
  }
  if (s.player) {
    out.player = rotate(s.cpu)
    out.cpu = rotate(s.player)
  } else {
    out.playerX = -s.cpuX
    out.cpuX = -s.playerX
    out.contact = s.contact && rotate(s.contact)
    out.spin = s.farSpin
    out.farSpin = s.spin
    out.aim = s.farAim
    out.farAim = s.aim
    if ('receiveX' in s) out.receiveX = -s.receiveX
  }
  return out
}

const turn = (s) => [s.stage, s.points, s.opponent, s.rally].join('/')

// Room members may play multiple independent matches. Pair only after both
// explicitly opt into the same sport, and bind every packet to one pairing.
// The lower ID referees. The other player can send controls, never a result.
export function createDuels(net, { notify = () => {}, getOutfit = () => ({}) } = {}) {
  let queue = null,
    game = null
  const invites = new Map()
  const send = (op, body) => net.send({ kind: 'duel', op, ...body })
  const announce = () => send('seek', { sport: queue.sport, ticket: queue.ticket })
  const stop = (reason = '', reply = true) => {
    const last = game
    game = queue = null
    if (!last) return
    if (reply) send('quit', { to: last.id, pair: last.pair })
    last.options.stop(reason)
  }
  function seek(options) {
    if (!net.connected || game || queue || !Object.hasOwn(names, options.sport)) return
    queue = { options, sport: options.sport, ticket: makeId(), pending: null, age: 0 }
    announce()
  }
  function start(id, pair, referee, slot, partner) {
    const { sport, options } = queue
    queue = null
    const local = options.begin(slot, outfit(partner), net.names.get(id), !referee)
    game = {
      id,
      pair,
      sport,
      options,
      referee,
      local,
      controls: idle,
      remote: idle,
      seq: 0,
      received: -1,
      silent: 0,
      delay: 0,
    }
    if (referee) frame()
  }
  function frame() {
    const t = game
    const state = otherEnd(t.local.state)
    send('frame', { to: t.id, pair: t.pair, seq: ++t.seq, state })
    t.delay = 0
    t.last = turn(state)
  }
  function input(press = false) {
    const t = game
    send('input', { to: t.id, pair: t.pair, seq: ++t.seq, controls: t.controls, press, turn: turn(t.local.state) })
    t.delay = 0
  }
  function receive(id, m) {
    if (m?.kind !== 'duel' || !net.peers.includes(id) || !net.connected) return
    if (m.op === 'seek') {
      if (game || !validId(m.ticket) || !Object.hasOwn(names, m.sport)) return
      if (!queue) {
        const last = invites.get(id)
        if (!last || (last.ticket !== m.ticket && Date.now() - last.time > 5000)) {
          invites.set(id, { ticket: m.ticket, time: Date.now() })
          notify((net.names.get(id) || '队友') + ' 想打' + names[m.sport] + ' · 进入同一运动后点「匹配队友」')
        }
      } else if (queue.sport === m.sport && net.id < id && !queue.pending) {
        const pair = makeId()
        queue.pending = { id, pair, age: 0 }
        send('offer', { to: id, ticket: m.ticket, sport: m.sport, pair, slot: queue.options.slot, outfit: getOutfit() })
      }
      return
    }
    if (m.to !== net.id || !validId(m.pair)) return
    if (
      m.op === 'offer' &&
      queue &&
      id < net.id &&
      !queue.pending &&
      m.ticket === queue.ticket &&
      m.sport === queue.sport &&
      validSlot(m.slot)
    ) {
      start(id, m.pair, false, m.slot, m.outfit)
      send('accept', { to: id, pair: m.pair, outfit: getOutfit() })
      return
    }
    if (m.op === 'accept' && queue?.pending?.id === id && queue.pending.pair === m.pair) {
      start(id, m.pair, true, queue.options.slot, m.outfit)
      return
    }
    const t = game
    if (!t || t.id !== id || t.pair !== m.pair) return
    if (m.op === 'quit') return stop('队友已离场，恢复陪练', false)
    if (!count(m.seq) || m.seq <= t.received) return
    if (t.referee && m.op === 'input' && validStick(m.controls)) {
      t.remote = m.controls
      if (m.press === true && m.turn === turn(otherEnd(t.local.state))) t.local.press(t.remote[0], -1)
    } else if (!t.referee && m.op === 'frame' && validState(m.state, t.sport)) {
      const before = t.local.state
      if (t.sport === 'pingpong' && m.state.stage === 'live') {
        if (m.state.rally > before.rally) t.options.sound?.('bat')
        else if (m.state.ball.bounces > before.ball.bounces) t.options.sound?.('table')
      }
      Object.assign(before, m.state)
    } else return
    t.received = m.seq
    t.silent = 0
  }
  function update(dt, controls) {
    if (queue) {
      if (!net.connected) {
        queue = null
        return
      }
      if (queue.pending && (queue.pending.age += dt) > 2) queue.pending = null
      if ((queue.age += dt) > 0.65) {
        queue.age = 0
        announce()
      }
      return
    }
    const t = game
    if (!t) return
    if (!net.peers.includes(t.id) || !net.connected || (t.silent += dt) > 12) return stop('队友连接中断，恢复陪练')
    t.delay += dt
    const changed = controls.some((n, i) => n !== t.controls[i])
    t.controls = controls
    if (t.referee) {
      const [x, z, held] = controls
      const remote = t.silent > 0.55 ? idle : t.remote
      if (t.sport === 'pingpong') {
        t.local.state.spin = z
        t.local.step(dt, x, held, x, remote)
      } else t.local.step(dt, x, z, held, remote)
      const s = t.local.state
      if (t.delay >= 1 / 30 || t.last !== [s.stage, s.opponent, s.points, s.rally].join('/')) frame()
    } else if (changed || t.delay > 0.09) input()
  }
  function press(controls) {
    if (!game) return
    game.controls = controls
    if (game.referee) game.local.press(controls[0], 1)
    else input(true)
  }
  return {
    seek,
    stop,
    update,
    receive,
    press,
    open: () => net.open(),
    get connected() {
      return net.connected
    },
    get waiting() {
      return !!queue
    },
    get active() {
      return !!game
    },
    get opponent() {
      return game?.id
    },
  }
}
