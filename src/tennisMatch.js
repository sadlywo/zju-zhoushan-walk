// Court-local coordinates are in metres, with the receiving player at +z.
// Match sports.js's actual painted lines on each campus, including rotated courts.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const gravity = 9.81
export const radius = .05
export const win = 5
export const tossTime = .61
export const netHeight = 1.04

export function tennisCourt(site) {
  const angle = site.angle - (site.w > site.d ? Math.PI / 2 : 0)
  const c = Math.cos(angle), s = Math.sin(angle)
  const length = Math.max(site.w, site.d) / 2 - .56
  const width = Math.min(site.w, site.d) / 2 - .44
  return {
    site, angle, length, width, singles: width * .76, box: length * .54,
    near(p) {
      const x = p.x - site.x, z = p.z - site.z
      return Math.abs(p.y) < 1 && Math.abs(x*c - z*s) < width + 1.45 && Math.abs(x*s + z*c) < length + 1.5
    },
    place(p, x, y, z) {
      p.x = site.x + x*c + z*s
      p.z = site.z + z*c - x*s
      p.y = y + .06
      return p
    },
  }
}

// Launch towards a chosen first bounce. Vary pace independently of court size,
// clearing the tape on clean shots, even for short cross-court volleys.
export function strike(ball, x, z, duration, serve, side, clipped = false) {
  const p = ball.z / (ball.z - z)
  const rise = netHeight + radius + .13 - (ball.y * (1-p) + radius * p)
  if (!clipped) duration = Math.max(duration, Math.sqrt(Math.max(0, 2*rise / (gravity*p*(1-p)))))
  Object.assign(ball, {
    side, serve, xGoal: x, zGoal: z, bounces: 0,
    vx: (x - ball.x) / duration, vz: (z - ball.z) / duration,
    vy: (radius - ball.y) / duration + gravity * duration / 2,
  })
}

// Returns a signed point result, or continues with the remaining fraction of
// the integration step after ground contact. The first bounce decides line calls.
export function flyBall(b, dt, court) {
  const t = (b.vy + Math.sqrt(b.vy**2 + 2 * gravity * Math.max(0, b.y - radius))) / gravity
  const h = Math.min(t, dt)
  const crossing = -b.z / b.vz
  if (crossing >= 0 && crossing <= h && b.y + b.vy*crossing - .5*gravity*crossing**2 < netHeight + radius) {
    b.x += b.vx*crossing
    b.y += b.vy*crossing - .5*gravity*crossing**2
    b.z = 0
    return { winner: -b.side, reason: '下网' }
  }
  b.x += b.vx*h
  b.z += b.vz*h
  b.y += b.vy*h - .5*gravity*h*h
  b.vy -= gravity*h
  if (h < t) return
  b.y = radius
  if (++b.bounces === 2) return { winner: b.side, reason: '二次落地' }
  const out = Math.abs(b.x) > court.singles + .04 || Math.abs(b.z) > court.length + .04
  const fault = b.serve && (Math.abs(b.z) > court.box + .04 || b.x*b.serviceBox < -.04)
  if (out || fault || b.z*b.side > 0) return { winner: -b.side, reason: '出界' }
  b.vy *= -.73
  b.vx *= .65
  b.vz *= .65
  if (dt > h) return flyBall(b, dt-h, court)
}

const actor = side => ({side, x:0, z:0, vx:0, vz:0, stroke:2})
function move(p, x, z, dt, speed) {
  const dx = x - p.x, dz = z - p.z
  const gain = Math.min(speed / Math.max(.001, Math.hypot(dx,dz)), 1/dt)
  p.vx = dx * gain
  p.vz = dz * gain
  p.x += p.vx*dt
  p.z += p.vz*dt
}

// Reaction delay (s), sprint speed (m/s), lateral error (m), target width
// (fraction of a singles half), return flight (s) and base mishit risk.
export const tennisLevels = [
  { id:'easy', name:'休闲', delay:.42, speed:2.33, error:.99, wide:.51, flight:1.18, risk:.105 },
  { id:'normal', name:'标准', delay:.365, speed:2.76, error:.78, wide:.535, flight:1.14, risk:.071 },
  { id:'hard', name:'挑战', delay:.26, speed:3.14, error:.65, wide:.615, flight:1.08, risk:.042 },
]

export function createMatch(court, random = Math.random, difficulty = 'normal', duel = false) {
  let level = tennisLevels.find(v => v.id === difficulty) ?? tennisLevels[1]
  const { length, singles, box } = court
  const player = actor(1), cpu = actor(-1), b = {}
  const state = { player, cpu, ball:b, points:0, opponent:0, best:0, difficulty:level.id }
  const baseline = length - .21
  const pace = Math.sqrt(length / 8.5)
  // The widest courts are twice the width of the first Zhoushan court.
  // Scale the chase to flight time and keep ordinary shots in running range.
  const footwork = singles / (3 * pace)
  let buffer = 0, direction = 0, aiDelay, cover

  function setup() {
    const total = state.points + state.opponent
    const server = (total + 1) % 4 < 2 ? 1 : -1
    const side = total % 2 ? -1 : 1
    const serverX = server * side * singles * .32
    Object.assign(state, { stage:'ready', server, rally:0, age:0, reachable:false, cue:false, reason:'', winner:0 })
    for (const p of [player,cpu]) {
      Object.assign(p, actor(p.side))
      p.x = p.side*side*singles*(p.side===server ? .32 : .54)
      p.z = p.side*(p.side===server ? length+.12 : baseline)
    }
    Object.assign(b, {
      x:serverX-.18*server, z:server*(length-.25), y:1.05,
      side:server, serviceBox:-server*side, serve:true, bounces:0,
    })
    buffer = direction = 0
  }
  setup()
  function setDifficulty(id) {
    if (!['ready', 'point', 'final'].includes(state.stage)) return false
    const next = tennisLevels.find(v => v.id === id)
    if (!next) return false
    level = next
    state.difficulty = level.id
    return true
  }
  function press(x=0, side=1) {
    if (duel && state.stage==='ready' && state.server!==side) return
    if (state.stage === 'final') {
      state.points = state.opponent = 0
      return setup()
    }
    if (state.stage === 'point') return setup()
    if (state.stage === 'ready') {
      state.stage = 'toss'
      direction = side*x
      return
    }
    if (state.stage === 'live' && b.side === -side) {
      buffer = .42
      direction = side*x
    }
  }
  function hit(p, serve, aim, timed) {
    const side = p.side, me = side === 1 || duel
    p.stroke = 0
    p.serve = serve
    p.contactX = (b.x - p.x)*side
    p.contactY = b.y
    p.contactZ = (p.z - b.z)*side
    let x, depth, duration, clipped = false
    if (serve) {
      const width = me ? .46 + aim*b.serviceBox*.22 : .38 + random()*.3
      x = b.serviceBox * singles * width
      depth = box * .89
      duration = .92 * pace
    } else if (me) {
      // A timed stroke can reach the lines. Holding the button plays a
      // controlled return and allows an inexperienced player to sustain a rally.
      x = singles * (aim ? aim*(timed ? .94 : .76) : Math.sign(-b.x)*(timed ? .68 : .42))
      depth = length*(timed ? .8 : .7)
      duration = (timed ? .96 : 1.27) * pace
    } else {
      const wide = state.rally > 2
      const flank = wide && Math.abs(player.x) > singles*.4 ? -Math.sign(player.x) : random()<.5 ? -1 : 1
      const spread = Math.min(singles, (level.id === 'easy' ? 3 : 3.2) * pace)
      x = spread * flank * ((wide ? level.wide : .1) + .36*random())
      depth = length*(.57 + random()*.24)
      duration = (level.flight+.19*random())*pace
      // Under pressure the CPU can overhit or catch the ball low on the
      // strings. Only the actual flight and bounce can give the player a point.
      const pressure = Math.abs(cpu.x)/singles + Math.min(1, state.rally/10)
      if (random() < level.risk*(.42+pressure)) {
        clipped = random() < .55
        if (clipped) depth *= .12 + .16*random()
        else depth += length*(.26+.2*random())
      }
    }
    // Limit the flight time on long courts. Otherwise the steep initial
    // descent can make the first rebound jump over a standing player's head.
    duration = Math.min(1.42,duration)
    strike(b, x, -side*depth, clipped ? .72*duration : duration, serve, side, clipped)
    state.rally++
    state.best = Math.max(state.rally, state.best)
    state.stage = 'live'
    state.age = 0
    state.reachable = state.cue = false
    buffer = direction = 0
    // Predict a contact after the first bounce. Sample uncertainty once per
    // player shot so the CPU commits to a run, independent of frame rate.
    const z = Math.min(baseline-.42, depth+length*.28)
    const predicted = x + (z-depth)*b.vx/Math.abs(b.vz)
    cover = { x: predicted - Math.sign(predicted)*.51, z: z+.48 }
    if (me && !duel) {
      const fatigue = Math.max(0, state.rally-10)*.04
      aiDelay = level.delay*(serve ? .4 : 1) + random()*.22 + fatigue
      cover.x += (2*random()-1)*level.error*(serve ? .55 : 1)
    }
  }
  function point(result) {
    if (result.winner === 1) state.points++
    else state.opponent++
    const last = Math.max(state.points,state.opponent) === win
    Object.assign(state, result, {stage:last?'final':'point',age:0,reachable:false,cue:false})
    for (const p of [player,cpu]) p.vx = p.vz = 0
  }
  function step(dt, x, z, held, far) {
    state.age += dt
    player.stroke += dt
    cpu.stroke += dt
    if (state.stage === 'point') {
      if (state.age > 1.6) setup()
      return
    }
    if (state.stage === 'toss') {
      const u = Math.min(1, state.age / tossTime)
      const p = state.server === 1 ? player : cpu
      b.y = 1.05 + 1.31*u + 1.82*u*(1-u)
      b.x = p.x + p.side*(-.18+.44*u)
      if (u === 1) hit(p,true,(duel && p===cpu ? -far[0] : x) || direction,false)
      return
    }
    if (state.stage !== 'live') return
    buffer = Math.max(0, buffer-dt)
    const result = flyBall(b,dt,court)
    if (result) return point(result)
    const incoming = b.side === -1
    const runner = incoming ? player : cpu
    const reach = runner.side*(runner.z - b.z)
    const inRange = reach < 1.05 && reach > -.25
    const cross = clamp(cover.x, -singles-.4, singles+.4)
    const stride = 5.8*pace
    const targetX = x ? player.x+x*stride*dt : incoming ? cross : player.x
    const targetZ = z ? player.z+z*stride*dt : incoming ? cover.z : player.z
    move(player, clamp(targetX,-singles-.52,singles+.52),clamp(targetZ,1.15,length+.4),
      dt, x || z ? stride : 2.05*pace)
    const reacting = !incoming && state.age >= aiDelay
    if (duel) {
      // Both clients steer from behind their own baseline. The far side
      // therefore has both axes reversed in the referee's coordinates.
      const [dx,dz,down]=far
      const tx=dx ? cpu.x-dx*stride*dt : incoming ? cpu.x : cross
      const tz=dz ? cpu.z-dz*stride*dt : incoming ? cpu.z : -cover.z
      move(cpu,clamp(tx,-singles-.52,singles+.52),clamp(tz,-length-.4,-1.15),
        dt, dx || dz ? stride : 2.05*pace)
      if (!incoming) { x=-dx; held=down }
    } else {
      move(cpu, reacting ? cross : 0, reacting ? -cover.z : -baseline, dt,
        (reacting ? (b.serve ? 5.5 : level.speed) : 1.85)*footwork)
    }
    const lateral = Math.abs(b.x-runner.x)
    const valid = inRange && lateral < (incoming || duel ? 1.24 : 1.01) && b.y < 1.92 && b.y > .26
      && (!b.serve || b.bounces === 1)
    state.reachable = (incoming || duel) && valid
    // Include reaction time in the cue, never in the actual collision test.
    const seconds = Math.max(0,reach-.58) / Math.abs(b.vz)
    state.cue = (incoming || duel) && (valid || (reach > 0 && seconds < .27 &&
      Math.abs(b.x + seconds*b.vx - runner.x) < 1.32))
    if (!valid || (incoming || duel ? !buffer && !held : !reacting)) return
    if (reach < .69 || lateral > .85) hit(runner,false,x||direction,buffer>0)
  }
  return {
    state, press, setDifficulty,
    cancel() { buffer = 0 },
    step(dt, x=0, z=0, held=false, far=[0,0,false]) {
      const count = Math.ceil(dt*120)
      for (let i=0;i<count;i++) step(dt/count,x,z,held,far)
    },
  }
}
