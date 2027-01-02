import { createCup, activeDrivers, settleCup, validCup, cupRoute } from './roadRaceCup.js'
import { roadCourses } from './roadRaceCourse.js'

// The existing crew connection relays reliable, ordered messages and assigns
// each sender's ID. Only the crew host owns the grid, clocks and leaderboard.
export const gridSize = 8
const timeout = 240
const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const between = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
const clean = (s) =>
  typeof s === 'string'
    ? Array.from(s.replace(/[<>&\p{C}]/gu, '').trim())
        .slice(0, 18)
        .join('')
    : ''
const order = { finished: 0, racing: 1, ready: 2, out: 3 }
const row = (id, name, car) => ({
  id,
  name: clean(name) || '同学',
  car: clean(car),
  state: 'ready',
  s: 0,
  passed: 0,
  t: 0,
  resets: 0,
  perfect: 0,
})
export const score = (p) => Math.max(0, p.t + p.resets * 3 - p.perfect * 0.8)
export const ranking = (rows) =>
  [...rows].sort(
    (a, b) =>
      order[a.state] - order[b.state] ||
      (a.state === 'finished' ? score(a) - score(b) : b.passed - a.passed || b.s - a.s),
  )

export function gridPoint(road, slot) {
  const p = road.at(0)
  const lane = [-1.52, 1.52, -4.56, 4.56][slot % 4]
  const back = slot < 4 ? 0 : 6.24
  p.x += lane * Math.cos(p.rot) - back * Math.sin(p.rot)
  p.z -= lane * Math.sin(p.rot) + back * Math.cos(p.rot)
  return { ...p, lane }
}
function validRow(p, road) {
  return (
    p &&
    typeof p.id === 'string' &&
    p.id.length <= 64 &&
    typeof p.name === 'string' &&
    typeof p.car === 'string' &&
    Object.hasOwn(order, p.state) &&
    integer(p.passed, 0, road.gates.length) &&
    between(p.s, 0, road.length + 0.01) &&
    between(p.t, 0, timeout + 1) &&
    integer(p.resets, 0, 10000) &&
    integer(p.perfect, 0, p.passed) &&
    (p.state !== 'finished' || p.passed === road.gates.length)
  )
}

export function createRaceRoom(net, { now = () => performance.now(), notify = () => {} } = {}) {
  let room,
    seat = '',
    round = 0,
    lastSent = 0,
    lastHost = 0,
    lastPing = 0,
    lastReport = 0,
    joinSince = 0,
    finalReport
  let offset = 0,
    rtt = Infinity
  const observed = new Map()
  const isHost = () => !!net?.connected && net.id === net.hostId
  const elapsed = () => (room ? (now() + offset - room.start) / 1000 : 0)
  const interval = () => (room?.phase === 'interval' ? Math.max(0, (room.cup.nextAt - now() - offset) / 1000) : 0)
  const mine = () => (seat && room?.id === seat ? room.rows.find((p) => p.id === net.id) : undefined)
  const send = (op, extra = {}) => net?.send({ kind: 'portRace', race: room?.id, op, leg: room?.cup?.leg, ...extra })
  const label = (id) => (id === net.id ? net.nickname : net.names.get(id))
  function clear() {
    room = undefined
    seat = ''
    offset = 0
    rtt = Infinity
    lastReport = lastPing = 0
    observed.clear()
    finalReport = null
  }
  function broadcast() {
    if (!room || !isHost()) return
    if (room.phase === 'race' && room.rows.every((p) => p.state !== 'racing')) {
      if (room.cup)
        settleCup(
          room.cup,
          room.rows,
          ranking(room.rows).filter((p) => p.state === 'finished'),
          score,
          now(),
        )
      room.phase = room.cup?.nextAt ? 'interval' : 'complete'
    }
    if (room.phase === 'interval' && activeDrivers(room.rows).length < 2) {
      room.phase = 'complete'
      room.cup.nextAt = 0
    }
    lastSent = now()
    send('state', {
      at: lastSent,
      start: room.start,
      route: room.route,
      assist: room.assist,
      phase: room.phase,
      rows: room.rows,
      cup: room.cup,
    })
  }
  function host(route, assist, car, championship = false) {
    if (!isHost() || (room && room.phase !== 'complete') || !roadCourses[route]) return false
    clear()
    const id = net.id + '-' + Math.round(now()) + '-' + ++round
    room = { id, owner: net.id, phase: 'lobby', route, assist, start: 0, rows: [row(net.id, label(net.id), car)] }
    if (championship) {
      room.cup = createCup(route)
      Object.assign(room.rows[0], { history: [], retired: false })
    }
    seat = id
    broadcast()
    return true
  }
  function join(car) {
    if (!net?.connected || isHost() || room?.phase !== 'lobby' || seat || room.rows.length >= gridSize) return false
    seat = room.id
    joinSince = lastPing = now()
    send('join', { car, stamp: joinSince })
    return true
  }
  function start() {
    if (!isHost() || !mine() || room.phase !== 'lobby' || room.rows.length < 2) return false
    launch()
    return true
  }
  function launch() {
    if (room.phase === 'interval') {
      room.cup.leg++
      room.cup.nextAt = 0
      room.route = cupRoute(room.cup)
    }
    observed.clear()
    lastReport = 0
    room.phase = 'race'
    room.start = now() + 3000
    for (const p of room.rows) {
      Object.assign(p, row(p.id, p.name, p.car))
      p.state = p.retired ? 'out' : 'racing'
      observed.set(p.id, { at: now(), splits: [] })
    }
    broadcast()
    return true
  }
  function remove(id) {
    const p = room.rows.find((p) => p.id === id)
    if (!p) return
    if (room.phase === 'lobby') room.rows.splice(room.rows.indexOf(p), 1)
    else {
      if (p.state === 'racing') p.state = 'out'
      if (room.cup && room.phase !== 'complete') p.retired = true
    }
    broadcast()
  }
  function leave() {
    if (!seat) return
    const self = mine()
    if (isHost()) {
      if (room.phase === 'lobby') {
        send('cancel')
        clear()
      } else if (self?.state === 'racing' || (room.cup && room.phase !== 'complete')) remove(net.id)
    } else if (!self || self.state === 'ready' || self.state === 'racing' || (room.cup && room.phase !== 'complete'))
      send('leave')
    seat = ''
    finalReport = null
  }
  // Gate times are cumulative wall times, before the local perfect-gate
  // bonus. Check the entire prefix so a missing progress packet can be
  // recovered without accepting a jump to the final checkpoint.
  function accept(id, m) {
    const p = room.rows.find((p) => p.id === id)
    if (p?.state !== 'racing') return
    const prior = observed.get(id),
      road = roadCourses[room.route],
      n = road.gates.length
    if (
      !Array.isArray(m.splits) ||
      !integer(m.splits.length, p.passed, n) ||
      !between(m.s, 0, road.length + 0.01) ||
      !between(m.t, p.t, Math.min(timeout + 1, elapsed() + 0.55)) ||
      !integer(m.perfect, p.perfect, p.perfect + m.splits.length - p.passed) ||
      !integer(m.resets, p.resets, 10000)
    )
      return
    let distance = 0,
      time = 0
    for (const [i, t] of m.splits.entries()) {
      if (!between(t, time, m.t + 0.001) || (i < p.passed && prior.splits[i] !== t)) return
      const d = road.gates[i].s
      if (d - distance > (t - time) * 95 + 3) return
      distance = d
      time = t
    }
    const done = m.splits.length === n
    if (done && (Math.abs(m.t - time) > 0.02 || m.s < road.length - 0.1 || m.t < elapsed() - 2.5)) return
    if (m.s > distance + (m.t - time) * 95 + 8) return
    const changed = m.splits.length !== p.passed
    const next = road.gates[m.splits.length]?.s ?? road.length
    Object.assign(p, { passed: m.splits.length, s: Math.min(next, m.s), perfect: m.perfect, resets: m.resets, t: m.t })
    observed.set(id, { at: now(), splits: m.splits })
    if (done) p.state = 'finished'
    if (changed) broadcast()
  }
  function report(s) {
    if (mine()?.state !== 'racing' || s.stage === 'lights') return
    const done = s.stage === 'finish'
    if (!done && s.passed === mine().passed && now() - lastReport < 155) return
    lastReport = now()
    const packet = { t: s.t, s: s.here.s, perfect: s.perfect, resets: s.resets, splits: [...s.crossings] }
    if (isHost()) accept(net.id, packet)
    else {
      if (done) finalReport = packet
      send('report', packet)
    }
  }
  function receive(from, m) {
    if (
      !net?.connected ||
      m?.kind !== 'portRace' ||
      !net.peers.includes(from) ||
      typeof m.race !== 'string' ||
      m.race.length > 128
    )
      return
    const time = now()
    if (isHost()) {
      if (m.race !== room?.id || (room.cup && m.leg !== room.cup.leg)) return
      if (m.op === 'leave') return remove(from)
      if (m.op === 'report' && room.phase === 'race') return accept(from, m)
      if (room.phase !== 'lobby' || !Number.isFinite(m.stamp)) return
      if (m.op === 'join' && clean(m.car) && !room.rows.some((p) => p.id === from) && room.rows.length < gridSize) {
        const entrant = row(from, label(from), m.car)
        if (room.cup) Object.assign(entrant, { history: [], retired: false })
        room.rows.push(entrant)
        broadcast()
      }
      if (m.op === 'join' || m.op === 'ping') send('pong', { to: from, stamp: m.stamp, at: now() })
      return
    }
    if (from !== net.hostId) return
    if (m.op === 'cancel' && room?.id === m.race) return clear()
    if (
      m.op === 'pong' &&
      room?.phase === 'lobby' &&
      m.race === seat &&
      m.to === net.id &&
      m.stamp === lastPing &&
      between(time - m.stamp, 0, rtt) &&
      Number.isFinite(m.at)
    ) {
      rtt = time - m.stamp
      offset = m.at - m.stamp - rtt / 2
      return
    }
    if (
      m.op !== 'state' ||
      !['lobby', 'race', 'interval', 'complete'].includes(m.phase) ||
      !integer(m.route, 0, roadCourses.length - 1) ||
      typeof m.assist !== 'boolean' ||
      !between(m.at, 0, Number.MAX_SAFE_INTEGER) ||
      !between(m.start, 0, m.at + 5000) ||
      !Array.isArray(m.rows) ||
      !integer(m.rows.length, 1, gridSize) ||
      !m.rows.every((p) => validRow(p, roadCourses[m.route])) ||
      !validCup(m.cup, m.rows, m.route, m.phase, m.at) ||
      m.rows[0].id !== from ||
      new Set(m.rows.map((p) => p.id)).size !== m.rows.length
    )
      return
    const newRace = m.race !== room?.id
    if (!newRace && (m.at < room.stamp || !!room.cup !== !!m.cup || m.cup?.leg < room.cup?.leg)) return
    if (!newRace && m.cup?.leg > room.cup?.leg) {
      lastReport = 0
      finalReport = null
    }
    if (newRace) {
      clear()
      if (m.phase === 'lobby') notify('房主发起码头竞速 · 驾驶汽车按 Q 加入')
    }
    if (!Number.isFinite(rtt) && (newRace || room?.phase === 'lobby')) offset = m.at - time
    lastHost = time
    room = {
      id: m.race,
      owner: from,
      phase: m.phase,
      route: m.route,
      assist: m.assist,
      start: m.start,
      stamp: m.at,
      cup: m.cup,
      rows: m.rows.map((p) => ({ ...p, name: clean(p.name), car: clean(p.car) })),
    }
    if (mine()?.state !== 'racing') finalReport = null
  }
  function tick() {
    if (!room) return
    const t = now()
    if (!net.connected || room.owner !== net.hostId) return clear()
    if (isHost()) {
      if (room.phase === 'complete') {
        if (t - lastSent < 1200 || elapsed() > timeout + 15) return
        return broadcast()
      }
      const peers = net.peers
      for (const p of [...room.rows]) {
        if (p.retired || (p.state !== 'ready' && p.state !== 'racing' && !room.cup)) continue
        if (
          (p.id !== net.id && !peers.includes(p.id)) ||
          (p.state === 'racing' && (elapsed() > timeout || t - observed.get(p.id).at > 25000))
        )
          remove(p.id)
      }
      if (room.phase === 'interval' && interval() <= 0) return launch()
      if (t - lastSent > (room.phase === 'race' ? 160 : 900)) broadcast()
    } else {
      if (room.phase !== 'complete' && t - lastHost > 18000) return clear()
      if (seat && !mine() && (t - joinSince > 5500 || room.phase !== 'lobby')) return leave()
      if (mine()?.state === 'ready' && t - lastPing > 600) {
        lastPing = t
        send('ping', { stamp: t })
      }
      if (finalReport && t - lastReport > 650) {
        lastReport = t
        send('report', finalReport)
      }
    }
  }
  return {
    host,
    join,
    start,
    leave,
    tick,
    receive,
    report,
    elapsed,
    interval,
    isHost,
    mine,
    get room() {
      return room
    },
    get enrolled() {
      return !!seat
    },
  }
}
