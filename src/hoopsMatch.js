import { courtPosition, halfCourt, clockSeconds, gameSeconds } from './halfCourt.js'

const phases = ['play', 'flight', 'pass', 'rebound', 'final']
let sequence = 0
export function snapshotOK(state, court, players) {
  if (
    !state ||
    !phases.includes(state.phase) ||
    !Number.isSafeInteger(state.turn) ||
    !Number.isSafeInteger(state.eventId) ||
    typeof state.event !== 'string' ||
    state.event.length > 25 ||
    typeof state.reason !== 'string' ||
    state.reason.length > 25 ||
    ![-1, 0, 1].includes(state.winner) ||
    !Array.isArray(state.points) ||
    state.points.length !== 2 ||
    !state.points.every((v) => Number.isInteger(v) && v >= 0 && v <= 9) ||
    !Number.isFinite(state.clock + state.remaining) ||
    state.clock < 0 ||
    state.clock > clockSeconds ||
    state.remaining < 0 ||
    state.remaining > gameSeconds ||
    !Array.isArray(state.ball) ||
    state.ball.length !== 3 ||
    !state.ball.every(Number.isFinite) ||
    !Array.isArray(state.roster) ||
    !state.roster.length ||
    state.roster.length > players.length
  )
    return false
  const [x, y, z] = state.ball
  if (!court.contains({ x, z }, 3) || Math.abs(y - court.floor) > 14) return false
  const ids = state.roster.map((r) => r?.id)
  return (
    new Set(ids).size === ids.length &&
    state.roster.every((r) => players.includes(r?.id) && [0, 1].includes(r.side)) &&
    (state.phase === 'final' ? state.owner === '' : ids.includes(state.owner))
  )
}

// A match uses the same room as the campus. Inputs go to the organiser,
// snapshots carry a monotonically increasing sequence within that match.
export function createHoopsMatch(net, courts, notify = () => {}, now = () => performance.now() * 0.001) {
  let court,
    invite,
    match,
    local,
    pulse = 0
  const teammate = (id) => id === net.id || net.peers.includes(id)
  const position = (p) => ({ x: p.x, y: p.y, z: p.z })
  function send(op, data = {}) {
    net.send({ kind: 'hoops', id: match.id, court: court.number, op, ...data })
  }
  function reset(message) {
    match = null
    invite = null
    if (message) notify(message)
  }
  function exit() {
    if (match && net.connected)
      send(match.host === net.id ? 'cancel' : 'leave', { to: match.host === net.id ? undefined : match.host })
    reset()
  }
  function choose(next) {
    if (court !== next && match) exit()
    court = next
  }
  function waiting(id, host) {
    const stamp = now()
    match = {
      id,
      host,
      heartbeat: stamp,
      until: stamp + 75,
      players: [host],
      frames: new Map(),
      seq: 0,
      everyone: new Map([[host, stamp]]),
      start: stamp,
    }
    invite = null
    pulse = 0
  }
  function ready() {
    if (!court || !net.connected || !net.peers.length || match || !local) return
    if (invite && invite.court === court.number && invite.until > now()) {
      waiting(invite.id, invite.host)
      send('join', { to: match.host, p: position(local) })
    } else {
      waiting(net.id + '-' + Date.now() + '-' + ++sequence, net.id)
      match.frames.set(net.id, position(local))
      send('invite')
    }
  }
  function lobby() {
    send('lobby', { players: match.players })
  }
  function publish() {
    match.state = match.engine.state
    send('state', { players: match.players, state: match.state, seq: ++match.seq })
  }
  function start() {
    if (!match || match.host !== net.id || match.engine || match.players.length < 2) return
    match.engine = halfCourt(court, match.players)
    for (const [id, p] of match.frames) match.engine.update(id, p)
    publish()
  }
  function action(op, power) {
    if (!match?.state || !local || match.state.phase === 'final') return
    const { turn } = match.state
    if (match.engine) {
      const ok = match.engine.send(net.id, op, turn, power)
      if (ok) publish()
      return ok
    }
    send('input', { to: match.host, p: position(local), action: op, turn, power })
  }
  function remove(id) {
    if (!match.players.includes(id)) return
    match.frames.delete(id)
    match.everyone.delete(id)
    match.players = match.players.filter((p) => p !== id)
    if (match.engine) {
      match.engine.remove(id)
      publish()
    } else lobby()
  }
  function receive(from, msg) {
    if (
      !net.connected ||
      !net.peers.includes(from) ||
      !msg ||
      msg.kind !== 'hoops' ||
      typeof msg.id !== 'string' ||
      msg.id.length > 160 ||
      !msg.id ||
      (msg.to !== undefined && msg.to !== net.id)
    )
      return
    if (msg.op === 'invite') {
      const at = courts.find((c) => c.number === msg.court)
      if (match || !at || !msg.id.startsWith(from + '-')) return
      invite = { host: from, court: at.number, until: now() + 75, id: msg.id }
      const place = at.scoreboard ? '体育馆二楼' : at.number + ' 号球场'
      notify((net.names.get(from) || '同学') + ' 邀请半场篮球 · ' + place + ' 捡球后点击加入')
      return
    }
    if (invite?.host === from && msg.id === invite.id && (msg.op === 'cancel' || msg.op === 'state'))
      invite = null
    if (!match || msg.id !== match.id || msg.court !== court?.number) return
    if (match.host === net.id) {
      if (msg.op === 'join') {
        if (match.engine || match.players.length >= 8 || !courtPosition(court, msg.p)) {
          send('reject', { to: from })
          return
        }
        if (!match.players.includes(from)) match.players.push(from)
        match.frames.set(from, msg.p)
        match.everyone.set(from, now())
        lobby()
      }
      if (!match.players.includes(from)) return
      if (msg.op === 'leave') return remove(from)
      if (!['input', 'move'].includes(msg.op) || !courtPosition(court, msg.p)) return
      match.everyone.set(from, now())
      match.frames.set(from, msg.p)
      match.engine?.update(from, msg.p)
      if (msg.op === 'input' && match.engine?.send(from, msg.action, msg.turn, msg.power)) publish()
      return
    }
    if (from !== match.host) return
    if (msg.op === 'cancel' || msg.op === 'reject')
      return reset(msg.op === 'cancel' ? '发起人已结束比赛' : '未能入场，请重新约球')
    const { players } = msg
    if (
      !Array.isArray(players) ||
      players.length > 8 ||
      players[0] !== from ||
      !players.every(teammate) ||
      new Set(players).size !== players.length
    )
      return
    if (!players.includes(net.id)) {
      if (match.players.includes(net.id)) reset('已离开本场比赛')
      return
    }
    if (msg.op === 'state') {
      if (
        !Number.isSafeInteger(msg.seq) ||
        msg.seq <= match.seq ||
        !snapshotOK(msg.state, court, players) ||
        !msg.state.roster.some((r) => r.id === net.id)
      )
        return
      match.state = msg.state
      match.seq = msg.seq
    } else if (msg.op !== 'lobby' || match.state) return
    match.heartbeat = now()
    match.players = players
  }
  function sync() {
    if (invite && !net.peers.includes(invite.host)) invite = null
    if (!match) return
    if (!net.connected || !teammate(match.host)) return reset('队伍已断开 · 返回单人练习')
    if (match.host === net.id) {
      for (const p of match.players) if (!teammate(p)) remove(p)
    }
  }
  function tick(dt, pos) {
    local = pos
    if (invite && now() >= invite.until) invite = null
    if (!match) return
    if (!match.state && now() > match.until) {
      exit()
      return notify('半场邀请已过期')
    }
    const host = match.host === net.id
    if (!host && now() - match.heartbeat > 10) return reset('半场连接中断 · 恢复单人')
    // The centre line remains solid during a live game only.
    if (match.state && match.state.phase !== 'final') {
      const along = court.along(pos)
      if (along < 0) pos.addScaledVector(court.axis, -along)
    }
    if (!courtPosition(court, pos)) {
      exit()
      return notify('已离开半场')
    }
    if (host) {
      match.frames.set(net.id, position(pos))
      match.engine?.update(net.id, pos)
      match.engine?.step(dt)
      for (const p of match.players) if (p !== net.id && now() - (match.everyone.get(p) || 0) > 10) remove(p)
    }
    pulse += dt
    const interval = match.state && match.state.phase !== 'final' ? 0.084 : 0.56
    if (pulse < interval) return
    pulse = 0
    if (host) match.engine ? publish() : lobby()
    else send('move', { to: match.host, p: position(pos) })
  }
  return {
    choose,
    ready,
    start,
    exit,
    tick,
    action,
    receive,
    sync,
    get match() {
      return match
    },
    get state() {
      return match?.state
    },
    get invited() {
      return !!invite && court?.number === invite.court
    },
    get hosting() {
      return match?.host === net.id
    },
    get owner() {
      return match?.state?.phase === 'play' && match.state.owner === net.id
    },
    get active() {
      return !!match
    },
    get side() {
      return match?.state?.roster.find((r) => r.id === net.id)?.side
    },
  }
}
