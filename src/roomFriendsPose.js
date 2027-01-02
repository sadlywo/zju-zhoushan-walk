import { MathUtils, Vector3 } from 'three'
import { createRiderRig } from './cycling.js'
import { createGesture } from './gestures.js'

export const emoteTime = 1.8
// Aim both wrists at the same moving point for applause. Start from the
// current gait so the lower body, backpack and surface contacts are preserved.
export function createEmote(root) {
  const { bones, start, reset: restore, reach, aim, torso, grasp } = createRiderRig(root)
  const wave = createGesture(root)
  const hips = bones.get('hips'),
    position = new Vector3()
  const rest = new Map()
  for (const [name, b] of bones)
    if (/^(spine|chest|neck|head|upperarm|forearm|hand|thumb|index|middle|ring|pinky)/.test(name))
      rest.set(b, b.quaternion.clone())
  const goal = new Vector3(),
    hint = new Vector3(),
    x = new Vector3()
  const reset = () => {
    restore()
    wave.reset()
  }
  function apply(kind, t) {
    reset()
    if (t <= 0 || t >= emoteTime) return
    if (kind === 'wave') return wave.apply('wave', t)
    const w = MathUtils.smoothstep(t, 0, 0.34) * (1 - MathUtils.smoothstep(t, 1.43, emoteTime))
    const bow = kind === 'bow',
      clap = kind === 'clap'
    const beat = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t - 0.4) * (clap ? 3.2 : 1.9))
    const angle = bow ? 0.43 + 0.08 * Math.cos((t - 0.88) * 4) : clap ? 0.045 : -0.04
    for (const [b, q] of rest) q.copy(b.quaternion)
    position.copy(hips.position)
    start(0, 0, 0)
    hips.position.copy(position)
    torso('spine', angle * 0.4, 0, 0)
    torso('spine1', angle * 0.73, 0, 0)
    torso('chest', angle, 0, 0)
    torso('neck', angle * 0.9, 0, 0)
    torso('head', bow ? angle * 1.28 : clap ? 0.03 * beat : -0.048, 0, 0)
    for (const s of [-1, 1]) {
      const side = s < 0 ? '_R' : '_L',
        hand = bones.get('hand' + side)
      if (bow) {
        goal.set(s * 0.255, 0.86, 0.128)
        hint.set(s * 0.4, -1, -1)
      } else if (clap) {
        goal.set(s * (0.045 + 0.165 * beat), 1.328 + 0.038 * beat + s * 0.012, 0.355 - 0.04 * beat)
        hint.set(s * 0.55, -1, 0)
      } else {
        goal.set(s * (0.316 + 0.08 * beat), 1.853 - 0.165 * beat, 0.12)
        hint.set(s, 0, -0.64)
      }
      reach(bones.get('upperarm' + side), bones.get('forearm' + side), hand, goal, hint, x.set(-1, 0, 0))
      if (clap) aim(hand, hint.set(-0.23 * s, 0.58, 0.81), x.set(0, -0.81, 0.58))
      else if (bow) aim(hand, hint.set(0, -1, 0.09), x.set(0, -0.09, -1))
      else aim(hand, hint.set(-0.19 * s, 1, 0.14), x.set(-1, 0, 0))
      grasp(s, side, bow ? 0.17 : clap ? 0.04 : 0.89)
    }
    for (const [b, q] of rest) b.quaternion.slerp(q, 1 - w)
  }
  return { apply, reset }
}
