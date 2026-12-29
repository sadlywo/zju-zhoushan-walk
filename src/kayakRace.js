// A loose log drifts broadside across the lane. Once hit it rolls under
// the surface and drifts away. It can slow a boat, never trap one against
// a buoy. Check broadside contacts as well as hits at the bow or stern.
function hitsLog(boat, item) {
  const { position: p, yaw } = boat
  const { x, z, dx, dz } = item
  if (Math.abs(p.x - x) > 3.5 || Math.abs(p.z - z) > 3.5) return false
  const side = (p.x - x) * dx + (p.z - z) * dz
  const forward = (p.x - x) * dz - (p.z - z) * dx
  const s = Math.sin(yaw - item.yaw), c = Math.cos(yaw - item.yaw)
  // Separating axes of the log and the hull. Include beam and bark radius.
  return Math.abs(side) < 1.28 + 1.82 * Math.abs(s) + 0.37 * Math.abs(c) &&
    Math.abs(forward) < 0.19 + 1.82 * Math.abs(c) + 0.37 * Math.abs(s) &&
    Math.abs(side * s + forward * c) < 1.82 + 1.28 * Math.abs(s) + 0.19 * Math.abs(c) &&
    Math.abs(side * c - forward * s) < 0.37 + 1.28 * Math.abs(c) + 0.19 * Math.abs(s)
}

export function createRaceWater() {
  const water = {
    objects: [], boost: 0, impact: 0, flow: 0, dx: 0, dz: 0, hits: 0, boosts: 0,
    reset(course) {
      water.objects = course ? course.pieces.map((part) => ({
        ...part, originX: part.x, originZ: part.z, spent: false, fade: 0,
      })) : []
      water.boost = water.impact = water.flow = water.dx = water.dz = water.hits = water.boosts = 0
    },
    advance(boat, seconds, dt) {
      water.boost = Math.max(0, water.boost - dt)
      water.impact = Math.max(0, water.impact - dt)
      water.flow = water.dx = water.dz = 0
      for (const item of water.objects) {
        if (item.spent) {
          item.fade = Math.min(1, item.fade + 1.65 * dt)
          continue
        }
        const { dx, dz, strength } = item
        if (item.kind === 'wood') {
          const offset = strength * 3.4 * Math.sin(seconds * (0.76 + (item.leg - 1) * 0.017))
          item.x = item.originX + dx * offset
          item.z = item.originZ + dz * offset
          if (!hitsLog(boat, item)) continue
          item.spent = true
          water.hits++
          water.boost = 0
          water.impact = 1.25
          boat.speed *= 0.33
          continue
        }
        const x = boat.position.x - item.x, z = boat.position.z - item.z
        const u = x * dx + z * dz, v = x * dz - z * dx
        if (item.kind === 'boost') {
          if (Math.abs(u) > 1.55 || Math.abs(v) > 1.75 || boat.speed <= 0 ||
              Math.cos(boat.yaw - item.yaw) < 0.5) continue
          item.spent = true
          water.boosts++
          water.boost = 1.8
          water.impact = 0
        } else if (Math.abs(u) < 5.4 && Math.abs(v) < 3) {
          // Smooth edges let a paddler skim or steer completely around a band.
          const push = 1.75 * strength * Math.min(1, 5.4 - Math.abs(u), 3 - Math.abs(v))
          water.dx = push * dx
          water.dz = push * dz
          water.flow = Math.sign(push * Math.cos(boat.yaw - item.yaw))
        }
      }
    },
  }
  return water
}
