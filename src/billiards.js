// 9-foot table. All coordinates and speeds are in metres, seconds.
export const radius = 0.028575,
  halfX = 1.27,
  halfZ = 0.635,
  opening = 0.078
export const pockets = [-halfX, 0, halfX].flatMap((x) => [-halfZ, halfZ].map((z) => ({ x, z })))
export const shotLimit = 16
const diameter = 2 * radius
const rack = [1, 2, 3, 4, 8, 5]
function makeBall(n, x, z) {
  return { n, x, z, vx: 0, vz: 0, down: false, sink: 0 }
}
function newRack() {
  const balls = [makeBall(0, -0.71, 0)]
  for (let row = 0; row < 3; row++)
    for (let j = 0; j <= row; j++) {
      balls.push(makeBall(rack[balls.length - 1], 0.54 + row * 1.735 * radius, (2 * j - row) * radius * 1.002))
    }
  return balls
}
function nearPocket(b) {
  return pockets.some(({ x, z }) => Math.hypot(b.x - x, b.z - z) < opening)
}
// Re-spot scratched balls on the line, checking the full head half if a
// previous shot left a ball at the foot spot.
function replace(ball, balls) {
  const x = ball.n ? 0.54 : -0.71
  for (let i = 0; i < 40; i++) {
    const z = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.055
    const u = x + (Math.abs(z) > 0.55 ? 0.135 : 0)
    const v = Math.abs(z) > 0.55 ? z - Math.sign(z) * 0.55 : z
    if (balls.every((b) => b.down || Math.hypot(u - b.x, v - b.z) > diameter + 0.001)) {
      Object.assign(ball, makeBall(ball.n, u, v))
      return
    }
  }
}
export function collide(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    ds = dx * dx + dz * dz
  if (ds > diameter * diameter || !ds) return 0
  const d = Math.sqrt(ds),
    nx = dx / d,
    nz = dz / d
  const overlap = (diameter - d) * 0.5001
  a.x -= nx * overlap
  a.z -= nz * overlap
  b.x += nx * overlap
  b.z += nz * overlap
  const normal = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz
  if (normal <= 0) return 0
  const impulse = normal * 0.981
  a.vx -= nx * impulse
  a.vz -= nz * impulse
  b.vx += nx * impulse
  b.vz += nz * impulse
  return impulse
}
function wall(x, v, limit) {
  return Math.abs(x) <= limit - radius ? v : -Math.sign(x) * Math.abs(v) * 0.807
}
// The first contact indicator and object-ball line use the same ball radii
// as the solver. Do not aim through intervening balls.
export function cueGuide(s) {
  const cue = s.balls[0],
    dx = Math.cos(s.angle),
    dz = Math.sin(s.angle)
  const edge = (p, v, limit) => (Math.abs(v) < 1e-8 ? Infinity : ((limit - radius) * Math.sign(v) - p) / v)
  let dist = Math.min(edge(cue.x, dx, halfX), edge(cue.z, dz, halfZ)),
    target
  for (const b of s.balls) {
    if (!b.n || b.down) continue
    const x = b.x - cue.x,
      z = b.z - cue.z,
      along = x * dx + z * dz,
      cross = x * dz - z * dx
    if (along <= 0 || Math.abs(cross) > diameter) continue
    const touch = Math.max(0, along - Math.sqrt(diameter ** 2 - cross ** 2))
    if (touch < dist) {
      target = b
      dist = touch
    }
  }
  const x = cue.x + dx * dist,
    z = cue.z + dz * dist
  if (!target) return { x, z }
  const u = (target.x - x) / diameter,
    v = (target.z - z) / diameter
  const length = Math.min(0.68, edge(target.x, u, halfX), edge(target.z, v, halfZ))
  return { x, z, target, tx: target.x + u * length, tz: target.z + v * length }
}
export function billiardsMatch(sound = () => {}) {
  const s = {
    balls: newRack(),
    angle: -0.007,
    shots: 0,
    phase: 'ready',
    power: 0,
    score: 0,
    remaining: 5,
    text: '先打进 5 颗彩球，最后打黑 8',
    combo: 0,
    last: null,
  }
  let time = 0,
    touched = false,
    scratched = false,
    early = false,
    black = false,
    made = 0,
    accumulator = 0
  function charge() {
    if (s.phase !== 'ready') return
    time = 0
    s.phase = 'charging'
    s.power = 0.16
  }
  function strike() {
    if (s.phase !== 'charging') return false
    const speed = 0.48 + s.power * 4.6
    Object.assign(s.balls[0], { vx: Math.cos(s.angle) * speed, vz: Math.sin(s.angle) * speed })
    s.phase = 'rolling'
    s.shots++
    s.power = 0
    s.text = '球在滚动'
    touched = scratched = early = black = false
    made = accumulator = 0
    sound('cue', speed)
    return true
  }
  function pocket(b) {
    b.down = true
    b.vx = b.vz = 0
    sound('drop', 1)
    if (!b.n) {
      scratched = true
      s.text = '白球落袋'
    } else if (b.n === 8) {
      if (s.remaining) {
        early = true
        s.text = '黑 8 提前落袋'
      } else black = true
    } else {
      s.remaining--
      s.score += 100 + 25 * made++
      s.text = b.n + ' 号球入袋'
    }
  }
  function finish() {
    if (scratched) replace(s.balls[0], s.balls)
    if (early || (black && scratched))
      replace(
        s.balls.find((b) => b.n === 8),
        s.balls,
      )
    const foul = scratched || early || !touched
    s.last = { made, foul, black: black && !scratched }
    if (foul) s.score = Math.max(0, s.score - 30)
    if (made && !foul) s.score += 25 * s.combo++
    else s.combo = 0
    if (black && !scratched) {
      s.score += 200 + 20 * (shotLimit - s.shots)
      s.phase = 'won'
      s.text = '清台成功'
    } else if (s.shots >= shotLimit) {
      s.phase = 'lost'
      s.text = '本局杆数用尽'
    } else {
      s.phase = 'ready'
      s.text =
        (scratched
          ? '白球落袋，已复位'
          : early
            ? '黑 8 提前落袋，已复位'
            : !touched
              ? '未碰到彩球'
              : made
                ? '进袋 ' + made + ' 球'
                : '继续瞄准') +
        (foul ? ' · 扣 30 分' : '') +
        (!s.remaining ? ' · 请打黑 8' : '')
    }
  }
  function roll(dt) {
    let active = false
    for (const b of s.balls) {
      if (b.down) {
        b.sink = Math.min(1, b.sink + dt * 5)
        active ||= b.sink < 1
        continue
      }
      const speed = Math.hypot(b.vx, b.vz)
      if (!speed) continue
      active = true
      const f = Math.max(0, 1 - (0.75 * dt) / speed)
      b.x += b.vx * dt
      b.z += b.vz * dt
      if (nearPocket(b)) {
        pocket(b)
        continue
      }
      const vx = wall(b.x, b.vx, halfX),
        vz = wall(b.z, b.vz, halfZ)
      if (vx !== b.vx || vz !== b.vz) sound('bank', speed)
      b.x = Math.max(-halfX + radius, Math.min(halfX - radius, b.x))
      b.z = Math.max(-halfZ + radius, Math.min(halfZ - radius, b.z))
      b.vx = vx * f
      b.vz = vz * f
    }
    for (let i = 0; i < s.balls.length; i++)
      for (let j = i + 1; j < s.balls.length; j++) {
        const a = s.balls[i],
          b = s.balls[j]
        if (a.down || b.down) continue
        const hit = collide(a, b)
        if (hit > 0 && !a.n) touched = true
        if (hit > 0.12) sound('clack', hit)
      }
    if (!active) finish()
  }
  function update(dt) {
    if (s.phase === 'charging') {
      time += dt
      s.power = Math.min(1, 0.16 + time * 0.84)
    }
    // At full power each physics step covers less than 1/3 of a radius.
    if (s.phase === 'rolling') {
      // Carry sub-frame time forward. The same shot must resolve equally on
      // a 120 Hz display and during a slow frame on a phone.
      accumulator += dt
      while (accumulator >= 1 / 600 && s.phase === 'rolling') {
        roll(1 / 600)
        accumulator -= 1 / 600
      }
    }
  }
  return {
    s,
    charge,
    strike,
    update,
    cancel() {
      if (s.phase === 'charging') {
        s.phase = 'ready'
        s.power = 0
      }
    },
  }
}
