import { Color, Vector3 } from 'three'
import { local } from './kit.js'
import { fieldPoint } from './stadium.js'
import { launch } from './knockback.js'
import { moveWithCollisions } from './walker.js'

// Routes join the centre of each door to its nearest clear approach. The
// canteen-library route passes through the student centre and the courtyard.
const breakfast = [
  [98, -284],
  [90, -200],
  [90, -90],
  [39, -89],
  [37, -87],
]
const course = [
  [37, -87],
  [79, -46],
  [130, 0],
  [177, 36],
  [186, 103],
  [226, 106],
  [227, 105],
]
const study = [
  [37, -87],
  [9, -52],
  [0, -33],
  [-1, 31],
  [0, 37],
]
const sports = [
  [0, 37],
  [9, 53],
  [65, 44],
  [76, 35],
  [195, -18],
  [198, -21],
]
const lakeside = [
  [198, -21],
  [185, 38],
  [186, 103],
  [222, 122],
]
const steps = [[98, -159], fieldPoint(-40, 60), fieldPoint(-40, 49)]
const evening = [[222, 122], [186, 102], [176, 28], [127, -23], ...steps, fieldPoint(-24, 49)]

const agenda = [
  [0, 'dorm', '宿舍休息'],
  [7.5, 'canteen', '吃早饭', breakfast],
  [8.5, 'teaching', '上课', course],
  [12, 'canteen', '吃午饭', [...course].reverse()],
  [14, 'library', '查阅资料', study],
  [17.5, 'sport', '社团训练', sports],
  [19, 'lake', '湖边散步', lakeside],
  [21.25, 'track', '操场夜走', evening],
  [
    22.75,
    'dorm',
    '回寝室',
    [...steps].reverse().concat([
      [90, -203],
      [98, -284],
    ]),
  ],
]

export function makeDayRoute(entries, slot, storm = false) {
  const stops = [],
    path = []
  let distance = 0,
    previous
  function append([x, z]) {
    const last = path.at(-1)
    if (last?.x === x && last.z === z) return
    if (last) distance += Math.hypot(x - last.x, z - last.z)
    path.push({ x, z, distance })
  }
  const offset = (slot - 2) * 0.133
  for (const [hour, kind, activity, points] of agenda) {
    const studyIn = storm && hour >= 7 && hour < 12
    const entry = entries.find((e) => e.kind === (studyIn ? 'dorm' : kind))
    const where = entry?.name ?? (kind === 'track' ? '体育场' : '启真湖北岸')
    const localPoint = (u, v) =>
      kind === 'track' ? fieldPoint(20 + u, 49) : entry ? local(entry.x, entry.z, entry.rot, u, v) : [222 + u, 122 - v]
    const hall = localPoint(0, -2.5)
    if (previous) {
      append(previous)
      if (!studyIn) (storm && hour === 12 ? breakfast : points).forEach(append)
      append(hall)
    }
    append(localPoint((slot - 2) * (kind === 'canteen' ? 1.01 : 2.12), -2.5))
    const arrival = hour ? hour + offset : 0
    const depart = hour
      ? arrival - (hour === 8.5 ? 0.38 : Math.min(0.92, 0.38 + (distance - stops.at(-1).distance) / 700))
      : 0
    stops.push({
      where,
      activity: studyIn ? '停课 · 宿舍自习' : activity,
      entry,
      distance,
      hour: arrival,
      depart,
      yaw: entry?.rot ?? 0,
    })
    previous = hall
  }
  function timetable(now) {
    const hour = ((now % 24) + 24) % 24
    const i = stops.findLastIndex((s) => s.depart <= hour)
    const stop = stops[i]
    if (hour >= stop.hour) {
      const queue = stop.activity === '吃午饭' && hour - stop.hour < 0.62
      return {
        ...stop,
        activity: queue ? '午餐排队' : stop.activity,
        yaw: queue ? stop.yaw - Math.PI / 2 : stop.yaw,
        moving: false,
      }
    }
    const before = stops[i - 1].distance
    return {
      ...stop,
      moving: true,
      distance: before + ((stop.distance - before) * (hour - stop.depart)) / (stop.hour - stop.depart),
    }
  }
  function sample(m, out) {
    let i = 1
    while (i < path.length - 1 && m > path[i].distance) i++
    const a = path[i - 1],
      b = path[i],
      t = (m - a.distance) / (b.distance - a.distance)
    out.x = a.x + (b.x - a.x) * t
    out.z = a.z + (b.z - a.z) * t
    return Math.atan2(b.x - a.x, b.z - a.z)
  }
  return { path, stops, sample, timetable, distance }
}

// Join the existing pedestrian pool to share the student skeleton, rendering
// budget, umbrella attachment, greeting, knockdown and recovery behaviour.
export function registerStudent({ people, entries, colliders, surfaceHeight, today }, profile, slot) {
  let storm = false,
    route = makeDayRoute(entries, slot)
  const p = {
    name: profile.name,
    index: people.length,
    look: profile.look,
    face: profile.face,
    gear: slot % 2 ? 'bag' : '',
    shirt: new Color(profile.color),
    height: [0.94, 1, 0.96, 1.013, 0.95][slot],
    width: 0.978,
    idleTime: 1.6 * slot,
    position: new Vector3(),
    distance: slot * 0.29,
    heading: 0,
    yaw: 0,
    motion: 0,
    speed: 0,
    wait: 0,
    airborne: false,
    action: null,
    rejoin: [],
  }
  p.carImpact = (car, probe) => launch(p, probe, car, colliders, surfaceHeight)
  people.push(p)
  const target = new Vector3(),
    goal = new Vector3()
  let travelled,
    previousHour,
    pause = 0,
    activity
  function wait(seconds) {
    pause = seconds
  }
  function update(dt, now, player, vehicles) {
    if (p.action || p.rejoin.length) return
    const cancelled = today?.()?.kind === 'storm'
    if (cancelled !== storm) {
      storm = cancelled
      route = makeDayRoute(entries, slot, storm)
      previousHour = undefined
    }
    const choice = route.timetable(now)
    const manual = previousHour === undefined || Math.abs(now - previousHour) > 0.1
    previousHour = now
    if (manual) {
      travelled = choice.distance
      p.yaw = p.heading = route.sample(travelled, p.position)
      p.position.y = surfaceHeight(p.position.x, p.position.z) + 0.005
      pause = 0
    }
    const separation = p.position.distanceToSquared(player)
    pause = Math.max(0, pause - dt)
    const due = choice.distance
    let gap = due - travelled
    if (gap < -0.001) gap += route.distance
    const enRoute = gap > 0.025 || choice.moving
    activity = enRoute ? { ...choice, moving: true } : choice
    p.motion = 0
    if (pause > 0) {
      p.heading = Math.atan2(player.x - p.position.x, player.z - p.position.z)
      return
    }
    if (gap <= 0.001) {
      if (!enRoute) p.heading = choice.yaw
      return
    }
    // An hour of game time lasts forty seconds. Catch up along the route
    // outside the local scene and keep a normal cadence near the player.
    route.sample(due, goal)
    goal.y = p.position.y
    const away = separation > 65 ** 2 && goal.distanceToSquared(player) > 35 ** 2
    const amount = Math.min(gap, dt * (away ? 38 : 1.48 + slot * 0.053))
    let at = travelled + amount
    if (at > route.distance) at -= route.distance
    const yaw = route.sample(at, target)
    target.y = surfaceHeight(target.x, target.z) + 0.005
    if (target.distanceToSquared(player) < 0.82 ** 2 && target.distanceToSquared(player) < separation) return
    const { x, z } = target
    if (vehicles.length) moveWithCollisions(target, 0, 0, vehicles, 0.45)
    if (target.x !== x || target.z !== z) return
    p.heading = yaw
    p.motion = 1
    p.distance += amount
    p.position.copy(target)
    travelled = at
  }
  return {
    p,
    get route() {
      return route
    },
    update,
    wait,
    get activity() {
      return activity
    },
  }
}
