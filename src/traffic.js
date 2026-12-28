import { B1, garageBays, below, sameLevel, onRamp, grade } from './garage.js'
import { inDonghai } from './donghai.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasMap } from './kit.js'
import { inside } from './grounds.js'
import { clearPath } from './encounters.js'
import { insideStadium } from './stadium.js'
import { inNorthPlaza } from './northGate.js'
import { createM4, m4Dimensions } from './m4.js'

const PI = Math.PI
const models = {
  m4: m4Dimensions,
  sedan: { w: 1.82, d: 4.49, h: 1.48, axle: 1.36, wheel: 0.325 },
  suv: { w: 1.91, d: 4.62, h: 1.77, axle: 1.39, wheel: 0.363 },
  bus: { w: 2.14, d: 6.65, h: 2.77, axle: 1.98, wheel: 0.402 },
}
const white = 0xf6f6f3,
  silver = 0xb9c5c8,
  navy = 0x315575,
  red = 0xa63330,
  grey = 0x5b6972
const shuttle = ['bus', white]
const sedan = (paint) => ['sedan', paint]
const suv = (paint) => ['suv', paint]

// Lane centres are in the same XZ grid as the road strips. The plaza shuttle
// circulates outside the retractable gate, leaving both access lanes open.
const lines = [
  {
    name: '南门接驳',
    speed: 4.7,
    radius: 9,
    path: [
      [18, 301],
      [-24, 301],
      [-24, 326.55],
      [18, 326.55],
    ],
    fleet: [
      [0.343, ...shuttle],
      [0.615, ...sedan(navy)],
    ],
  },
  {
    name: '图书馆',
    speed: 5.1,
    radius: 7.9,
    path: [
      [14.8, 281.25],
      [13.8, 194],
      [14.6, 55.7],
      [-17.6, 55],
      [-17.45, 281.25],
    ],
    fleet: [
      [0.07, ...sedan(white)],
      [0.27, ...shuttle],
      [0.48, ...suv(grey)],
      [0.67, ...sedan(red)],
      [0.89, ...suv(white)],
    ],
  },
  {
    name: '海工楼',
    speed: 4.6,
    radius: 7.5,
    path: [
      [-22.05, 195.6],
      [-163.5, 197.5],
      [-164.5, 276.7],
      [-22.05, 276.9],
    ],
    fleet: [
      [0.13, ...suv(navy)],
      [0.53, ...sedan(silver)],
      [0.76, ...sedan(white)],
    ],
  },
  {
    name: '东门',
    speed: 5.4,
    radius: 8,
    path: [
      [128.5, -10.8],
      [278, -10.3],
      [391, -6.75],
      [400.4, -1],
      [399, 19],
      [127.8, 19.55],
    ],
    fleet: [
      [0.05, ...sedan(white)],
      [0.24, ...suv(navy)],
      [0.46, ...sedan(grey)],
      [0.56, ...shuttle],
      [0.72, ...sedan(red)],
      [0.88, ...suv(silver)],
    ],
  },
  {
    name: '教学楼',
    speed: 4.7,
    radius: 6.6,
    path: [
      [184.6, 24],
      [278.6, 24],
      [278.65, 112.8],
      [199.5, 111.5],
      [187.4, 105.35],
      [181.5, 92],
    ],
    fleet: [
      [0.13, ...suv(white)],
      [0.42, ...sedan(grey)],
      [0.72, ...sedan(navy)],
    ],
  },
  {
    name: '体育馆',
    speed: 4.8,
    radius: 7.2,
    path: [
      [123.7, -75.8],
      [280, -76.65],
      [277, -14.8],
      [126, -14.9],
    ],
    fleet: [
      [0.04, ...sedan(red)],
      [0.43, ...sedan(white)],
      [0.8, ...suv(silver)],
    ],
  },
]

// Resample each rounded lane once. The simulation then advances in metres,
// with constant-time position lookups independently of the number of bends.
function route(line) {
  const points = line.path.map(([x, z]) => new T.Vector3(x, 0, z))
  const corners = points.map((p, i) => {
    const cut = (other) => p.clone().lerp(other, Math.min(0.46, line.radius / p.distanceTo(other)))
    const prev = points[(i + points.length - 1) % points.length],
      next = points[(i + 1) % points.length]
    return new T.QuadraticBezierCurve3(cut(prev), p, cut(next))
  })
  const curve = new T.CurvePath()
  corners.forEach((corner, i) => {
    curve.add(corner)
    curve.add(new T.LineCurve3(corner.v2, corners[(i + 1) % corners.length].v0))
  })
  const length = curve.getLength(),
    n = Math.ceil(length * 3)
  const samples = Array.from({ length: n + 1 }, (_, i) => curve.getPoint(i / n))
  function at(distance, out) {
    const k = ((((distance % length) + length) % length) * n) / length
    const i = Math.min(n - 1, Math.floor(k)),
      a = samples[i],
      b = samples[i + 1]
    out.x = a.x + (b.x - a.x) * (k - i)
    out.z = a.z + (b.z - a.z) * (k - i)
    return out
  }
  return { length, at }
}

const ahead = new T.Vector3(),
  back = new T.Vector3()
function orient(car) {
  const { lane, s, body, model } = car
  lane.at(s, body)
  lane.at(s + model.axle, ahead)
  lane.at(s - model.axle, back)
  body.rot = Math.atan2(ahead.x - back.x, ahead.z - back.z)
  const a = Math.atan2(ahead.x - body.x, ahead.z - body.z)
  const b = Math.atan2(body.x - back.x, body.z - back.z)
  car.steer = Math.atan(2 * Math.sin(a - b))
}

function safeSpeed(car, player, people, parked) {
  const { lane, s, body, line, convoy } = car
  let speed = line.speed
  // A convoy can lose any number of vehicles to the player. Only cars still
  // on this lane have meaningful route distances, including across the seam.
  for (const next of convoy) {
    if (next === car || next.lane !== lane) continue
    const lead = (next.s - s + lane.length) % lane.length
    const gap = lead - (body.d + next.body.d) * 0.5 - 2.7
    if (gap < 12) speed = Math.min(speed, Math.max(0, gap * 0.68))
  }
  // Check along the actual curve so a pedestrian around a bend is seen early.
  const look = body.d * 0.5 + 9.6
  function pedestrian(p) {
    if (!p || Math.abs(p.x - body.x) > look + 3 || Math.abs(p.z - body.z) > look + 3) return
    const dx = p.x - body.x,
      dz = p.z - body.z
    if (dx * Math.sin(body.rot) + dz * Math.cos(body.rot) < -0.2) return
    for (let d = 0; d < look; d += 0.55) {
      lane.at(s + d, ahead)
      if ((ahead.x - p.x) ** 2 + (ahead.z - p.z) ** 2 < (body.w * 0.5 + 0.98) ** 2) {
        speed = Math.min(speed, Math.sqrt(5.4 * Math.max(0, d - body.d * 0.5 - 0.55)))
        break
      }
    }
  }
  pedestrian(player)
  for (const p of people) pedestrian(p.position)
  for (const b of parked) {
    if (b.fallen) continue
    if (Math.abs(body.x - b.x) > look + 6 || Math.abs(body.z - b.z) > look + 6) continue
    const dx = b.x - body.x,
      dz = b.z - body.z
    if (dx * Math.sin(body.rot) + dz * Math.cos(body.rot) < -1.5) continue
    const probe = { w: body.w, d: body.d, rot: body.rot }
    for (let d = 0; d < 10; d += 0.55) {
      lane.at(s + d, probe)
      lane.at(s + d + 0.6, ahead)
      probe.rot = Math.atan2(ahead.x - probe.x, ahead.z - probe.z)
      if (hit(probe, b, 0.42)) {
        speed = Math.min(speed, Math.sqrt(5.4 * Math.max(0, d - 1.45)))
        break
      }
    }
  }
  lane.at(s + 6, ahead)
  const turn = Math.atan2(ahead.x - body.x, ahead.z - body.z) - body.rot
  car.signal = Math.abs(Math.sin(turn)) > 0.102 ? Math.sign(Math.sin(turn)) : 0
  if (car.signal || Math.abs(car.steer) > 0.12) speed = Math.min(speed, car.type === 'bus' ? 2.75 : 3.4)
  return speed
}

// Four separating axes of the two oriented footprints. Use a cheap spatial
// rejection first because most of the static scenery is hundreds of metres away.
function hit(a, b, pad = 0) {
  const x = b.x - a.x,
    z = b.z - a.z
  const reach = (a.w + a.d + b.w + b.d) * 0.5 + pad
  if (Math.abs(x) > reach || Math.abs(z) > reach) return false
  const A = a.rot || 0,
    B = b.rot || 0,
    c = Math.abs(Math.cos(A - B)),
    s = Math.abs(Math.sin(A - B))
  return (
    Math.abs(x * Math.cos(A) - z * Math.sin(A)) < (a.w + c * b.w + s * b.d) * 0.5 + pad &&
    Math.abs(x * Math.sin(A) + z * Math.cos(A)) < (a.d + c * b.d + s * b.w) * 0.5 + pad &&
    Math.abs(x * Math.cos(B) - z * Math.sin(B)) < (b.w + c * a.w + s * a.d) * 0.5 + pad &&
    Math.abs(x * Math.sin(B) + z * Math.cos(B)) < (b.d + c * a.d + s * a.w) * 0.5 + pad
  )
}

const contactGap = 0.35,
  stoppingGap = 0.59

// Signed clearance to the same oriented rectangle used for both thresholds.
function personGap(b, p) {
  const x = p.x - b.x,
    z = p.z - b.z
  if (Math.abs(x) > 5 || Math.abs(z) > 5) return Infinity
  const c = Math.cos(b.rot),
    s = Math.sin(b.rot)
  return Math.max(Math.abs(x * c - z * s) - b.w * 0.5, Math.abs(z * c + x * s) - b.d * 0.5)
}

function containsPerson(b, p, r = stoppingGap) {
  return personGap(b, p) < r
}

// Cars yield before reaching a pedestrian. Include that stopping gap in the
// boarding distance so a player in front of a stopped bus can still press E.
export function boardingRange(v) {
  return v.body.autonomous ? v.body.d * 0.5 + 2.85 : v.type === 'bus' ? 5 : 4.5
}

function chassisHeight(surfaceHeight, body) {
  const h = surfaceHeight(body.x, body.z, body.y)
  if (onRamp(body.x, body.z) || below(body.x, body.z, h)) return h
  // The south return strip is an extra mesh above the indexed plaza surface.
  return body.bike ? h : Math.max(body.z > 325 && body.z < 329 ? 0.039 : 0, h)
}

export function driving(kit, data, surfaceHeight, available) {
  let active = null,
    lastPeople = []
  function land(x, z) {
    const plaza = z >= 290 && z < 331 && x > -42 && x < 36
    return (
      (plaza || inNorthPlaza(x, z) || inDonghai(x, z) || inside(x, z, data.boundary)) &&
      !inside(x, z, data.water[0].points) &&
      !insideStadium(x, z, 0.16)
    )
  }
  function blocked(probe, own, people, { driver, contacts, ignore } = {}) {
    const lower = below(probe.x, probe.z, probe.y ?? own?.y)
    const c = Math.cos(probe.rot),
      s = Math.sin(probe.rot)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = probe.x + (sx * probe.w * c + sz * probe.d * s) / 2
        const z = probe.z + (-sx * probe.w * s + sz * probe.d * c) / 2
        if (!land(x, z) || (!onRamp(x, z) && Math.abs(surfaceHeight(x, z)) > 0.35)) return true
      }
    for (const b of kit.colliders) {
      if (b === own || b === ignore || !sameLevel(b, lower) || !hit(probe, b, 0.056)) continue
      if (driver && !driver.bike && b.bike && !b.driven && b.carImpact) {
        if (b.fallen) continue
        if (Math.abs(driver.speed) >= 1.5) {
          // The clearance margin is for walls. Only physical contact tips a bike.
          if (hit(probe, b)) contacts.push(b)
          continue
        }
      }
      return true
    }
    return !lower && people.some((p) => containsPerson(probe, p.position))
  }
  function nearest(p) {
    let best = null,
      dist = Infinity
    if (active) return null
    for (const car of available) {
      if (p.y !== undefined && Math.abs(p.y - car.position.y) > 1.65) continue
      const d = Math.hypot(car.body.x - p.x, car.body.z - p.z)
      if (d <= dist && d <= boardingRange(car)) {
        dist = d
        best = car
      }
    }
    return best
  }
  function enter(car) {
    if (active || !available.includes(car)) return false
    active = car
    car.body.driven = car.body.moving = true
    return true
  }
  function exit(car, force = false) {
    if (!available.includes(car)) return null
    const b = car.body,
      c = Math.cos(b.rot),
      s = Math.sin(b.rot)
    let result = null
    function safe(u, v) {
      const x = b.x + u * c + v * s,
        z = b.z - u * s + v * c
      const p = { x, z, w: 0.94, d: 0.94, rot: 0 }
      if (blocked(p, b, lastPeople)) return null
      const point = new T.Vector3(x, surfaceHeight(x, z, b.y) + 0.005, z)
      if (Math.abs(point.y - (b.y ?? 0)) > 1.25) return null
      return clearPath(point, b, kit.colliders, b) ? point : null
    }
    for (const v of car.bike ? [0, 0.44, -0.44] : [0, -0.82, 0.91, -1.46, 1.46]) {
      for (const side of [-1, 1]) {
        const u = side * (b.w * 0.5 + 1.07)
        result = safe(u, v)
        if (result) break
      }
      if (result) break
    }
    if (!result) result = safe(0, b.d * 0.5 + 1.19) || safe(0, -b.d * 0.5 - 1.19)
    if (!result && !force) return null
    if (active === car) {
      car.body.driven = car.body.moving = false
      car.speed = car.steer = car.signal = 0
      car.brake = false
      active = null
    }
    return result || car.position.clone()
  }
  function drive(car, dt, throttle, steer, brake, people = lastPeople) {
    if (active !== car || !car) return
    const b = car.body,
      m = car.model
    const bike = car.bike
    const target = brake ? 0 : throttle > 0 ? (bike ? 5.96 : 10.8) : throttle < 0 ? (bike ? -1.35 : -4.15) : 0
    const decel = brake || target * car.speed < 0
    const power = decel ? (bike ? 6 : 9.5) : target === 0 ? (bike ? 1.6 : 2.15) : bike ? 2.8 : 3.9
    car.speed += T.MathUtils.clamp(target - car.speed, -power * dt, power * dt)
    car.steer = T.MathUtils.damp(
      car.steer,
      -steer * (bike ? 0.4 : 0.591 - 0.019 * Math.abs(car.speed)),
      9,
      dt,
    )
    car.signal = Math.abs(car.steer) > 0.18 ? Math.sign(car.steer) : 0
    car.brake = decel
    const n = Math.max(1, Math.ceil((Math.abs(car.speed) * dt) / 0.16)),
      ds = (car.speed * dt) / n
    const turn = (ds * Math.tan(car.steer)) / (2 * m.axle)
    const probe = { w: b.w, d: b.d }
    const step = { driver: car, contacts: [] }
    for (let i = 0; i < n; i++) {
      step.contacts.length = 0
      probe.rot = b.rot + turn
      probe.x = b.x + Math.sin(b.rot + turn * 0.5) * ds
      probe.z = b.z + Math.cos(b.rot + turn * 0.5) * ds
      if (
        blocked(probe, b, [], step) ||
        people.some((person) => {
          if (below(b.x, b.z, b.y)) return false
          if (person.airborne) return false
          const canLaunch = Math.abs(car.speed) >= 3.2 && person.carImpact
          const gap = personGap(probe, person.position)
          if (gap >= (canLaunch ? contactGap : stoppingGap)) return false
          // Braking can expand the stopping buffer around a pedestrian already
          // beside the car. Allow a parallel exit or a retreat, never a closer
          // approach. Inside the contact footprint require actual separation.
          const previous = personGap(b, person.position)
          if (gap > previous || (gap >= contactGap && gap >= previous - 1e-8)) return false
          return !canLaunch || !person.carImpact(car, probe)
        })
      ) {
        car.speed = 0
        car.brake = true
        break
      }
      // Wait until the step is accepted. A post or wall can block a whole
      // row even when the first bike was encountered earlier in the list.
      for (const contact of step.contacts) contact.carImpact(car, probe)
      Object.assign(b, probe)
      b.y = chassisHeight(surfaceHeight, b)
      car.spin = (car.spin + ds / m.wheel) % (2 * PI)
      if (bike) car.phase = (car.phase + ds * 1.28) % (2 * PI)
    }
    car.position.set(b.x, chassisHeight(surfaceHeight, b), b.z)
    car.yaw = Math.atan2(Math.sin(b.rot), -Math.cos(b.rot))
  }
  return {
    nearest,
    enter,
    exit,
    drive,
    blocked,
    people(list) {
      lastPeople = list
    },
    get active() {
      return active
    },
  }
}

export function createTraffic(scene, kit, data, surfaceHeight) {
  // Short paved return lane just behind the south approach's zebra crossing.
  kit.box(-3, 0.021, 326.5, 51, 0.036, 2.75, 0x65686a, 0, 0xffffff, false)
  const cars = [],
    available = []
  const controls = driving(kit, data, surfaceHeight, available)
  function add(type, paint, x, z, rot, moving) {
    const model = models[type]
    const body = {
      x,
      z,
      rot,
      w: model.w + 0.14,
      d: model.d + 0.08,
      h: model.h + 0.06,
      vehicle: true,
      moving,
      autonomous: moving,
    }
    kit.colliders.push(body)
    const car = {
      type,
      model,
      paint,
      body,
      position: new T.Vector3(x, 0, z),
      yaw: PI - rot,
      spin: 0,
      steer: 0,
      speed: 0,
      signal: 0,
      brake: false,
    }
    cars.push(car)
    return car
  }
  function park(name, type, color, x, z, yaw) {
    const m = models[type],
      rot = PI - yaw
    if (controls.blocked({ x, z, w: m.w + 0.21, d: m.d + 0.17, rot }, null, [])) return
    const car = add(type, color, x, z, rot, false)
    available.push(car)
    car.name = name
    if (surfaceHeight(x, z) < 0)
      kit.box(x, -0.014, z, m.w + 0.59, 0.032, m.d + 0.52, 0x969b99, rot, 0xffffff, false)
  }
  park('郭少的宝马 · M4', 'm4', 0x1268d9, -9.2, 316.2, 0)
  park('图书馆 · 白色 SUV', 'suv', white, -33.5, 48.5, PI)
  park('教学楼 · 银灰轿车', 'sedan', silver, 212.1, 119.5, PI / 2)
  park('宿舍 · 红色轿车', 'sedan', red, 45, -269, PI * 0.75)
  park('圆池馆 · 蓝色 SUV', 'suv', navy, -248, 130.54, PI / 2)
  for (const line of lines) {
    const lane = route(line)
    const convoy = line.fleet.map(([fraction, type, color], i) => {
      const car = add(type, color, 0, 0, 0, true)
      const label = type === 'bus' ? '巴士' : type === 'suv' ? 'SUV' : '轿车'
      Object.assign(car, {
        name: line.name + ' · ' + label + ' ' + (i + 1),
        lane,
        line,
        s: fraction * lane.length,
        speed: line.speed * 0.5,
        wait: 0,
      })
      orient(car)
      return car
    })
    convoy.forEach((car) => (car.convoy = convoy))
  }
  // Only vacant bays, including clearance for existing cars and trees.
  const paint = [silver, red, white, navy, grey]
  const bays = []
  for (let i = 0; i < 10; i++) {
    for (const side of [-1, 1]) {
      const x = 114.8 + i * 2.8,
        z = 257.52 + side * 8
      if (kit.colliders.some((b) => Math.abs(b.x - x) < 1.11 + b.w / 2 && Math.abs(b.z - z) < 2.5 + b.d / 2))
        continue
      bays.push({ x, z, i, side })
    }
  }
  const limit = available.length + 6
  for (const { x, z, i, side } of bays) {
    if (available.length === limit) break
    park(
      '行政楼停车场 ' + (i + 1) + (side > 0 ? ' 南' : ' 北'),
      i % 2 ? 'sedan' : 'suv',
      paint[(i + 2) % 5],
      x,
      z,
      side < 0 ? PI : 0,
    )
  }
  for (const [i, x] of garageBays.entries()) {
    const car = add(i % 3 === 0 ? 'suv' : 'sedan', paint[i % paint.length], x, 216.95, 0, false)
    car.body.y = car.position.y = B1
    car.name = '地下停车场 · A' + String(i + 1).padStart(2, '0')
    available.push(car)
  }
  const moving = cars.filter((car) => car.body.autonomous)
  available.push(...moving)
  for (const car of available) {
    const p = controls.exit(car)
    if (p) car.spawn = { x: p.x, y: p.y, z: p.z }
  }
  if (available[0]?.body.x === -9.2) available[0].spawn = { x: -7.15, z: 316.1 }
  const draw = vehicleMeshes(scene, kit, cars, surfaceHeight)
  let time = 0
  let count = 0,
    blockers = []
  draw(time)
  function requestStop(car) {
    if (!car.body.autonomous) return
    // Selecting a moving car on the map brings the player to its side.
    // Keep the same world position until they board or the timeout expires.
    car.wait = 10
    car.speed = 0
    car.brake = true
  }
  function enter(car) {
    if (!controls.enter(car)) return false
    if (car.body.autonomous) {
      // Transfer the existing collider, mesh and pose directly to the player.
      // No replacement car or dormant lane obstacle remains after takeover.
      car.body.autonomous = false
      car.lane = car.convoy = null
      car.wait = 0
      car.signal = 0
      count = -1
    }
    return true
  }
  function update(dt, player, camera, people = []) {
    if (count !== kit.colliders.length) {
      count = kit.colliders.length
      blockers = kit.colliders.filter((b) => b.vehicle && !b.autonomous)
    }
    time += dt
    controls.people(people)
    for (const car of moving) {
      if (!car.lane) continue
      if (car.wait > 0) {
        car.wait = Math.max(0, car.wait - dt)
        continue
      }
      const target = safeSpeed(car, controls.active ? null : player, people, blockers)
      car.brake = target + 0.22 < car.speed || target < 0.04
      const change = T.MathUtils.clamp(target - car.speed, -4.3 * dt, 1.54 * dt)
      car.speed = target === 0 ? 0 : car.speed + change
      const step = car.speed * dt
      const old = car.s
      car.s = (car.s + step) % car.lane.length
      orient(car)
      if (
        (!controls.active && player && containsPerson(car.body, player, 0.42)) ||
        people.some((p) => containsPerson(car.body, p.position)) ||
        blockers.some((b) => !b.fallen && hit(car.body, b, 0.14))
      ) {
        car.s = old
        car.speed = 0
        car.brake = true
        orient(car)
      } else car.spin = (car.spin + step / car.model.wheel) % (2 * PI)
    }
    draw(time, camera)
  }
  const { nearest, exit, drive } = controls
  return { update, cars: available, nearest, enter, exit, drive, requestStop }
}

// Build the body from bevelled transverse sections. Lower edges trace the
// wheel arches so the tyres can turn inside them without a solid side wall.
function shell(sections) {
  const p = [],
    idx = []
  sections.forEach(([z, w, b, t, q = w - 0.085], i) => {
    p.push(
      -w + 0.056,
      b,
      z,
      w - 0.056,
      b,
      z,
      w,
      b + 0.044,
      z,
      w,
      t - 0.067,
      z,
      q,
      t,
      z,
      -q,
      t,
      z,
      -w,
      t - 0.067,
      z,
      -w,
      b + 0.044,
      z,
    )
    if (!i) return
    for (let k = 0; k < 8; k++) {
      const a = (i - 1) * 8 + k,
        b = (i - 1) * 8 + ((k + 1) % 8)
      idx.push(a, b, b + 8, a, b + 8, a + 8)
    }
  })
  const end = (sections.length - 1) * 8
  for (let i = 1; i < 7; i++) idx.push(0, i + 1, i, end, end + i, end + i + 1)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function parts() {
  const shapes = []
  function add(g, color) {
    const c = new T.Color(color)
    const buffer = new Float32Array(g.attributes.position.count * 3)
    for (let j = 0; j < buffer.length; j += 3) c.toArray(buffer, j)
    g.setAttribute('color', new T.BufferAttribute(buffer, 3))
    g.deleteAttribute('uv')
    shapes.push(g)
  }
  function box(x, y, z, w, h, d, c, tilt = 0, roll = 0) {
    add(new T.BoxGeometry(w, h, d).rotateX(tilt).rotateZ(roll).translate(x, y, z), c)
  }
  function line(points, radius, color) {
    for (let i = 1; i < points.length; i++) {
      const a = new T.Vector3(...points[i - 1]),
        b = new T.Vector3(...points[i])
      const axis = b.clone().sub(a),
        mid = a.lerp(b, 0.5)
      const segment = new T.CylinderGeometry(radius, radius, axis.length() + radius, 4, 1, true)
      segment.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
      add(segment.translate(mid.x, mid.y, mid.z), color)
    }
  }
  return { add, box, line, result: () => mergeGeometries(shapes) }
}

// Continuous transverse sections keep the bonnet, shoulders and bumpers
// smooth, while the narrow secondary creases pick up the sky reflection.
function loft(rings, closed = true) {
  const pos = [],
    indices = [],
    n = rings[0].length
  for (let i = 0; i < rings.length; i++) {
    for (const v of rings[i]) pos.push(...v)
    if (!i) continue
    for (let k = 0; k < n - (closed ? 0 : 1); k++) {
      const a = (i - 1) * n + k,
        b = (i - 1) * n + ((k + 1) % n)
      indices.push(a, b, b + n, a, b + n, a + n)
    }
  }
  const last = (rings.length - 1) * n
  if (closed) for (let i = 1; i < n - 1; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function passengerBody(m, paint, details) {
  const w = m.w / 2,
    d = m.d / 2,
    h = m.h,
    a = m.axle,
    r = m.wheel
  const suv = m === models.suv
  const { add, box, line } = details
  const span = suv ? 1.043 : 0.926
  const smooth = T.MathUtils.smoothstep
  const belt = (z) => span - z * 0.034 - 0.109 * smooth(z, 1.31, d) - 0.065 * smooth(-z, 1.73, d)
  const flank = (z) => w - 0.019 * (1 - Math.min(1, Math.abs(z) / a)) - 0.041 * smooth(Math.abs(z), a, d)
  const zs = [
    -d,
    -d + 0.034,
    -d + 0.109,
    -d + 0.209,
    -d + 0.341,
    -0.78,
    -0.23,
    0.39,
    0.83,
    d - 0.36,
    d - 0.198,
    d - 0.085,
    d - 0.022,
    d,
  ]
  for (const s of [-1, 1])
    for (const k of [-1.135, -1.08, -0.91, -0.6, -0.315, 0, 0.315, 0.6, 0.91, 1.08, 1.135])
      zs.push(a * s + r * k)
  const sections = zs
    .sort((a, b) => a - b)
    .map((z) => {
      const dz = Math.abs(Math.abs(z) - a),
        end = Math.abs(z)
      const tip = smooth(end, d - 0.26, d)
      const bottom =
        dz > r * 1.113 ? 0.157 + 0.057 * tip : r + Math.sqrt(Math.max(0, (r * 1.102) ** 2 - dz ** 2))
      const width = flank(z) - 0.116 * tip,
        top = belt(z) + 0.048 - 0.036 * tip
      const half = [
        [width - 0.105, bottom],
        [width - 0.047, bottom + 0.022],
        [width - 0.018, bottom + 0.069],
        [width - 0.011, bottom + (top - bottom) * 0.46],
        [width - 0.002, top - 0.121],
        [width, top - 0.107],
        [width - 0.013, top - 0.077],
        [width - 0.051, top - 0.033],
        [width - 0.11, top - 0.009],
        [width * 0.74, top],
        [width * 0.65, top - 0.008],
      ]
      return [
        ...half.map(([x, y]) => [x, y, z]),
        [0, top + 0.009, z],
        ...half.reverse().map(([x, y]) => [-x, y, z]),
      ]
    })
  paint.add(loft(sections), white)
  // The beltline slopes slightly down towards the bonnet. The roofline and
  // side windows share vertices along the same arched profile.
  const canopy = suv
    ? [
        [-1.99, 1.153, 0.78],
        [-1.865, 1.384, 0.763],
        [-1.649, 1.637, 0.729],
        [-1.502, h - 0.077, 0.708],
        [-1.18, h - 0.037, 0.702],
        [-0.55, h - 0.022, 0.697],
        [0.017, h - 0.043, 0.684],
        [0.28, h - 0.098, 0.68],
        [0.503, h - 0.196, 0.689],
        [0.964, 1.21, 0.746],
        [1.206, 1.065, 0.792],
      ]
    : [
        [-1.795, 1.027, 0.768],
        [-1.63, 1.106, 0.751],
        [-1.22, 1.301, 0.706],
        [-0.998, h - 0.106, 0.685],
        [-0.787, h - 0.054, 0.681],
        [-0.404, h - 0.028, 0.676],
        [-0.091, h - 0.041, 0.674],
        [0.157, h - 0.103, 0.683],
        [0.417, h - 0.202, 0.704],
        [0.929, 1.045, 0.77],
        [1.207, 0.939, 0.8],
      ]
  const ring = (z, y, b) => [
    [b, y - 0.04, z],
    [b - 0.046, y - 0.016, z],
    [b * 0.77, y + 0.011, z],
    [0, y + 0.029, z],
    [-b * 0.77, y + 0.011, z],
    [-b + 0.046, y - 0.016, z],
    [-b, y - 0.04, z],
  ]
  const roof = canopy.map((p) => ring(...p))
  add(loft(roof.slice(0, 4), false), glass)
  add(loft(roof.slice(7), false), glass)
  paint.add(loft(roof.slice(3, 8), false), white)
  const sideAt = (z) => flank(z) - 0.084
  for (const s of [-1, 1]) {
    const roofEdge = canopy.map(([z, y, b]) => [s * b, y - 0.039, z])
    const beltEdge = canopy.map(([z]) => [s * sideAt(z), belt(z) + 0.019, z])
    const side = roofEdge.map((p, i) => (s > 0 ? [beltEdge[i], p] : [p, beltEdge[i]]))
    add(loft(side, false), glass)
    paint.line(roofEdge, 0.034, white)
    line(
      roofEdge.map(([x, y, z]) => [x + s * 0.013, y - 0.033, z]),
      0.013,
      trim,
    )
    line(beltEdge, 0.016, trim)
    line(
      beltEdge.map(([x, y, z]) => [x + s * 0.003, y - 0.007, z]),
      0.007,
      chrome,
    )
    // Windscreen surrounds and pillars use the vehicle paint and black seals.
    paint.line([beltEdge[0], roofEdge[2], roofEdge[3]], 0.045, white)
    line(
      [
        [s * sideAt(-0.265), belt(-0.265) + 0.021, -0.265],
        [s * 0.69, h - 0.063, -0.311],
      ],
      0.041,
      trim,
    )
    if (suv)
      line(
        [
          [s * sideAt(-1.18), belt(-1.18) + 0.02, -1.18],
          [s * 0.712, h - 0.076, -1.28],
        ],
        0.033,
        trim,
      )
    const x = s * (w - 0.026)
    const seam = 0x253539
    line(
      [
        [s * (flank(-1.175) - 0.006), belt(-1.175) - 0.049, -1.175],
        [x, 0.665, -1.087],
        [x, 0.47, -0.948],
        [x, 0.259, -0.919],
        [x, 0.257, 0.925],
        [x, 0.593, 0.967],
        [s * (flank(0.937) - 0.006), belt(0.937) - 0.05, 0.937],
      ],
      0.0065,
      seam,
    )
    line(
      [
        [s * (flank(-0.265) - 0.002), belt(-0.265) - 0.049, -0.265],
        [s * (w - 0.028), 0.545, -0.251],
        [s * (w - 0.039), 0.251, -0.238],
      ],
      0.0065,
      seam,
    )
    box(s * (w - 0.014), 0.212, 0, 0.045, 0.087, 1.86, trim)
    box(s * (w + 0.009), 0.261, 0, 0.022, 0.013, 1.83, chrome)
    for (const z of [-0.892, -0.041]) {
      const y = belt(z) - 0.119
      box(s * (flank(z) - 0.004), y, z, 0.014, 0.039, 0.172, trim)
      box(s * (flank(z) + 0.009), y + 0.008, z, 0.023, 0.024, 0.157, chrome)
    }
    line(
      [
        [s * (w - 0.13), belt(0.757) + 0.025, 0.755],
        [s * (w + 0.027), belt(0.757) + 0.081, 0.713],
      ],
      0.028,
      trim,
    )
    const mirror = (y) =>
      new T.SphereGeometry(1, 9, 5)
        .scale(0.114, 0.051, 0.077)
        .translate(s * (w + 0.056), belt(0.757) + y, 0.714)
    add(mirror(0.09), trim)
    paint.add(mirror(0.112), white)
    box(s * (w + 0.058), belt(0.757) + 0.091, 0.645, 0.135, 0.051, 0.018, chrome)
    for (const dir of [-1, 1]) {
      const arch = []
      for (let j = 0; j <= 10; j++) {
        const t = (PI * j) / 10,
          z = dir * a + r * 1.11 * Math.cos(t)
        arch.push([s * (flank(z) - 0.011), r + 0.028 + r * 1.11 * Math.sin(t), z])
      }
      line(arch, suv ? 0.024 : 0.012, trim)
    }
    if (suv)
      line(
        [
          [s * 0.642, h - 0.036, -1.41],
          [s * 0.642, h + 0.018, -1.22],
          [s * 0.642, h + 0.049, -0.66],
          [s * 0.642, h + 0.021, 0.09],
          [s * 0.642, h - 0.05, 0.208],
        ],
        0.024,
        trim,
      )
    // Narrow light clusters wrap around both corners rather than ending at the bumper face.
    paint.line(
      [
        [s * 0.511, belt(1.23) + 0.054, 1.23],
        [s * 0.568, belt(1.73) + 0.054, 1.73],
        [s * 0.489, belt(d - 0.14) + 0.029, d - 0.14],
      ],
      0.009,
      white,
    )
    const rearY = suv ? 0.862 : 0.822
    line(
      [
        [s * 0.353, rearY, -d - 0.015],
        [s * 0.678, rearY + 0.014, -d - 0.015],
        [s * (w - 0.141), rearY + 0.047, -d + 0.008],
        [s * (w - 0.096), rearY + 0.074, -d + 0.118],
        [s * (w - 0.04), rearY + 0.083, -d + 0.369],
      ],
      0.059,
      0x66151c,
    )
    line(
      [
        [s * 0.411, rearY + 0.029, -d - 0.061],
        [s * 0.682, rearY + 0.044, -d - 0.061],
        [s * (w - 0.125), rearY + 0.071, -d - 0.031],
        [s * (w - 0.065), rearY + 0.098, -d + 0.089],
        [s * (w - 0.019), rearY + 0.11, -d + 0.353],
      ],
      0.017,
      0xed3940,
    )
    box(s * 0.565, rearY - 0.039, -d - 0.053, 0.205, 0.024, 0.017, 0xe9eef3)
    line(
      [
        [s * 0.356, 0.635, d + 0.024],
        [s * 0.69, 0.662, d + 0.024],
        [s * (w - 0.14), 0.674, d + 0.008],
        [s * (w - 0.093), 0.702, d - 0.126],
        [s * (w - 0.049), 0.758, d - 0.327],
      ],
      0.058,
      trim,
    )
    line(
      [
        [s * 0.65, 0.682, d + 0.074],
        [s * (w - 0.126), 0.693, d + 0.049],
        [s * (w - 0.052), 0.735, d - 0.117],
        [s * (w - 0.026), 0.762, d - 0.284],
      ],
      0.013,
      0xdce9fa,
    )
    box(s * 0.613, 0.304, d - 0.005, 0.213, 0.095, 0.044, trim)
    box(s * 0.619, 0.321, d + 0.016, 0.173, 0.012, 0.016, chrome)
    box(s * 0.616, 0.357, -d - 0.017, 0.195, 0.032, 0.018, 0xb22027)
    for (const z of [-d - 0.023, d + 0.026]) {
      add(
        new T.CylinderGeometry(0.017, 0.017, 0.009, 9).rotateX(PI / 2).translate(s * 0.555, 0.436, z),
        0x50545a,
      )
    }
    box(s * 0.513, 0.228, -d - 0.012, 0.239, 0.088, 0.058, chrome)
    box(s * 0.513, 0.228, -d - 0.046, 0.203, 0.066, 0.015, trim)
  }
  // Tailgate, badge, number plate recess and rear glass heating elements.
  paint.box(0, belt(-d + 0.118) + 0.036, -d + 0.112, 1.396, 0.041, 0.165, white)
  box(0, suv ? 0.86 : 0.822, -d - 0.011, 1.114, 0.079, 0.032, 0x452329)
  box(0, suv ? 0.878 : 0.84, -d - 0.03, 0.956, 0.014, 0.018, 0xd33439)
  box(0, 0.561, -d - 0.013, 0.595, 0.187, 0.027, trim)
  box(0, 0.262, -d - 0.011, 1.314, 0.133, 0.033, trim)
  box(0, 0.357, -d - 0.019, 1.048, 0.025, 0.027, chrome)
  for (let j = -2; j <= 2; j++) box(j * 0.143, 0.227, -d - 0.045, 0.037, 0.091, 0.065, trim)
  for (const dir of [-1, 1]) {
    const z = dir * (d + 0.039),
      y = dir > 0 ? 0.599 : 0.728
    add(new T.TorusGeometry(0.048, 0.008, 4, 14).translate(0, y, z), chrome)
    box(0, y, z, 0.066, 0.014, 0.016, chrome, 0, -0.33)
  }
  for (let i = 0; i < 3; i++) {
    const [z1, y1, w1] = canopy[i],
      [z2, y2, w2] = canopy[i + 1]
    for (const t of [0.23, 0.65]) {
      const z = z1 + (z2 - z1) * t - 0.007,
        y = y1 + (y2 - y1) * t + 0.008,
        width = (w1 + (w2 - w1) * t) * 0.92
      line(
        [
          [-width, y, z],
          [0, y + 0.034, z],
          [width, y, z],
        ],
        0.003,
        0x52616b,
      )
    }
  }
  box(0, canopy[2][1] + 0.03, canopy[2][0] - 0.01, 0.42, 0.021, 0.026, 0xb7171f)
  box(0, 0.379, d + 0.005, 0.942, 0.178, 0.022, trim)
  box(0, 0.598, d + 0.016, 0.751, 0.128, 0.027, trim)
  for (let j = -1; j <= 1; j++) box(0, 0.59 + j * 0.035, d + 0.033, 0.715, 0.008, 0.008, chrome)
  for (let j = -3; j <= 3; j++) box(j * 0.118, 0.359, d + 0.023, 0.013, 0.151, 0.012, 0x475059)
  box(0, 0.219, d - 0.032, 1.33, 0.056, 0.093, trim)
}

const trim = 0x202832,
  glass = 0x304657,
  chrome = 0xbecbd0
function coachwork(type) {
  const m = models[type],
    r = m.wheel,
    a = m.axle,
    w = m.w / 2,
    d = m.d / 2,
    h = m.h
  const bus = type === 'bus',
    suv = type === 'suv'
  const paint = parts(),
    details = parts()
  const { box, add } = details
  if (!bus) {
    passengerBody(m, paint, details)
    box(0, 0.295, 0, w * 1.66, 0.24, m.d - 0.23, trim)
    return [paint.result(), details.result()]
  }
  const shoulder = 1.16
  const slices = []
  const depths = [-d, -d + 0.17, -0.61, 0.54, d - 0.17, d]
  for (const s of [-1, 1])
    for (const k of [-1.16, -1, -0.8, -0.46, 0, 0.46, 0.8, 1, 1.16]) depths.push(s * a + r * k)
  for (const z of depths.sort((a, b) => a - b)) {
    const dz = Math.abs(Math.abs(z) - a)
    const bottom = dz > 1.11 * r ? 0.18 : r + Math.sqrt(Math.max(0, (r * 1.11) ** 2 - dz * dz))
    const edge = Math.abs(z) > d - 0.15
    slices.push([z, w - (edge ? 0.122 : 0), bottom, shoulder - (edge ? 0.078 : 0)])
  }
  paint.add(shell(slices), white)
  box(0, 0.295, 0, w * 1.66, 0.24, m.d - 0.23, trim)
  if (bus) {
    paint.add(
      shell([
        [-d, 0.966, 0.93, 2.49],
        [-d + 0.14, w, 0.93, 2.55],
        [d - 0.19, w, 0.93, 2.55],
        [d, 0.94, 0.93, 2.49],
      ]),
      white,
    )
    box(0, 1.819, d + 0.006, 1.82, 1.26, 0.055, glass)
    box(0, 1.86, -d - 0.012, 1.77, 1.08, 0.04, glass)
    box(0, 2.637, -0.37, 1.45, 0.19, 2.65, silver)
    for (let i = 0; i < 9; i++) box(0, 2.739, -1.43 + i * 0.22, 1.23, 0.015, 0.08, trim)
    for (const s of [-1, 1]) {
      box(s * w, 1.79, 0, 0.024, 1.22, 6.27, trim)
      for (let j = -2; j <= 2; j++) box(s * (w + 0.017), 1.78, j * 1.23, 0.018, 1.095, 1.134, glass)
      box(s * (w + 0.016), 0.997, 0, 0.038, 0.286, 6.29, 0x14658a)
      box(s * (w + 0.014), 0.764, 0, 0.022, 0.081, 6.29, 0x4fbae3)
      box(s * w, 0.224, 0, 0.045, 0.098, 2.88, trim)
      box(s * (w + 0.058), 1.965, d - 0.36, 0.122, 0.344, 0.161, trim)
      box(s * (w + 0.038), 2.121, d - 0.495, 0.101, 0.065, 0.292, trim)
    }
    for (const z of [1.061, 1.569]) {
      box(-w - 0.041, 1.345, z, 0.036, 2.053, 0.51, trim)
      box(-w - 0.067, 1.382, z, 0.018, 1.761, 0.434, glass)
    }
    box(0, 1.046, d + 0.017, 1.82, 0.197, 0.044, 0x175780)
    box(0, 2.256, d + 0.044, 1.5, 0.253, 0.024, trim)
    for (const s of [-1, 1]) {
      box(s * 0.355, 1.269, d + 0.048, 0.624, 0.021, 0.017, trim, 0.0, s * 0.126)
      box(s * 0.612, 1.262, d + 0.048, 0.033, 0.156, 0.021, trim, 0.0, -s * 0.57)
    }
  }
  for (const s of [-1, 1]) {
    const z = s * d
    box(0, 0.316, z, 0.98, 0.107, 0.042, trim)
    box(0, 0.491, z + s * 0.027, 0.438, 0.145, 0.035, 0x147c69)
    box(0, 0.496, z + s * 0.05, 0.321, 0.035, 0.015, white)
    box(s * (w - 0.293), 0.292, d - 0.006, 0.211, 0.069, 0.045, chrome)
  }
  box(0, 0.669, d, 0.715, 0.145, 0.017, trim)
  for (let i = 0; i < 3; i++) box(0, 0.624 + i * 0.047, d + 0.014, 0.652, 0.012, 0.014, chrome)
  box(0, 0.673, d + 0.027, 0.085, 0.085, 0.018, chrome)
  box(0, 0.681, -d - 0.022, 0.747, 0.038, 0.036, chrome)
  return [paint.result(), details.result()]
}

function wheelMesh() {
  const wheel = parts()
  wheel.add(new T.TorusGeometry(0.777, 0.222, 6, 18).rotateY(PI / 2), 0x191d23)
  wheel.add(new T.CylinderGeometry(0.63, 0.63, 0.421, 18).rotateZ(PI / 2), trim)
  wheel.add(new T.TorusGeometry(0.593, 0.043, 4, 16).rotateY(PI / 2).translate(0.216, 0, 0), chrome)
  wheel.add(new T.CylinderGeometry(0.161, 0.168, 0.069, 10).rotateZ(PI / 2).translate(0.235, 0, 0), chrome)
  wheel.add(new T.CylinderGeometry(0.092, 0.092, 0.026, 10).rotateZ(PI / 2).translate(0.271, 0, 0), trim)
  for (let i = 0; i < 5; i++) {
    const a = (2 * PI * i) / 5
    for (const s of [-1, 1]) {
      const b = a + s * 0.092
      wheel.box(0.229, 0.357 * Math.cos(b), 0.357 * Math.sin(b), 0.048, 0.497, 0.059, chrome, a + s * 0.208)
    }
    wheel.box(0.271, 0.131 * Math.cos(a), 0.131 * Math.sin(a), 0.021, 0.027, 0.027, trim, a)
  }
  return wheel.result()
}

// A complete, much smaller silhouette for the aerial camera and for roads
// beyond the range where the door seams, rims and lamp lenses are legible.
function distantVehicle(m) {
  const { add, box, result } = parts()
  const w = m.w / 2,
    d = m.d / 2,
    h = m.h,
    bus = m === models.bus
  const y = bus ? 1.19 : m === models.suv ? 1.054 : 0.932
  add(
    shell([
      [-d, w - 0.14, 0.208, y - 0.036],
      [-d + 0.29, w, 0.17, y + 0.062],
      [0.97, w, 0.17, y],
      [d - 0.28, w, 0.18, y - 0.109],
      [d, w - 0.12, 0.233, y - 0.16],
    ]),
    white,
  )
  const back = bus ? -d + 0.02 : m === models.suv ? -1.95 : -1.784
  const front = bus ? d - 0.03 : 1.16,
    capW = w - (bus ? 0.015 : 0.142)
  const a = back + (bus ? 0.076 : m === models.suv ? 0.42 : 0.819),
    b = front - (bus ? 0.076 : 0.923)
  add(
    shell([
      [back, w - 0.047, y - 0.145, y + 0.093],
      [a, capW, y - 0.102, h - 0.094],
      [b, capW, y - 0.102, h - 0.095],
      [front, w - 0.055, y - 0.151, y + 0.032],
    ]),
    glass,
  )
  box(0, h - 0.068, (a + b) * 0.5, capW * 2, 0.119, b - a, white)
  for (const s of [-1, 1]) {
    box(s * (w - 0.31), 0.672, d, 0.373, 0.081, 0.039, white)
    for (const e of [-1, 1]) {
      add(
        new T.CylinderGeometry(m.wheel, m.wheel, 0.176, 9)
          .rotateZ(PI / 2)
          .translate(s * (w - 0.033), m.wheel, e * m.axle),
        0x14161a,
      )
    }
  }
  return result()
}

function contactShade() {
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 4096; i++) {
    const x = Math.abs((i % 64) - 31.5) / 31.5,
      z = Math.abs(Math.floor(i / 64) - 31.5) / 31.5
    pixels[i * 4 + 3] = Math.round(143 * Math.max(0, 1 - x ** 3 - z ** 4))
  }
  const map = new T.DataTexture(pixels, 64, 64)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
}

function vehicleMeshes(scene, kit, cars, surfaceHeight) {
  const featured = cars.find((c) => c.type === 'm4')
  const coupe = featured && createM4(scene, kit, featured)
  const metal = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 62,
    specular: 0x62666b,
    envMap: kit.glass?.envMap || null,
    combine: T.MixOperation,
    reflectivity: 0.078,
  })
  const light = new T.MeshBasicMaterial({ toneMapped: false })
  const dynamic = []
  function batch(name, g, m, count, shadow = true) {
    const mesh = new T.InstancedMesh(g, m, count)
    mesh.name = 'traffic/' + name
    mesh.castShadow = mesh.receiveShadow = shadow
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    dynamic.push(mesh)
    scene.add(mesh)
    return mesh
  }
  const wheels = batch('wheels', wheelMesh(), metal, cars.length * 4, false)
  const lamps = batch('lights', new T.BoxGeometry(), light, cars.length * 8, false)
  const shade = batch('shade', new T.PlaneGeometry().rotateX(-PI / 2), contactShade(), cars.length, false)
  const buses = cars.filter((car) => car.type === 'bus')
  const plate =
    typeof document === 'undefined'
      ? null
      : batch(
          'plates',
          new T.PlaneGeometry(0.457, 0.141),
          new T.MeshBasicMaterial({
            map: canvasMap(352, 108, (g) => {
              g.fillStyle = '#edf3ee'
              g.fillRect(0, 0, 352, 108)
              g.fillStyle = '#164576'
              g.fillRect(4, 4, 344, 100)
              g.fillStyle = '#fff'
              g.font = 'bold 66px Microsoft YaHei,sans-serif'
              g.textAlign = 'center'
              g.textBaseline = 'middle'
              g.fillText('校园 · ZJU', 176, 56)
            }),
          }),
          cars.length * 2,
          false,
        )
  const label =
    typeof document === 'undefined'
      ? null
      : batch(
          'shuttle',
          new T.PlaneGeometry(1.405, 0.217),
          new T.MeshBasicMaterial({
            map: canvasMap(512, 80, (g) => {
              g.fillStyle = '#182435'
              g.fillRect(0, 0, 512, 80)
              g.fillStyle = '#ffd884'
              g.font = 'bold 49px Microsoft YaHei,sans-serif'
              g.textAlign = 'center'
              g.textBaseline = 'middle'
              g.fillText('浙江大学 · 校园巴士', 256, 43)
            }),
          }),
          buses.length,
          false,
        )
  const transform = new T.Object3D(),
    local = new T.Object3D(),
    matrix = new T.Matrix4(),
    color = new T.Color()
  for (const type of Object.keys(models)) {
    if (type === 'm4') continue
    const group = cars.filter((c) => c.type === type)
    const [shell, trim] = coachwork(type)
    const body = batch(type, shell, metal, group.length),
      chrome = batch(type + '-trim', trim, metal, group.length)
    const distant = batch(type + '-far', distantVehicle(models[type]), metal, group.length, false)
    group.forEach((car) => Object.assign(car, { mesh: body, details: chrome, distant }))
  }
  function part(mesh, id, x, y, z, rot, spin, sx, sy, sz) {
    local.position.set(x, y, z)
    local.rotation.set(spin, rot, 0, 'YXZ')
    local.scale.set(sx, sy, sz)
    local.updateMatrix()
    mesh.setMatrixAt(id, matrix.multiplyMatrices(transform.matrix, local.matrix))
  }
  return function draw(time, camera) {
    for (const mesh of dynamic) mesh.count = 0
    let wi = 0,
      li = 0,
      bi = 0,
      si = 0,
      pi = 0
    for (const car of cars) {
      const { body: b, model: m } = car
      car.position.set(b.x, chassisHeight(surfaceHeight, b), b.z)
      car.yaw = Math.atan2(Math.sin(b.rot), -Math.cos(b.rot))
      transform.position.copy(car.position)
      transform.rotation.set(
        -grade(b.x, b.z) * Math.cos(b.rot),
        b.rot,
        grade(b.x, b.z) * Math.sin(b.rot),
        'YXZ',
      )
      transform.updateMatrix()
      part(shade, si++, 0, 0.021, 0, 0, 0, m.w * 1.45, 1, m.d * 1.225)
      if (car === featured) {
        coupe(time, camera)
        continue
      }
      if (camera?.position && camera.position.distanceToSquared(car.position) > 95 ** 2) {
        car.distant.setColorAt(car.distant.count, color.set(car.paint))
        car.distant.setMatrixAt(car.distant.count++, transform.matrix)
        continue
      }
      car.mesh.setColorAt(car.mesh.count, color.set(car.paint))
      car.mesh.setMatrixAt(car.mesh.count++, transform.matrix)
      car.details.setMatrixAt(car.details.count++, transform.matrix)
      if (label && car.type === 'bus') part(label, bi++, 0, 2.26, m.d / 2 + 0.061, 0, 0, 1, 1, 1)
      const bus = car.type === 'bus'
      if (plate)
        for (const end of [-1, 1]) {
          part(
            plate,
            pi++,
            0,
            bus ? 0.496 : end > 0 ? 0.43 : 0.561,
            end * (m.d / 2 + 0.061),
            end > 0 ? 0 : PI,
            0,
            1,
            1,
            1,
          )
        }
      for (let side of [-1, 1])
        for (let end of [-1, 1]) {
          const r = m.wheel
          const turn = end > 0 ? car.steer : 0
          part(
            wheels,
            wi++,
            side * (m.w / 2 - 0.042),
            r,
            end * m.axle,
            turn + (side < 0 ? PI : 0),
            car.spin * side,
            r,
            r,
            r,
          )
          const z = end * (m.d * 0.5 + (bus ? 0.018 : 0.064))
          const y = bus ? 0.719 : end > 0 ? 0.663 : car.type === 'suv' ? 0.866 : 0.827
          part(
            lamps,
            li,
            side * (bus ? 0.681 : 0.521),
            y,
            z,
            0,
            0,
            bus ? 0.366 : 0.319,
            bus ? 0.112 : 0.03,
            0.026,
          )
          lamps.setColorAt(li++, color.set(end > 0 ? 0xeaf7ff : car.brake ? 0xff4038 : 0xc51b23))
          part(
            lamps,
            li,
            side * (bus ? 0.905 : 0.696),
            y + 0.012,
            z - 0.02 * end,
            0,
            0,
            0.049,
            bus ? 0.108 : 0.043,
            0.039,
          )
          lamps.setColorAt(li++, color.set(car.signal === side && time % 1 < 0.52 ? 0xffaf1e : 0x625041))
        }
    }
    lamps.count = li
    wheels.count = wi
    shade.count = si
    if (label) label.count = bi
    if (plate) plate.count = pi
    for (const mesh of dynamic) {
      mesh.visible = mesh.count > 0
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
