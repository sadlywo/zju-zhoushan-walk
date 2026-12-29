import { Euler, Matrix4, Quaternion, Vector3 } from 'three'

// Bike and kayak targets are expressed in the rider's frame (+Z forward).
// Both overlays run after the walk mixer and restore the original pose.
export function createRiderRig(root) {
  const bones = new Map()
  root.traverse((o) => {
    if (o.isBone) bones.set(o.name, o)
  })
  const hips = bones.get('hips')
  const bag = root.getObjectByName('Daypack')
  let previousBagHeight, bagVisible
  let scale = 1
  for (let p = hips.parent; p && p !== root; p = p.parent) scale *= p.scale.y
  const saved = new Map(),
    base = new Vector3()
  const x = new Vector3(),
    y = new Vector3(),
    z = new Vector3(),
    matrix = new Matrix4()
  const rotation = new Quaternion(),
    frame = new Quaternion(),
    euler = new Euler()
  const from = new Vector3(),
    axis = new Vector3(),
    bend = new Vector3()
  let active = false
  function reset() {
    if (!active) return
    for (const [bone, q] of saved) bone.quaternion.copy(q)
    hips.position.copy(base)
    if (bag) {
      bag.position.y = previousBagHeight
      bag.visible = bag.userData.equipped ?? bagVisible
    }
    active = false
  }
  function start(x, y, z) {
    if (active) reset()
    active = true
    for (const [bone, q] of saved) q.copy(bone.quaternion)
    base.copy(hips.position)
    hips.position.set(x, y, z).divideScalar(scale)
    if (bag) {
      previousBagHeight = bag.position.y
      bagVisible = bag.visible
    }
  }
  function save(bone) {
    if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone())
  }
  function orient(bone, q) {
    save(bone)
    frame.identity()
    for (let p = bone.parent; p && p !== root; p = p.parent) frame.premultiply(p.quaternion)
    bone.quaternion.copy(frame.invert().multiply(q))
  }
  function aim(bone, direction, xHint) {
    y.copy(direction).normalize()
    z.crossVectors(xHint, y).normalize()
    x.crossVectors(y, z)
    orient(bone, rotation.setFromRotationMatrix(matrix.makeBasis(x, y, z)))
  }
  function torso(name, pitch, yaw, roll) {
    orient(bones.get(name), rotation.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ')))
  }

  // In the student rig each upper and lower segment extends along local Y.
  // Intersect the two reachable spheres in the plane specified by the bend hint.
  function reach(upper, lower, end, goal, pole, xHint) {
    from.copy(upper.position)
    for (let p = upper.parent; p && p !== root; p = p.parent)
      from.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position)
    axis.subVectors(goal, from)
    const a = lower.position.length() * scale,
      b = end.position.length() * scale
    const d = Math.min(axis.length(), a + b - 0.00001)
    axis.normalize()
    bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize()
    const along = (a * a - b * b + d * d) / (2 * d)
    bend.multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along))).addScaledVector(axis, along)
    aim(upper, bend, xHint)
    aim(lower, axis.multiplyScalar(d).sub(bend), xHint)
  }

  function grasp(s, suffix) {
    for (const finger of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
      for (let j = 1; j <= 3; j++) {
        const bone = bones.get(finger + '_0' + j + suffix)
        save(bone)
        if (finger === 'thumb') {
          bone.rotateX(-0.22)
          if (j === 1) bone.rotateZ(s * 0.6)
        } else bone.rotateX(j === 1 ? -0.97 : j === 2 ? -1.02 : -0.53)
      }
    }
  }
  return { bones, bag, start, reset, torso, reach, aim, grasp }
}

export function createCyclist(root) {
  const { bones, bag, start, reset, torso, reach, aim, grasp } = createRiderRig(root)
  const target = new Vector3(),
    hint = new Vector3(),
    side = new Vector3()
  function foot(s, suffix, phase) {
    const c = Math.cos(phase) * s,
      t = Math.sin(phase) * s
    const tilt = 0.155 * c + 0.085 * t
    const ankle = bones.get('foot' + suffix)
    // The ball of the shoe stays over the axle as the heel lifts.
    target.set(0.163 * s, 0.325 - 0.172 * c + 0.09 + 0.128 * tilt, -0.084 - 0.172 * t - 0.128 + 0.072 * tilt)
    reach(
      bones.get('thigh' + suffix),
      bones.get('calf' + suffix),
      ankle,
      target,
      hint.set(0.165 * s, 0, 1),
      side.set(-1, 0, 0),
    )
    aim(
      ankle,
      hint.set(0.028 * s, -Math.sin(0.42 + tilt), Math.cos(0.42 + tilt)),
      side.set(-0.96, -0.263 * s, -0.08 * s),
    )
    aim(bones.get('toe' + suffix), hint.set(0.03 * s, -0.05 - tilt, 1), side.set(-0.364, -0.931 * s, 0))
  }

  function grip(s, suffix, steer) {
    const c = Math.cos(steer),
      t = Math.sin(steer)
    const hand = bones.get('hand' + suffix)
    // Pivot at the front axle. Keep the wrist slightly behind and above the grip.
    target.set(0.285 * s * c - 0.208 * t, 1.115, 0.55 - 0.208 * c - 0.285 * s * t)
    reach(
      bones.get('upperarm' + suffix),
      bones.get('forearm' + suffix),
      hand,
      target,
      hint.set(0.57 * s, -0.61, -1),
      side.set(-1, 0, 0),
    )
    aim(hand, hint.set(t, -0.12, c), side.set(0, -s, 0))
    grasp(s, suffix)
  }

  function apply(phase, steer) {
    const sway = Math.sin(phase) * 0.023
    start(sway * 0.22, 1.058 - 0.003 * Math.cos(2 * phase), -0.242)
    if (bag) bag.position.y -= 0.012
    torso('hips', 0.2, sway, 0.5 * sway)
    const lean = 0.38 * Math.abs(steer)
    torso('spine', 0.48 + lean, 0.11 * steer, 0.5 * sway)
    torso('spine1', 0.54 + lean, 0.21 * steer, 0.95 * sway)
    torso('chest', 0.58 + lean, 0.41 * steer, 1.25 * sway + 0.09 * steer)
    torso('neck', 0.33 + lean * 0.4, 0.63 * steer, 0.78 * sway)
    torso('head', 0.094, 0.8 * steer, 0.3 * sway)
    foot(1, '_L', phase)
    foot(-1, '_R', phase)
    grip(1, '_L', steer)
    grip(-1, '_R', steer)
  }
  return { reset, apply }
}
