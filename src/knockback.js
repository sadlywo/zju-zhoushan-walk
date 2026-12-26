import { MathUtils, Vector3, Quaternion, Euler } from 'three'
import campus from './osm.json' with { type: 'json' }
import { clearPath } from './encounters.js'
import { inside } from './grounds.js'
import { inNorthPlaza } from './northGate.js'
import { moveWithCollisions } from './walker.js'

const { smoothstep, clamp } = MathUtils
const floorAt = (p, terrain, x, z) => p.floor ?? terrain(x, z) + 0.004
function onLand(x, z) {
  if (inside(x, z, campus.water[0].points)) return false
  return inside(x, z, campus.boundary) || inNorthPlaza(x, z) || (z >= 290 && z < 331 && x > -42 && x < 36)
}

export function shortRecoil(p, origin, yaw, colliders, terrain) {
  const back = origin.clone()
  moveWithCollisions(back, -0.37 * Math.sin(yaw), -0.37 * Math.cos(yaw), colliders)
  const height = floorAt(p, terrain, back.x, back.z)
  if (!onLand(back.x, back.z) || Math.abs(height - origin.y) > 0.22) return new Vector3()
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
    if (point.x !== x || point.z !== z || !onLand(x, z) || Math.abs(y - previous) > 0.22)
      return Math.max(0, d - 0.74)
    previous = y
  }
  return range
}

// The drive controller calls this on actual substep contact. A sideways
// component puts the landing outside the car's path even for a central hit.
export function launch(p, source, car, colliders, terrain) {
  if (p.airborne) return false
  const origin = p.position.clone()
  const speed = car ? Math.abs(car.speed) : 0
  if (car && (!car.body.driven || car.bike || speed < 3.2 || p.floor !== undefined)) return false
  const from = car ? { x: source.x, y: car.position.y, z: source.z } : source
  if (Math.abs(from.y - origin.y) > 0.85 || !clearPath(from, origin, colliders, car?.body)) return false
  const power = clamp((speed - 3.2) / 7.6, 0, 1)
  const reach = car ? 2.9 + power * 6.6 : 1.85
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
  const apex = car ? 0.89 + power * 1.91 : 0.54
  const flight = Math.sqrt((8 * apex) / 9.81)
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
    roll: speed >= 5.2,
    duration: flight + (car ? 1.14 : 0.89),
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
  if (u > 0.5 && vehicles.length) {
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
  pos.copy(a.origin).addScaledVector(a.offset, Math.min(u, a.landing))
  pos.y = floorAt(p, surfaceHeight, pos.x, pos.z) + a.lift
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
  function reset() {
    if (!applied) return
    for (const [bone, saved] of joints) bone.quaternion.copy(saved)
    hips.position.y = originalY
    if (shadow) shadow.position.y = 0.012
    applied = false
  }
  function apply(p) {
    const a = p.action
    if (!p.airborne || !hips || !skin) return
    applied = true
    originalY = hips.position.y
    for (const [bone, saved] of joints) saved.copy(bone.quaternion)
    const f = Math.min(1, a.elapsed / a.flight)
    const rise = clamp((a.elapsed - a.flight) / (a.duration - a.flight), 0, 1)
    const turn = smoothstep(f, 0, 1)
    const sit = smoothstep(rise, 0.15, 0.7)
    const stand = smoothstep(rise, 0.53, 1)
    const side = p.index % 2 ? 1 : -1
    const airborne = Math.sin(Math.PI * f)
    const brace = smoothstep(f, 0, 0.36) * (1 - stand)
    const tuck = brace * (0.41 + 0.56 * airborne + 0.61 * sit)
    const tilt = -Math.PI * (0.5 * (turn - sit) + (a.roll ? 2 * turn : 0))
    hips.quaternion.premultiply(
      rotation.setFromEuler(angles.set(tilt, 0, side * (0.34 * airborne + 0.2 * brace), 'ZXY')),
    )
    joints[1][0].rotateX(0.48 * tuck)
    joints[2][0].rotateX(0.36 * tuck)
    joints[3][0].rotateX(0.26 * brace)
    for (const s of [-1, 1]) {
      const n = s < 0 ? 4 : 8
      joints[n][0].rotateX(tuck * (1.13 + s * side * 0.22))
      joints[n + 1][0].rotateX(-1.68 * tuck)
      joints[n + 2][0].rotateZ(-s * (0.44 * brace + 0.62 * airborne))
      joints[n + 2][0].rotateX(-0.34 * brace + 0.59 * airborne)
      joints[n + 3][0].rotateX(-0.28 * brace + 1.06 * airborne)
    }
    if (shadow) shadow.position.y = 0.012 - a.lift / p.height
    if (f < 0.74) return
    // Plant the lowest part of the skinned body as it rolls onto the ground.
    // Sampling a subset of vertices keeps this cheap for simultaneous falls.
    root.updateMatrixWorld(true)
    let low = Infinity
    for (let i = 0; i < skin.geometry.attributes.position.count; i += 43)
      low = Math.min(low, skin.getVertexPosition(i, point).y)
    for (const sole of Object.values(skin.userData.soles ?? {}))
      for (const i of sole) low = Math.min(low, skin.getVertexPosition(i, point).y)
    hips.position.y += (0.02 * brace - low) * smoothstep(f, 0.74, 1)
  }
  return { reset, apply }
}
