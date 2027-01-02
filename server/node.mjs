import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { WebSocketServer } from 'ws'
import { channel, roomLife, roomPath, saveRecord, saveId, allowed, headers, limit } from './protocol.mjs'
import { pathToFileURL } from 'node:url'

export function campusServer({ folder = '.campus-data', origins = process.env.CAMPUS_ORIGINS } = {}) {
  mkdirSync(folder, { recursive: true })
  const db = new DatabaseSync(folder + '/campus.sqlite')
  db.exec(
    'PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS saves(id TEXT PRIMARY KEY,data TEXT,revision INTEGER,updated INTEGER); CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,expires INTEGER)',
  )
  const find = db.prepare('SELECT data,revision,updated FROM saves WHERE id=?')
  const write = db.prepare('INSERT OR REPLACE INTO saves(id,data,revision,updated) VALUES(?,?,?,?)')
  const readRoom = db.prepare('SELECT expires FROM rooms WHERE id=?')
  const renew = db.prepare('INSERT OR REPLACE INTO rooms(id,expires) VALUES(?,?)')
  const prune = db.prepare('DELETE FROM rooms WHERE expires<?')
  const rooms = new Map()
  const server = createServer(async (req, res) => {
    const origin = req.headers.origin
    if (!allowed(origin, origins)) return res.writeHead(403).end()
    const reply = (code, result) => res.writeHead(code, headers(origin)).end(JSON.stringify(result))
    try {
      if (req.method === 'OPTIONS') return reply(204)
      if (req.url === '/health') return reply(200, { api: 1 })
      if (req.url !== '/v1/save') return reply(404, {})
      const id = await saveId(req.headers.authorization)
      if (!id) return reply(401, {})
      let total = 0
      const parts = []
      for await (const piece of req) {
        total += piece.length
        if (total > limit) return reply(413, {})
        parts.push(piece)
      }
      const raw = Buffer.concat(parts).toString()
      reply(...saveRecord(req.method, raw, find.get(id), (r) => write.run(id, r.data, r.revision, r.updated)))
    } catch {
      if (!res.headersSent) reply(500, {})
    }
  })
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 })
  server.on('upgrade', (req, socket, head) => {
    const code = roomPath.exec(req.url)?.[1]
    if (!code || !allowed(req.headers.origin, origins)) return socket.destroy()
    wss.handleUpgrade(req, socket, head, (ws) => {
      if (!rooms.has(code)) {
        const clients = new Set()
        const room = channel(
          () => [...clients],
          (create) => {
            if (!create && !(readRoom.get(code)?.expires > Date.now())) return false
            renew.run(code, Date.now() + roomLife)
            return true
          },
        )
        rooms.set(code, { clients, room })
      }
      const { clients, room } = rooms.get(code)
      const peer = {
        meta: {},
        send: (raw) => {
          if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(raw)
        },
        close: (n, msg) => ws.close(n, msg),
      }
      clients.add(peer)
      const hello = setTimeout(() => {
        if (!peer.meta.id) ws.terminate()
      }, 10000)
      ws.alive = true
      ws.on('pong', () => {
        ws.alive = true
      })
      ws.on('message', (raw, binary) => room.receive(peer, binary ? null : raw.toString()))
      ws.on('error', () => ws.terminate())
      ws.on('close', () => {
        clearTimeout(hello)
        clients.delete(peer)
        room.leave(peer)
        if (!clients.size) {
          if (readRoom.get(code)) renew.run(code, Date.now() + roomLife)
          rooms.delete(code)
        }
      })
    })
  })
  const ping = setInterval(() => {
    prune.run(Date.now() - roomLife)
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate()
      else {
        ws.alive = false
        ws.ping()
      }
    }
  }, 30000)
  server.shutdown = () =>
    new Promise((resolve) => {
      clearInterval(ping)
      for (const ws of wss.clients) ws.terminate()
      wss.close(() =>
        server.close(() => {
          db.close()
          resolve()
        }),
      )
    })
  return server
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 5610)
  const server = campusServer({ folder: process.env.CAMPUS_DATA })
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Campus v6.0 /health on port ' + port))
  process.once('SIGTERM', () => server.shutdown())
  process.once('SIGINT', () => server.shutdown())
}
