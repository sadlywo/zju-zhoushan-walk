import { local } from './kit.js'
import { courtFor } from './court.js'

// Metres from the front door. The upstairs hall fills the rear of the building,
// clear of both ground-floor rooms. Both storeys share a single walkable path.
export const gym = {
  half: 19.5, front: 15.25, back: 41.25, center: -28.25,
  rise: 4.05, foot: 4.95, flight: 3.6, landing: 1.2, steps: 12, top: 13.35,
}

export function gymShell(w, d, h, half, fill, part, brick) {
  const { half: a, front, back } = gym
  fill(-w / 2, -a, 0, d)
  fill(a, w / 2, 0, d)
  fill(-a, -half, 0, front)
  fill(half, a, 0, front)
  fill(-a, a, back, d)
  // No full-width floor slab across the two stair flights.
  for (const s of [-1, 1]) {
    part(s * (w / 2 - 0.2), (h + 4) / 2, 0, 0.4, h - 4, d, brick)
    part(0, (h + 4) / 2, s * (d / 2 - 0.2), w, h - 4, 0.4, brick)
  }
}

export function gymUpstairs(x, z) {
  return z <= -gym.front || (Math.abs(x) <= 2.22 && z <= -gym.top)
}

export function gymFloor(e, x, z) {
  if (z <= -gym.front) return e.base + gym.rise + 0.005
  if (Math.abs(x) > 2.22) return e.base + (z < -5 ? 0.019 : 0.007)
  const { foot, flight, landing, rise } = gym
  const run = -z - foot
  const part = t => Math.max(0, Math.min(1, t / flight))
  // Use a continuous slope between nosings, with a level half-landing.
  return e.base + 0.005 + rise * 0.5 * (part(run) + part(run - flight - landing))
}

export function gymCourt(e) {
  const [x, z] = local(e.x, e.z, e.rot, 0, gym.center)
  return {
    x, z, w: 29.12, d: 15.88, angle: e.rot, kind: 'basketball',
    floor: e.base + gym.rise, indoor: true,
  }
}

export function gymStart(e) {
  const [x, z, yaw] = courtFor(gymCourt(e)).start
  const [u, v] = local(0, 0, -e.rot, x - e.x, z - e.z)
  return { x, z, yaw, u, v, y: gymFloor(e, u, v) }
}
