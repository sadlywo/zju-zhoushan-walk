import { billiardsDuel } from './billiardsDuel.js'
import { swimmingLeague } from './swimmingLeague.js'

const sports = ['swim', 'billiards']
let sequence = 0
export function createGymMatch(net, { change = () => {}, sound, now = () => performance.now() / 1000 } = {}) {
  let session, invite, last
  function packet(op, m, body = {}) {
    net.send({ kind: 'gymMatch', op, id: m.id, ...body })
  }
  const send = (op, body) => packet(op, session, body)
  function clearInvite() {
    invite = null
    change('invite')
  }
  function decline() {
    if (invite) packet('decline', invite, { to: invite.host })
    clearInvite()
  }
  function lobby(id, host, sport, pending) {
    last = now()
    session = { id, host, sport, pending, players: [host], phase: 'waiting', until: last + 35, heartbeat: last }
    change('lobby')
  }
  function challenge(sport, player) {
    if (session || !net?.connected || !sports.includes(sport)) return false
    const peers = net.peers
    if (!peers.length || (sport === 'billiards' && !peers.includes(player))) return false
    if (invite) decline()
    const pending = new Set(sport === 'swim' ? peers.slice(0, 7) : [player])
    lobby(net.id + '-' + Date.now() + '-' + ++sequence, net.id, sport, pending)
    for (const to of [...pending]) send('invite', { sport, to })
    return true
  }
  function accept() {
    if (!invite || session || invite.until <= now() || !net.peers.includes(invite.host)) {
      clearInvite()
      return false
    }
    const { host, id, sport } = invite
    clearInvite()
    lobby(id, host, sport, new Set())
    send('accept', { to: host })
    return true
  }
  function reset(message) {
    session = null
    change('reset', message)
  }
  function leave(message = '') {
    if (!session) return
    if (session.phase !== 'ended') send('leave')
    reset(message)
  }
  function finish() {
    if (session.phase !== 'playing') return
    session.phase = 'ended'
    change('finish')
  }
  function begin(players) {
    const m = session
    m.seat = players.indexOf(net.id)
    m.players = [...players]
    m.names = m.players.map((id) => net.names.get(id) || '同学')
    m.pending.clear()
    m.phase = 'playing'
    m.remaining = m.sport === 'swim' ? 3 : 0
    m.match = (m.sport === 'swim' ? swimmingLeague : billiardsDuel)({ players, seat: m.seat, send, sound, finish })
    m.heartbeat = last = now()
    change('play')
  }
  function launch() {
    const m = session
    if (!m || m.host !== net.id || m.phase !== 'waiting' || m.players.length < 2) return false
    const players = m.players.slice()
    begin(players)
    send('begin', { players })
    return true
  }
  function drop(id) {
    const m = session
    if (id === m.host) return reset('发起人已离开比赛')
    if (m.host !== net.id) return
    if (m.phase === 'waiting') {
      m.pending.delete(id)
      const i = m.players.indexOf(id)
      if (i > 0) m.players.splice(i, 1)
      if (!m.pending.size && m.players.length < 2) return leave('没有队友接受邀请')
      change('lobby')
    } else if (m.phase === 'playing') {
      if (m.sport === 'swim') m.match.retire(m.players.indexOf(id))
      else leave('对方已退出，已恢复单人练习')
    }
  }
  function receive(from, msg) {
    if (
      !net?.connected ||
      !net.peers.includes(from) ||
      msg?.kind !== 'gymMatch' ||
      typeof msg.id !== 'string' ||
      msg.id.length > 100 ||
      (msg.to !== undefined && msg.to !== net.id)
    )
      return
    const { op, id, sport, players } = msg
    const m = session
    if (op === 'invite' && msg.to === net.id && sports.includes(sport) && id.startsWith(from + '-')) {
      if (m || invite) {
        if (m?.id !== id && invite?.id !== id) packet('decline', msg, { to: from })
        return
      }
      invite = { id, sport, host: from, until: now() + 30 }
      change('invite')
      return
    }
    if (invite?.host === from && invite.id === id && (op === 'leave' || op === 'begin')) clearInvite()
    if (!m || m.id !== id || m.phase === 'ended') return
    if (from === m.host) m.heartbeat = now()
    if (op === 'leave' || (op === 'decline' && m.phase === 'waiting')) {
      if (m.pending.has(from) || m.players.includes(from)) drop(from)
      return
    }
    if (m.phase === 'waiting') {
      if (op === 'accept' && net.id === m.host && m.pending.delete(from)) {
        m.players.push(from)
        if (m.sport === 'billiards') launch()
        else change('lobby')
      }
      if (op === 'begin' && from === m.host && Array.isArray(players) && !players.includes(net.id))
        return reset('本场已出发，请等候下一场')
      if (
        op === 'begin' &&
        from === m.host &&
        Array.isArray(players) &&
        players[0] === from &&
        players.includes(net.id) &&
        players.length >= 2 &&
        players.length <= (m.sport === 'billiards' ? 2 : 8) &&
        new Set(players).size === players.length &&
        players.every((id) => id === net.id || net.peers.includes(id))
      )
        begin(players)
      return
    }
    const index = m.players.indexOf(from)
    if (m.remaining > 0 && from === m.host && op === 'lanes') {
      // A backgrounded tab may not have rendered its countdown. The first
      // authoritative race update supersedes the local countdown.
      m.remaining = 0
      m.match.start()
    }
    if (index < 0 || m.remaining > 0) return
    m.match.receive(index, op, msg)
  }
  function update() {
    const m = session
    const t = now()
    if (invite && (invite.until <= t || !net.peers.includes(invite.host))) decline()
    if (!m || m.phase === 'ended') return
    if (!net.connected) return reset('联机已断开，已恢复单人练习')
    const peers = net.peers
    if (m.host !== net.id) {
      if (!peers.includes(m.host)) return reset('发起人已离开比赛')
      if (m.phase === 'playing' && t - m.heartbeat > 16) return leave('发起人连接超时')
    } else {
      for (const id of [...m.players.slice(1), ...m.pending]) {
        if (!peers.includes(id)) drop(id)
        if (!session) return
      }
    }
    if (m.phase === 'waiting') {
      if (t >= m.until) {
        if (m.host === net.id && m.players.length >= 2) launch()
        else leave('已结束等待邀请')
      }
      return
    }
    if (m.host === net.id && t - m.heartbeat > 3) {
      send('pulse')
      m.heartbeat = t
    }
    let dt = Math.max(t - last, 0)
    last = t
    if (m.remaining) {
      const step = Math.min(m.remaining, dt)
      dt -= step
      m.remaining -= step
      if (m.remaining > 0) return
      m.match.start()
    }
    m.match.update(dt)
  }
  return {
    challenge,
    launch,
    accept,
    decline,
    leave,
    receive,
    update,
    get session() {
      return session
    },
    get invite() {
      return invite
    },
  }
}
