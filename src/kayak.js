import { Vector3, MathUtils } from 'three'
import campus from './osm.json' with { type: 'json' }
import { inside } from './grounds.js'

import { PIER } from './locations.js'
import { courses, halfGate } from './kayakCourses.js'
import { createRaceWater } from './kayakRace.js'
export { gates } from './kayakCourses.js'

const shore = campus.water[0].points
export const WATER = 0.072
const { damp, clamp } = MathUtils
const moorings = [
  [0, 0xf57919, '橙色'],
  [-2.9, 0x13afc5, '青蓝'],
  [2.9, 0xffc328, '明黄'],
]

function moor(boat) {
  boat.position.set(boat.berth, WATER, 225.47)
  Object.assign(boat, { yaw: 0, speed: 0, phase: 0, steer: 0, effort: 0, brake: false, distance: 0 })
}

export function createBoats() {
  return moorings.map(([dx, color, label], i) => {
    const boat = {
      kayak: true,
      type: 'kayak',
      name: label + '皮划艇',
      number: i + 1,
      color,
      berth: PIER.x + dx,
      position: new Vector3(),
    }
    moor(boat)
    return boat
  })
}

export function landing(boat) {
  return { ...PIER, x: boat.berth }
}

// Keep room to spin the full 4.36 m hull near the rocks, even at zero speed.
// Sample a circular envelope against every finite shore segment, including
// concave corners. No dependence on the winding of the OSM polygon.
const edges = shore.map(([x, z], i) => {
  const [u, v] = shore[(i + 1) % shore.length],
    dx = u - x,
    dz = v - z
  return { x, z, dx, dz, inv: 1 / (dx * dx + dz * dz || 1) }
})
export function onWater(x, z) {
  if (!inside(x, z, shore)) return false
  for (const e of edges) {
    const dx = x - e.x,
      dz = z - e.z
    const t = clamp((dx * e.dx + dz * e.dz) * e.inv, 0, 1)
    if ((dx - t * e.dx) ** 2 + (dz - t * e.dz) ** 2 < 2.49 ** 2) return false
  }
  return true
}

function clear(x, z, boat, fleet) {
  if (!onWater(x, z)) return false
  for (const other of fleet) {
    if (other === boat) continue
    const dx = x - other.position.x,
      dz = Math.max(0, Math.abs(z - other.position.z) - 1.82)
    if (dx * dx + dz * dz < 2.64 ** 2) return false
  }
  return true
}

// A 4.36 m hull has a 3.62 m centreline with rounded ends. The hull's
// half-beam plus the radius of the buoy leaves a small running clearance.
// Project the whole boat off a post as it pivots, even without forward speed.
function clearBuoys(p, s, c, posts) {
  for (const post of posts) {
    const dx = p.x - post.x,
      dz = p.z - post.z
    if (dx * dx + dz * dz > 2.58 ** 2) continue
    const along = clamp(dz * c - dx * s, -1.76, 1.86)
    const nx = dx + s * along,
      nz = dz - c * along
    const r = Math.hypot(nx, nz)
    if (r >= 0.71) continue
    if (r < 1e-9) {
      p.x += 0.71 * c
      p.z += 0.71 * s
    } else {
      p.x += nx * (0.71 / r - 1)
      p.z += nz * (0.71 / r - 1)
    }
    // Gate posts are 7.6 m apart, so only one can touch at any given time.
    return true
  }
  return false
}

function advance(boat, dt, throttle, steer, brake, fleet, posts, water) {
  const input = brake ? 0 : clamp(throttle, -1, 1)
  const power = Math.max(Math.abs(input), Math.abs(steer) * 0.85)
  boat.steer = damp(boat.steer, clamp(steer, -1, 1), 7, dt)
  boat.brake = brake
  boat.effort = damp(boat.effort, power, power ? 7 : 4.8, dt)
  const direction = input < 0 ? -1 : 1
  boat.phase += dt * direction * boat.effort * (3.26 + 0.37 * Math.abs(boat.speed))
  // A left/right cycle produces two accelerations, followed by glide.
  const stroke = 0.78 + 0.44 * Math.sin(boat.phase) ** 2
  const thrust = (input < 0 ? 1.26 : water?.boost ? 5.8 : 2.35) * input * stroke
  const drag = 0.25 + 0.067 * Math.abs(boat.speed) + (brake ? 3.8 : 0)
  boat.speed = (boat.speed + dt * thrust) / (1 + dt * drag)
  if (!input && Math.abs(boat.speed) < 0.042) boat.speed = 0
  const oldYaw = boat.yaw
  boat.yaw += boat.steer * dt * (1.62 - 0.126 * Math.abs(boat.speed))
  const p = boat.position,
    ds = boat.speed * dt
  if (!ds && oldYaw === boat.yaw && !water?.flow) return
  const s = Math.sin(boat.yaw),
    c = Math.cos(boat.yaw)
  const oldX = p.x,
    oldZ = p.z,
    x = p.x + s * ds + (water?.dx ?? 0) * dt,
    z = p.z - c * ds + (water?.dz ?? 0) * dt
  // Preserve tangential motion along the bank and moored boats.
  if (clear(x, z, boat, fleet)) {
    p.x = x
    p.z = z
  } else {
    if (clear(x, p.z, boat, fleet)) p.x = x
    else if (clear(p.x, z, boat, fleet)) p.z = z
  }
  if (clearBuoys(p, s, c, posts) && !clear(p.x, p.z, boat, fleet)) {
    // A narrow gap between a rock and a post may prevent a turn.
    p.x = oldX
    p.z = oldZ
    boat.yaw = oldYaw
  }
  if (!ds && !water?.flow) return
  const moved = Math.hypot(p.x - oldX, p.z - oldZ)
  const travel = water?.flow ? Math.hypot(x - oldX, z - oldZ) : Math.abs(ds)
  boat.distance += moved
  if (moved < travel - 1e-9) boat.speed *= moved / travel
}

// Return a substep crossing time. Approaching a gate along its line or going
// around its end does not count. A missed gate can be recovered from either side.
export function crossed(g, x, z, p) {
  const c = Math.cos(g.yaw),
    s = Math.sin(g.yaw)
  const a = (x - g.x) * s - (z - g.z) * c
  const b = (p.x - g.x) * s - (p.z - g.z) * c
  if (a === b || a * b > 0) return null
  const t = a / (a - b)
  const side = (x + (p.x - x) * t - g.x) * c + (z + (p.z - z) * t - g.z) * s
  return Math.abs(side) < halfGate ? t : null
}

export function createPaddling() {
  const boats = createBoats()
  let current = null
  let selected = courses[0]
  const water = createRaceWater()
  const race = { next: -1, elapsed: 0, started: false }
  function reset(next = -1) {
    Object.assign(race, { next, elapsed: 0, started: false })
    water.reset(next < 0 ? null : selected)
  }
  function selectCourse(id) {
    if (!current || selected.gates[race.next]) return false
    const choice = courses.find((c) => c.id === id)
    if (!choice) return false
    selected = choice
    reset()
    return true
  }
  function enter(boat) {
    if (current || !boats.includes(boat)) return false
    current = boat
    selected = courses[0]
    reset()
    return true
  }
  function exit(boat) {
    if (!boats.includes(boat)) return null
    if (current === boat) {
      moor(boat)
      reset()
      current = null
    }
    return landing(boat)
  }
  function challenge() {
    if (!current) return
    if (selected.gates[race.next]) reset()
    else {
      moor(current)
      reset(0)
    }
  }
  function drive(boat, delta, v, u, brake) {
    if (boat !== current || !boat) return
    const steps = Math.ceil(delta * 60),
      dt = delta / steps
    const p = boat.position
    for (let i = 0; i < steps; i++) {
      const x = p.x,
        z = p.z
      const target = selected.gates[race.next]
      if (target && race.started) water.advance(boat, race.elapsed, dt)
      const posts = race.next < 0 ? courses[0].posts : selected.posts
      advance(boat, dt, v, u, brake, boats, posts, target ? water : null)
      if (!target) continue
      if (!race.started && (boat.distance > 0 || Math.abs(boat.steer) > 0.02)) race.started = true
      if (!race.started) continue
      const at = crossed(target, x, z, p)
      if (at !== null) race.next++
      race.elapsed += dt * (race.next === selected.gates.length ? at : 1)
    }
  }
  return {
    boats,
    enter,
    exit,
    drive,
    race,
    water,
    selectCourse,
    get course() {
      return selected
    },
    challenge,
    get current() {
      return current
    },
  }
}
