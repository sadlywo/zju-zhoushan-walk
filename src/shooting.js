import { Matrix4, Quaternion, Vector3 } from 'three'

// Overlay in the walker's local frame (+Z forward). The hand meets the ball
// at the top of each bounce; both hands gather it before the right wrist snaps.
export function createShootingPose(root) {
  const bones = {}
  root.traverse((o) => {
    if (o.isBone) bones[o.name] = o
  })
  const saved = new Map(),
    q = new Quaternion(),
    frame = new Quaternion()
  const x = new Vector3(),
    y = new Vector3(),
    z = new Vector3(),
    matrix = new Matrix4()
  const offset = new Vector3(),
    axis = new Vector3(),
    bend = new Vector3(),
    hint = new Vector3()
  let scale = 1
  for (let p = bones.hips.parent; p && p !== root; p = p.parent) scale *= p.scale.y

  function reset() {
    for (const [bone, value] of saved) bone.quaternion.copy(value)
    saved.clear()
  }
  function aim(bone, dir, weight) {
    saved.set(bone, bone.quaternion.clone())
    frame.identity()
    for (let p = bone.parent; p && p !== root; p = p.parent) frame.premultiply(p.quaternion)
    y.copy(dir).normalize()
    z.crossVectors(hint, y).normalize()
    x.crossVectors(y, z)
    q.setFromRotationMatrix(matrix.makeBasis(x, y, z))
    bone.quaternion.slerp(frame.invert().multiply(q), weight)
  }
  function reach(side, goal, weight, extension) {
    const suffix = side < 0 ? '_R' : '_L'
    const upper = bones['upperarm' + suffix],
      lower = bones['forearm' + suffix],
      hand = bones['hand' + suffix]
    offset.copy(upper.position)
    for (let p = upper.parent; p && p !== root; p = p.parent)
      offset.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position)
    const a = lower.position.length() * scale,
      b = hand.position.length() * scale
    axis.subVectors(goal, offset)
    const d = Math.min(axis.length(), a + b - 0.0002)
    axis.normalize()
    bend.set(0.32 * side, -1, -0.65)
    bend.addScaledVector(axis, -axis.dot(bend)).normalize()
    const k = (d * d + a * a - b * b) / (2 * d)
    bend.multiplyScalar(Math.sqrt(Math.max(0, a * a - k * k))).addScaledVector(axis, k)
    hint.set(-1, 0, 0)
    aim(upper, bend, weight)
    aim(lower, axis.multiplyScalar(d).sub(bend), weight)
    if (side > 0) hint.set(-0.1, -1, 0)
    aim(hand, offset.set(-side * 0.26, side < 0 ? 0.23 - extension * 0.97 : 0.28, 1), weight)
  }
  const right = new Vector3(),
    left = new Vector3(),
    gather = new Vector3(),
    finish = new Vector3()
  function apply({ bounce, raise, extend, weight }) {
    right
      .set(-0.345, 0.96 + 0.223 * bounce, 0.3 - 0.088 * bounce)
      .lerp(gather.set(-0.092, 1.45, 0.32), raise)
      .lerp(finish.set(-0.076, 1.836, 0.324), extend)
    left.set(0.19, 1.43, 0.34).lerp(finish.set(0.148, 1.737, 0.364), extend)
    reach(-1, right, weight, extend)
    if (raise > 0) reach(1, left, weight * raise, extend)
  }
  return { apply, reset }
}

// Same normalized pose and hand-to-ball offsets as the rig above.
export function gripPoint(out, pose, player, heading) {
  const { raise, extend, bounce } = pose
  let x = -0.365 + raise * 0.297,
    z = 0.367 + raise * 0.074
  let y = 0.115 + 0.9 * bounce
  y += (1.554 - y) * raise
  x += 0.037 * extend
  y += 0.391 * extend
  z += 0.011 * extend
  return out.set(
    player.x - x * Math.cos(heading) + z * Math.sin(heading),
    player.y + y,
    player.z - x * Math.sin(heading) - z * Math.cos(heading),
  )
}
