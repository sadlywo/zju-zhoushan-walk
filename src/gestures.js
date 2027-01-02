import { MathUtils, Vector3, Quaternion, Matrix4, Euler } from 'three'

export const durations = { wave: 1.8, punch: 0.63, hit: 0.8, kick: 0.99, football: 0.55 }
export const contactAt = 0.245
export const kickContact = 0.452
const { smoothstep, degToRad } = MathUtils

const takeoff = 0.19,
  landing = 0.73
function load(t) {
  return (
    smoothstep(t, 0, 0.12) * (1 - smoothstep(t, 0.12, takeoff)) +
    smoothstep(t, landing, 0.81) * (1 - smoothstep(t, 0.81, durations.kick))
  )
}
function kickWeight(t) {
  return smoothstep(t, 0, 0.14) * (1 - smoothstep(t, 0.825, durations.kick))
}
// The pelvis follows a ballistic arc. The ground shadow and collision checks
// stay in the walker's ground frame, even when launching from a slope.
export function kickLift(t) {
  const w = kickWeight(t)
  const bent = 22 * Math.sqrt(load(t)) * w
  // Match the lost vertical reach of the support leg as the knee flexes.
  const drop =
    0.39 * (Math.cos(degToRad(14)) - Math.cos(degToRad(14 + bent))) +
    0.423 * (Math.cos(degToRad(4)) - Math.cos(degToRad(4 + bent)))
  // Partial blends rotate the calf relative to the already blended thigh.
  const clearance = w * (0.005 + 0.056 * (1 - w))
  return Math.max(0, 4.905 * (t - takeoff) * (landing - t)) - drop + clearance
}

// Cumulative distance, so integration does not depend on the frame rate.
export function kickTravel(t) {
  const u = MathUtils.clamp((t - 0.11) / (landing - 0.11), 0, 1)
  return u * u * (6 + u * (3 * u - 8))
}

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
  const hips = bones.get('hips')
  let restHeight
  let applied = false
  function save(bone) {
    if (!restored.has(bone)) restored.set(bone, new Quaternion())
    restored.get(bone).copy(bone.quaternion)
  }
  function reset() {
    if (!applied) return
    for (const [bone, q] of restored) bone.quaternion.copy(q)
    if (restHeight !== undefined) {
      hips.position.y = restHeight
      restHeight = undefined
    }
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
    for (let parent = b.parent; parent && parent !== root; parent = parent.parent) frame.premultiply(parent.quaternion)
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
  // The rig's long axis is local +Y. Aim the shin independently of the thigh
  // to keep the knee flexed until extension and avoid hyperextension on recoil.
  function leg(suffix, upper, lower, ankle, open, w) {
    const side = suffix === '_L' ? 1 : -1
    const a = degToRad(upper),
      b = degToRad(lower),
      t = degToRad(ankle),
      pitch = t - 0.42
    aim('thigh' + suffix, [side * open, -Math.cos(a), Math.sin(a)], [-1, 0, 0], w)
    aim('calf' + suffix, [-0.03 * side, -Math.cos(b), Math.sin(b)], [-1, 0, 0], w)
    const c = Math.cos(t),
      s = Math.sin(t)
    aim(
      'foot' + suffix,
      [side * 0.07, Math.sin(pitch), Math.cos(pitch)],
      [-0.96, -side * 0.263 * c, side * 0.263 * s],
      w,
    )
    aim(
      'toe' + suffix,
      [side * 0.07, Math.sin(t - 0.05), Math.cos(t - 0.05)],
      [-0.364, -side * 0.931 * c, side * 0.931 * s],
      w,
    )
  }
  function flyingKick(t, firstPerson) {
    const w = kickWeight(t)
    const crouch = load(t)
    const chamber = smoothstep(t, 0.15, 0.34) * (1 - smoothstep(t, 0.56, 0.743))
    const tuck = smoothstep(t, takeoff, 0.37) * (1 - smoothstep(t, 0.548, landing))
    const strike = smoothstep(t, 0.327, kickContact) * (1 - smoothstep(t, 0.506, 0.637))
    restHeight = hips.position.y
    hips.position.y += kickLift(t)
    const recoil = smoothstep(t, 0.46, 0.56) * (1 - smoothstep(t, 0.58, 0.76))
    tilt('hips', -3 * strike, chamber * 16 - 6 * recoil, 4 * tuck)
    tilt('spine', 13 * crouch - 16 * tuck, -21 * chamber, -4 * tuck)
    tilt('chest', 5 * crouch - 7 * strike + 5 * recoil, -13 * chamber, -5 * tuck)
    tilt('neck', -8 * crouch + 10 * tuck, 8 * chamber)
    tilt('head', -4 * crouch + 10 * tuck, 9 * chamber, 4 * tuck)
    // The support leg folds back under the centre of mass while the striking
    // leg leads with the knee, extends heel first, then returns to the ground.
    const flex = 22 * Math.sqrt(crouch)
    leg('_L', 14 + flex + 23 * tuck, -4 - flex - 62 * tuck, -21 * tuck, 0.06 + 0.19 * tuck, w)
    leg(
      '_R',
      7 + flex + 91 * chamber + 11 * strike,
      -13 - flex - 26 * chamber + 118 * strike,
      -27 * chamber + 104 * strike,
      0.07 - 0.14 * strike,
      w,
    )
    guard('_L', w)
    const reach = firstPerson ? 0.56 : 0.18
    aim('upperarm_R', [-0.48, -0.76, reach - 0.73 * tuck], [-1, 0, 0], w)
    aim('forearm_R', [-0.21, 0.58 - 0.93 * tuck, 0.83], [-1, 0.05, 0], w)
    aim('hand_R', [-0.1, 0.69 - 1.02 * tuck, 0.77], [-1, 0, 0], w)
    fingers('_R', 0.9 * w)
  }
  function apply(kind, t, firstPerson = false) {
    if (!kind || t <= 0 || t >= durations[kind]) return
    // Save all previously touched joints, including joints unused in this pose.
    for (const [bone, q] of restored) q.copy(bone.quaternion)
    applied = true
    if (kind === 'diploma') {
      const w = Math.min(1, t)
      aim('upperarm_R', [-0.18, -0.97, 0.14], [-1, 0, 0], w)
      aim('forearm_R', [0.46, 0.34, 0.78], [-1, 0, 0.4], w)
      aim('hand_R', [0.72, 0.52, 0.33], [-0.55, 0.76, 0], w)
      fingers('_R', 0.73 * w)
      return
    }
    if (kind === 'kick') return flyingKick(t, firstPerson)
    if (kind === 'football') {
      // Plant the left foot, wind up at the right knee and drive the instep
      // through a low ball. The arms counter-rotate with the shooting leg.
      const w = smoothstep(t, 0, 0.09) * (1 - smoothstep(t, 0.3, 0.55))
      const swing = smoothstep(t, 0.075, 0.27)
      const follow = smoothstep(t, 0.19, 0.31)
      tilt('spine', 7 * w, (16 - swing * 31) * w, -7 * w)
      leg('_L', 11, -6, 1, 0.097, w)
      leg('_R', -17 + 76 * swing, -70 + 117 * swing, -21 + 38 * follow, 0.082, w)
      aim('upperarm_L', [0.63, -0.7, 0.28 - 0.62 * swing], [-1, 0, 0], w)
      aim('upperarm_R', [-0.55, -0.71, -0.36 + 0.66 * swing], [-1, 0, 0], w)
      return
    }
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
    const chamber = smoothstep(t, 0.01, 0.082) * (1 - smoothstep(t, 0.082, 0.191))
    const recover = smoothstep(t, 0.25, 0.37) * (1 - smoothstep(t, 0.39, 0.61))
    // Wind the opposite shoulder back, then follow through and recover the guard.
    tilt('spine', 11 * wind - 4 * chamber, 19 * wind - 4 * w - 9 * chamber, -2 * w)
    tilt('spine1', 2 * reach, 4 * reach - 6 * recover, 2 * chamber)
    tilt('chest', 6 * wind - 3 * recover, 18 * wind - 5 * w - 6 * chamber, -3 * wind)
    tilt('neck', -8 * wind, -17 * wind + 3 * w)
    tilt('head', -2 * wind, -10 * wind + 3 * w)
    guard('_L', w)
    aim('upperarm_R', [-0.16 + 0.25 * reach, -0.91 + 0.71 * reach, 0.39 + 0.57 * reach], [-1, 0, 0], w)
    aim('forearm_R', [0.27 - 0.12 * reach, 0.77 - 0.71 * reach, 0.52 + 0.46 * reach], [-1, 0.18 * reach, 0], w)
    aim('hand_R', [0.23 - 0.08 * reach, 0.78 - 0.73 * reach, 0.57 + 0.42 * reach], [-1, 0.55 * reach, 0], w)
    fingers('_R', w * (0.96 + 0.09 * reach))
  }
  return { reset, apply }
}
