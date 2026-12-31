import { Vector3 } from 'three'
import { createRiderRig } from './cycling.js'

// Station metres, relative to the top of the lifting platform. The visitor
// faces +Z; the avatar's left is +X. Hands and equipment share grip points.
export function trainingPose(root) {
  const { bones, start, reset, torso, bag, grasp, reach, aim } = createRiderRig(root)
  const point = new Vector3(), pole = new Vector3(), hint = new Vector3()
  const left = new Vector3(), right = new Vector3()
  const shoulders = ['shoulder_L', 'shoulder_R'].map(name => bones.get(name))
  let resting

  function leg(s, suffix, bench, row) {
    const ankle = bones.get('foot' + suffix)
    const spread = bench ? .31 : row ? .166 : .14
    reach(
      bones.get('thigh' + suffix), bones.get('calf' + suffix), ankle,
      point.set(s * spread, .081, bench ? .595 : row ? -.205 : -.133),
      bench ? pole.set(.29 * s, 1, .7) : pole.set(.124 * s, 0, 1),
      hint.set(-1, 0, 0),
    )
    aim(ankle, pole.set(.13 * s, -.407, .91), hint.set(-.96, -.263 * s, .05 * s))
    aim(bones.get('toe' + suffix), pole.set(.14 * s, -.05, 1), hint.set(-.364, -.931 * s, 0))
  }

  function grip(s, suffix, target, bench, row) {
    const wrist = bones.get('hand' + suffix)
    point.copy(target)
    if (bench) {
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
    aim(wrist, pole.set(0, bench ? 1 : -1, 0), row ? hint.set(-1, 0, 0) : hint.set(0, 0, bench ? s : -s))
    grasp(s, suffix)
  }

  function apply(id, t, side, time) {
    const bench = id === 'bench', row = id === 'row'
    const breathe = Math.sin(time * 2.7) * .006
    if (!resting) resting = shoulders.map(b => b.quaternion.clone())
    if (bench) {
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
      } else {
        // Solve shaft height from a nearly straight elbow and the shoulder
        // position. The shaft clears both knees on its way to the thigh.
        const z = .015 + .026 * Math.sin(t * Math.PI)
        const p = root.worldToLocal(bones.get('upperarm' + suffix).getWorldPosition(point))
        const dy = Math.sqrt(.546 ** 2 - (p.x - .246 * s) ** 2 - (p.z - z - .023) ** 2)
        target.set(s * .246, Math.max(.225, p.y - dy - .089), z)
      }
      leg(s, suffix, bench, row)
      grip(s, suffix, target, bench, row)
    }
    return { left, right }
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
