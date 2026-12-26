import { Vector3 } from 'three'
import { contactAt, durations } from './gestures.js'
import { moveWithCollisions } from './walker.js'

// Test the line from the player's chest to the target, including rotated walls.
export function clearPath(a, b, obstacles, except = null) {
  for (const wall of obstacles) {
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
  for (const { position: p } of people) {
    if (Math.abs(p.y - pos.y) > 0.9) continue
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
    carPin = document.getElementById('vehiclePin')
  const projection = new Vector3()
  function pin(el, p, offset, camera) {
    projection.copy(p).addScaledVector(up, offset).project(camera)
    el.hidden = Math.abs(projection.x) > 0.94 || Math.abs(projection.y) > 0.93 || Math.abs(projection.z) > 1
    el.style.left = 50 * (1 + projection.x) + '%'
    el.style.top = 50 * (1 - projection.y) + '%'
  }
  const up = new Vector3(0, 1, 0)
  function begin(kind, yaw) {
    if (action && !(kind === 'punch' && action.kind === 'wave')) return
    const target = targetFor(pos, yaw, peds.people, walls)
    action = {
      kind,
      time: 0,
      target,
      angle: target ? Math.atan2(target.position.x - pos.x, pos.z - target.position.z) : yaw,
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
    a.time += dt
    if (a.time >= durations[a.kind]) {
      action = null
      return
    }
    const p = a.target
    if (a.done || a.time < (a.kind === 'wave' ? 0.25 : contactAt)) return
    a.done = true
    const greeting = a.kind === 'wave'
    if (p && pos.distanceTo(p.position) < (greeting ? 6.24 : 1.13) && clearPath(pos, p.position, walls)) {
      peds.react(p, greeting ? 'wave' : 'hit', pos)
      phrase = greeting
        ? ['你好呀！', '嗨，同学！', '一起去湖边吧！', '今天风真舒服！'][p.name.charCodeAt(0) % 4]
        : '哎呀！'
      clock = greeting ? 1.95 : 0.78
      subject = p
    } else if (!greeting) notify(p ? '距离太远，再走近些' : '挥拳 · 前方无人')
    else notify('挥手 · 面向附近的同学可收到回应')
  }
  function draw(camera, yaw, enabled, vehicle) {
    banner.hidden = carPin.hidden = true
    if (!enabled) return
    const p = clock > 0 ? subject : targetFor(pos, yaw, peds.people, walls)
    if (p && clearPath(pos, p.position, walls)) {
      const content = clock > 0 ? phrase : p.name + '  ·  ' + pos.distanceTo(p.position).toFixed(1) + ' m'
      if (banner.textContent !== content) banner.textContent = content
      banner.classList.toggle('reply', clock > 0)
      banner.classList.toggle('impact', clock > 0 && phrase === '哎呀！')
      pin(banner, p.position, 2.03, camera)
    }
    if (vehicle) {
      carPin.textContent = vehicle.bike ? '单车' : '可驾驶'
      pin(carPin, vehicle.position, vehicle.bike ? 1.42 : 2.04, camera)
    }
  }
  return {
    get action() {
      return action
    },
    tick,
    begin,
    cancel,
    draw,
  }
}
