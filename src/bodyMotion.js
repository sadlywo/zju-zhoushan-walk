import { MathUtils, Quaternion, Vector3 } from 'three'
const { clamp, smoothstep } = MathUtils

// Secondary movement sits between the shared GLB cycles and the contact/gesture
// layers. Save the original values because AnimationMixer caches unchanged keys.
export function createBodyMotion(root) {
  const bones = new Map()
  root.traverse((node) => {
    if (node.isBone) bones.set(node.name, node)
  })
  const original = []
  function joint(name) {
    const bone = bones.get(name)
    original.push([bone, new Quaternion()])
    return bone
  }
  const chest = joint('chest'),
    spine=joint('spine1'),
    neck = joint('neck'),
    head = joint('head')
  const palms = [1, -1].map((side) => {
    const suffix = side === 1 ? '_L' : '_R'
    const digits = ['index', 'middle', 'ring', 'pinky', 'thumb'].map((name) =>
      [1, 2, 3].map((n) => joint(name + '_0' + n + suffix)),
    )
    return { side, digits, wrist: joint('hand' + suffix), upper:joint('upperarm'+suffix),forearm: joint('forearm' + suffix) }
  })
  let active = false
  function reset() {
    if (!active) return
    for (const [bone, q] of original) bone.quaternion.copy(q)
    active = false
  }
  function apply(phase, walk, run, grade = 0, turn = 0, time=0,attention) {
    reset()
    for (const [bone, q] of original) q.copy(bone.quaternion)
    active = true
    const swing = Math.sin(phase * Math.PI * 2)
    const uphill = Math.max(0, grade)
    const inhale=.61*Math.sin(1.94*time)+.39*Math.sin(2.67*time+.44)
    const chestLift=inhale*(.016-.008*walk)
    const twist=walk*(.043+.057*run)*Math.sin(phase*Math.PI*2+.24)
    const watch=attention?.yaw||0
    const gaze=attention?.pitch||0
    const landing=walk*Math.cos(phase*Math.PI*4-.65)
    spine.rotateX(-chestLift+.034*run*walk+.015*landing*Math.abs(grade))
    spine.rotateY(twist*.3+watch*.14)
    // Load shifts to the forward foot, while the head stays comparatively level.
    const lean = walk * (0.053 * run + .136 * uphill-.045*Math.max(0,-grade))
    chest.rotateX(lean-.37*chestLift+landing*.011)
    chest.rotateY(twist*.7+watch*.18)
    neck.rotateY(-twist*.47+watch*.25)
    chest.rotateZ(-0.026 * swing * walk)
    neck.rotateZ(0.018 * swing * walk)
    neck.rotateX(-lean * 0.68+chestLift*.77-gaze*.34)
    head.rotateX(-lean * 0.2 + Math.abs(grade) * (0.11 + 0.065 * walk)-gaze*.66+chestLift*.57-.013*landing)
    head.rotateY(-clamp(turn, -4, 4) * walk * 0.024-twist*.46+watch*.43)
    head.rotateZ(.015*inhale-.022*watch)
    for (const { side, digits, wrist, upper,forearm } of palms) {
      const step = side * swing
      const curl = 0.118 + walk * (0.065 + 0.292 * run + 0.038 * step)
      upper.rotateX(.072*walk*run*step+.041*step*Math.abs(grade))
      upper.rotateZ(side*(.013*inhale+.021*walk*run))
      wrist.rotateZ(side * (0.055 + walk * (0.054 * step + 0.035 * run)))
      // A relaxed hand closes progressively toward the little finger.
      for (let i = 0; i < 4; i++) {
        const [knuckle, mid, tip] = digits[i]
        const amount = curl * (0.77 + i * 0.15)
        knuckle.rotateX(-0.69 * amount)
        mid.rotateX(-amount)
        tip.rotateX(-0.59 * amount)
      }
      digits[4][0].rotateZ(side * curl * 0.58)
      digits[4][1].rotateX(-curl * 0.41)
      forearm.rotateZ(0.058 * side * run * walk)
    }
  }
  return { apply, reset }
}

// The controller follows discrete treads. Sample a shorter path for the pelvis,
// and let each leg solve independently for the actual solid under its shoe.
export function createStepSurface(root) {
  const hips = root.getObjectByName('hips')
  const saved = new Vector3()
  const forward = new Vector3()
  let active = false,
    grade = 0,
    blend = 0,
    heightAt
  function reset() {
    if (active) hips.position.copy(saved)
    active = false
  }
  function height(x, z) {
    const current = root.position.y
    const y = heightAt(x, z, current)
    // A bridge underside or an adjoining balcony must not pull a foot up.
    return Math.abs(y - current) < 0.46 ? y : current
  }
  function sample(surface) {
    grade = blend = 0
    heightAt = surface
    if (!surface) return
    forward.set(0, 0, 1).applyQuaternion(root.quaternion)
    const { x, y, z } = root.position
    const dx = forward.x * 0.68,
      dz = forward.z * 0.68
    const a = height(x + dx, z + dz),
      b = height(x - dx, z - dz)
    const c = height(x + dz * 0.4, z - dx * 0.4),
      d = height(x - dz * 0.4, z + dx * 0.4)
    const span = Math.max(a, b, c, d, y) - Math.min(a, b, c, d, y)
    blend = smoothstep(span, 0.064, 0.236)
    grade = blend * clamp((a - b) / 0.38, -1, 1)
  }
  function apply(scale) {
    if (!blend) return
    const { x, y, z } = root.position
    let mean = 0
    for (let i = -3; i <= 3; i++) mean += height(x + i * 0.075 * forward.x, z + i * 0.075 * forward.z) - y
    saved.copy(hips.position)
    hips.position.y += (blend * (mean / 7 - 0.066)) / scale
    active = true
  }
  return {
    forward,
    height,
    sample,
    apply,
    reset,
    get grade() {
      return grade
    },
    get blend() {
      return blend
    },
  }
}
