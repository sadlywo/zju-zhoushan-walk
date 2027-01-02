import { Vector3 } from 'three'
import { launch, stepShot } from './court.js'

export const pointGoal = 7,
  gameSeconds = 120,
  clockSeconds = 16
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
export function courtPosition(court, p) {
  return (
    p &&
    Number.isFinite(p.x + p.y + p.z) &&
    court.contains(p, 0.6) &&
    court.along(p) > -0.65 &&
    Math.abs(p.y - court.floor) < 0.79
  )
}

// The organiser alone advances physics and decides turnovers, even for a
// guest's shot. Each possession carries a serial to reject delayed inputs.
export function halfCourt(court, players) {
  const roster = players.map((id, i) => ({ id, side: i % 2 }))
  const positions = new Map(),
    cooldowns = new Map()
  const state = {
    roster,
    phase: 'play',
    owner: players[0],
    points: [0, 0],
    turn: 1,
    clock: clockSeconds,
    remaining: gameSeconds,
    reason: '',
    winner: -1,
    ball: court.home.toArray(),
    event: '开球',
    eventId: 1,
  }
  let shot,
    pass,
    lost = 0,
    grace = 0.96,
    netTime = 0,
    phaseTime = 0,
    elapsed = 0
  const target = court.goals[1]
  const member = (id) => roster.find((r) => r.id === id)
  const side = (id) => member(id)?.side
  function update(id, p) {
    if (!member(id) || !courtPosition(court, p)) return false
    positions.set(id, new Vector3(p.x, court.floor, p.z))
    return true
  }
  function alert(text) {
    state.event = text
    state.eventId++
  }
  function end(reason, winner = -1) {
    state.phase = 'final'
    state.reason = reason
    state.winner = winner
    state.owner = ''
    state.turn++
    alert(reason)
  }
  function take(id, label) {
    if (!member(id)) return
    shot = pass = null
    lost = netTime = phaseTime = 0
    state.phase = 'play'
    state.turn++
    state.owner = id
    state.clock = clockSeconds
    grace = 0.88
    alert(label)
    const p = positions.get(id)
    if (p) state.ball = [p.x, p.y + 0.86, p.z]
  }
  function reset(side, why) {
    const next =
      roster.find((r) => r.side === side && positions.has(r.id)) || roster.find((r) => r.side === side)
    if (!next) return end('对方已离场', 1 - side)
    take(next.id, why)
  }
  function remove(id) {
    const i = roster.findIndex((p) => p.id === id)
    if (i < 0 || state.phase === 'final') return
    const [{ side: left }] = roster.splice(i, 1)
    positions.delete(id)
    if (!roster.some((r) => r.side === left)) return end('对方已离场', 1 - left)
    if (state.owner === id || pass?.to === id) reset(left, '队友接替')
  }
  function send(id, op, turn, power) {
    const p = positions.get(id)
    if (!p || state.phase === 'final' || state.turn !== turn) return false
    const owner = state.owner,
      origin = positions.get(owner)
    if (op === 'grab') {
      if (cooldowns.get(id) <= elapsed) cooldowns.delete(id)
      if (cooldowns.has(id) || (id === owner && state.phase !== 'rebound')) return false
      if (state.phase === 'play' && (!origin || grace > 0 || side(id) === side(owner))) return false
      if (state.phase === 'flight') return false
      cooldowns.set(id, elapsed + 0.87)
      const ball = new Vector3().fromArray(state.ball)
      if (state.phase === 'play' && distance(p, origin) <= 1.68) take(id, '抢断成功')
      else if (state.phase === 'pass' && side(id) !== side(owner) && distance(p, ball) < 1.16)
        take(id, '拦截传球')
      else if (state.phase === 'rebound' && distance(p, ball) < 1.96 && ball.y <= court.floor + 2.245)
        take(id, '抢到篮板')
      else return false
      return true
    }
    if (state.phase !== 'play' || owner !== id) return false
    if (op === 'pass') {
      const mates = roster
        .filter((r) => r.id !== id && r.side === side(id) && positions.has(r.id))
        .sort((a, b) => distance(p, positions.get(a.id)) - distance(p, positions.get(b.id)))
      if (!mates.length) return false
      const to = mates[0].id
      pass = { to, from: p.clone(), time: Math.max(0.28, distance(p, positions.get(to)) * 0.078) }
      state.phase = 'pass'
      state.turn++
      phaseTime = 0
      alert('传球')
      return true
    }
    if (op === 'shoot' && Number.isFinite(power) && power >= 0 && power <= 1) {
      // Release at arm height, just in front of the shooter's body.
      const start = target.rim.clone().sub(p).setY(0).normalize().multiplyScalar(0.29).add(p)
      start.y += 2.124
      shot = launch(start, court, target, power, p)
      state.phase = 'flight'
      state.turn++
      phaseTime = 0
      state.ball = start.toArray()
      return true
    }
    return false
  }
  function result() {
    if (Math.max(...state.points) < pointGoal && state.remaining > 0) return false
    if (state.points[0] === state.points[1]) return false
    end(state.remaining > 0 ? '达到目标分' : '时间到', Number(state.points[1] > state.points[0]))
    return true
  }
  function step(dt) {
    if (state.phase === 'final') return state
    dt = Math.min(0.2, Math.max(0, dt))
    elapsed += dt
    state.remaining = Math.max(0, state.remaining - dt)
    grace -= dt
    phaseTime += dt
    const p = positions.get(state.owner)
    if (state.phase === 'play') {
      state.clock = Math.max(0, state.clock - dt)
      if (!state.clock) reset(1 - side(state.owner), '进攻超时')
      else if (p)
        state.ball = [
          p.x + court.across.x * 0.404 + court.axis.x * 0.222,
          p.y + 0.159 + Math.abs(Math.sin(phaseTime * 4.77)) * 0.827,
          p.z + court.across.z * 0.404 + court.axis.z * 0.222,
        ]
    } else if (pass) {
      const q = positions.get(pass.to)
      const t = Math.min(1, phaseTime / pass.time)
      if (!q) reset(side(state.owner), '重新开球')
      else if (t >= 1) {
        const left = state.clock
        take(pass.to, '接球')
        state.clock = left
      } else {
        const ball = pass.from.clone().lerp(q, t)
        ball.y += 1.293 + 1.494 * t * (1 - t)
        state.ball = ball.toArray()
      }
    } else if (shot) {
      const scored = shot.scored
      stepShot(shot, dt)
      state.ball = shot.p.toArray()
      if (!scored && shot.scored) {
        state.points[side(state.owner)] += shot.scored
        alert('命中 +' + shot.scored)
      }
      if (shot.scored) {
        if ((netTime += dt) > 0.62 && !result()) reset(1 - side(state.owner), '交换球权')
      } else if (!court.contains(shot.p, 0.6) || court.along(shot.p) < -0.3) {
        reset(1 - side(state.owner), '篮球出界')
      } else if ((shot.v.y < 0 && shot.p.y <= court.floor + 2.217) || state.phase === 'rebound') {
        if (state.phase !== 'rebound') {
          state.phase = 'rebound'
          state.turn++
          alert('争抢篮板')
        }
        if ((lost += dt) > 3.41) {
          const nearest = roster
            .filter((r) => positions.has(r.id))
            .sort((a, b) => distance(positions.get(a.id), shot.p) - distance(positions.get(b.id), shot.p))[0]
          if (nearest) take(nearest.id, '最近球员捡球')
        }
      }
    }
    if (!shot && state.phase !== 'final') result()
    return state
  }
  return { state, step, send, update, remove }
}
