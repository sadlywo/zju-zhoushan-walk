import { cleanName, crewLimit, parseCode, makeId, createCrewLink } from './crewLink.js'
export const serviceKey = 'zhoushan.relay'
export function serviceAddress(value) {
  try {
    const url = new URL(value)
    if (url.username || url.password || url.hash || url.search || url.pathname !== '/') return ''
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
      ? url.origin
      : ''
  } catch {
    return ''
  }
}
export function endpoint() {
  try {
    const saved = localStorage.getItem(serviceKey)
    if (saved !== null) return serviceAddress(saved)
  } catch {}
  return serviceAddress(import.meta.env?.VITE_CAMPUS_SERVER)
}
const reasons = {
  missing: '房间不存在或已过期。',
  full: '房间已满，最多 8 人。',
  rate: '发送过快，稍后重新加入。',
  duplicate: '同一个玩家已经在房间里。',
}
export function relayLink({ id, onStatus, onChange, onEvent, socket = (url) => new WebSocket(url) }, address) {
  let session = null,
    problem = '',
    nickname = ''
  function leave(message = '') {
    const s = session
    session = null
    problem = message
    if (s) {
      clearTimeout(s.timer)
      clearInterval(s.check)
      if (s.ws?.readyState === 1) s.ws.send('{"kind":"bye"}')
      s.ws?.close()
      if (s.host) onChange()
    }
    onStatus()
  }
  function dial(s) {
    if (session !== s) return
    let ws
    try {
      ws = s.ws = socket(address.replace(/^http/, 'ws') + '/v1/room/' + s.code)
    } catch {
      return leave('连接失败，请在校园手机检查服务地址。')
    }
    s.timer = setTimeout(() => ws.close(), 12000)
    ws.onopen = () => ws.send(JSON.stringify({ kind: 'hello', id, name: nickname, create: s.create }))
    ws.onmessage = ({ data }) => {
      if (session !== s || ws !== s.ws || typeof data !== 'string' || data.length > 8192) return
      let msg
      try {
        msg = JSON.parse(data)
      } catch {
        return
      }
      s.seen = Date.now()
      if (msg?.kind === 'roster' && Array.isArray(msg.names) && msg.names.length <= crewLimit) {
        const names = new Map()
        for (const row of msg.names) {
          if (!Array.isArray(row) || !row[0] || parseCode(row[0]) !== row[0] || !cleanName(row[1])) return
          names.set(row[0], cleanName(row[1]))
        }
        if (!names.has(id) || !names.has(msg.host)) return
        clearTimeout(s.timer)
        clearInterval(s.check)
        s.check = setInterval(() => {
          if (Date.now() - s.seen > 55000) ws.close()
          else if (ws.readyState === 1) ws.send('{"kind":"ping"}')
        }, 20000)
        Object.assign(s, { host: msg.host, names, attempt: 0, create: false, joined: true })
        onChange()
        onStatus()
      } else if (
        msg?.kind === 'event' &&
        msg.from !== id &&
        s.names.has(msg.from) &&
        typeof msg.data?.kind === 'string'
      )
        onEvent(msg.from, msg.data)
    }
    ws.onclose = ({ reason }) => {
      if (session !== s || ws !== s.ws) return
      clearTimeout(s.timer)
      clearInterval(s.check)
      if (s.host) {
        s.host = null
        s.names.clear()
        onChange()
      }
      if (reason !== 'duplicate' && Object.hasOwn(reasons, reason)) return leave(reasons[reason])
      if (!s.joined || s.attempt >= 6) return leave('校园服务连接中断，检查服务地址后可用原码再加入。')
      s.timer = setTimeout(() => dial(s), Math.min(8000, 500 * 2 ** s.attempt++))
      onStatus()
    }
  }
  function start(name, code) {
    if (session) return
    if (code === '') return leave('请输入 12 位房间码。')
    nickname = cleanName(name) || '同学' + id.slice(-3)
    problem = ''
    session = { code: code || makeId(), host: null, names: new Map(), attempt: 0, create: !code }
    onStatus()
    dial(session)
  }
  return {
    id,
    host: (name) => start(name),
    join: (code, name) => start(name, parseCode(code)),
    leave,
    get code() {
      return session?.code || ''
    },
    get hostId() {
      return session?.host || null
    },
    get nickname() {
      return nickname
    },
    get connected() {
      return !!session?.host
    },
    get pending() {
      return !!session && !session.host
    },
    get names() {
      return new Map(session?.names)
    },
    get peers() {
      return [...this.names.keys()].filter((k) => k !== id)
    },
    get transport() {
      return 'relay'
    },
    get problem() {
      return problem
    },
    send(data) {
      if (!this.connected || session.ws.readyState !== 1 || session.ws.bufferedAmount > 262144 || !this.peers.length)
        return false
      try {
        const line = JSON.stringify({ kind: 'event', data })
        if (new TextEncoder().encode(line).length > 8140) return false
        session.ws.send(line)
        return true
      } catch {
        return false
      }
    },
  }
}
export function createCampusLink(options) {
  const direct = createCrewLink(options)
  let active = direct
  function select() {
    if (active.pending || active.connected) return active
    const url = endpoint()
    active = url ? relayLink(options, url) : direct
    return active
  }
  const link = {
    id: options.id,
    send: (data) => active.send(data),
    host: (name) => select().host(name),
    join: (code, name) => select().join(code, name),
    leave: () => active.leave(),
  }
  for (const key of ['nickname', 'code', 'hostId', 'names', 'peers', 'connected', 'pending', 'transport', 'problem'])
    Object.defineProperty(link, key, { get: () => active[key] })
  return link
}
