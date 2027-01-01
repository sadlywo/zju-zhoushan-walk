import { MathUtils, Vector3 } from 'three'
import { createRiderRig } from './cycling.js'
import { squatRack } from './trainingProgram.js'

// Station metres, relative to the top of the lifting platform. The visitor
// faces +Z; the avatar's left is +X. Hands and equipment share grip points.
export function trainingPose(root) {
  const { bones, start, reset, torso, bag, grasp, reach, aim } = createRiderRig(root)
  const point = new Vector3(), pole = new Vector3(), hint = new Vector3()
  const left = new Vector3(), right = new Vector3()
  const feet = [new Vector3(), new Vector3()]
  const scale = bones.get('hips').getWorldScale(point).y / root.getWorldScale(pole).y
  const torsoLength = ['spine', 'spine1', 'chest', 'neck']
    .reduce((sum, id) => sum + bones.get(id).position.length(), 0) * scale
  const shoulders = ['shoulder_L', 'shoulder_R'].map(name => bones.get(name))
  let resting

  function leg(s, suffix, bench, row, squat) {
    const ankle = bones.get('foot' + suffix)
    const spread = bench ? .31 : row ? .166 : .14
    const target = feet[s > 0 ? 0 : 1]
    if (!squat) target.set(s * spread, .081, bench ? .595 : row ? -.205 : -.133)
    reach(
      bones.get('thigh' + suffix), bones.get('calf' + suffix), ankle,
      target,
      bench ? pole.set(.29 * s, 1, .7) : pole.set((squat ? .37 : .124) * s, 0, 1),
      hint.set(-1, 0, 0),
    )
    aim(ankle, pole.set((squat ? .27 : .13) * s, -.407, squat ? .88 : .91), hint.set(-.96, -.263 * s, .05 * s))
    aim(bones.get('toe' + suffix), pole.set((squat ? .3 : .14) * s, -.05, 1), hint.set(-.364, -.931 * s, 0))
  }

  function grip(s, suffix, target, bench, row, squat) {
    const wrist = bones.get('hand' + suffix)
    point.copy(target)
    if (squat) {
      point.y -= .089
      point.z -= .023
      pole.set(s * .33, -1, -.61)
      hint.set(-.8, -.18 * s, .56 * s)
    } else if (bench) {
      point.y -= .089
      point.z -= .023
      pole.set(s * .35, -1, .54)
      hint.set(-.7, -.18 * s, .68 * s)
    } else if (row) {
      point.y += .089
      point.x += .023 * s
      pole.set(.21 * s, .44, -1)
      hint.set(-1, -.11 * s, .06 * s)
    } else {
      point.y += .089
      point.z += .023
      pole.set(.36 * s, -.2, -1)
      hint.set(-1, -.12 * s, 0)
    }
    reach(bones.get('upperarm' + suffix), bones.get('forearm' + suffix), wrist, point, pole, hint)
    const up = bench || squat
    aim(wrist, pole.set(0, up ? 1 : -1, 0), row ? hint.set(-1, 0, 0) : hint.set(0, 0, up ? s : -s))
    grasp(s, suffix)
  }

  function backSquat(t, transfer, breathe) {
    // The first part of the transfer lifts the bar over the hooks. Then one
    // foot plants before the other moves. Reversing this motion re-racks it.
    const lift = MathUtils.smoothstep(transfer, 0, .24)
    const first = MathUtils.smoothstep(transfer, .24, .62)
    const second = MathUtils.smoothstep(transfer, .62, 1)
    const stride = (first + second) * .5
    const barZ = -.02
    const travel = squatRack.z - barZ
    for (const [i, step] of [first, second].entries()) {
      feet[i].set(i ? -.199 : .199, .081 + .054 * Math.sin(step * Math.PI), -.075 + travel * (1 - step))
    }
    // Constant fore/aft balance over midfoot. Hip displacement compensates
    // for trunk lean, with the bar resting behind the base of the neck.
    const pitch = .10 + .47 * t
    const hipY = MathUtils.lerp(squatRack.y - .05 - torsoLength * Math.cos(.10), .904, lift)
      - .445 * t - .055 * Math.sin(stride * Math.PI) ** 2
    const z = barZ + travel * (1 - stride)
    start(0, hipY, z + .096 - torsoLength * Math.sin(pitch))
    for (const name of ['hips', 'spine', 'spine1', 'chest']) torso(name, pitch, 0, 0)
    torso('neck', pitch * .5, 0, 0)
    torso('head', pitch * .24 + breathe, 0, 0)
    const y = hipY + torsoLength * Math.cos(pitch) + .05
    left.set(.375, y, z)
    right.set(-.375, y, z)
  }

  function apply(id, t, side, time, transfer = 1) {
    const bench = id === 'bench', row = id === 'row', squat = id === 'squat'
    const breathe = Math.sin(time * 2.7) * .006
    if (!resting) resting = shoulders.map(b => b.quaternion.clone())
    if (squat) {
      backSquat(t, transfer, breathe)
    } else if (bench) {
      start(0, .523, .195)
      torso('hips', -1.49, 0, 0)
      torso('spine', -1.42 + breathe, 0, 0)
      torso('spine1', -1.58, 0, 0)
      torso('chest', -1.65, 0, 0)
      torso('neck', -1.57, 0, 0)
      torso('head', -1.48 + breathe, 0, 0)
    } else {
      // The knees extend first, then the hips move into the bar. The row
      // maintains a hip hinge while the pulling shoulder retracts.
      const bend = 1 - t
      const pitch = row ? 1.025 - t * .042 + breathe : bend * (1.03 + .25 * t)
      const twist = row ? .135 * t * side : 0
      if (row) start(0, .813, -.435)
      else start(0, .91 - .285 * bend ** 1.4, -.115 - .265 * bend)
      torso('hips', pitch, 0, 0)
      torso('spine', pitch, .2 * twist, 0)
      torso('spine1', pitch, .6 * twist, 0)
      torso('chest', pitch, twist, 0)
      torso('neck', .83 * pitch, .54 * twist, 0)
      torso('head', .70 * pitch + breathe, 0, 0)
    }
    if (bag) bag.visible = false
    for (const s of [1, -1]) {
      const suffix = s > 0 ? '_L' : '_R'
      const shoulder = bones.get('shoulder' + suffix)
      const pull = row && side === s ? t : 0
      shoulder.rotation.set(.05, s * (.11 + .21 * pull), s * (-1.526 + .09 * pull))
      const target = s > 0 ? left : right
      if (bench) {
        // A slight J-curve brings the shaft over the shoulder on lockout.
        target.set(s * .305, 1.174 - .45 * t, -.265 + .126 * t ** 1.45)
      } else if (row) {
        target.set(s * (.274 + .024 * pull), .44 + .025 * t + .426 * pull, .018 - .253 * pull)
      } else if (!squat) {
        // Solve shaft height from a nearly straight elbow and the shoulder
        // position. The shaft clears both knees on its way to the thigh.
        const z = .015 + .026 * Math.sin(t * Math.PI)
        const p = root.worldToLocal(bones.get('upperarm' + suffix).getWorldPosition(point))
        const dy = Math.sqrt(.546 ** 2 - (p.x - .246 * s) ** 2 - (p.z - z - .023) ** 2)
        target.set(s * .246, Math.max(.225, p.y - dy - .089), z)
      }
      leg(s, suffix, bench, row, squat)
      grip(s, suffix, target, bench, row, squat)
    }
    return { left, right, feet }
  }
  return {
    apply,
    reset() {
      reset()
      if (resting) shoulders.forEach((b, i) => b.quaternion.copy(resting[i]))
      resting = null
    },
  }
}
