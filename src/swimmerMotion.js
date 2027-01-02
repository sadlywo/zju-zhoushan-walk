import { Vector3 } from 'three'
const { sin, cos, PI } = Math
// A freestyle cycle in shoulder-local metres. Keep the elbow high both
// through the catch and the recovery. The wrist returns above the surface.
export function swimStroke(side, phase, shoulder, elbow, wrist, knee, ankle, direction) {
  const angle = phase + (side > 0 ? PI : 0)
  const u = cos(angle),
    v = sin(angle)
  const drive = Math.max(0, v),
    recovery = Math.max(0, -v)
  wrist.set(
    side * (0.035 + 0.156 * recovery + 0.075 * v * v),
    -0.054 - 0.418 * drive + 0.254 * recovery,
    -0.578 * u - 0.065 * drive,
  )
  if (wrist.lengthSq() > 0.595 ** 2) wrist.setLength(0.595)
  direction.copy(wrist).normalize()
  const offset = Math.sqrt(Math.max(0, 0.302 ** 2 - wrist.lengthSq() * 0.25))
  wrist.add(shoulder)
  elbow.set(side * (0.77 + 0.15 * drive), 1.22 + 0.57 * recovery, -0.29)
  elbow
    .addScaledVector(direction, -elbow.dot(direction))
    .normalize()
    .multiplyScalar(offset)
    .addScaledVector(wrist, 0.5)
    .addScaledVector(shoulder, 0.5)
  const kick = sin(3 * angle)
  knee.set(0.079 * side, 0.074 * kick - 0.033, 0.615)
  ankle.set(0.092 * side, 0.136 * sin(3 * angle - 0.77), 0.93 + 0.024 * cos(3 * angle))
  // Palm leads downwards, then presses water backwards. During recovery it
  // skims the surface with relaxed, down-pointing fingers.
  direction.set(side * 0.041, -0.138 - 0.93 * drive - 0.43 * recovery, -0.92 * u + 0.48 * drive).normalize()
}
