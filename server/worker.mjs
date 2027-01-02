import { DurableObject } from 'cloudflare:workers'
import { allowed, channel, headers, limit, roomLife, roomPath, saveRecord, saveId } from './protocol.mjs'
function reply(origin, status, result) {
  return new Response(result == null ? null : JSON.stringify(result), { status, headers: headers(origin) })
}
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin')
    if (!allowed(origin, env.CAMPUS_ORIGINS)) return new Response(null, { status: 403 })
    const path = new URL(req.url).pathname
    if (req.method === 'OPTIONS') return reply(origin, 204)
    if (path === '/health') return reply(origin, 200, { api: 1 })
    const room = roomPath.exec(path)?.[1]
    if (room && req.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      return env.CAMPUS.getByName('room:' + room).fetch(req)
    }
    if (path !== '/v1/save') return reply(origin, 404, {})
    const id = await saveId(req.headers.get('Authorization') || '')
    if (!id) return reply(origin, 401, {})
    if (req.body && (!req.headers.has('Content-Length') || Number(req.headers.get('Content-Length')) > limit))
      return reply(origin, 413, {})
    return env.CAMPUS.getByName('save:' + id).fetch(req)
  },
}
export class Campus extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.clients = new Map()
    for (const ws of ctx.getWebSockets()) this.register(ws)
    this.room = channel(
      () => [...this.clients.values()],
      (create) => {
        this.sql.exec('CREATE TABLE IF NOT EXISTS room(id INTEGER PRIMARY KEY,expires INTEGER)')
        if (!create && !(this.sql.exec('SELECT expires FROM room WHERE id=1').toArray()[0]?.expires > Date.now()))
          return false
        this.renew()
        return true
      },
    )
  }
  renew() {
    this.sql.exec('INSERT OR REPLACE INTO room VALUES(1,?)', Date.now() + roomLife)
  }
  register(ws) {
    let state = ws.deserializeAttachment() || {}
    const peer = {
      get meta() {
        return state
      },
      set meta(value) {
        state = value
        ws.serializeAttachment(value)
      },
      send(raw) {
        if (ws.readyState === 1) ws.send(raw)
      },
      close(n, msg) {
        ws.close(n, msg)
      },
    }
    this.clients.set(ws, peer)
  }
  async fetch(req) {
    if (new URL(req.url).pathname === '/v1/save') {
      const origin = req.headers.get('Origin')
      const body = await req.text()
      if (body.length > limit) return reply(origin, 413, {})
      this.sql.exec(
        'CREATE TABLE IF NOT EXISTS saves(id INTEGER PRIMARY KEY,data TEXT,revision INTEGER,updated INTEGER)',
      )
      const previous = this.sql.exec('SELECT data,revision,updated FROM saves WHERE id=1').toArray()[0]
      return reply(
        origin,
        ...saveRecord(req.method, body, previous, (r) =>
          this.sql.exec('INSERT OR REPLACE INTO saves VALUES(1,?,?,?)', r.data, r.revision, r.updated),
        ),
      )
    }
    if (this.clients.size >= 16) return new Response(null, { status: 429 })
    const [client, ws] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ws)
    this.register(ws)
    return new Response(null, { status: 101, webSocket: client })
  }
  webSocketMessage(ws, raw) {
    const peer = this.clients.get(ws)
    if (peer) this.room.receive(peer, raw)
  }
  webSocketClose(ws, code, reason) {
    const peer = this.clients.get(ws)
    this.clients.delete(ws)
    if (peer?.meta.id) {
      if (!this.clients.size) this.renew()
      this.room.roster()
    }
    if (ws.readyState < 2) ws.close(code === 1000 ? 1000 : 4000, reason)
  }
  webSocketError(ws) {
    this.webSocketClose(ws, 4000, 'network')
  }
}
