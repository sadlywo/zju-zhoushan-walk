import { pacePlan, roadCourses, raceClock } from './roadRaceCourse.js'

export const heats = 3
const award = [12, 9, 7, 5, 4, 3, 2, 1]
const value = (place, leg) => (award[place - 1] || 0) * (leg === heats - 1 ? 2 : 1)

export function cupRoute(cup, leg = cup.leg) {
  return (cup.first + leg) % roadCourses.length
}
export const createCup = (first) => ({ first, leg: 0, nextAt: 0 })
export const activeDrivers = (rows) => rows.filter((p) => !p.retired && p.state !== 'out')
export function validCup(cup, rows, route, phase, stamp) {
  if (!cup) return phase !== 'interval'
  if (
    !Number.isInteger(cup.first) ||
    !roadCourses[cup.first] ||
    !Number.isInteger(cup.leg) ||
    cup.leg < 0 ||
    cup.leg >= heats ||
    cupRoute(cup) !== route ||
    !Number.isFinite(cup.nextAt) ||
    cup.nextAt > stamp + 15000 ||
    (phase === 'interval' && (cup.leg >= heats - 1 || cup.nextAt <= 0)) ||
    (phase === 'lobby' && cup.leg !== 0)
  )
    return false
  const count = cup.leg + Number(phase === 'interval' || phase === 'complete')
  return rows.every(
    (p) =>
      Array.isArray(p.history) &&
      p.history.length === count &&
      typeof p.retired === 'boolean' &&
      p.history.every(
        (entry) =>
          entry === null ||
          (Array.isArray(entry) &&
            entry.length === 2 &&
            Number.isInteger(entry[0]) &&
            entry[0] >= 1 &&
            entry[0] <= rows.length &&
            Number.isFinite(entry[1]) &&
            entry[1] >= 0 &&
            entry[1] < 31000),
      ),
  )
}

// Each completed leg adds exactly one [finishing position, adjusted seconds]
// entry. Retired racers keep their results and cannot re-enter later legs.
export function settleCup(cup, rows, finished, score, now) {
  if (rows.some((r) => r.history.length !== cup.leg)) return false
  for (const p of rows) {
    const place = finished.indexOf(p) + 1
    p.history.push(place ? [place, score(p)] : null)
    if (!place) p.retired = true
  }
  cup.nextAt = cup.leg + 1 < heats && activeDrivers(rows).length >= 2 ? now + 12000 : 0
  return true
}
export function standings(rows) {
  return rows
    .map((p) => {
      let points = 0,
        total = 0,
        wins = 0
      for (const [leg, run] of p.history.entries()) {
        if (!run) continue
        points += value(run[0], leg)
        total += run[1]
        if (run[0] === 1) wins++
      }
      return { ...p, points, total, wins }
    })
    .sort(
      (a, b) => Number(a.retired) - Number(b.retired) || b.points - a.points || b.wins - a.wins || a.total - b.total,
    )
}

export function soloChampionship(first) {
  const cup = createCup(first)
  const rows = ['我', '东风', '极光', '海燕'].map((name, i) => ({ name, id: i + '', history: [], retired: false }))
  function finish(heat, car) {
    if (cup.leg >= heats || roadCourses[cupRoute(cup)] !== heat.road || heat.stage !== 'finish') return false
    // The reference ghost shown on track is accompanied by two additional
    // simulated times, each following the player's vehicle class.
    rows[0].time = heat.result
    rows[1].time = heat.rival.total
    rows[2].time = pacePlan(heat.road, car.type, 0.99 + 0.012 * cup.leg).total
    rows[3].time = pacePlan(heat.road, car.type, 0.88 + 0.016 * cup.leg).total
    return settleCup(
      cup,
      rows,
      [...rows].sort((a, b) => a.time - b.time),
      (p) => p.time,
      0,
    )
  }
  function advance() {
    if (cup.leg + 1 >= heats || rows[0].history.length !== cup.leg + 1) return false
    cup.leg++
    cup.nextAt = 0
    return true
  }
  return { cup, rows, finish, advance }
}

export function cupBoard(rows, self) {
  const sorted = standings(rows)
  return (
    '<div class="rrcup"><div><span>总榜</span><span>首站</span><span>次站</span><span>决赛</span><span>积分</span></div>' +
    sorted
      .map(
        (r, index) =>
          '<div class="' +
          (r.id === self ? 'rrself' : '') +
          '"><strong>' +
          (index + 1) +
          '　' +
          r.name +
          (r.retired ? ' · 退赛' : '') +
          '</strong>' +
          Array.from({ length: heats }, (_, leg) => {
            const result = r.history[leg]
            return result ? '<span title="' + raceClock(result[1]) + '">#' + result[0] + '</span>' : '<span>—</span>'
          }).join('') +
          '<b>' +
          r.points +
          '</b></div>',
      )
      .join('') +
    '</div>'
  )
}

export function cupBest(storage, first, assist, tag, me) {
  const key = 'zhoushan.sprint.1.cup.' + first + '.' + tag + '.' + (assist ? 'guide' : 'manual')
  try {
    let saved
    try {
      saved = JSON.parse(storage.getItem(key))
    } catch {}
    const best = saved?.points
    if (
      Number.isInteger(best) &&
      best > 0 &&
      best <= 48 &&
      Number.isFinite(saved.total) &&
      saved.total > 0 &&
      (!me || best > me.points || (best === me.points && saved.total <= me.total))
    )
      return saved
    if (me && !me.retired && me.history.length === heats && me.total > 0) {
      const next = { points: me.points, total: me.total }
      storage.setItem(key, JSON.stringify(next))
      return next
    }
  } catch {}
}
