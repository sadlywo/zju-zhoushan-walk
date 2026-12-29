// Impact speeds are m/s. Use the component aimed into the obstacle. A corner
// clip transfers less energy than a square hit, even at the same road speed.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
function offset(car, probe, b) {
  const side = (b.x - probe.x) * Math.cos(probe.rot) - (b.z - probe.z) * Math.sin(probe.rot)
  return clamp(side / (car.body.w * 0.5), -1, 1)
}

export function canTopple(car, probe, b) {
  const mass = car.type === 'bus' ? 3.5 : (car.type === 'suv' || car.type === 'g63') ? 1.32 : 1
  const { kind, height } = b.roadside
  const threshold = kind === 'lamp' ? 4.6 : kind === 'pole' ? 10.5 : 4.1 + 0.42 * height
  const normal = 1 - 0.47 * offset(car, probe, b) ** 2
  return Math.abs(car.speed) * normal * Math.sqrt(mass) >= threshold
}

// A hinge at the base: branches, the extended lamp arm or the crossbar
// touch down before the shaft. Account for the slope at that point.
function landing(b, dx, dz, surface) {
  const { kind, height, base } = b.roadside
  const reach = height * (kind === 'tree' ? 0.73 : 0.94)
  const clearance = kind === 'tree' ? 0.195 * height
    : kind === 'pole' ? 0.12 + 1.25 * Math.abs(dx * Math.cos(b.rot) - dz * Math.sin(b.rot))
    : 0.07 + 1.24 * Math.max(0, dx * Math.sin(b.rot) + dz * Math.cos(b.rot))
  const x = b.x + reach * dx, z = b.z + reach * dz
  const y = surface(x, z, base)
  const lift = b.w * 0.45 + Math.max(0, surface(b.x, b.z, base) - base)
  const end = Math.PI / 2 - Math.atan2(y + clearance - base - lift, reach)
  return { x, y, z, lift, reach, end: clamp(end, 0.72, Math.PI / 2 + 0.25) }
}

export function createRoadside(surface, fx) {
  const moving = new Map()
  const debris = []
  let shock = 0, age = 0

  function impact(car, probe, b, topple) {
    const speed = Math.abs(car.speed)
    if (speed < 1.7 || car.bike) return
    const item = b.roadside
    const side = item ? offset(car, probe, b) : 0
    const heading = probe.rot + (car.speed < 0 ? Math.PI : 0)
    const angle = heading + Math.sign(car.speed) * side * 0.68
    const dx = Math.sin(angle), dz = Math.cos(angle)
    const power = Math.min(1, speed / 25) * (1 - 0.25 * side ** 2)
    shock = Math.max(shock, power)
    age = 0
    if (!item) {
      const reach = car.body.d * 0.5
      fx.burst('hard', probe.x + reach * dx, car.position.y + 0.46, probe.z + reach * dz, dx, dz, power)
      return
    }

    fx.burst(item.kind, b.x, item.base + 0.55, b.z, dx, dz, power)
    if (!topple) {
      // A short damped flex. Repeated throttle against a stationary trunk
      // doesn't keep restarting it because the vehicle must regain speed.
      moving.set(b, { dx, dz, power, t: 0 })
      return
    }
    b.toppled = true
    const resistance = item.kind === 'lamp' ? 0.12 : item.kind === 'pole' ? 0.36 : 0.26
    const loss = resistance * (1 - 0.44 * side ** 2) * (car.type === 'bus' ? 0.46 : 1)
    car.speed *= 1 - loss
    // Deflect the nose away from a corner strike. The normal steering
    // controller unwinds this impulse over the following frames.
    car.steer -= side * loss * Math.min(0.4, 11 / speed)
    moving.set(b, {
      dx, dz, power, angle: 0, landed: false,
      omega: Math.min(7.8, 0.55 + speed * (1 - loss) * 1.45 / item.height),
      ground: landing(b, dx, dz, surface),
    })
  }

  function rollOver(car, dt) {
    // The upright obstacle is gone. Its shaft can still jolt passing cars,
    // once per crossing, without pinning a vehicle or blocking a doorway.
    const b = car.body
    for (const part of debris) {
      const x = b.x - part.x, z = b.z - part.z
      const along = clamp(x * part.dx + z * part.dz, 0, part.reach)
      const gap = (x - along * part.dx) ** 2 + (z - along * part.dz) ** 2
      if (part.rider === car) {
        if (gap > 4) part.rider = null
      } else if (gap < 0.64 && Math.abs(b.y - part.y) < 0.65 && Math.abs(car.speed) > 0.5) {
        part.rider = car
        const power = Math.min(1, Math.abs(car.speed) / 14)
        car.speed *= 0.94
        car.bump = { age: 0, lift: part.width * (0.22 + 0.2 * power) }
      }
    }
    if (car.bump) {
      car.bump.age += dt
      if (car.bump.age >= 0.3) car.bump = null
    }
    car.lift = car.bump ? car.bump.lift * Math.sin(Math.PI * car.bump.age / 0.3) : 0
  }

  function update(dt, camera) {
    for (const [b, p] of moving) {
      const { actor, height, kind } = b.roadside
      const { dx, dz, ground } = p
      if (!b.toppled) {
        p.t += dt
        const flex = 0.24 * p.power * Math.exp(-6 * p.t) * Math.sin(17 * p.t)
        actor.pose(p.t < 0.85 ? flex : 0, dx, dz)
        if (p.t >= 0.85) moving.delete(b)
        continue
      }
      // Uniform rod under gravity, with one damped bounce. Subdivide to
      // keep both the touchdown and the rebound stable on slow devices.
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        p.omega += (14.715 * Math.sin(p.angle) / height - 0.24 * p.omega) * h
        p.angle += p.omega * h
        if (p.angle < ground.end) continue
        p.angle = ground.end
        if (p.landed) {
          debris.push({ x: b.x, y: ground.y, z: b.z, dx, dz, reach: ground.reach, width: b.w })
          moving.delete(b)
          break
        }
        fx.burst(kind, ground.x, ground.y, ground.z, dx, dz, p.power, true)
        p.landed = true
        p.omega = -Math.min(0.65, p.omega * 0.15)
      }
      actor.pose(p.angle, dx, dz, ground.lift * Math.sin(p.angle))
    }
    fx.update(dt)
    if (shock > 0) {
      age += dt
      if (age >= 0.32) shock = 0
      if (camera?.isPerspectiveCamera && camera.near < 1) {
        const kick = shock * Math.exp(-11 * age)
        camera.position.y += 0.13 * kick * Math.sin(48 * age)
        camera.rotateZ(0.017 * kick * Math.cos(38 * age))
      }
    }
  }
  return { impact, update, rollOver }
}
