import { MathUtils } from 'three'

// Sample the whole slide with the same footprint tests as riding. A low wall
// or the lake may cut it short, even if the proposed landing is on clear land.
function slide(body, car, probe, power, blocked) {
  const c = Math.cos(probe.rot),
    s = Math.sin(probe.rot)
  const side = Math.sign((body.x - probe.x) * c - (body.z - probe.z) * s) || 1
  const forward = Math.sign(car.speed)
  const range = 1.05 + 5.75 * power
  const steps = Math.ceil(range / 0.15)
  const test = { ...body }, options = { ignore: car.body }
  let best = { dx: 0, dz: 0, turn: 0, fraction: 0 }
  // Let the bike clear the bumper on either side, including in reverse.
  for (const angle of [side * 0.78, side * 1.23, -side * 0.91]) {
    const dx = range * (forward * s * Math.cos(angle) + c * Math.sin(angle))
    const dz = range * (forward * c * Math.cos(angle) - s * Math.sin(angle))
    const turn = forward * Math.sign(angle) * (0.3 + 1.45 * power)
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      test.x = body.x + dx * t
      test.z = body.z + dz * t
      test.rot = body.rot + turn * t
      test.w = MathUtils.lerp(body.w, 1.12, t)
      if (blocked(test, body, [], options)) break
      if (t > best.fraction) best = { dx: dx * t, dz: dz * t, turn: turn * t, fraction: t }
    }
    if (best.fraction === 1) break
  }
  const right = best.dx * Math.cos(body.rot) - best.dz * Math.sin(body.rot)
  return { ...best, sign: -(Math.sign(right) || side) }
}

// The pedal on the falling side can be anywhere in its stroke when a
// bicycle is parked. Bring that pedal and the grip to the ground together.
function restingPose(bike, sign) {
  if (bike.scooter) return { roll: sign * 1.42, lift: 0.21 }
  if (!bike.model) return { roll: sign * 1.38, lift: 0.123 }
  const pedal = 0.3125 + 0.172 * sign * Math.cos(bike.phase)
  const angle = Math.atan2(1.052 - pedal, 0.349 - 0.222)
  return { roll: sign * angle, lift: 0.222 * Math.sin(angle) - pedal * Math.cos(angle) }
}

export function createBikeImpacts(controls, height) {
  const sliding = new Set()
  function attach(bike) {
    const { body } = bike
    bike.lift = bike.roll = 0
    body.carImpact = (car, probe) => {
      if (body.driven || body.fallen) return
      const power = Math.min(1, Math.abs(car.speed) / 10.8)
      const path = slide(body, car, probe, power, controls.blocked)
      bike.fall = {
        ...path,
        ...restingPose(bike, path.sign),
        x: body.x,
        z: body.z,
        rot: body.rot,
        w: body.w,
        h: body.h,
        elapsed: 0,
        duration: 0.52 + power * 0.51,
        apex: 0.06 + power * 0.48,
      }
      body.fallen = true
      sliding.add(bike)
    }
  }
  function update(dt) {
    for (const bike of sliding) {
      const { body, fall } = bike
      fall.elapsed += dt
      const t = Math.min(1, fall.elapsed / fall.duration)
      const travel = 1 - (1 - t) ** 2.5
      body.x = fall.x + fall.dx * travel
      body.z = fall.z + fall.dz * travel
      body.rot = fall.rot + fall.turn * travel
      body.y = height(body.x, body.z, body.y)
      body.w = MathUtils.lerp(fall.w, 1.12, travel * fall.fraction)
      bike.position.set(body.x, body.y, body.z)
      bike.yaw = Math.atan2(Math.sin(body.rot), -Math.cos(body.rot))
      const u = Math.min(1, t / 0.69)
      const bounce = Math.sin(Math.PI * Math.max(0, (t - 0.69) / 0.31))
      bike.roll = fall.roll * (MathUtils.smoothstep(u, 0, 1) - 0.097 * bounce)
      bike.lift = 4 * fall.apex * u * (1 - u) + fall.lift * u + 0.064 * bounce
      body.h = bike.lift + fall.h * Math.cos(bike.roll) + (fall.w / 2) * Math.abs(Math.sin(bike.roll))
      bike.sync(bike)
      if (t === 1) sliding.delete(bike)
    }
  }
  function enter(bike) {
    const { body, fall } = bike
    if (fall && (sliding.has(bike) || controls.blocked({ ...body, w: fall.w }, body, []))) return false
    if (!controls.enter(bike)) return false
    if (fall) {
      body.w = fall.w
      body.h = fall.h
      body.fallen = false
      bike.fall = null
      bike.lift = bike.roll = 0
      bike.sync(bike)
    }
    return true
  }
  return { attach, update, enter }
}
