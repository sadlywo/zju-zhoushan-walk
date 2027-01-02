import { cleanName, crewLimit, parseCode } from '../src/crewLink.js'
export const limit = 800000
export const roomLife = 24 * 3600 * 1000
export const roomPath = /^\/v1\/room\/([A-HJ-NP-Z2-9]{12})$/
const bytes = new TextEncoder()
export function allowed(origin, extra = '') {
  return (
    !origin ||
    origin === 'https://sadlywo.github.io' ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
    extra
      .split(',')
      .map((s) => s.trim())
      .includes(origin)
  )
}
export function headers(origin) {
  return {
    'Access-Control-Allow-Origin': origin || 'https://sadlywo.github.io',
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
  }
}
export async function saveId(auth = '') {
  if (!/^Bearer [A-Za-z0-9_-]{43}$/.test(auth)) return
  const hash = await crypto.subtle.digest('SHA-256', bytes.encode(auth))
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}
export function saveRecord(method, body, previous, write) {
  const revision = previous?.revision || 0
  if (method === 'GET') return previous ? [200, previous] : [404, { revision }]
  if (method !== 'PUT') return [405, {}]
  let item
  try {
    item = JSON.parse(body)
  } catch {}
  if (
    !item ||
    typeof item.data !== 'string' ||
    item.data.length < 40 ||
    item.data.length > limit - 120 ||
    !/^[a-zA-Z0-9_-]+$/.test(item.data) ||
    !Number.isSafeInteger(item.revision)
  )
    return [400, {}]
  if (item.revision !== revision) return [409, { revision }]
  const updated = Date.now()
  write({ data: item.data, revision: revision + 1, updated })
  return [200, { revision: revision + 1, updated }]
}

// Socket adapters expose metadata independently of the game packets.
// The first remaining seat takes over when a host goes offline.
export function channel(members, touch) {
  function active() {
    return members()
      .filter((x) => x.meta.id)
      .sort((a, b) => a.meta.seat - b.meta.seat)
  }
  function roster() {
    const all = active()
    if (!all.length) return
    const line = JSON.stringify({
      kind: 'roster',
      host: all[0].meta.id,
      names: all.map((x) => [x.meta.id, x.meta.name]),
    })
    all.forEach((x) => x.send(line))
  }
  function leave(client) {
    if (!client.meta.id) return
    client.meta = {}
    roster()
  }
  function receive(client, raw) {
    const now = Date.now()
    function fail(reason) {
      leave(client)
      client.close(4001, reason)
    }
    if (typeof raw !== 'string' || raw.length > 8192 || bytes.encode(raw).length > 8192) return fail('size')
    let m
    try {
      m = JSON.parse(raw)
    } catch {
      return fail('packet')
    }
    const state = client.meta
    if (!state.id) {
      if (m?.kind !== 'hello' || !m.id || parseCode(m.id) !== m.id || !cleanName(m.name)) return fail('invalid')
      const all = active()
      if (all.some((x) => x.meta.id === m.id)) return fail('duplicate')
      if (all.length >= crewLimit) return fail('full')
      if (!all.length && !touch(m.create === true)) return fail('missing')
      client.meta = { id: m.id, name: cleanName(m.name), seat: (all.at(-1)?.meta.seat || 0) + 1, start: now, count: 0 }
      return roster()
    }
    if (now - state.start >= 1000) {
      state.start = now
      state.count = 0
    }
    if (++state.count > 140) return fail('rate')
    client.meta = state
    if (m?.kind === 'ping') return client.send('{"kind":"pong"}')
    if (m?.kind === 'bye') return fail('bye')
    if (m?.kind !== 'event' || typeof m.data?.kind !== 'string') return
    const packet = JSON.stringify({ kind: 'event', from: state.id, data: m.data })
    if (bytes.encode(packet).length > 8192) return
    const target = m.data.kind === 'friends' && typeof m.data.to === 'string' ? m.data.to : null
    for (const other of active())
      if (other.meta.id !== state.id && (target === null || other.meta.id === target)) other.send(packet)
  }
  return { leave, receive, roster }
}
