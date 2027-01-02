import { swimmingMatch, raceLength, raceLimit, leagueLane } from './swimming.js'

const fields = [
  'travel',
  'speed',
  'elapsed',
  'age',
  'split',
  'chain',
  'best',
  'strokes',
  'last',
  'phase',
  'text',
  'boost',
]
const between = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
function valid(row) {
  return (
    Array.isArray(row) &&
    row.length === fields.length &&
    between(row[0], 0, raceLength) &&
    between(row[1], 0, 3) &&
    [row[2], row[3], row[4]].every((v) => between(v, 0, raceLimit + 0.1)) &&
    [row[5], row[6], row[7]].every((n) => Number.isInteger(n) && between(n, 0, 400)) &&
    [-1, 0, 1].includes(row[8]) &&
    ['swimming', 'turn', 'won', 'lost'].includes(row[9]) &&
    typeof row[10] === 'string' &&
    typeof row[11] === 'boolean'
  )
}
function finished(s) {
  return s.phase === 'lost' || s.phase === 'won'
}
const compare = (a, b) =>
  Number(a.phase === 'lost') - Number(b.phase === 'lost') ||
  b.travel - a.travel ||
  a.elapsed - b.elapsed ||
  a.lane - b.lane

// Host-side swimmingMatch instances set a common start and clock. Only
// accepted paddle events affect scores, never distances claimed by a peer.
export function swimmingLeague({ players, seat, send, sound, finish }) {
  let since = 0,
    revision = 0,
    input = 0,
    elapsed = 0
  const inputs = players.map(() => 0)
  const swimmers = players.map((id, i) => swimmingMatch(seat === i ? sound : undefined))
  const lanes = swimmers.map(({ s }, i) => Object.assign(s, { lane: leagueLane[i], id: players[i], index: i }))
  const game = swimmers[seat]
  function start() {
    for (const r of swimmers) if (!finished(r.s)) r.startRace()
  }
  function attempt(i, n) {
    if (finished(lanes[i]) || ![-1, 0, 1].includes(n)) return
    if (n) swimmers[i].paddle(n)
    else swimmers[i].push()
  }
  function stroke(n) {
    if (finished(game.s) || ![-1, 0, 1].includes(n)) return
    if (!seat) attempt(0, n)
    else send('stroke', { n, input: ++input })
  }
  function broadcast() {
    since = 0
    send('lanes', { revision: ++revision, rows: lanes.map((s) => fields.map((f) => s[f])) })
  }
  function receive(i, op, data) {
    if (!seat) {
      if (op !== 'stroke' || !Number.isSafeInteger(data.input) || data.input <= inputs[i] || data.input > 4096) return
      inputs[i] = data.input
      attempt(i, data.n)
    } else if (i === 0 && op === 'lanes') {
      const rows = data.rows
      if (
        !Number.isSafeInteger(data.revision) ||
        data.revision <= revision ||
        !Array.isArray(rows) ||
        rows.length !== lanes.length ||
        !rows.every(valid)
      )
        return
      revision = data.revision
      const before = game.s.strokes,
        turn = game.s.phase === 'turn'
      rows.forEach((row, j) =>
        fields.forEach((key, k) => (lanes[j][key] = key === 'text' ? row[k].slice(0, 48) : row[k])),
      )
      if (game.s.strokes > before) sound?.('stroke', 1)
      if (turn && game.s.phase === 'swimming') sound?.('push', 1)
      if (lanes.every(finished)) finish()
    }
  }
  function retire(i) {
    const s = lanes[i]
    if (!finished(s)) Object.assign(s, { phase: 'lost', speed: 0, text: '未完赛' })
  }
  function update(dt) {
    if (seat) return
    // Small slices also avoid a long frame on the host skipping the turn.
    let left = Math.min(dt, raceLimit - elapsed)
    elapsed += left
    since += dt
    while (left > 0) {
      const step = Math.min(left, 1 / 120)
      for (const r of swimmers) r.update(step)
      left -= step
    }
    if (elapsed >= raceLimit) for (const s of lanes) retire(s.index)
    const done = lanes.every(finished)
    if (done || since >= 0.096) broadcast()
    if (done) finish()
  }
  return {
    game,
    lanes,
    receive,
    stroke,
    start,
    retire,
    update,
    mine: () => !finished(game.s),
    ranking: () => lanes.slice().sort(compare),
  }
}
