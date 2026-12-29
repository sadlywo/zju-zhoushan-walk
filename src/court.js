import { Vector3, MathUtils } from 'three'

export const FLOOR = 0.06
export const BALL = 0.119
const G = 9.81
const RIM = 0.225,
  TUBE = 0.019
const { clamp } = MathUtils

// Local X follows the court's long axis. Keep the physical board, ring and
// three-point line in the same frame as the paint and hardware in sports.js.
export function courtFor(site) {
  const w = Math.max(site.w, site.d),
    d = Math.min(site.w, site.d)
  const rot = site.angle + (site.w < site.d ? Math.PI / 2 : 0)
  const axis = new Vector3(Math.cos(rot), 0, -Math.sin(rot))
  const across = new Vector3(-axis.z, 0, axis.x)
  const floor = site.floor ?? FLOOR
  const point = (u, y, v) =>
    new Vector3(site.x, y + floor, site.z).addScaledVector(axis, u).addScaledVector(across, v)
  const along = (p) => (p.x - site.x) * axis.x + (p.z - site.z) * axis.z
  const lateral = (p) => (p.x - site.x) * across.x + (p.z - site.z) * across.z
  const goals = [-1, 1].map((side) => ({
    side,
    // Keep the ball below the indoor lighting trusses on long throws.
    maxRise: site.indoor ? 3.58 : Infinity,
    rim: point(side * (w / 2 - 2.08), 3.05, 0),
    board: point(side * (w / 2 - 1.71), 3.43, 0),
  }))
  function value(pos, goal) {
    const depth = w / 2 - 0.56 - 1.57 - along(pos) * goal.side
    const edge = d / 2 - 0.44 - 0.68
    return Math.hypot(Math.max(0, depth), lateral(pos)) >= Math.min(6.75, edge + 0.2) ? 3 : 2
  }
  function target(pos, yaw) {
    const heading = axis.x * Math.sin(yaw) - axis.z * Math.cos(yaw)
    const direction = Math.abs(heading) < 0.21 ? along(pos) : heading
    return goals[direction < 0 ? 0 : 1]
  }
  const contains = (p, margin = 0) =>
    Math.abs(along(p)) < w / 2 + margin && Math.abs(lateral(p)) < d / 2 + margin
  const home = point(w / 2 - 6.36, BALL, 1.03)
  const start = point(w / 2 - 7.59, 0, 0)
  return {
    floor,
    home,
    goals,
    axis,
    across,
    target,
    point,
    contains,
    value,
    along,
    lateral,
    start: [start.x, start.z, Math.atan2(axis.x, -axis.z)],
  }
}

export function timing(distance) {
  const middle = 0.52 + Math.min(14, distance) * 0.019
  const width = clamp(0.173 - distance * 0.009, 0.055, 0.155)
  return { middle, width }
}

export function aimError(meter, distance) {
  const { middle, width } = timing(distance)
  const delta = meter - middle
  return Math.sign(delta) * Math.max(0, Math.abs(delta) - width) * (0.75 + 0.065 * distance)
}

// Solve the time of flight from a chosen apex. At the rim the ball is already
// descending steeply enough to clear the front iron on a centred attempt.
export function shotVelocity(start, goal, error = 0) {
  const v = goal.rim.clone().sub(start)
  const dist = Math.hypot(v.x, v.z)
  const rise = Math.min(goal.maxRise ?? Infinity, Math.max(0.9, 0.295 * dist))
  const time = Math.sqrt((2 * (rise + v.y)) / G) + Math.sqrt((2 * rise) / G)
  const scale = Math.max(0.28, 1 + error / Math.max(0.5, dist))
  return v.set((v.x * scale) / time, Math.sqrt(2 * G * (rise + v.y)), (v.z * scale) / time)
}

export function flightPoint(out, start, v, t) {
  out.copy(start).addScaledVector(v, t)
  out.y -= (G * t * t) / 2
  return out
}

export function launch(start, court, goal, meter, from) {
  const dist = Math.hypot(goal.rim.x - from.x, goal.rim.z - from.z)
  const error = aimError(meter, dist)
  return {
    p: start.clone(),
    v: shotVelocity(start, goal, error),
    goal,
    court,
    points: court.value(from, goal),
    age: 0,
    scored: 0,
    bounces: 0,
    error,
    lastHit: '',
    normal: new Vector3(),
    offset: new Vector3(),
  }
}

function bounce(s, n, depth, restitution, part) {
  if (depth <= 0) return
  s.p.addScaledVector(n, depth)
  const inward = s.v.dot(n)
  if (inward < 0) {
    s.v.addScaledVector(n, -(1 + restitution) * inward)
    s.lastHit = part
  }
}

export function stepShot(s, dt) {
  const { p, v, court, normal: n, offset: r } = s
  const steps = Math.max(1, Math.ceil(dt * 240))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    s.age += h
    const lastY = p.y
    flightPoint(p, p, v, h)
    v.y -= G * h
    for (const goal of court.goals) {
      if (p.distanceToSquared(goal.rim) > 4) continue
      // Sphere vs oriented box: projection onto the finite backboard.
      r.subVectors(p, goal.board)
      const u = clamp(r.dot(court.axis), -0.039, 0.039),
        z = clamp(r.dot(court.across), -0.9, 0.9)
      n.copy(r).addScaledVector(court.axis, -u).addScaledVector(court.across, -z)
      n.y -= clamp(r.y, -0.525, 0.525)
      let length = n.length()
      if (length < BALL) bounce(s, n.normalize(), BALL - length, 0.71, 'board')
      r.subVectors(p, goal.rim)
      const flat = Math.hypot(r.x, r.z)
      // The ring is hollow: its centreline is RIM away even when flat is zero.
      length = Math.hypot(flat - RIM, r.y)
      if (length < TUBE + BALL) {
        const radial = 1 - RIM / flat
        n.set(r.x * radial, r.y, r.z * radial)
        bounce(s, n.normalize(), TUBE + BALL - length, 0.61, 'rim')
      }
      if (!s.scored && lastY > goal.rim.y && p.y <= goal.rim.y && v.y < 0 && flat <= RIM - BALL) {
        s.scored = goal === s.goal ? s.points : 2
        s.lastHit = 'net'
      }
      if (s.scored && r.y <= 0 && r.y > -0.39 && flat < 0.28) {
        // The webbing redirects the ball down the taper of the net.
        const damp = Math.exp(-h * 22)
        v.x = v.x * damp - h * 35 * r.x
        v.z = v.z * damp - h * 35 * r.z
        v.y *= Math.exp(-h * 1.7)
      }
    }
    if (p.y <= court.floor + BALL && v.y < 0) {
      p.y = court.floor + BALL
      const hit = Math.abs(v.y)
      v.y = hit > 0.26 ? hit * 0.69 : 0
      const damping = hit > 0.26 ? 0.72 : Math.exp(-h * 2.1)
      v.x *= damping
      v.z *= damping
      if (hit > 0.26) s.bounces++
    }
  }
  return s
}
