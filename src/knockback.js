import { MathUtils, Vector3, Quaternion, Euler } from 'three'
import campus from './osm.json' with { type: 'json' }
import { clearPath } from './encounters.js'
import { inside } from './grounds.js'
import { inNorthPlaza } from './northGate.js'
import { inDonghai } from './donghai.js'
import { moveWithCollisions } from './walker.js'

const { smoothstep, clamp } = MathUtils
const floorAt = (p, terrain, x, z) => p.floor ?? terrain(x, z) + 0.004
function onLand(x, z) {
  if (inside(x, z, campus.water[0].points)) return false
  return (
    inside(x, z, campus.boundary) ||
    inNorthPlaza(x, z) ||
    inDonghai(x, z) ||
    (z >= 290 && z < 331 && x > -42 && x < 36)
  )
}

export function shortRecoil(p, origin, yaw, colliders, terrain) {
  const back = origin.clone()
  moveWithCollisions(back, -0.37 * Math.sin(yaw), -0.37 * Math.cos(yaw), colliders)
  const height = floorAt(p, terrain, back.x, back.z)
  if (!(p.permitted ?? onLand)(back.x, back.z) || Math.abs(height - origin.y) > 0.22) return new Vector3()
  return back.sub(origin)
}

// Trace the whole flight on the walking surface. Leave room beyond the hips
// for the shoulders to roll, and retain the reverse path for walking back.
function clearance(p, direction, range, walls, terrain) {
  const origin = p.position
  const point = new Vector3()
  const samples = Math.ceil((range + 0.62) / 0.12)
  let previous = origin.y
  for (let i = 1; i <= samples; i++) {
    const d = ((range + 0.62) * i) / samples
    const x = origin.x + direction.x * d,
      z = origin.z + direction.z * d
    const y = floorAt(p, terrain, x, z)
    point.set(x, y, z)
    moveWithCollisions(point, 0, 0, walls)
    if (point.x !== x || point.z !== z || !(p.permitted ?? onLand)(x, z) || Math.abs(y - previous) > 0.22)
      return Math.max(0, d - 0.74)
    previous = y
  }
  return range
}

// The drive controller calls this on actual substep contact. A sideways
// component puts the landing outside the car's path even for a central hit.
export function launch(p, source, car, colliders, terrain, hit = 'kick') {
  if (p.airborne || p.action?.kind === 'fall') return false
  const origin = p.position.clone()
  const speed = car ? Math.abs(car.speed) : 0
  if (car && (!car.body.driven || speed < 3.2 || p.floor !== undefined)) return false
  const from = car ? { x: source.x, y: car.position.y, z: source.z } : source
  if (Math.abs(from.y - origin.y) > 0.85 || !clearPath(from, origin, colliders, car?.body)) return false
  const bike = !!car?.bike
  const power = clamp((speed - 3.2) / (bike ? 2.76 : 7.6), 0, 1)
  const punch = !car && hit === 'hit'
  const reach = bike ? 1.32 + power * 1.18 : car ? 2.9 + power * 6.6 : punch ? 0.97 : 1.85
  const walls = colliders.filter(
    (b) => b !== car?.body && Math.abs(b.x - origin.x) + Math.abs(b.z - origin.z) < b.w + b.d + 22,
  )
  const offset = new Vector3()
  if (car) {
    const c = Math.cos(source.rot),
      s = Math.sin(source.rot)
    const lateral = (origin.x - from.x) * c - (origin.z - from.z) * s
    const side = Math.sign(lateral) || (p.index % 2 ? 1 : -1)
    const forward = Math.sign(car.speed)
    // Try the near shoulder first. If a wall is in the way, prefer a shorter
    // sideways roll on the same side before considering the far shoulder.
    for (const turn of [side * 0.46, side * 1.06, -side * 0.61, -side * 1.15]) {
      const angle = source.rot + turn * forward
      const dir = new Vector3(Math.sin(angle) * forward, 0, Math.cos(angle) * forward)
      const d = clearance(p, dir, reach, walls, terrain)
      if (Math.abs(lateral + Math.sin(turn) * d) < car.body.w / 2 + 0.62) continue
      if (d > offset.length()) offset.copy(dir).multiplyScalar(d)
      if (d === reach) break
    }
  } else {
    offset.subVectors(origin, from).setY(0).normalize()
    offset.multiplyScalar(clearance(p, offset, reach, walls, terrain))
  }
  if (offset.lengthSq() < 0.28 ** 2) return false
  // A punch tips the person back about their heels, with no upward launch.
  const apex = bike ? 0.19 + power * 0.21 : car ? 0.89 + power * 1.91 : punch ? 0 : 0.54
  const flight = punch ? 0.58 : Math.sqrt((8 * apex) / 9.81)
  const riseAt = flight + 2.28 + 0.08 * (p.index % 3)
  const yaw = Math.atan2(-offset.x, -offset.z)
  // Preserve a route interrupted by another reaction without accumulating
  // permanent drift on the running lanes or in a doorway.
  if (p.action?.origin && p.action.origin.distanceToSquared(origin) > 0.0001) p.rejoin.push(p.action.origin)
  p.rejoin.push(origin)
  p.airborne = true
  p.motion = 0
  p.action = {
    kind: 'fall',
    origin,
    offset,
    yaw,
    apex,
    flight,
    roll: !bike && speed >= 5.2,
    riseAt,
    duration: riseAt + 1.24,
    slope: 0,
    footprint: { x: 0, z: 0, w: 0.62, d: 1.77, rot: yaw },
    elapsed: 0,
    lift: 0,
    landing: 1,
  }
  return true
}

export function advanceFlight(p, dt, surfaceHeight, vehicles) {
  const a = p.action
  a.elapsed += dt
  const u = Math.min(1, a.elapsed / a.flight)
  a.lift = 4 * a.apex * u * (1 - u)
  const pos = p.position
  // A vehicle can move into the landing area after launch. Shorten the
  // trajectory along the already checked segment rather than displacing the
  // pedestrian through a nearby wall or into the water.
  if (u > 0.5 && p.airborne && vehicles.length) {
    const step = 0.15 / a.offset.length()
    for (let t = a.landing; t >= 0; t -= step) {
      pos.copy(a.origin).addScaledVector(a.offset, t)
      const x = pos.x,
        z = pos.z
      moveWithCollisions(pos, 0, 0, vehicles, 0.46)
      if (x === pos.x && z === pos.z) {
        a.landing = t
        break
      }
    }
  }
  const progress = a.apex ? u : smoothstep(u, 0, 1)
  pos.copy(a.origin).addScaledVector(a.offset, Math.min(progress, a.landing))
  pos.y = floorAt(p, surfaceHeight, pos.x, pos.z) + a.lift
  // Once down, keep the body fixed on the surface. It still blocks movement
  // and cannot receive another attack until the whole get-up has finished.
  if (u === 1 && p.airborne) {
    p.airborne = false
    const dx = Math.sin(a.yaw) * 0.61,
      dz = Math.cos(a.yaw) * 0.61
    const head = floorAt(p, surfaceHeight, pos.x - dx, pos.z - dz)
    const feet = floorAt(p, surfaceHeight, pos.x + dx, pos.z + dz)
    a.slope = clamp(Math.atan2(head - feet, 1.22), -0.32, 0.32)
    a.footprint.x = pos.x
    a.footprint.z = pos.z
  }
  if (!p.airborne) a.footprint.d = 1.77 - 1.15 * smoothstep(a.elapsed, a.riseAt, a.duration)
  if (a.elapsed >= a.duration) {
    p.airborne = false
    p.action = null
  }
}

// Pose changes are applied after the idle clip. Rotate about the pelvis, not
// the feet, and restore all affected joints before the actor is reused.
export function createFallPose(root) {
  const skin = root.getObjectByName('casual-walker')
  const shadow = root.children.find((o) => o.isMesh && o.geometry.type === 'PlaneGeometry')
  const hips = root.getObjectByName('hips')
  const bag = root.getObjectByName('Daypack')
  const names = ['hips', 'spine', 'chest', 'head']
  for (const side of ['_L', '_R']) {
    for (const limb of ['thigh', 'calf', 'upperarm', 'forearm']) names.push(limb + side)
  }
  const joints = names.map((name) => [root.getObjectByName(name), new Quaternion()])
  const rotation = new Quaternion(),
    angles = new Euler(),
    point = new Vector3()
  let applied = false,
    originalY = 0
  const packDepth = bag?.scale.z
  const shadowSize = shadow?.scale.clone()
  function reset() {
    if (!applied) return
    for (const [bone, saved] of joints) bone.quaternion.copy(saved)
    hips.position.y = originalY
    if (bag) bag.scale.z = packDepth
    if (shadow) {
      shadow.position.y = 0.012
      shadow.scale.copy(shadowSize)
    }
    applied = false
  }
  function apply(p) {
    const a = p.action
    if (a?.kind !== 'fall' || !hips || !skin) return
    applied = true
    originalY = hips.position.y
    for (const [bone, saved] of joints) saved.copy(bone.quaternion)
    const f = Math.min(1, a.elapsed / a.flight)
    const rise = clamp((a.elapsed - a.riseAt) / (a.duration - a.riseAt), 0, 1)
    const turn = smoothstep(f, 0, 1)
    const sit = smoothstep(rise, 0, 0.56)
    const stand = smoothstep(rise, 0.47, 1)
    const side = p.index % 2 ? 1 : -1
    const airborne = Math.sin(Math.PI * f) * (a.apex ? 1 : 0.35)
    const brace = smoothstep(f, 0, 0.36) * (1 - stand)
    const tuck = brace * (0.08 + 0.7 * airborne + 0.94 * sit)
    const grade = a.slope * (turn - sit)
    const tilt = -Math.PI * (0.5 * (turn - sit) + (a.roll ? 2 * turn : 0)) + grade
    hips.quaternion.premultiply(
      rotation.setFromEuler(angles.set(tilt, 0, side * (0.28 * airborne + 0.055 * brace), 'ZXY')),
    )
    joints[1][0].rotateX(0.48 * tuck)
    joints[2][0].rotateX(0.36 * tuck)
    joints[3][0].rotateX(0.11 * brace + 0.19 * tuck)
    for (const s of [-1, 1]) {
      const n = s < 0 ? 4 : 8
      const bend = (0.12 + 0.125 * s * side) * brace * (1 - sit)
      joints[n][0].rotateX(tuck * (1.13 + s * side * 0.22) + bend)
      joints[n + 1][0].rotateX(-1.68 * tuck - 1.9 * bend - 0.07 * brace * (1 - sit))
      joints[n + 2][0].rotateZ(-s * (0.43 * brace + 0.62 * airborne))
      joints[n + 2][0].rotateX(0.05 * brace + 0.43 * airborne - 0.45 * sit * brace)
      joints[n + 3][0].rotateX(0.08 * brace + 0.91 * airborne - 0.32 * sit * brace)
    }
    const down = smoothstep(f, 0.63, 1) * (1 - sit)
    if (bag) bag.scale.z = packDepth * (1 - 0.51 * down)
    if (shadow) {
      shadow.position.y = 0.012 - a.lift / p.height
      shadow.scale.set(1 + 0.19 * down, 1, 1 + 1.19 * down)
    }
    if (a.apex && f < 0.46) return
    // Plant the lowest part of the skinned body as it rolls onto the ground.
    // Sampling a subset of vertices keeps this cheap for simultaneous falls.
    root.updateMatrixWorld(true)
    let low = Infinity
    const slope = Math.tan(grade)
    for (let i = 0; i < skin.geometry.attributes.position.count; i += 43) {
      skin.getVertexPosition(i, point)
      low = Math.min(low, point.y + slope * point.z)
    }
    for (const sole of Object.values(skin.userData.soles ?? {}))
      for (const i of sole) {
        skin.getVertexPosition(i, point)
        low = Math.min(low, point.y + slope * point.z)
      }
    hips.position.y += (0.015 * brace - low) * (a.apex ? smoothstep(f, 0.46, 1) : smoothstep(f, 0, 0.2))
  }
  return { reset, apply }
}
