import { below, sameLevel } from './garage.js'
import { Vector3 } from 'three'
import { contactAt, durations, kickContact, kickLift, kickTravel } from './gestures.js'
import { moveWithCollisions } from './walker.js'

// Test the line from the player's chest to the target, including rotated walls.
export function clearPath(a, b, obstacles, except = null) {
  const lower = below(a.x, a.z, a.y)
  for (const wall of obstacles) {
    if (!sameLevel(wall, lower)) continue
    if (
      wall === except ||
      wall.h < a.y + 1 ||
      Math.abs(a.x - wall.x) + Math.abs(a.z - wall.z) > wall.w + wall.d + 18
    )
      continue
    const c = Math.cos(wall.rot || 0),
      s = Math.sin(wall.rot || 0)
    const x = a.x - wall.x,
      z = a.z - wall.z,
      dx = b.x - a.x,
      dz = b.z - a.z
    let lo = 0,
      hi = 1
    for (const [p, v, d] of [
      [x * c - z * s, dx * c - dz * s, wall.w / 2],
      [x * s + z * c, dx * s + dz * c, wall.d / 2],
    ]) {
      if (Math.abs(v) < 1e-6) {
        if (Math.abs(p) > d) {
          lo = 2
          break
        }
      } else {
        const t1 = (-d - p) / v,
          t2 = (d - p) / v
        lo = Math.max(lo, Math.min(t1, t2))
        hi = Math.min(hi, Math.max(t1, t2))
      }
      if (hi < lo) break
    }
    if (hi >= lo) return false
  }
  return true
}
export function targetFor(pos, yaw, people, walls, range = 5.8) {
  let result = null,
    best = -Infinity
  for (const p of people) {
    if (p.airborne || p.action?.kind === 'fall') continue
    const dx = p.position.x - pos.x,
      dz = p.position.z - pos.z,
      d = Math.hypot(dx, dz)
    if (d > range || d < 0.01 || Math.abs(p.position.y - pos.y) > 0.82) continue
    const facing = (dx * Math.sin(yaw) - dz * Math.cos(yaw)) / d
    if (facing < 0.2) continue
    const score = facing - 0.24 * d + (d <= 1.14 ? 1 : 0)
    if (score > best && clearPath(pos, p.position, walls)) {
      result = p
      best = score
    }
  }
  return result
}
export function separatePeople(pos, people, walls) {
  for (const { position: p, airborne, action } of people) {
    if (airborne || Math.abs(p.y - pos.y) > 0.9) continue
    if (action?.kind === 'fall') {
      if (p.distanceToSquared(pos) > 2.56) continue
      moveWithCollisions(pos, 0, 0, [action.footprint], 0.34)
      moveWithCollisions(pos, 0, 0, walls)
      continue
    }
    const dx = pos.x - p.x,
      dz = pos.z - p.z,
      d = Math.hypot(dx, dz)
    if (d < 0.685)
      moveWithCollisions(pos, d ? dx * (0.685 / d - 1) : 0.685, d ? dz * (0.685 / d - 1) : 0, walls)
  }
}
export function encounters(peds, pos, walls, notify) {
  let action = null,
    phrase = '',
    clock = 0,
    subject = null
  const banner = document.getElementById('callout'),
    carPin = document.getElementById('vehiclePin'),
    hostPin = document.getElementById('hostPin')
  const tags = document.getElementById('strollPins')
  const friends = peds.people.filter(p => p.strollGroup)
  const groupTitle = friends.map(p => p.name).join(' · ')
  const labels = tags && friends.map(() => {
    const label = document.createElement('span')
    tags.append(label)
    return label
  })
  const projection = new Vector3()
  function pin(el, p, offset, camera) {
    projection.copy(p).addScaledVector(up, offset).project(camera)
    el.hidden = Math.abs(projection.x) > 0.94 || Math.abs(projection.y) > 0.93 || Math.abs(projection.z) > 1
    el.style.left = 50 * (1 + projection.x) + '%'
    el.style.top = 50 * (1 - projection.y) + '%'
  }
  const up = new Vector3(0, 1, 0)
  function labelFriends(camera) {
    if (friends.length !== 3 || friends[1].position.distanceToSquared(pos) > 14 ** 2) return
    if (!clearPath(pos, friends[1].position, walls)) return
    let last = Infinity, crowded = false
    for (const [i, p] of friends.entries()) {
      const el = labels[i]
      pin(el, p.position, 1.81 * p.height + .01, camera)
      if (!p.rendered || p.airborne || p.action?.kind === 'fall' || (clock > 0 && subject === p)) el.hidden = true
      if (el.hidden) continue
      if (el.textContent !== p.name) el.textContent = p.name
      if (Math.abs(projection.x - last) * innerWidth < 90) crowded = true
      last = projection.x
    }
    if (crowded && !labels[1].hidden && friends.every(p => p.link > .9)) {
      labels[0].hidden = labels[2].hidden = true
      labels[1].textContent = groupTitle
    }
    return true
  }
  function begin(kind, yaw) {
    const kick = kind === 'kick'
    if (action && !((kind === 'punch' || kick) && action.kind === 'wave')) return
    const target = targetFor(pos, yaw, peds.people, walls)
    action = {
      kind,
      time: 0,
      target,
      angle: target ? Math.atan2(target.position.x - pos.x, pos.z - target.position.z) : yaw,
      contact: kick ? kickContact : kind === 'wave' ? 0.25 : contactAt,
    }
    if (kick) {
      const distance = target ? pos.distanceTo(target.position) : Infinity
      // Leave room for the extended leg. Close targets need very little travel.
      action.distance = Math.min(1.7, Math.max(0, distance - 0.97) / kickTravel(kickContact))
      action.lift = action.advance = 0
    }
  }
  function cancel() {
    action = subject = null
    clock = 0
    banner.hidden = carPin.hidden = true
  }
  function tick(dt) {
    clock = Math.max(0, clock - dt)
    if (!action) return
    const a = action
    const prev = a.time
    a.time += dt
    if (a.time >= durations[a.kind]) {
      action = null
      return
    }
    if (a.kind === 'kick') {
      a.advance = a.distance * (kickTravel(a.time) - kickTravel(prev))
      a.lift = kickLift(a.time)
      if (a.target && a.time < 0.19)
        a.angle = Math.atan2(a.target.position.x - pos.x, pos.z - a.target.position.z)
    }
  }
  // Called once the player displacement has been resolved against the world.
  // A blocked leap must never cause a hit at the intended landing position.
  function resolve() {
    const a = action
    if (!a || a.done || a.time < a.contact) return
    const p = a.target
    a.done = true
    const greeting = a.kind === 'wave'
    const kick = a.kind === 'kick'
    if (kick && p) {
      const dx = p.position.x - pos.x,
        dz = p.position.z - pos.z,
        forward = dx * Math.sin(a.angle) - dz * Math.cos(a.angle),
        lateral = dx * Math.cos(a.angle) + dz * Math.sin(a.angle)
      if (forward < 0.34 || Math.abs(lateral) > 0.63) return notify('飞踢 · 目标已移开')
    }
    if (
      p &&
      !p.airborne &&
      p.action?.kind !== 'fall' &&
      Math.abs(p.position.y - pos.y) <= 0.82 &&
      pos.distanceTo(p.position) < (greeting ? 6.24 : kick ? 1.28 : 1.13) &&
      clearPath(pos, p.position, walls)
    ) {
      if (peds.react(p, greeting ? 'wave' : kick ? 'kick' : 'hit', pos) === false) return
      phrase = greeting
        ? p.greeting ?? ['你好呀！', '嗨，同学！', '一起去湖边吧！', '今天风真舒服！'][p.name.charCodeAt(0) % 4]
        : kick
          ? '哇！'
          : '哎呀！'
      clock = greeting ? 1.95 : kick ? 1.05 : 0.78
      subject = p
    } else if (!greeting) notify(p ? '距离太远，再走近些' : kick ? '飞踢 · 前方无人' : '挥拳 · 前方无人')
    else notify('挥手 · 面向附近的同学可收到回应')
  }
  function draw(camera, yaw, enabled, vehicle) {
    banner.hidden = carPin.hidden = true
    if (hostPin) hostPin.hidden = true
    if (tags) {
      const hidden = !enabled || !labelFriends(camera)
      if (tags.hidden !== hidden) tags.hidden = hidden
    }
    if (!enabled) return
    const host = hostPin && peds.speaker?.(pos, 15)
    if (host && !(clock > 0 && subject === host)) {
      const label = (host.contact?.role ?? '迎新志愿者') + ' · ' + host.name
      if (hostPin.lastChild.nodeValue !== label) hostPin.lastChild.nodeValue = label
      pin(hostPin, host.position, 2.01, camera)
    }
    const p = clock > 0 ? subject : targetFor(pos, yaw, peds.people, walls)
    if (p && (clock > 0 || (p !== host && !p.strollGroup)) && clearPath(pos, p.position, walls)) {
      const content = clock > 0 ? phrase : p.name + '  ·  ' + pos.distanceTo(p.position).toFixed(1) + ' m'
      if (banner.textContent !== content) banner.textContent = content
      banner.classList.toggle('reply', clock > 0)
      banner.classList.toggle('impact', clock > 0 && (phrase === '哎呀！' || phrase === '哇！'))
      const fall = p.action?.kind === 'fall' ? p.action : null
      const height = p.strollGroup ? 1.8 * p.height : 2.03
      pin(banner, p.position, fall ? 2.03 - 1.35 * Math.min(fall.elapsed / fall.flight, 1) : height, camera)
    }
    if (vehicle) {
      carPin.textContent = vehicle.model?.label ?? (vehicle.kayak
        ? vehicle.name
        : vehicle.bike
          ? '单车'
          : vehicle.type === 'm4'
            ? '郭少的 M4'
            : vehicle.body.autonomous
              ? '可接管'
              : vehicle.drawExotic ? vehicle.name : '可驾驶')
      pin(
        carPin,
        vehicle.position,
        vehicle.kayak ? 0.77 : vehicle.bike ? 1.42 : Math.max(2.04, vehicle.body.h + 0.38),
        camera,
      )
    }
  }
  return {
    get action() {
      return action
    },
    tick,
    resolve,
    begin,
    cancel,
    draw,
  }
}
