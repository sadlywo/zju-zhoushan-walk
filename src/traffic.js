import { B1, garageBays, below, sameLevel, onRamp, grade } from './garage.js'
import { inDonghai } from './donghai.js'
import { inHarbor } from './harbor.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasMap } from './kit.js'
import { inside } from './grounds.js'
import { clearPath } from './encounters.js'
import { insideStadium } from './stadium.js'
import { motorSpeed, scooterRange } from './scooter.js'
import { inNorthPlaza } from './northGate.js'
import { createM4, m4Dimensions } from './m4.js'
import { createExotic, exoticModels } from './exotics.js'
import { accelerate, steeringLimit } from './drivetrain.js'
import { canTopple, createRoadside } from './roadside.js'
import { createImpactFX } from './impactFX.js'

const PI = Math.PI
const models = {
  m4: m4Dimensions,
  ...exoticModels,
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
      // Start past the bend so a direct launch cannot box in the shuttle.
      [0.425, ...shuttle],
      [0.615, ...sedan(navy)],
    ],
  },
  {
    name: '图书馆',
    speed: 5.1,
    radius: 7.9,
    path: [
      [15.9, 281.25],
      [14.95, 194],
      [14.6, 55.7],
      [-17.6, 55],
      [-17.45, 281.25],
    ],
    fleet: [
      [0.17, ...sedan(white)],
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

export function driving(kit, data, surfaceHeight, available, roadside) {
  let active = null,
    lastPeople = [], crew=[]
  function land(x, z) {
    if (data.drivable) return data.drivable(x, z)
    const plaza = z >= 290 && z < 331 && x > -42 && x < 36
    return (
      (plaza || inNorthPlaza(x, z) || inDonghai(x, z) || inHarbor(x,z,true) || inside(x, z, data.boundary)) &&
      !inside(x, z, data.water[0].points) &&
      !insideStadium(x, z, 0.16)
    )
  }
  function blocked(probe, own, people, step = {}) {
    const { driver, contacts, ignore } = step
    const lower = below(probe.x, probe.z, probe.y ?? own?.y)
    const c = Math.cos(probe.rot),
      s = Math.sin(probe.rot)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = probe.x + (sx * probe.w * c + sz * probe.d * s) / 2
        const z = probe.z + (-sx * probe.w * s + sz * probe.d * c) / 2
        if (!land(x, z) || (!data.hillside && !onRamp(x, z) && Math.abs(surfaceHeight(x, z)) > 0.35)) return true
      }
    for (const b of kit.colliders) {
      if (b === own || b === ignore || !sameLevel(b, lower) || !hit(probe, b, 0.056)) continue
      if (roadside && driver && !driver.bike && b.roadside) {
        // Braking below the threshold inside the safety margin must still
        // allow backing away. Use the physical footprint at both speeds.
        if (!hit(probe, b)) continue
        if (canTopple(driver, probe, b)) {
          contacts.push(b)
          continue
        }
      }
      if (driver && !driver.bike && b.bike && !b.driven && b.carImpact) {
        if (b.fallen) continue
        if (Math.abs(driver.speed) >= 1.5) {
          // The clearance margin is for walls. Only physical contact tips a bike.
          if (hit(probe, b)) contacts.push(b)
          continue
        }
      }
      if (driver) step.blocker = b
      return true
    }
    // Crew collision proxies only affect the local car and exit search.
    // Never move a remote player. Two drivers spawning at one parking
    // anchor must still be able to separate without getting locked together.
    for(const b of crew){
      if(Math.abs((probe.y??own?.y??0)-b.y)>1.4||!hit(probe,b,.05))continue
      if(driver&&hit(own,b,.05)&&Math.hypot(probe.x-b.x,probe.z-b.z)>Math.hypot(own.x-b.x,own.z-b.z))continue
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
  // Also used by a passenger leaving a teammate's car. A remote car is a
  // pose, not an entry in the local fleet, and must never change ownership.
  function door(car, overlap = car.body, seat) {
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
      return clearPath(point, b, kit.colliders, overlap) ? point : null
    }
    const row=seat===1||seat===2?[-1.08,-.64,-1.62,0,.88]:seat===0?[.39,.88,0,-.82,-1.46]:[0,-.82,.91,-1.46,1.46]
    for (const v of car.bike ? [0, 0.44, -0.44] : row) {
      for (const side of seat===1||seat===undefined&&!car.bike?[1,-1]:[-1,1]) {
        const u = side * (b.w * 0.5 + 1.07)
        result = safe(u, v)
        if (result) break
      }
      if (result) break
    }
    if (!result) result = safe(0, b.d * 0.5 + 1.19) || safe(0, -b.d * 0.5 - 1.19)
    return result
  }
  function exit(car, force = false) {
    if (!available.includes(car)) return null
    const result = door(car)
    if (!result && !force) return null
    if (active === car) {
      car.body.driven = car.body.moving = false
      car.speed = car.steer = car.signal = 0
      car.lift = 0
      car.bump = null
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
    if (car.scooter) motorSpeed(car, dt, throttle, brake)
    else if (bike) {
      const target = brake ? 0 : throttle > 0 ? 5.96 : throttle < 0 ? -1.35 : 0
      car.brake = brake || target * car.speed < 0
      const power = car.brake ? 6 : target === 0 ? 1.6 : 2.8
      car.speed += T.MathUtils.clamp(target - car.speed, -power * dt, power * dt)
    } else accelerate(car, dt, throttle, brake, !data.drivable && (onRamp(b.x, b.z) || below(b.x, b.z, b.y)))
    const limit = car.scooter
      ? T.MathUtils.lerp(0.44, 0.165, T.MathUtils.smoothstep(Math.abs(car.speed), 2.5, 9.7))
      : bike ? 0.4 : steeringLimit(car.speed, m.axle)
    car.steer = T.MathUtils.damp(car.steer, -T.MathUtils.clamp(steer, -1, 1) * limit, 9, dt)
    car.signal = Math.abs(car.steer) > limit * 0.37 ? Math.sign(car.steer) : 0
    const n = Math.max(1, Math.ceil((Math.abs(car.speed) * dt) / 0.16))
    const probe = { w: b.w, d: b.d }
    const step = { driver: car, contacts: [] }
    for (let i = 0; i < n; i++) {
      // Contacts can change the speed within this frame.
      const ds = (car.speed * dt) / n
      const turn = (ds * Math.tan(car.steer)) / (2 * m.axle)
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
        if (step.blocker) roadside?.impact(car, probe, step.blocker, false)
        car.speed = 0
        if (car.bump) roadside?.rollOver(car, (dt * (n - i)) / n)
        car.brake = true
        break
      }
      // Wait until the step is accepted. A post or wall can block a whole
      // row even when the first bike was encountered earlier in the list.
      for (const contact of step.contacts) {
        if (contact.roadside) roadside.impact(car, probe, contact, true)
        else contact.carImpact(car, probe)
      }
      Object.assign(b, probe)
      b.y = chassisHeight(surfaceHeight, b)
      roadside?.rollOver(car, dt / n)
      car.spin = (car.spin + ds / m.wheel) % (2 * PI)
      if (car.scooter) car.battery = Math.max(0, car.battery - Math.abs(ds) * 100 / scooterRange)
      else if (bike) car.phase = (car.phase + ds * 1.28) % (2 * PI)
    }
    car.position.set(b.x, chassisHeight(surfaceHeight, b) + (car.lift || 0), b.z)
    car.yaw = Math.atan2(Math.sin(b.rot), -Math.cos(b.rot))
  }
  return {
    nearest,
    enter,
    exit,
    door,
    drive,
    blocked,
    setCrew(list){crew=list},
    people(list) {
      lastPeople = list
    },
    get active() {
      return active
    },
  }
}

export function createTraffic(scene, kit, data, surfaceHeight, routes) {
  // Short paved return lane just behind the south approach's zebra crossing.
  if (!routes) kit.box(-3, 0.021, 326.5, 51, 0.036, 2.75, 0x65686a, 0, 0xffffff, false)
  const spec = (type) => routes?.models?.[type] ?? models[type]
  const cars = [],
    available = []
  const roadside = createRoadside(surfaceHeight, createImpactFX(scene))
  const controls = driving(kit, data, surfaceHeight, available, roadside)
  function add(type, paint, x, z, rot, moving) {
    const model = spec(type)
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
    const m = spec(type),
      rot = PI - yaw
    if (controls.blocked({ x, z, w: m.w + 0.21, d: m.d + 0.17, rot }, null, [])) return
    const car = add(type, color, x, z, rot, false)
    available.push(car)
    car.name = name
    if (surfaceHeight(x, z) < 0)
      kit.box(x, -0.014, z, m.w + 0.59, 0.032, m.d + 0.52, 0x969b99, rot, 0xffffff, false)
  }
  if (routes) {
    for (const bay of routes.parking) park(...bay)
  } else parkAtZhoushan()
  function parkAtZhoushan() {
    park('郭少的宝马 · M4', 'm4', 0x1268d9, -9.2, 316.2, 0)
    park('绯红 · Veloce GT', 'veloce', 0xe81424, -20.55, 309.7, 0)
    park('流金 · Fulmine R', 'fulmine', 0xffb600, 14.1, 309.7, -0.015)
    park('冰蓝 · Brezza S', 'brezza', 0x37d7ff, -23.15, 63, PI)
    park('紫曜 · Ombra X', 'ombra', 0x8034ed, 374, 22.9, -PI / 2)
    park('珠白 · Lunga LT', 'lunga', 0xf3f1eb, -148, 280, PI / 2)
    park('图书馆 · 白色 SUV', 'suv', white, -33.5, 48.5, PI)
    park('教学楼 · 银灰轿车', 'sedan', silver, 212.1, 119.5, PI / 2)
    park('宿舍 · 红色轿车', 'sedan', red, 45, -269, PI * 0.75)
    park('圆池馆 · 蓝色 SUV', 'suv', navy, -248, 130.54, PI / 2)
  }
  for (const line of routes?.lines ?? lines) {
    const lane = route(line)
    const convoy = line.fleet.map(([fraction, type, color], i) => {
      const car = add(type, color, 0, 0, 0, true)
      const label = car.model.label ?? (type === 'bus' ? '巴士' : type === 'suv' ? 'SUV' : '轿车')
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
  if (!routes) fillGarage()
  function fillGarage() {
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
  }
  const moving = cars.filter((car) => car.body.autonomous)
  available.push(...moving)
  for (const car of available) {
    if (data.hillside) car.body.y = chassisHeight(surfaceHeight, car.body)
    const p = controls.exit(car)
    if (p) car.spawn = { x: p.x, y: p.y, z: p.z }
  }
  if (available[0]?.body.x === -9.2) available[0].spawn = { x: -7.15, z: 316.1 }
  const draw = vehicleMeshes(scene, kit, cars, surfaceHeight, routes ? () => 0 : grade, data.hillside)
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
    roadside.update(dt, controls.active ? camera : null)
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
  function remoteBody({ x, y, z, yaw, ride }) {
    const m = spec(ride)
    return m && { x, y, z, rot: PI - yaw, w: m.w + 0.14, d: m.d + 0.08 }
  }
  function passengerOverlap(pose) {
    const b = remoteBody(pose)
    if (!b) return
    return available.find(v => v.type === pose.ride && !v.body.driven && !v.body.autonomous &&
      Math.abs(v.position.y - pose.y) < 1.4 && hit(v.body, b))?.body
  }
  function passengerExit(pose,seat) {
    const body = remoteBody(pose)
    return body ? controls.door({ body }, passengerOverlap(pose),seat) : null
  }
  function setCrew(poses){
    const proxies=[]
    for(const p of poses){
      if(p.aboard||p.mode==='passenger'||p.mode==='inside'||p.mode==='lab'||p.ride==='kayak')continue
      if(![p.x,p.y,p.z,p.yaw].every(Number.isFinite))continue
      const car=p.mode==='ride'&&remoteBody(p)
      proxies.push(car||{x:p.x,y:p.y,z:p.z,w:.66,d:p.mode==='ride'?1.88:.66,rot:PI-p.yaw})
    }
    controls.setCrew(proxies)
  }
  return { update, cars: available, nearest, enter, exit, drive, requestStop, passengerExit, passengerOverlap,setCrew }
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
    const p = g.attributes.position
    const buffer = new Float32Array(p.count * 3)
    // The top edge of a tinted windscreen reflects brighter sky than the
    // lower seal. Keep the gradient in the existing shared colour attribute.
    if (color === glass) {
      g.computeBoundingBox()
      const { min, max } = g.boundingBox
      const bottom = new T.Color(0x11202d), tint = new T.Color()
      for (let i = 0; i < p.count; i++) {
        const t = (p.getY(i) - min.y) / Math.max(0.01, max.y - min.y)
        tint.lerpColors(bottom, c, t * t).toArray(buffer, i * 3)
      }
    } else for (let j = 0; j < buffer.length; j += 3) c.toArray(buffer, j)
    g.setAttribute('color', new T.BufferAttribute(buffer, 3))
    g.deleteAttribute('uv')
    shapes.push(g)
  }
  function box(x, y, z, w, h, d, c, tilt = 0, roll = 0) {
    add(new T.BoxGeometry(w, h, d).rotateX(tilt).rotateZ(roll).translate(x, y, z), c)
  }
  // Flat inserts follow the cut of each intake and bumper. Triangulating
  // only their visible faces keeps the whole fleet in the same two batches.
  function insert(z, points, color) {
    const path = points.map(([x, y]) => new T.Vector2(x, y))
    const indices = T.ShapeUtils.triangulateShape(path, []).flat()
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points.flatMap(([x, y]) => [x, y, z]), 3))
    g.setIndex(z < 0 ? indices.reverse() : indices)
    g.computeVertexNormals()
    add(g, color)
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
  return { add, box, line, insert, result: () => mergeGeometries(shapes) }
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
  const flank = (z) => w - 0.028 * (1 - smooth(Math.abs(z), 0.15, a)) - 0.041 * smooth(Math.abs(z), a, d)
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
      const width = flank(z) - 0.117 * tip,
        top = belt(z) + 0.048 - (z > 0 ? 0.062 : 0.052) * tip
      const scallop = 0.036 * (1 - smooth(end, 0.5, a))
      const crease = 0.021 * smooth(z, 0.74, 1.41) * (1 - tip)
      const half = [
        [width - 0.105, bottom],
        [width - 0.047, bottom + 0.022],
        [width - 0.018, bottom + 0.069],
        [width - 0.012 - scallop, bottom + (top - bottom) * 0.39],
        [width - 0.018 - scallop * 0.5, bottom + (top - bottom) * 0.64],
        [width - 0.002, top - 0.121],
        [width, top - 0.107],
        [width - 0.013, top - 0.077],
        [width - 0.051, top - 0.033],
        [width - 0.11, top - 0.009 + crease],
        [width * 0.74, top + crease],
        [width * 0.65, top - 0.01],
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
    const x = s * (w - 0.018)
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
        [s * (w - 0.053), 0.616, -0.251],
        [s * (w - 0.07), 0.484, -0.247],
        [s * (w - 0.043), 0.251, -0.238],
      ],
      0.0065,
      seam,
    )
    box(s * (w - 0.014), 0.212, 0, 0.045, 0.087, 1.86, trim)
    box(s * (w + 0.009), 0.261, 0, 0.022, 0.013, 1.83, chrome)
    // Sill tapers upward towards the rear quarter.
    line([
      [s * (w - 0.011), 0.348, -0.885],
      [s * (w - 0.03), 0.293, -0.58],
      [s * (w - 0.046), 0.266, -0.19],
      [s * (w - 0.013), 0.299, 0.868],
    ], 0.012, suv ? chrome : 0x57606c)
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
      line(arch, suv ? 0.028 : 0.012, trim)
      // A dark arch liner closes the gap between the fender and tread.
      const liner = arch.map(([x, y, z]) => {
        const edge = [x - s * 0.02, y, z]
        const inner = [x - s * 0.02, r + 0.8 * (y - r), dir * a + (z - dir * a) * 0.8]
        return s > 0 ? [edge, inner] : [inner, edge]
      })
      add(loft(liner, false), 0x101316)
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
        chrome,
      )
    // Raked C pillar, small quarter glass and lower window moulding.
    const back = suv ? -1.98 : -1.66
    line([[s * sideAt(back), belt(back) + 0.036, back],
      [s * sideAt(-0.24), belt(-0.24) + 0.04, -0.24],
      [s * sideAt(0.84), belt(0.84) + 0.034, 0.84]], 0.011, chrome)
    if (!suv) line([[s * 0.832, 1.01, -1.25], [s * 0.707, 1.329, -1.032]], 0.016, trim)
    // Twin wiper arms rest just above the cowling.
    line([[s * 0.618, canopy[9][1] - 0.029, 1.055],
      [s * 0.322, canopy[9][1] + 0.001, 1.034],
      [s * 0.051, canopy[9][1] + 0.01, 1.028]], 0.012, trim)
    paint.line([[s * 0.511, belt(1.23) + 0.054, 1.23],
      [s * 0.568, belt(1.73) + 0.054, 1.73],
      [s * 0.489, belt(d - 0.18) + 0.017, d - 0.18]], 0.012, white)
    // Profiled lamp bezels and light guides sit just behind the animated
    // indicators, headlights and brake lights in the dynamic emissive batch.
    for (const end of [-1, 1]) {
      const head = end > 0
      const y = head ? 0.663 : suv ? 0.866 : 0.827
      const edge = w - 0.16
      const stations = [
        [head ? 0.313 : 0.246, 0.032, -0.027, 0.027],
        [0.385, 0.038, 0, 0.067],
        [0.56, 0.04, 0.001, 0.079],
        [0.696, 0.038, 0.012, 0.081],
        [edge, 0.014, 0.018, 0.073],
        [w - 0.082, -0.104, 0.048, 0.06],
        [w - 0.033, -0.213, 0.072, 0.044],
        [w - 0.028, head ? -0.382 : -0.48, 0.112, 0.004],
      ]
      function strip(top, bottom, offset, color) {
        const bands = stations.map(([x, z, rise, half]) => {
          const p = (u) => [s * (x + (z < 0 ? offset : 0)), y + rise + half * u, end * (d + z + offset)]
          return end === s ? [p(top), p(bottom)] : [p(bottom), p(top)]
        })
        add(loft(bands, false), color)
      }
      strip(1.18, -1.12, 0, head ? 0x0c141b : 0x420e19)
      strip(0.84, -0.84, 0.003, head ? 0x334250 : 0x8a0f20)
      strip(0.83, 0.59, 0.009, head ? 0xddeeff : 0xff4450)
      strip(-0.58, -0.84, 0.008, head ? 0x99a4ad : 0xef1726)
      for (let j = 0; j < 3; j++) {
        const x = s * (0.411 + 0.09 * j)
        box(x, y - 0.035, end * (d + 0.045), 0.056, 0.027, 0.011, head ? chrome : 0xff3543, 0, s * 0.27)
      }
      add(new T.CylinderGeometry(0.018, 0.018, 0.01, 8).rotateX(PI / 2)
        .translate(s * 0.53, 0.489, end * (d + 0.006)), 0x50545a)
    }
    const mirrored = (path) => path.map(([x, y]) => [s * x, y])
    // Corner air curtain and lower daytime light.
    details.insert(d + 0.007, mirrored([[0.551, 0.46], [0.7, 0.533], [0.729, 0.49],
      [0.707, 0.25], [0.464, 0.25]]), trim)
    details.insert(d + 0.009, mirrored([[0.566, 0.43], [0.683, 0.492], [0.667, 0.296],
      [0.511, 0.296]]), 0x0a131b)
    line([[s * 0.55, 0.271, d + 0.02], [s * 0.691, 0.271, d + 0.02],
      [s * 0.716, 0.458, d + 0.02]], 0.012, chrome)
    box(s * 0.606, 0.35, d + 0.018, 0.108, 0.019, 0.015, 0xc3dfec)
    // Exhaust finishers and contrasting reflectors follow the valance.
    box(s * 0.64, 0.374, -d - 0.023, 0.162, 0.038, 0.018, 0xd41b2f)
    details.insert(-d - 0.037, mirrored([[0.36, 0.302], [0.662, 0.302], [0.612, 0.205], [0.387, 0.205]]), chrome)
    details.insert(-d - 0.041, mirrored([[0.385, 0.289], [0.633, 0.289], [0.598, 0.222], [0.405, 0.222]]), trim)
  }
  // Tailgate, spoiler, badge and number plate recess.
  const { insert } = details
  const rear = suv ? 0.866 : 0.827
  if (suv) {
    paint.box(0, h - 0.09, -1.558, 1.436, 0.046, 0.289, white, -0.172)
    box(0, h - 0.146, -1.698, 1.39, 0.03, 0.023, trim)
    line([[0, 1.19, -1.996], [0.164, 1.225, -1.98], [0.53, 1.239, -1.97]], 0.015, trim)
  } else {
    paint.box(0, belt(-d + 0.118) + 0.009, -d + 0.112, 1.396, 0.041, 0.165, white)
  }
  box(0, rear, -d - 0.011, 0.737, 0.073, 0.032, 0x452329)
  box(0, rear + 0.013, -d - 0.03, 0.71, 0.014, 0.018, 0xe6393c)
  insert(-d - 0.005, [[-0.456, 0.667], [0.456, 0.667], [0.319, 0.479], [-0.319, 0.479]], 0x30343d)
  box(0, 0.561, -d - 0.018, 0.5, 0.157, 0.023, trim)
  box(0, 0.653, -d - 0.024, 0.832, 0.015, 0.014, chrome)
  insert(-d - 0.009, [[-0.716, 0.403], [-0.354, 0.371], [0.354, 0.371], [0.716, 0.403],
    [0.718, 0.25], [0.592, 0.182], [-0.592, 0.182], [-0.718, 0.25]], trim)
  box(0, 0.332, -d - 0.019, 1.152, 0.021, 0.023, chrome)
  for (let j = -2; j <= 2; j++) box(j * 0.145, 0.246, -d - 0.025, 0.025, 0.115, 0.069, trim)
  for (const dir of [-1, 1]) {
    const z = dir * (d + 0.043),
      y = dir > 0 ? suv ? 0.654 : 0.614 : rear
    add(new T.TorusGeometry(0.048, 0.008, 4, 14).translate(0, y, z), chrome)
    box(0, y, z, 0.066, 0.014, 0.016, chrome, 0, -0.33)
  }
  // Glazed roof follows the curved cross sections, not a flat box.
  const sunroof = canopy.slice(4, 8).map(([z, y, b]) => [
    [b * 0.75, y + 0.017, z], [0, y + 0.035, z], [-b * 0.75, y + 0.017, z],
  ])
  add(loft(sunroof, false), 0x243544)
  for (const side of [-1, 1]) line(sunroof.map((row) => row[side + 1]), 0.007, trim)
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
  // The crossover gets a tall slatted grille; the sedan has a lower,
  // wider intake with horizontal vanes and a separate floating splitter.
  const top = suv ? 0.763 : 0.679
  insert(d + 0.006, [[-0.391, top], [0.391, top], [0.472, 0.399], [0.391, 0.243],
    [-0.391, 0.243], [-0.472, 0.399]], trim)
  insert(d + 0.009, [[-0.34, top - 0.018], [0.34, top - 0.018], [0.433, 0.388],
    [0.379, 0.28], [-0.379, 0.28], [-0.433, 0.388]], 0x090e18)
  if (suv) {
    for (let i = -5; i <= 5; i++) box(i * 0.063, 0.541, d + 0.022, 0.016, 0.406, 0.012, chrome)
    box(0, 0.242, d + 0.016, 0.909, 0.067, 0.019, chrome)
  } else {
    for (let i = 0; i < 6; i++) box(0, 0.31 + i * 0.063, d + 0.021, 0.81 - i * 0.027,
      0.013, 0.014, i < 4 ? 0x535e6b : chrome)
  }
  box(0, 0.433, d + 0.038, 0.486, 0.166, 0.021, trim)
  line([[-0.806, 0.212, d - 0.17], [-0.688, 0.214, d + 0.018], [-0.363, 0.211, d + 0.038],
    [0.363, 0.211, d + 0.038], [0.688, 0.214, d + 0.018], [0.806, 0.212, d - 0.17]], 0.033, trim)
}

const trim = 0x202832,
  glass = 0x304657,
  chrome = 0xbecbd0
function coachwork(type) {
  const m = models[type],
    r = m.wheel,
    a = m.axle,
    w = m.w / 2,
    d = m.d / 2
  const paint = parts(),
    details = parts()
  const { box, add } = details
  if (type !== 'bus') {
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
  paint.add(shell([
    [-d, 0.966, 0.93, 2.49],
    [-d + 0.14, w, 0.93, 2.55],
    [d - 0.19, w, 0.93, 2.55],
    [d, 0.94, 0.93, 2.49],
  ]), white)
  const { line, insert } = details
  // Continuous black window surround, sliding upper panes and an insulated
  // blue belt. The two door leaves sit between the axles on the curb side.
  for (const s of [-1, 1]) {
    box(s * w, 1.79, 0, 0.024, 1.22, 6.27, trim)
    for (let j = -2; j <= 2; j++) {
      const z = j * 1.23
      box(s * (w + 0.017), 1.78, z, 0.018, 1.095, 1.134, glass)
      box(s * (w + 0.032), 2.031, z, 0.012, 0.033, 1.134, trim)
      box(s * (w + 0.032), 2.18, z - 0.19, 0.012, 0.29, 0.032, trim)
      box(s * (w + 0.035), 2.098, z - 0.13, 0.016, 0.083, 0.016, silver)
    }
    box(s * (w + 0.016), 0.996, 0, 0.038, 0.306, 6.29, 0x145479)
    // Interrupt the stripe at the wheel openings.
    box(s * (w + 0.016), 0.795, 0, 0.029, 0.074, 3.456, 0x4fbae3)
    for (const end of [-1, 1])
      box(s * (w + 0.016), 0.795, 2.69 * end, 0.029, 0.074, 0.91, 0x4fbae3)
    box(s * w, 0.224, 0, 0.045, 0.098, 2.88, trim)
    // Compartment seams, flush latches, marker lamps and vinyl chevrons.
    for (const z of [-1.36, -0.57, 0.22, 1.36]) box(s * (w + 0.003), 0.516, z, 0.012, 0.483, 0.014, 0x576371)
    for (const z of [-0.963, -0.177, 0.82]) box(s * (w + 0.013), 0.652, z, 0.031, 0.039, 0.15, trim)
    for (const z of [-2.966, -0.747, 2.772]) {
      box(s * (w + 0.016), 0.409, z, 0.027, 0.092, 0.142, trim)
      box(s * (w + 0.03), 0.409, z, 0.016, 0.062, 0.108, 0xffa832)
    }
    for (let i = 0; i < 3; i++) {
      box(s * (w + 0.042), 0.996, -0.355 - i * 0.174, 0.009, 0.36, 0.092, i === 1 ? white : 0x43abd3, 0.62)
    }
    for (const dir of [-1, 1]) {
      const arch = []
      for (let j = 0; j <= 12; j++) {
        const t = j * PI / 12
        arch.push([s * (w + 0.035), r + 0.465 * Math.sin(t), dir * a + 0.465 * Math.cos(t)])
      }
      line(arch, 0.031, trim)
    }
    // Cantilever mirrors clear the front pillars and wrap toward the driver.
    line([[s * w, 2.289, d - 0.51], [s * (w + 0.14), 2.293, d - 0.387],
      [s * (w + 0.169), 2.219, d - 0.27], [s * (w + 0.169), 2.136, d - 0.27]], 0.025, trim)
    box(s * (w + 0.169), 1.979, d - 0.27, 0.163, 0.366, 0.112, trim)
    box(s * (w + 0.169), 1.993, d - 0.328, 0.13, 0.271, 0.01, chrome)
    box(s * (w + 0.169), 1.927, d - 0.211, 0.136, 0.027, 0.01, 0xe6ae45)
  }
  for (const z of [0.626, 1.136]) {
    box(-w - 0.048, 1.327, z, 0.024, 2.072, 0.509, trim)
    box(-w - 0.067, 1.382, z, 0.018, 1.761, 0.434, glass)
    box(-w - 0.079, 1.114, z, 0.014, 0.059, 0.456, trim)
    box(-w - 0.081, 0.417, z, 0.012, 0.047, 0.415, 0xf6ce57)
  }
  box(-w - 0.046, 0.262, 0.881, 0.128, 0.077, 1.137, trim)
  box(0, 1.808, d + 0.006, 1.844, 1.298, 0.045, trim)
  box(0, 1.652, d + 0.029, 1.774, 0.901, 0.014, glass)
  box(0, 1.86, -d - 0.012, 1.806, 1.13, 0.04, trim)
  box(0, 1.86, -d - 0.036, 1.702, 1.032, 0.018, glass)
  box(0, 1.044, d + 0.017, 1.82, 0.197, 0.044, 0x175780)
  box(0, 1.039, -d - 0.016, 1.854, 0.207, 0.04, 0x175780)
  box(0, 2.256, d + 0.044, 1.5, 0.253, 0.024, trim)
  // Roof-mounted condenser, rounded by tapered sections.
  add(shell([[-1.78, 0.626, 2.528, 2.659], [-1.62, 0.712, 2.528, 2.728],
    [0.72, 0.712, 2.528, 2.728], [1.02, 0.641, 2.528, 2.642]]), silver)
  for (let i = 0; i < 9; i++) box(0, 2.735, -1.43 + i * 0.22, 1.23, 0.013, 0.073, trim)
  for (const s of [-1, 1]) {
    box(s * 0.355, 1.269, d + 0.048, 0.624, 0.021, 0.017, trim, 0, s * 0.126)
    box(s * 0.612, 1.262, d + 0.048, 0.033, 0.156, 0.021, trim, 0, -s * 0.57)
    for (const end of [-1, 1]) {
      const red = end < 0
      const path = [[0.429, 0.803], [0.906, 0.844], [0.923, 0.784], [0.88, 0.57], [0.543, 0.57]]
      insert(end * (d + 0.009), path.map(([x, y]) => [s * x, y]), red ? 0x6e0c16 : trim)
      box(s * 0.716, 0.614, end * (d + 0.014), 0.29, 0.021, 0.009, red ? 0xf94231 : chrome)
      box(s * 0.787, 2.327, end * (d + 0.044), 0.116, 0.036, 0.012, red ? 0xf94231 : 0xffbf60)
      box(s * 0.764, 0.339, end * (d + 0.009), 0.253, 0.089, 0.029, trim)
      box(s * 0.764, 0.339, end * (d + 0.027), 0.219, 0.042, 0.02, red ? 0xd42325 : chrome)
    }
    const z = s * d
    box(0, 0.319, z, 1.134, 0.14, 0.042, trim)
    box(0, 0.492, z + s * 0.027, 0.496, 0.16, 0.035, trim)
    box(0, 0.731, z + s * 0.008, 0.834, 0.183, 0.017, trim)
    for (let i = 0; i < 4; i++) box(0, 0.667 + i * 0.042, z + s * 0.019, 0.773, 0.012, 0.014, chrome)
    box(0, 0.722, z + s * 0.032, 0.094, 0.095, 0.018, chrome)
    box(0, 0.229, z, 1.544, 0.066, 0.059, 0x23567a)
  }
  return [paint.result(), details.result()]
}

function wheelMesh() {
  const wheel = parts()
  // Profile in tyre radii. +X is always the outboard face, with the whole
  // wheel mirrored and spun by the same instance transform as before.
  function turn(profile, color, segments = 20) {
    const g = new T.LatheGeometry(profile.map(([r, x]) => new T.Vector2(r, x)), segments)
    wheel.add(g.rotateZ(-PI / 2), color)
  }
  turn([[0.64, -0.29], [0.90, -0.31], [1, -0.16],
    [1, 0.173], [0.977, 0.227], [0.917, 0.275], [0.75, 0.285], [0.66, 0.254]], 0x11151b)
  turn([[0.838, 0.284], [0.811, 0.287]], 0x282b31)
  turn([[0.66, -0.285], [0.66, 0.25], [0.625, 0.268], [0.574, 0.178]], chrome)
  turn([[0.58, 0.184], [0.44, 0.18]], 0x131920)
  turn([[0.464, 0.183], [0.154, 0.19]], 0x596066)
  turn([[0.193, 0.167], [0.179, 0.254], [0.078, 0.263]], silver, 10)
  turn([[0.08, 0.264], [0, 0.264]], trim, 10)
  for (let i = 0; i < 5; i++) {
    const a = (2 * PI * i) / 5
    const spoke = (r, offset, angle, length, width, x, color) => {
      wheel.box(x, r * Math.cos(a + offset), r * Math.sin(a + offset), 0.041, length, width, color, a + angle)
    }
    spoke(0.259, 0.04, 0.13, 0.283, 0.128, 0.218, 0x68727c)
    for (const s of [-1, 1]) {
      spoke(0.418, 0.055 + s * 0.139, 0.114 + s * 0.287, 0.451, 0.072, 0.232, s < 0 ? chrome : 0x939fa7)
    }
    spoke(0.132, 0, 0, 0.044, 0.044, 0.256, trim)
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

function vehicleMeshes(scene, kit, cars, surfaceHeight, slope, hillside) {
  for (const car of cars) {
    if (car.model.create) car.drawModel = car.model.create(scene, kit, car)
  }
  const featured = cars.find((c) => c.type === 'm4' && !c.drawModel)
  const coupe = featured && createM4(scene, kit, featured)
  for (const car of cars) if (exoticModels[car.type]) car.drawExotic = createExotic(scene, kit, car)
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
  // Distant traffic shares one instanced silhouette per design. Keep the
  // articulated Blender meshes for close views, including every cockpit.
  for (const model of new Set(cars.filter((c) => c.drawModel).map((c) => c.model))) {
    const group = cars.filter((c) => c.model === model)
    const far = batch(model.badge + '-far', distantVehicle(model), metal, group.length, false)
    for (const car of group) car.distant = far
  }
  for (const type of Object.keys(models)) {
    if (type === 'm4' || exoticModels[type]) continue
    const group = cars.filter((c) => c.type === type)
    if (!group.length) continue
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
      car.position.set(b.x, chassisHeight(surfaceHeight, b) + (car.lift || 0), b.z)
      if (hillside) b.y = car.position.y
      car.yaw = Math.atan2(Math.sin(b.rot), -Math.cos(b.rot))
      transform.position.copy(car.position)
      transform.rotation.set(
        -slope(b.x, b.z) * Math.cos(b.rot),
        b.rot,
        slope(b.x, b.z) * Math.sin(b.rot),
        'YXZ',
      )
      if (hillside) {
        const c = Math.cos(b.rot), s = Math.sin(b.rot)
        const tilt = (dx, dz) => Math.atan((surfaceHeight(b.x+dx, b.z+dz) - surfaceHeight(b.x-dx, b.z-dz)) / 2)
        transform.rotation.x = -tilt(s, c)
        transform.rotation.z = tilt(c, -s)
      }
      transform.updateMatrix()
      part(shade, si++, 0, 0.021, 0, 0, 0, m.w * 1.45, 1, m.d * 1.225)
      if (car === featured || car.drawExotic) {
        if (car === featured) coupe(time, camera)
        else car.drawExotic(time, camera)
        continue
      }
      const far = camera?.position && camera.position.distanceToSquared(car.position) > 95 ** 2
      if (car.drawModel) {
        car.drawModel(time, camera, far, transform.rotation)
        if (!far) continue
      }
      if (far) {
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
