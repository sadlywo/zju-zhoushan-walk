import { MathUtils } from 'three'

// Yuquan's on-foot impulse and gravity (metres, seconds). The walker root
// stays on the walkable surface for wall, ramp and basement collision tests.
const gravity = 15.8
const impulse = 5.96
const clearance = 0.63
const settle = 0.2

export function createJump() {
  let y, vy, air, recovery, lift
  function reset() {
    y = null
    vy = air = recovery = lift = 0
  }
  reset()
  function launch(floor, indoors) {
    if (y !== null || recovery > 0) return false
    y = floor
    vy = indoors ? Math.sqrt(2 * gravity * clearance) : impulse
    return true
  }
  function step(dt, floor, indoors) {
    if (y === null) {
      recovery = recovery > dt + 1e-9 ? recovery - dt : 0
      return
    }
    // Keep the trajectory in world space, even on stairs. A low lintel
    // stops ascent when running in from a higher outdoor jump.
    air += dt
    y += (vy - 0.5 * gravity * dt) * dt
    vy -= gravity * dt
    if (indoors && y > floor + clearance) {
      y = floor + clearance
      vy = Math.min(0, vy)
    }
    lift = Math.max(0, y - floor)
    if (lift === 0) {
      reset()
      recovery = settle
    }
  }
  return {
    launch,
    step,
    reset,
    get airborne() {
      return y !== null
    },
    get lift() {
      return lift
    },
    get tuck() {
      const fold = MathUtils.smoothstep(air, 0, 0.23) * MathUtils.smoothstep(lift, 0, 0.68)
      return fold * (1 - 0.38 * MathUtils.smoothstep(-vy, 0, impulse))
    },
    get compression() {
      return recovery === settle ? 0 : Math.sin((recovery / settle) * Math.PI)
    },
  }
}

// Blend the actual student rig from the active stride into a split-leg jump.
// Flex the hips and knees together on landing, preserving the ankle angle.
export function createJumpPose(model) {
  const bones = {}
  const saved = new Map()
  const limbs = ['thigh', 'calf', 'foot', 'upperarm', 'forearm']
  for (const name of ['hips', 'spine', 'neck', ...limbs.flatMap((part) => [part + '_L', part + '_R'])]) {
    const bone = model.getObjectByName(name)
    saved.set(bone, bone.quaternion.clone())
    bones[name] = bone
  }
  let height
  function reset() {
    if (height === undefined) return
    for (const [bone, q] of saved) bone.quaternion.copy(q)
    bones.hips.position.y = height
    height = undefined
  }
  function apply(lift, tuck, compression) {
    if (!lift && !compression) return
    for (const [bone, q] of saved) q.copy(bone.quaternion)
    height = bones.hips.position.y
    const bend = 0.35 * compression
    const drop = 0.81 * (Math.cos(0.16) - Math.cos(0.16 + bend))
    bones.hips.position.y += lift / model.scale.y - drop
    bones.spine.rotateX(0.19 * tuck + 0.23 * compression)
    bones.neck.rotateX(-0.14 * tuck - 0.16 * compression)
    bones.thigh_R.rotateX(1.06 * tuck + bend)
    bones.calf_R.rotateX(-1.49 * tuck - 2 * bend)
    bones.foot_R.rotateX(0.26 * tuck + bend)
    bones.thigh_L.rotateX(0.04 * tuck + bend)
    bones.calf_L.rotateX(-0.99 * tuck - 2 * bend)
    bones.foot_L.rotateX(0.49 * tuck + bend)
    // Counter-swing the arm opposite the raised knee to balance the torso.
    bones.upperarm_L.rotateZ(0.2 * tuck).rotateX(0.93 * tuck + 0.44 * compression)
    bones.forearm_L.rotateX(0.76 * tuck)
    bones.upperarm_R.rotateZ(-0.27 * tuck).rotateX(-0.63 * tuck + 0.44 * compression)
    bones.forearm_R.rotateX(0.67 * tuck)
  }
  return { reset, apply }
}
