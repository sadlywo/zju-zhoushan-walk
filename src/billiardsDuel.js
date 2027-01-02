import { billiardsMatch, halfX, halfZ, shotLimit } from './billiards.js'

const between = (v, a, b) => Number.isFinite(v) && v >= a && v <= b
const cappedAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const validPoints = (p) => Number.isSafeInteger(p) && p >= 0 && p <= 5000
const turnLimit = 50

// The challenger adjudicates shots. The other client replays the actual
// physics immediately, then snaps to the authoritative resting positions.
export function billiardsDuel({ seat, send, sound, finish }) {
  const game = billiardsMatch(sound),
    s = game.s
  const state = { turn: 0, points: [0, 0], seconds: turnLimit, report: '彩球 100 分，黑 8 最后进袋，进球续杆' }
  let clock = 0,
    aimTime = 0,
    previous = '',
    pending = false,
    attempt = 0
  const mine = () => seat === state.turn && !pending
  function snapshot() {
    return {
      turn: state.turn,
      points: [...state.points],
      report: state.report,
      shots: s.shots,
      phase: s.phase,
      angle: cappedAngle(s.angle),
      balls: s.balls.map((b) => [b.x, b.z, b.down]),
    }
  }
  function apply(frame) {
    if (
      !frame ||
      ![0, 1].includes(frame.turn) ||
      !Array.isArray(frame.points) ||
      frame.points.length !== 2 ||
      !frame.points.every(validPoints) ||
      typeof frame.report !== 'string' ||
      !between(frame.angle, -Math.PI, Math.PI) ||
      !Number.isInteger(frame.shots) ||
      frame.shots !== s.shots ||
      !['won', 'lost', 'ready'].includes(frame.phase) ||
      !Array.isArray(frame.balls) ||
      frame.balls.length !== s.balls.length ||
      !frame.balls.every(
        (b) =>
          Array.isArray(b) && between(b[0], -halfX, halfX) && between(b[1], -halfZ, halfZ) && typeof b[2] === 'boolean',
      )
    )
      return
    for (let i = 0; i < s.balls.length; i++) {
      const [x, z, down] = frame.balls[i]
      Object.assign(s.balls[i], { x, z, down, sink: down ? 1 : 0, vx: 0, vz: 0 })
    }
    s.remaining = s.balls.filter((b) => b.n && b.n !== 8 && !b.down).length
    Object.assign(s, { phase: frame.phase, power: 0, angle: frame.angle })
    Object.assign(state, {
      turn: frame.turn,
      points: frame.points,
      report: frame.report.slice(0, 48),
      seconds: turnLimit,
    })
    pending = false
    clock = 0
    if (s.phase !== 'ready') finish()
  }
  function launch(data) {
    if (
      s.phase === 'rolling' ||
      data.shots !== s.shots ||
      !between(data.angle, -Math.PI, Math.PI) ||
      !between(data.power, 0.16, 1)
    )
      return false
    if (s.phase === 'ready') game.charge()
    s.angle = data.angle
    s.power = data.power
    if (!game.strike()) return false
    pending = seat !== 0
    attempt = s.shots
    clock = 0
    return true
  }
  function strike() {
    if (!mine() || s.phase !== 'charging') return
    const args = { shots: s.shots, power: s.power, angle: cappedAngle(s.angle) }
    if (!seat) {
      if (launch(args)) send('strike', args)
    } else {
      game.cancel()
      pending = true
      send('request', args)
    }
  }
  function settle() {
    const { made, foul, black } = s.last
    const i = state.turn
    const gain = foul ? -30 : made * 100 + (25 * made * (made - 1)) / 2 + (black ? 200 : 0)
    state.points[i] = Math.max(0, state.points[i] + gain)
    const keep = made && !foul
    if (!keep) state.turn = 1 - i
    state.report =
      '第 ' +
      s.shots +
      ' 杆 · ' +
      (foul ? '犯规 −30 分' : gain ? '进袋 +' + gain + ' 分' : '未进球') +
      (s.phase === 'ready' ? (keep ? ' · 续杆' : ' · 换人') : '')
    clock = 0
    state.seconds = turnLimit
    send('table', snapshot())
    if (s.phase !== 'ready') finish()
  }
  function receive(i, op, data) {
    if (
      i === state.turn &&
      op === 'aim' &&
      data.shots === s.shots &&
      between(data.angle, -Math.PI, Math.PI) &&
      s.phase !== 'rolling' &&
      between(data.power, 0, 1)
    ) {
      s.angle = data.angle
      s.power = data.power
      return
    }
    if (!seat) {
      if (i === state.turn && op === 'request' && launch(data))
        send('strike', { shots: data.shots, angle: data.angle, power: data.power })
    } else if (!i) {
      if (op === 'strike') launch(data)
      if (op === 'table' && attempt === s.shots) apply(data)
    }
  }
  function update(dt) {
    const rolling = s.phase === 'rolling'
    game.update(dt)
    if (rolling) {
      if (!seat && s.phase !== 'rolling') settle()
      return
    }
    clock += dt
    state.seconds = Math.max(0, Math.ceil(turnLimit - clock))
    if (!seat && clock >= turnLimit) {
      game.cancel()
      state.turn = 1 - state.turn
      state.report = '本杆超时 · 换人'
      s.power = clock = 0
      state.seconds = turnLimit
      send('table', snapshot())
      return
    }
    if (mine()) {
      aimTime += dt
      const pose = s.angle.toFixed(4) + ' ' + s.power.toFixed(2)
      if (aimTime > 0.11 && pose !== previous) {
        previous = pose
        aimTime = 0
        send('aim', { shots: s.shots, angle: cappedAngle(s.angle), power: s.power })
      }
    }
  }
  return { game, state, mine, update, strike, receive, limit: shotLimit }
}
