import { portRoads } from './harbor.js'
import { steeringLimit, tune } from './drivetrain.js'

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
function mix(a, b, f) {
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }
}
function heading(a, b) {
  return Math.atan2(b.x - a.x, b.z - a.z)
}
function wrap(x) {
  return Math.atan2(Math.sin(x), Math.cos(x))
}

// Samples follow the same road strips as the harbour scenery. A quadratic
// fillet at each junction gives the guidance system a physically drivable turn.
function course(west) {
  const [avenue, university, huifei, huading, dock, branch] = portRoads
  const road = ({ name, width, points }, start = 0, end = points.length) =>
    points.slice(start, end).map(([x, z]) => ({ x, z, name, width }))
  const startX = west ? -17 : 17
  const nodes = [
    { x: startX, z: 341, name: avenue.name, width: avenue.width },
    ...(west ? [...road(branch, 0, -1), ...road(huifei, 2, -1)] : [...road(university, 0, -1), ...road(huifei, 0, -1)]),
    ...road(huading, 0, -1),
    ...road(dock, 0, -1),
    { x: 60, z: 1017, name: '惠民桥码头', width: dock.width },
  ]
  const path = [nodes[0]],
    bends = []
  function line(b) {
    const a = path.at(-1),
      n = Math.ceil(distance(a, b) * 2)
    for (let i = 1; i <= n; i++) path.push({ ...mix(a, b, i / n), name: a.name, width: a.width })
  }
  for (let i = 1; i < nodes.length - 1; i++) {
    const a = nodes[i - 1],
      b = nodes[i],
      c = nodes[i + 1]
    const angle = wrap(heading(b, c) - heading(a, b))
    const width = Math.min(a.width, b.width)
    const cut = Math.min(distance(a, b) * 0.45, distance(b, c) * 0.45, width * (Math.abs(angle) > 2 ? 1.87 : 1.33))
    const from = mix(b, a, cut / distance(b, a)),
      to = mix(b, c, cut / distance(b, c))
    line(from)
    const n = 2 * Math.ceil(cut * 2)
    for (let j = 1; j <= n; j++) {
      const f = j / n
      path.push({ ...mix(mix(from, b, f), mix(b, to, f), f), name: b.name, width: b.width })
      if (j === n / 2 && Math.abs(angle) > 0.23) bends.push({ index: path.length - 1, name: b.name, angle })
    }
  }
  line(nodes.at(-1))
  let length = 0
  for (let i = 0; i < path.length; i++) {
    const p = path[i]
    if (i) length += distance(path[i - 1], p)
    p.s = length
    p.rot = heading(path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)])
  }
  path.at(-1).name = nodes.at(-1).name
  function locate(s) {
    let l = 0,
      h = path.length - 1
    while (l + 1 < h) {
      const i = (l + h) >> 1
      if (path[i].s < s) l = i
      else h = i
    }
    return l
  }
  function at(s) {
    const i = locate(s),
      a = path[i],
      b = path[i + 1]
    const f = clamp((s - a.s) / (b.s - a.s), 0, 1)
    return {
      ...mix(a, b, f),
      s: clamp(s, 0, length),
      name: b.name,
      width: b.width,
      rot: a.rot + wrap(b.rot - a.rot) * f,
    }
  }
  function project(x, z) {
    let nearest,
      d2 = Infinity
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        dx = b.x - a.x,
        dz = b.z - a.z
      const f = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
      const ex = x - a.x - dx * f,
        ez = z - a.z - dz * f
      const q = ex * ex + ez * ez
      if (q < d2) {
        d2 = q
        nearest = a.s + f * (b.s - a.s)
      }
    }
    return { ...at(nearest), offset: Math.sqrt(d2) }
  }
  for (const bend of bends) bend.s = path[bend.index].s
  // Keep timing gates on straights so an apex can be approached on either side.
  const gates = []
  let last = 0
  for (const stop of [...bends.map((b) => b.s - 17), length]) {
    if (stop - last < 42 || (stop < length && length - stop < 54)) continue
    const count = Math.ceil((stop - last) / 112)
    for (let j = 1; j <= count; j++) gates.push(at(last + ((stop - last) * j) / count))
    last = stop
  }
  if (length - gates.at(-1).s > 0.1) gates.push(at(length))
  gates.at(-1).name = '惠民桥码头'
  return {
    id: west ? 'west' : 'east',
    title: west ? '西线 · 连续弯道' : '东线 · 滨海快线',
    length,
    path,
    at,
    project,
    locate,
    bends,
    gates,
  }
}

export const roadCourses = [course(false), course(true)]

// A speed envelope limits lateral acceleration and propagates braking
// distances backwards. It is also the clock for the non-colliding pace car.
export function pacePlan(road, type, pace = 1) {
  const { limit, brake, thrust } = tune(type)
  const max = limit / 3.6
  const path = road.path,
    speeds = new Float64Array(path.length)
  const times = new Float64Array(path.length)
  for (let i = path.length - 1; i >= 0; i--) {
    const a = path[Math.max(0, i - 6)],
      b = path[Math.min(path.length - 1, i + 6)]
    const curvature = Math.abs(wrap(b.rot - a.rot)) / (b.s - a.s)
    const target = Math.min(max, Math.sqrt(11 / Math.max(0.0001, curvature))) * pace
    const ds = i === path.length - 1 ? 0 : path[i + 1].s - path[i].s
    speeds[i] = i === path.length - 1 ? target : Math.min(target, Math.sqrt(speeds[i + 1] ** 2 + ds * brake * 1.38))
  }
  // Always allow acceleration from rest. The virtual rival starts alongside.
  let v = 0
  for (let i = 1; i < path.length; i++) {
    const ds = path[i].s - path[i - 1].s
    const vn = Math.min(speeds[i], Math.sqrt(v * v + 2 * ds * thrust * pace * (1 - 0.34 * (v / max) ** 2)))
    times[i] = times[i - 1] + (2 * ds) / (vn + v)
    v = vn
  }
  function sample(src, values, v) {
    if (v <= 0) return values[0]
    if (v >= src.at(-1)) return values.at(-1)
    let l = 0,
      h = src.length - 1
    while (l + 1 < h) {
      const i = (l + h) >> 1
      if (src[i] < v) l = i
      else h = i
    }
    return values[l] + ((v - src[l]) / (src[h] - src[l])) * (values[h] - values[l])
  }
  const distances = Float64Array.from(path, (p) => p.s)
  return {
    total: times.at(-1),
    progress: (t) => sample(times, distances, t),
    elapsed: (s) => sample(distances, times, s),
    speed: (s) => sample(distances, speeds, s),
  }
}

export function raceInputs(road, plan, car, here, throttle, steer, assist, lane = 0) {
  const b = car.body,
    v = Math.abs(car.speed)
  const goal = road.at(here.s + clamp(4 + 0.34 * v, 5, 22))
  if (lane) {
    // Leave room for the adjacent starter, then merge into two lines before
    // the first bend. Both lines use the same centreline timing gates.
    const fraction = clamp((goal.s - 22) / 58, 0, 1)
    const lateral = lane + (Math.sign(lane) * 1.23 - lane) * fraction
    goal.x += lateral * Math.cos(goal.rot)
    goal.z -= lateral * Math.sin(goal.rot)
  }
  const targetSpeed = Math.min(plan.speed(here.s + v * 0.16), plan.speed(here.s - 3.5))
  if (!assist || throttle < 0 || Math.abs(wrap(here.rot - b.rot)) > 1.3) return { throttle, steer }
  // Pure pursuit on the existing wheelbase. Manual input always wins.
  const curvature = (2 * Math.sin(heading(b, goal) - b.rot)) / Math.max(0.1, distance(b, goal))
  const axle = car.model.axle
  const lock = Math.atan(2 * axle * curvature) / steeringLimit(v, axle)
  // Ignore a small sideways component while a thumb pushes the stick up.
  if (Math.abs(steer) < 0.18) steer = 0
  const blend = clamp(1 - Math.abs(steer) * 1.24, 0, 1)
  return {
    steer: clamp(steer - clamp(lock, -1, 1) * blend, -1, 1),
    throttle: throttle > 0 ? Math.min(throttle, (targetSpeed * 3.6) / tune(car.type).limit) : 0,
  }
}

export function raceClock(s) {
  const ticks = Math.round(Math.max(0, s) * 100)
  const part = (n) => String(n).padStart(2, '0')
  return part(Math.floor(ticks / 6000)) + ':' + part(Math.floor(ticks / 100) % 60) + '.' + part(ticks % 100)
}

// All distances, clocks and pose changes are local to the driver. The normal
// car controller supplies position and collisions, including during a retry.
export function createHeat(road, car, assist = true, lane = 0) {
  const plan = pacePlan(road, car.type)
  const rival = pacePlan(road, car.type, 0.95)
  const state = {
    stage: 'lights',
    count: 3,
    t: 0,
    passed: 0,
    perfect: 0,
    resets: 0,
    notice: '',
    until: 0,
    road,
    assist,
    rival,
    plan,
    here: road.at(0),
    topSpeed: 0,
    attempted: -1,
    splits: [],
    crossings: [],
    lane,
    get result() {
      return Math.max(0, this.t + 3 * this.resets - 0.8 * this.perfect)
    },
    get ready() {
      const eta = (road.gates[this.passed]?.s - this.here.s) / car.speed
      return (
        this.stage === 'live' &&
        this.attempted !== this.passed &&
        car.speed > 3 &&
        eta > 0 &&
        eta <= 0.94 &&
        this.here.offset < this.here.width / 2
      )
    },
    get medal() {
      return this.result <= plan.total - 1.5
        ? '金牌'
        : this.result <= rival.total
          ? '银牌'
          : this.result <= rival.total * 1.25
            ? '铜牌'
            : '完赛'
    },
  }
  let pending = false,
    missed = 0
  function message(text, seconds = 1.2) {
    state.notice = text
    state.until = state.t + seconds
  }
  function pulse() {
    if (state.stage !== 'live' || state.attempted === state.passed) return
    if (state.ready) {
      pending = true
      message('合拍 · 保持穿门')
    } else message('过早 · 下一门再试')
    state.attempted = state.passed
  }
  function recover() {
    if (state.stage !== 'live') return null
    const last = state.passed ? road.gates[state.passed - 1].s : 0
    return Math.max(0, last - 3)
  }
  function reset(s = 0) {
    state.here = road.at(s)
    state.lost = false
    state.here.offset = 0
    missed = 0
    pending = false
    if (state.stage === 'live') {
      state.resets++
      message('回到检查点 · +3 秒')
    }
  }
  function step(dt, throttle, steer, brake, drive) {
    if (state.stage === 'lights') {
      state.count = Math.max(0, state.count - dt)
      if (state.count === 0) {
        state.stage = 'live'
        message('出发！', 0.72)
      }
      return
    }
    if (state.stage !== 'live') return
    const old = state.here
    const input = raceInputs(road, plan, car, old, throttle, steer, assist, lane)
    drive(dt, input.throttle, input.steer, brake)
    state.t += dt
    const { x, z } = car.body
    const here = road.project(x, z)
    state.here = here
    state.topSpeed = Math.max(state.topSpeed, Math.round(car.speed * 3.6))
    const gate = road.gates[state.passed]
    // Only accept forward crossings. Projection alone can jump to a later
    // segment when a driver crosses a junction in the wrong direction.
    const last = state.passed ? road.gates[state.passed - 1].s : 0
    const outside = here.offset > here.width * 0.5 + 2.25 || here.s < last - 17 || here.s > gate.s + 9
    missed = outside ? missed + dt : 0
    state.lost = missed > 0.18
    if (missed > 1.25 || Math.abs(here.s - old.s) > 10) return 'recover'
    if (
      old.s >= gate.s ||
      here.s < gate.s ||
      here.offset > gate.width / 2 + 0.12 ||
      car.speed <= 0 ||
      Math.cos(car.body.rot - gate.rot) < 0.28
    )
      return
    if (pending) {
      state.perfect++
      message('完美穿门　−0.80 秒')
      pending = false
    }
    state.passed++
    state.splits.push(state.result)
    state.crossings.push(state.t)
    if (state.passed === road.gates.length) {
      state.stage = 'finish'
      car.speed = car.steer = 0
      car.brake = true
      return 'finish'
    }
  }
  reset()
  return { state, step, pulse, recover, reset }
}

export function bestRun(storage, road, type, assist, time) {
  const key = 'zhoushan.sprint.1.' + road.id + '.' + type + (assist ? '.guide' : '.manual')
  let best = 0,
    newBest = false,
    saved = true
  try {
    const prev = Number(storage.getItem(key))
    if (Number.isFinite(prev) && prev > 0) best = prev
    if (Number.isFinite(time) && time > 0 && (!best || time < best)) {
      storage.setItem(key, String(time))
      best = time
      newBest = true
    }
  } catch {
    saved = false
  }
  return { best, newBest, saved }
}
