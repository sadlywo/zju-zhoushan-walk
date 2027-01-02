import { fishWeight } from './angling.js'
import { fishSpecies } from './fishSpecies.js'
import sites from './lakeSites.json' with { type: 'json' }

export const scales = { count: '尾数', best: '最大单尾', total: '总重量', types: '鱼种数' }
const batch = 96
const inRange = (v, n) => Number.isInteger(v) && v >= 0 && v < n
// A catch is just species, measured length in mm, and actual platform.
// Do not accept weights, display names, or accumulated scores over the wire.
function decode(row) {
  if (!Array.isArray(row) || row.length !== 3) return
  const [kind, mm, platform] = row
  if (!inRange(kind, fishSpecies.length) || !Number.isInteger(mm) || !inRange(platform, sites.length)) return
  const species = fishSpecies[kind]
  const length = mm / 10
  if (length < species.length[0] || length > species.length[1]) return
  return { species, length, grams: Math.round(fishWeight(species, length) * 1000), site: sites[platform] }
}

export function createFishingRanks(net, onChange = () => {}) {
  const logs = new Map(),
    solos = []
  const seen = new WeakSet()
  let room = null,
    attendees = []
  const id = net?.id || 'local'
  const send = (body) => net.send({ kind: 'angling', room, ...body })
  function list(owner) {
    if (!logs.has(owner)) logs.set(owner, [])
    return logs.get(owner)
  }
  function sync() {
    const code = net?.connected ? net.code || net.hostId : null
    if (room !== code) {
      room = code
      logs.clear()
      attendees = []
    }
    const peers = room ? net.peers : []
    for (const peer of attendees) if (!peers.includes(peer)) logs.delete(peer)
    const newcomers = peers.filter((p) => !attendees.includes(p))
    attendees = peers
    for (const peer of newcomers) send({ op: 'request', to: peer, start: 0 })
    onChange()
  }
  function receive(from, data) {
    if (
      !room ||
      !net?.connected ||
      !net.peers.includes(from) ||
      data?.kind !== 'angling' ||
      data.room !== room ||
      (data.to !== undefined && data.to !== id) ||
      !Number.isSafeInteger(data.start) ||
      data.start < 0
    )
      return
    const { start, rows } = data
    if (data.op === 'request' && data.to === id) {
      const own = list(id)
      for (let i = start; i < own.length; i += batch)
        send({ op: 'history', to: from, start: i, rows: own.slice(i, i + batch) })
      return
    }
    if (data.op !== 'history' && data.op !== 'land') return
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > batch ||
      (data.op === 'land' && rows.length !== 1) ||
      !rows.every(decode)
    )
      return
    const log = list(from)
    if (start > log.length) {
      send({ op: 'request', to: from, start: log.length })
      return
    }
    if (start + rows.length <= log.length) return
    for (let i = 0; i < log.length - start; i++) if (rows[i].some((v, j) => v !== log[start + i][j])) return
    for (const item of rows.slice(log.length - start)) log.push(item.slice())
    onChange(data.op === 'land' ? { from, ...decode(log.at(-1)) } : null)
  }
  function record(fish, site) {
    if (!fish || seen.has(fish) || !Number.isFinite(fish.length) || !Number.isFinite(fish.weight)) return false
    const i = fishSpecies.findIndex((s) => s.id === fish.species?.id)
    const p = sites.findIndex((s) => s.zone === (site?.zone ?? fish.species?.zone))
    const row = [i, Math.round(fish.length * 10), p]
    const specimen = decode(row)
    if (!specimen || specimen.length !== fish.length || specimen.grams / 1000 !== fish.weight) return false
    seen.add(fish)
    const log = room ? list(id) : solos
    log.push(row)
    if (room && attendees.length) send({ op: 'land', start: log.length - 1, rows: [row] })
    onChange({ from: id, ...specimen })
    return true
  }
  function standings(by = 'count', zone = '') {
    if (!Object.hasOwn(scales, by)) by = 'count'
    const names = net?.names
    const players = [id, ...attendees].map((owner) => {
      const log = room ? list(owner) : solos
      let total = 0,
        count = 0,
        trophy,
        last
      const kinds = new Set()
      for (const row of log) {
        const f = decode(row)
        if (zone && f.site.zone !== zone) continue
        kinds.add(f.species.id)
        total += f.grams
        count++
        if (!trophy || f.grams > trophy.grams) trophy = f
        last = f
      }
      return {
        id: owner,
        name: names?.get(owner) || '我',
        mine: id === owner,
        count,
        total,
        types: kinds.size,
        best: trophy?.grams || 0,
        trophy,
        last,
      }
    })
    players.sort((a, b) => b[by] - a[by] || a.id.localeCompare(b.id))
    players.forEach((player, i) => {
      player.rank = !player.count ? 0 : i && players[i - 1][by] === player[by] ? players[i - 1].rank : i + 1
    })
    return players
  }
  return {
    sync,
    receive,
    catch: record,
    standings,
    get online() {
      return !!room
    },
  }
}
