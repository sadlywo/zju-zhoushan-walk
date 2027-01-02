import { crewLimit } from './crewLink.js'
import { fieldPoint, runningLane, STRAIGHT } from './stadium.js'

// Keep all three events in the same metres and axes as the painted oval and goals.
const lanes = Array.from({ length: 8 }, (_, i) => runningLane(i + 1))
const [cx, cz] = fieldPoint(0, 0)
const [ux, uz] = fieldPoint(1, 0)
const c = ux - cx,
  s = cz - uz
const heading = Math.atan2(c, s)
const radius = 0.11
const bounded = (n, max) => Number.isFinite(n) && Math.abs(n) <= max
export const events = ['race', 'walk', 'football']
export const lengths = { race: 400, walk: 120 }

export function fieldCoordinates(pos, yaw) {
  const x = pos.x - cx,
    z = pos.z - cz
  return { u: c * x - s * z, v: s * x + c * z, angle: Math.atan2(Math.sin(yaw - heading), Math.cos(yaw - heading)) }
}
export function trackPlace(member, distance = member.distance) {
  const race = member.game === 'race'
  // Stagger starts so every runner covers exactly 400 m and finishes on
  // the painted stripe. Co-walkers instead share the same tangent throughout.
  const lane = race ? lanes[member.slot] : lanes[7]
  const start = race ? 2 * STRAIGHT + lane.length - lengths.race : 0
  const point = { speed: member.speed }
  const angle = lane.sample((start + distance) % lane.length, point)
  if (!race) {
    const offset = member.slot * 0.91
    point.x += Math.cos(angle) * offset
    point.z -= Math.sin(angle) * offset
  }
  point.yaw = Math.PI - angle
  return point
}
export function kickOff(player) {
  const [x, z] = fieldPoint(player.u, player.v)
  return { x, z, yaw: heading + player.angle }
}
export function formation(state, player) {
  const same = state.members.filter((m) => m.game === 'football' && m.team === player.team)
  const row = same.indexOf(player)
  return {
    u: -player.team * (row ? (row >= 3 ? 10 : 5) : 1),
    v: [player.team > 0 ? 0 : 1.45, -3, 3][row] ?? 0,
    angle: player.team > 0 ? 0 : Math.PI,
  }
}

export function newBall() {
  return { u: 0, v: 0, h: radius, du: 0, dv: 0, dh: 0, lock: 0, wait: 0, goal: 0, score: [0, 0], owner: '' }
}
export function newField() {
  return { members: [], stage: 'lobby', elapsed: 0, ball: newBall() }
}
const includes = (state, game) => state.members.some((m) => m.game === game)
const first = (state, game) => state.members.find((m) => m.game === game)

function remove(state, m) {
  state.members.splice(state.members.indexOf(m), 1)
  if (m.id === state.ball.owner) state.ball.owner = ''
  if (!includes(state, 'football')) state.ball = newBall()
  if (!includes(state, 'race')) {
    state.stage = 'lobby'
    state.elapsed = 0
  }
}
function join(state, id, game) {
  if (state.members.length >= crewLimit || !events.includes(game) || (game === 'race' && state.stage !== 'lobby'))
    return false
  const group = state.members.filter((m) => m.game === game)
  const slot = lanes.findIndex((_, i) => group.every((m) => m.slot !== i))
  const m = { id, game, slot, age: 0 }
  state.members.push(m)
  if (game === 'football') {
    const team = group.reduce((n, p) => n + p.team, 0) > 0 ? -1 : 1
    m.team = team
    Object.assign(m, formation(state, m))
  } else {
    const distance = game === 'walk' ? (group[0]?.distance ?? 0) : 0
    Object.assign(m, {
      distance,
      speed: 0,
      moving: game === 'walk',
      sprint: false,
      stamina: 1,
      tired: false,
      result: 0,
    })
  }
  return true
}

function shot(state, m, pass, power) {
  const b = state.ball
  if (b.wait > 0 || b.lock > 0 || b.h > 0.85 || Math.hypot(m.u - b.u, m.v - b.v) > 1.65) return false
  let angle = m.angle
  let speed = 17 + power * 13
  if (pass) {
    // Select the most aligned teammate, preferring short ground passes.
    let best = 0.15
    for (const p of state.members) {
      if (p === m || p.game !== 'football' || p.team !== m.team) continue
      const distance = Math.hypot(p.u - b.u, p.v - b.v)
      const aim = Math.atan2(p.v - b.v, p.u - b.u)
      const weight = Math.cos(aim - m.angle) - distance / 135
      if (weight > best) {
        best = weight
        angle = aim
        speed = Math.min(23, Math.sqrt(16 + distance * 8.4))
      }
    }
    if (best === 0.15) speed = 11.5
  } else {
    const goalAngle = Math.atan2(-b.v, 52.5 * m.team - b.u)
    const delta = Math.atan2(Math.sin(goalAngle - angle), Math.cos(goalAngle - angle))
    if (Math.abs(delta) < 0.16) angle += delta * 0.82
  }
  Object.assign(b, {
    du: speed * Math.cos(angle),
    dv: speed * Math.sin(angle),
    dh: pass ? 0.4 : 1.3 + 3.9 * power,
    lock: 0.29,
    owner: '',
  })
  return true
}

// The server accepts input, not client-supplied scores or lap times.
export function changeField(state, id, cmd) {
  const m = state.members.find((p) => p.id === id)
  if (cmd?.type === 'join') return !m && join(state, id, cmd.game)
  if (!m || !cmd) return false
  if (cmd.type === 'leave') {
    remove(state, m)
    return true
  }
  if (cmd.type === 'start' && m === first(state, 'race') && state.stage === 'lobby') {
    state.stage = 'countdown'
    state.elapsed = -3
    return true
  }
  if (cmd.type === 'again' && m.game === 'race' && m === first(state, 'race') && state.stage === 'results') {
    for (const p of state.members)
      if (p.game === 'race')
        Object.assign(p, { distance: 0, speed: 0, stamina: 1, tired: false, result: 0, moving: false, sprint: false })
    state.stage = 'lobby'
    state.elapsed = 0
    return true
  }
  if (cmd.type === 'again' && m === first(state, 'walk') && m.distance === lengths.walk) {
    for (const p of state.members) if (p.game === 'walk') p.distance = 0
    return true
  }
  if (m.game === 'football') {
    if (cmd.type === 'input' && bounded(cmd.u, 90) && bounded(cmd.v, 48) && bounded(cmd.angle, Math.PI)) {
      Object.assign(m, { u: cmd.u, v: cmd.v, angle: cmd.angle, age: 0 })
      return true
    }
    if (cmd.type === 'shoot' && Number.isFinite(cmd.power) && cmd.power >= 0 && cmd.power <= 1)
      return shot(state, m, false, cmd.power)
    if (cmd.type === 'pass') return shot(state, m, true, 0)
  } else if (cmd.type === 'input' && typeof cmd.moving === 'boolean' && typeof cmd.sprint === 'boolean') {
    Object.assign(m, { moving: cmd.moving, sprint: cmd.sprint, age: 0 })
    return true
  }
  return false
}

function rollBall(b, players, dt) {
  if (b.wait > 0) {
    b.wait = Math.max(0, b.wait - dt)
    if (!b.wait) {
      b.h = radius
      if (b.goal) {
        b.u = 0
        b.v = b.goal > 0 && players.some((p) => p.game === 'football' && p.team === -1) ? 1.45 : 0
      }
      b.goal = 0
    }
    return
  }
  b.lock = Math.max(0, b.lock - dt)
  let near
  if (!b.lock && b.h < 0.52 && Math.hypot(b.du, b.dv) < 21) {
    let closest = 1.17
    for (const p of players) {
      if (p.game !== 'football' || p.age > 1) continue
      const d = Math.hypot(p.u - b.u, p.v - b.v) - (p.id === b.owner ? 0.14 : 0)
      if (d < closest) {
        closest = d
        near = p
      }
    }
  }
  b.owner = near?.id ?? ''
  if (near) {
    const gain = 1 - Math.exp(-24 * dt)
    b.u += (near.u + 0.69 * Math.cos(near.angle) - 0.27 * Math.sin(near.angle) - b.u) * gain
    b.v += (near.v + 0.69 * Math.sin(near.angle) + 0.27 * Math.cos(near.angle) - b.v) * gain
    b.du = b.dv = b.dh = 0
    b.h = radius
  } else {
    b.u += b.du * dt
    b.v += b.dv * dt
    b.h += (b.dh - 4.905 * dt) * dt
    b.dh -= 9.81 * dt
    const speed = Math.hypot(b.du, b.dv)
    let drag = Math.exp(-0.007 * speed * dt)
    if (b.h <= radius) {
      b.h = radius
      b.dh = b.dh < -0.9 ? -b.dh * 0.5 : 0
      drag = b.dh ? 0.87 : Math.max(0, 1 - (3.6 * dt) / Math.max(speed, 0.01))
    }
    b.du *= drag
    b.dv *= drag
    if (!b.lock && b.h < 1.72 && speed > 5)
      for (const p of players) {
        if (p.game !== 'football' || p.age > 1) continue
        const dx = b.u - p.u,
          dz = b.v - p.v,
          dist = Math.hypot(dx, dz)
        if (dist >= 0.38 || dist <= 0.0001) continue
        const impact = (dx * b.du + dz * b.dv) / (dist * dist)
        if (impact >= 0) continue
        b.du = (b.du - 1.7 * impact * dx) * 0.57
        b.dv = (b.dv - 1.7 * impact * dz) * 0.57
        b.dh *= 0.4
        b.lock = 0.18
        break
      }
  }
  const x = Math.abs(b.u),
    z = Math.abs(b.v)
  if (
    x >= 52.34 &&
    b.du * b.u > 0 &&
    ((Math.abs(z - 3.66) < 0.17 && b.h < 2.61) || (Math.abs(b.h - 2.44) < 0.17 && z < 3.83))
  ) {
    b.u = Math.sign(b.u) * 52.32
    b.du *= -0.65
    b.lock = 0.15
  } else if (x > 52.5 + radius || z > 34 + radius) {
    if (x > 52.5 + radius && z < 3.49 && b.h < 2.27) {
      b.goal = Math.sign(b.u)
      b.score[b.goal > 0 ? 0 : 1]++
      b.wait = 2
    } else {
      b.v = Math.sign(b.v) * Math.min(z, 33)
      b.u = Math.sign(b.u) * Math.min(x, 51)
      b.wait = 0.6
    }
    b.du = b.dv = b.dh = 0
    b.owner = ''
  }
}

function run(state, dt) {
  if (state.stage === 'lobby' || state.stage === 'results') return
  state.elapsed += dt
  if (state.elapsed < 0) return
  if (state.stage === 'countdown') {
    dt = Math.min(dt, state.elapsed)
    state.stage = 'running'
  }
  let firstTime = Infinity,
    finished = true
  for (const m of state.members) {
    if (m.game !== 'race') continue
    if (!m.result) {
      const move = m.moving && m.age < 0.8
      const sprint = move && m.sprint && !m.tired
      const target = move ? (sprint ? 10.4 : 7.45) : 0
      m.stamina = Math.max(0, Math.min(1, m.stamina + dt * (sprint ? -0.13 : 0.054)))
      if (m.stamina === 0) m.tired = true
      if (m.stamina > 0.27) m.tired = false
      m.speed += (target - m.speed) * (1 - Math.exp(-dt * (move ? 3.5 : 7)))
      m.distance += m.speed * dt
      if (m.distance >= lengths.race) {
        m.result = state.elapsed - (m.distance - lengths.race) / m.speed
        m.distance = lengths.race
        m.speed = 0
      }
    }
    finished &&= m.result > 0
    if (m.result) firstTime = Math.min(firstTime, m.result)
  }
  if (finished || state.elapsed > firstTime + 25 || state.elapsed > 180) {
    state.stage = 'results'
    for (const p of state.members) if (p.game === 'race') p.speed = 0
  }
}

export function tickField(state, dt) {
  if (!state.members.length || !Number.isFinite(dt) || dt <= 0) return
  dt = Math.min(dt, 0.25)
  const walkers = state.members.filter((m) => m.game === 'walk')
  const walking = walkers.every((m) => m.moving && m.age < 0.95)
  const football = includes(state, 'football')
  // A fast ball should not skip the 12 cm posts in a slow frame.
  const count = Math.ceil(dt * 120),
    step = dt / count
  for (let i = 0; i < count; i++) {
    run(state, step)
    if (football) rollBall(state.ball, state.members, step)
    for (const m of walkers) {
      m.speed = walking && m.distance < lengths.walk ? 1.58 : 0
      m.distance = Math.min(lengths.walk, m.distance + m.speed * step)
    }
  }
  for (const m of state.members) m.age = Math.min(m.age + dt, 30)
}

export function validField(state) {
  if (!state || !['lobby', 'countdown', 'running', 'results'].includes(state.stage) || !bounded(state.elapsed, 181))
    return false
  const b = state.ball
  if (!b || ![b.u, b.v, b.h, b.du, b.dv, b.dh, b.wait, b.lock].every((n) => bounded(n, 80))) return false
  if (!Array.isArray(b.score) || b.score.length !== 2 || !b.score.every((n) => Number.isSafeInteger(n) && n >= 0))
    return false
  if (![-1, 0, 1].includes(b.goal) || typeof b.owner !== 'string') return false
  if (!Array.isArray(state.members) || state.members.length > crewLimit) return false
  const ids = new Set(),
    slots = new Set()
  for (const m of state.members) {
    if (
      !m ||
      !events.includes(m.game) ||
      typeof m.id !== 'string' ||
      m.id.length > 30 ||
      ids.has(m.id) ||
      !Number.isInteger(m.slot) ||
      m.slot < 0 ||
      m.slot >= crewLimit ||
      slots.has(m.game + m.slot) ||
      !bounded(m.age, 30)
    )
      return false
    ids.add(m.id)
    slots.add(m.game + m.slot)
    if (m.game === 'football') {
      if (![-1, 1].includes(m.team) || !bounded(m.u, 90) || !bounded(m.v, 48) || !bounded(m.angle, Math.PI))
        return false
    } else if (
      !bounded(m.distance, lengths[m.game]) ||
      m.distance < 0 ||
      !bounded(m.result, 181) ||
      !bounded(m.speed, 11) ||
      !bounded(m.stamina, 1) ||
      typeof m.moving !== 'boolean' ||
      typeof m.tired !== 'boolean'
    )
      return false
  }
  return true
}
