// One transport per participant. The host is the only source of the roster
// and replaces, rather than trusts, sender IDs on game messages.
export const crewLimit = 8
const recipient = (data) => (data?.kind === 'friends' && typeof data.to === 'string' ? data.to : null)
const version = 'zs-52-'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const valid = (id) => typeof id === 'string' && /^[A-HJ-NP-Z2-9]{12}$/.test(id)
const member = (id) => version + 'player-' + id
const roomName = (code) => version + 'room-' + code

export function makeId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => alphabet[n % 32]).join('')
}
export function parseCode(text) {
  if (typeof text !== 'string') return ''
  const id = (text.split('#crew=').at(-1) || '').toUpperCase().replace(/[\s-]+/g, '')
  return valid(id) ? id : ''
}
export function cleanName(name) {
  if (typeof name !== 'string') return ''
  return [...name.replace(/[\p{C}<>]/gu, '').trim()].slice(0, 8).join('')
}
const byteLength = new TextEncoder()
function encode(packet) {
  try {
    const json = JSON.stringify(packet)
    if (json.length <= 8192 && byteLength.encode(json).length <= 8192) return json
  } catch {}
}
function decode(json) {
  if (typeof json !== 'string' || json.length > 8192) return
  try {
    const packet = JSON.parse(json)
    if (packet && typeof packet.kind === 'string') return packet
  } catch {}
}
const dataObject = (data) => data && typeof data === 'object' && !Array.isArray(data)

export function createCrewLink({
  createPeer,
  createBus = (key) => new BroadcastChannel(key),
  onChange = () => {},
  onEvent = () => {},
  onStatus = () => {},
  id = makeId(),
}) {
  let room = null,
    problem = '',
    nickname = ''
  const state = {
    id,
    get nickname() {
      return nickname
    },
    get code() {
      return room?.code ?? ''
    },
    get hostId() {
      return room?.host ?? null
    },
    get peers() {
      return room ? [...room.names.keys()].filter((k) => k !== id) : []
    },
    get names() {
      return new Map(room?.names)
    },
    get connected() {
      return !!room?.host
    },
    get pending() {
      return !!room && !room.host
    },
    get transport() {
      return room?.transport ?? ''
    },
    get problem() {
      return problem
    },
    host: (name) => start(name),
    join: (code, name) => start(name, parseCode(code)),
    leave,
    send(data) {
      if (!room?.host || !dataObject(data) || !room.links.size) return false
      const json = encode({ kind: 'event', from: id, data })
      if (!json) return false
      const target = recipient(data)
      if (target !== null && !room.names.has(target)) return false
      for (const [other, link] of room.links)
        if (room.host !== id || target === null || other === target) link.send(json)
      return true
    },
  }
  function leave(reason = '') {
    const old = room
    room = null
    problem = reason
    if (old) {
      clearInterval(old.tick)
      clearTimeout(old.wait)
      clearTimeout(old.connectTimer)
      for (const link of old.links.values()) link.send(encode({ kind: 'bye' }))
      old.bus?.close()
      old.peer?.destroy()
      if (old.host) onChange()
    }
    onStatus()
  }
  function start(name, code) {
    if (room) return
    if (code === '') return leave('房间码应为 12 位，请检查邀请链接。')
    problem = ''
    nickname = cleanName(name) || '同学' + id.slice(-3)
    const host = code === undefined
    const r = (room = {
      code: code ?? makeId(),
      host: host ? id : null,
      names: new Map([[id, nickname]]),
      links: new Map(),
      transport: 'connecting',
    })
    const key = roomName(r.code)
    const hello = encode({ kind: 'hello', name: nickname })
    function channelChanged() {
      if (room !== r) return
      if (host) {
        const roster = encode({ kind: 'roster', host: id, names: [...r.names] })
        for (const link of r.links.values()) link.send(roster)
      }
      onChange()
      onStatus()
    }
    function drop(remote, link) {
      if (room !== r || !remote || r.links.get(remote) !== link) return
      if (!host) return leave('与房主的连接已断开，可重新加入。')
      r.links.delete(remote)
      r.names.delete(remote)
      link.close()
      channelChanged()
    }
    function receive(remote, link, raw) {
      if (room !== r) return
      const packet = decode(raw)
      if (!packet) return
      const { kind } = packet
      // Only the guest that received an offer in time takes a local seat.
      // A busy host can process a knock after the guest has started WebRTC.
      if (link.local && host && kind === 'knock') {
        link.send(encode({ kind: 'offer' }))
        return
      }
      if (link.local && !host && kind === 'offer' && !r.host && r.bus) {
        clearTimeout(r.connectTimer)
        link.send(hello)
        return
      }
      if (host && kind === 'hello') {
        if (remote === id || !valid(remote) || r.links.has(remote)) return
        clearTimeout(link.wait)
        if (r.names.size >= crewLimit) {
          link.send(encode({ kind: 'full' }))
          setTimeout(link.close, 300)
          return
        }
        link.last = Date.now()
        r.links.set(remote, link)
        r.names.set(remote, cleanName(packet.name) || '同学' + remote.slice(-3))
        channelChanged()
        return
      }
      if (!host && kind === 'full' && !r.host) return leave('房间已满，最多 ' + crewLimit + ' 人。')
      if (!host && kind === 'roster') {
        if (r.host && r.links.get(r.host) !== link) return
        if (
          !Array.isArray(packet.names) ||
          packet.names.length > crewLimit ||
          !valid(packet.host) ||
          packet.host === id
        )
          return
        const names = new Map()
        for (const row of packet.names) {
          if (!Array.isArray(row) || !valid(row[0]) || !cleanName(row[1])) return
          names.set(row[0], cleanName(row[1]))
        }
        if (!names.has(id) || !names.has(packet.host) || (r.host && r.host !== packet.host)) return
        clearTimeout(r.wait)
        clearTimeout(r.connectTimer)
        r.host = packet.host
        r.names = names
        r.links.set(r.host, link)
        link.last = Date.now()
        r.transport = link.local ? 'local' : 'rtc'
        channelChanged()
        return
      }
      const sender = host ? remote : r.host
      if (!sender || r.links.get(sender) !== link) return
      link.last = Date.now()
      if (kind === 'bye') return host ? drop(remote, link) : leave('房主已解散队伍，你已返回单人模式。')
      if (kind !== 'event' || !dataObject(packet.data)) return
      const from = host ? remote : packet.from
      if (from === id || !r.names.has(from)) return
      const target = recipient(packet.data)
      if (host) {
        const json = encode({ kind: 'event', from, data: packet.data })
        if (!json) return
        for (const [other, conn] of r.links)
          if (other !== from && (target === null || other === target)) conn.send(json)
      }
      if (target === null || target === id) onEvent(from, packet.data)
    }
    function local(remote) {
      return {
        local: true,
        close() {},
        send(raw) {
          if (r.bus) r.bus.postMessage({ to: remote, from: host ? 'host' : id, raw })
        },
      }
    }
    try {
      r.bus = createBus(key)
      const upstream = host ? null : local('host')
      r.bus.onmessage = ({ data }) => {
        if (room !== r || data?.to !== (host ? 'host' : id)) return
        if (host ? !valid(data.from) : data.from !== 'host') return
        const link = host ? r.links.get(data.from) || local(data.from) : upstream
        if (link.local) receive(data.from, link, data.raw)
      }
      upstream?.send(encode({ kind: 'knock' }))
    } catch {
      r.bus = null
    }
    function wire(connection) {
      const remote = host ? connection.metadata?.id : null
      if (
        room !== r ||
        connection.serialization !== 'raw' ||
        (host && (!valid(remote) || connection.peer !== member(remote)))
      ) {
        connection.close()
        return
      }
      const link = {
        close: () => connection.close(),
        send(raw) {
          if (!connection.open || connection.dataChannel.bufferedAmount > 262144) return
          try {
            connection.send(raw)
          } catch {
            drop(host ? remote : r.host, link)
          }
        },
      }
      const close = () => {
        clearTimeout(link.wait)
        drop(host ? remote : r.host, link)
      }
      connection.on('close', close)
      connection.on('error', close)
      connection.on('data', (raw) => receive(remote, link, raw))
      connection.on('open', () => {
        if (!host) link.send(hello)
        else
          link.wait = setTimeout(() => {
            if (room === r && r.links.get(remote) !== link) connection.close()
          }, 5500)
      })
    }
    function signalingFailed() {
      if (room !== r || (!host && r.host)) return
      if (!host) return leave('未能连接房主。请核对房间码，或更换网络重试。')
      if (!r.bus && !r.links.size) return leave('无法连接信令服务，当前浏览器也不支持本机组队。')
      r.transport = 'local'
      onStatus()
    }
    function connect() {
      if (room !== r || (!host && r.host)) return
      if (!host && r.bus) {
        // Close the local listener before starting WebRTC. A tab that wakes
        // late must not deliver a second welcome on a different connection.
        r.bus.close()
        r.bus = null
      }
      try {
        const peer = (r.peer = createPeer(host ? key : member(id)))
        const dial = () => {
          try {
            wire(peer.connect(key, { metadata: { id }, serialization: 'raw', reliable: true }))
          } catch {
            signalingFailed()
          }
        }
        peer.on('open', () => {
          if (room !== r) return
          if (!host) return dial()
          clearTimeout(r.wait)
          r.transport = 'rtc'
          onStatus()
        })
        peer.on('connection', (connection) => (host ? wire(connection) : connection.close()))
        peer.on('error', (err) => {
          if (room !== r) return
          if (!host && err.type === 'peer-unavailable' && !r.retried && !r.host) {
            r.retried = true
            r.connectTimer = setTimeout(() => {
              if (room === r && !r.host && peer.open) dial()
            }, 2200)
          } else if (!host || !peer.open) signalingFailed()
        })
        peer.on('disconnected', () => {
          if (room !== r || !host) return
          signalingFailed()
          if (!peer.destroyed)
            r.connectTimer = setTimeout(() => {
              if (room === r && peer.disconnected && !peer.destroyed) peer.reconnect()
            }, 3000)
        })
      } catch {
        signalingFailed()
      }
    }
    const heartbeat = encode({ kind: 'ping' })
    r.tick = setInterval(() => {
      for (const [remote, link] of r.links) {
        if (Date.now() - link.last > 85000) drop(remote, link)
        else link.send(heartbeat)
      }
    }, 5000)
    r.wait = setTimeout(signalingFailed, host ? 12500 : 25000)
    r.connectTimer = setTimeout(connect, host || !r.bus ? 0 : 450)
    if (host) onChange()
    onStatus()
  }
  return state
}
