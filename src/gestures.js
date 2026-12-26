import { MathUtils, Vector3, Quaternion, Matrix4, Euler } from 'three'

export const durations = { wave: 1.8, punch: 0.63, hit: 0.8 }
export const contactAt = 0.245
const { smoothstep, lerp, degToRad } = MathUtils

// Overlay a gesture on the active gait. Bones are aimed in the model's own
// coordinate frame, so the pose also works for rotated or scaled pedestrians.
export function createGesture(root) {
  const bones = new Map()
  root.traverse((o) => {
    if (o.isBone) bones.set(o.name, o)
  })
  const restored = new Map()
  const frame = new Quaternion(),
    rotation = new Quaternion(),
    target = new Quaternion()
  const x = new Vector3(),
    y = new Vector3(),
    z = new Vector3()
  const basis = new Matrix4(),
    euler = new Euler()
  let applied = false
  function save(bone) {
    if (!restored.has(bone)) restored.set(bone, new Quaternion())
    restored.get(bone).copy(bone.quaternion)
  }
  function reset() {
    if (!applied) return
    for (const [bone, q] of restored) bone.quaternion.copy(q)
    applied = false
  }
  function tilt(name, pitch, yaw = 0, roll = 0) {
    const b = bones.get(name)
    save(b)
    rotation.setFromEuler(euler.set(degToRad(pitch), degToRad(yaw), degToRad(roll), 'YXZ'))
    b.quaternion.multiply(rotation)
  }
  function aim(name, direction, side, weight) {
    const b = bones.get(name)
    save(b)
    frame.identity()
    for (let parent = b.parent; parent && parent !== root; parent = parent.parent)
      frame.premultiply(parent.quaternion)
    y.fromArray(direction).normalize()
    z.crossVectors(x.fromArray(side), y).normalize()
    x.crossVectors(y, z)
    target.setFromRotationMatrix(basis.makeBasis(x, y, z))
    b.quaternion.slerp(frame.invert().multiply(target), weight)
  }
  function fingers(side, curl) {
    for (const finger of ['index', 'middle', 'ring', 'pinky']) {
      for (let n = 1; n <= 3; n++) tilt(finger + '_0' + n + side, -curl * [0, 54, 56, 44][n])
    }
    tilt('thumb_01' + side, -20 * curl, 0, (side === '_R' ? -1 : 1) * 19 * curl)
    tilt('thumb_02' + side, -19 * curl)
  }
  function guard(side, w) {
    const s = side === '_R' ? -1 : 1
    aim('upperarm' + side, [0.2 * s, -0.79, 0.58], [-1, 0, 0], w)
    aim('forearm' + side, [-0.44 * s, 0.83, 0.28], [-0.9, -0.4 * s, 0], w)
    aim('hand' + side, [-0.25 * s, 0.87, 0.3], [-1, 0, 0], w)
    fingers(side, 0.84 * w)
  }
  function apply(kind, t, firstPerson = false) {
    if (!kind || t <= 0 || t >= durations[kind]) return
    // Save all previously touched joints, including joints unused in this pose.
    for (const [bone, q] of restored) q.copy(bone.quaternion)
    applied = true
    if (kind === 'wave') {
      const w = smoothstep(t, 0, 0.37) * (1 - smoothstep(t, 1.36, 1.8))
      const wave = Math.sin((t - 0.38) * Math.PI * 4.4)
      tilt('spine', 0, 4 * w, -4 * w)
      tilt('head', w * (3 + 4 * Math.sin(t * 7)), -6 * w, 7 * w)
      tilt('shoulder_R', 0, 0, 5 * w)
      if (firstPerson) {
        // Reach forward so the hand also passes through the narrow field of view.
        aim('upperarm_R', [-0.12, -0.32, 0.93], [-1, 0, 0], w)
        aim('forearm_R', [0.36 + 0.13 * wave, 0.6, 0.62], [0.63, 0.12, -0.78], w)
        aim('hand_R', [0.41 * wave, 1, 0.19], [0.09, 0, -1], w)
      } else {
        aim('upperarm_R', [-0.94, -0.12, 0.29], [-0.13, 1, -0.2], w)
        aim('forearm_R', [0.21 * wave, 0.95, 0.28], [0.66, 0, -0.74], w)
        aim('hand_R', [0.44 * wave, 1, 0.11], [0.09, 0, -1], w)
      }
      fingers('_R', -0.46 * w)
      return
    }
    if (kind === 'hit') {
      const recoil = smoothstep(t, 0, 0.092) * (1 - smoothstep(t, 0.115, 0.66))
      const w = smoothstep(t, 0, 0.155) * (1 - smoothstep(t, 0.36, 0.8))
      tilt('spine', -14 * recoil, 13 * recoil, -4 * recoil)
      tilt('chest', -7 * recoil, 7 * recoil, 4 * recoil)
      tilt('head', -5 * recoil + 15 * w, -12 * recoil)
      guard('_L', w)
      guard('_R', w)
      return
    }
    // The shoulder leads the fist by a few frames, then pulls back to guard.
    const w = smoothstep(t, 0, 0.135) * (1 - smoothstep(t, 0.38, 0.63))
    const reach = smoothstep(t, 0.116, contactAt) * (1 - smoothstep(t, 0.275, 0.435))
    const wind = smoothstep(t, 0.06, 0.225) * (1 - smoothstep(t, 0.272, 0.51))
    tilt('spine', 11 * wind, 19 * wind - 4 * w, -2 * w)
    tilt('chest', 6 * wind, 18 * wind - 5 * w, -3 * wind)
    tilt('neck', -8 * wind, -17 * wind + 3 * w)
    tilt('head', -2 * wind, -10 * wind + 3 * w)
    guard('_L', w)
    aim('upperarm_R', [-0.16 + 0.25 * reach, -0.91 + 0.71 * reach, 0.39 + 0.57 * reach], [-1, 0, 0], w)
    aim(
      'forearm_R',
      [0.27 - 0.12 * reach, 0.77 - 0.71 * reach, 0.52 + 0.46 * reach],
      [-1, 0.18 * reach, 0],
      w,
    )
    aim('hand_R', [0.23 - 0.08 * reach, 0.78 - 0.73 * reach, 0.57 + 0.42 * reach], [-1, 0.55 * reach, 0], w)
    fingers('_R', w)
  }
  return { reset, apply }
}
