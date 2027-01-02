import { Vector3, MathUtils } from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { createRiderRig } from './cycling.js'
import { driverSeat } from './drivetrain.js'
import { firstPersonLimbs } from './walker.js'
import { updatePortrait } from './faces.js'
import { dress } from './appearance.js'

export function driverPose(body) {
  const rig = createRiderRig(body)
  const { bones, torso, grasp, reach, aim } = rig
  const grip = new Vector3(),
    target = new Vector3(),
    hint = new Vector3(),
    side = new Vector3(-1, 0, 0)
  let turn = 0,
    braking = 0,
    accelerating = 0
  function apply([x, eye, z], wheel, car, dt) {
    const height = eye - 0.67
    turn = MathUtils.damp(turn, wheel.rotation.z * 0.26, 7, dt)
    braking = MathUtils.damp(braking, car.brake ? 1 : 0, 14, dt)
    accelerating = MathUtils.damp(accelerating, Math.min(1, Math.abs(car.speed) * 0.1), 9, dt)
    const lean = -0.11 + braking * 0.061 - 0.025 * accelerating
    rig.start(x, height, z + 0.045)
    torso('hips', -0.13, 0, 0)
    torso('spine', -0.125, 0, 0)
    torso('spine1', lean, turn * 0.24, 0)
    torso('chest', lean, turn * 0.51, turn * 0.25)
    torso('neck', 0.048, turn * 0.78, 0)
    torso('head', 0.027, turn, turn * 0.19)
    for (const s of [-1, 1]) {
      const suffix = s > 0 ? '_L' : '_R'
      const part = (key) => bones.get(key + suffix)
      // The steering ring is in vehicle-local metres. Use its exact transform
      // for each palm, including rake and both turning directions.
      grip
        .set(0.163 * s, 0.046, -0.007)
        .applyQuaternion(wheel.quaternion)
        .add(wheel.position)
      target.copy(grip).add(hint.set(s * 0.012, -0.037, -0.066))
      reach(part('upperarm'), part('forearm'), part('hand'), target, hint.set(s * 0.71, -1, -0.38), side)
      aim(part('hand'), hint.subVectors(grip, target), side)
      grasp(s, suffix, 0.82)
      const pressure = s < 0 ? braking : 0
      target.set(x + s * 0.118 + pressure * 0.092, 0.202, z + 0.684 + 0.03 * pressure)
      reach(part('thigh'), part('calf'), part('foot'), target, hint.set(0.17 * s, 1, 0.25), side)
      aim(part('foot'), hint.set(0, -0.19 + 0.28 * pressure, 1), side)
      aim(part('toe'), hint.set(0, 0.28 + 0.28 * pressure, 1), side)
    }
    updatePortrait(body, dt, false, 0.04, { yaw: turn })
  }
  return { apply, reset: rig.reset }
}
export function createDriver({ scene, walker, spawn }) {
  let root, body, rig, arms, seat, wheel, current, original, uniform
  function reset() {
    if (!current) return
    rig.reset()
    body.visible = false
    arms?.(false)
  }
  function update(dt, camera, car, mode, busy) {
    if (!driverSeat(car) || mode === 2 || busy) {
      current = null
      return
    }
    if (car !== current) {
      const name = 'traffic/' + (car.type === 'm4' ? 'M4' : car.type)
      root = scene.children.find((o) => o.name === name && o.position.distanceToSquared(car.position) < 0.1)
      if (!root) return
      original = root.getObjectByName('Driver')
      wheel = root.getObjectByName('Steering')
      if (!original || !wheel) return
      current = car
      seat = driverSeat(car)
    }
    if (!body) {
      body = clone(walker.root)
      body.name = '校园驾驶员'
      while (body.children.length > 1) body.remove(body.children.at(-1))
      body.children[0].position.set(0, 0, 0)
      scene.add(body)
      rig = driverPose(body)
    }
    const outfit = spawn.outfit,
      key = JSON.stringify(outfit)
    if (uniform !== key) {
      dress(body, outfit.look, { ...outfit, pack: false })
      uniform = key
    }
    original.visible = false
    body.position.copy(root.position)
    body.quaternion.copy(root.quaternion)
    body.visible = mode !== 1
    rig.apply(seat, wheel, car, dt)
    if (mode === 1) {
      arms ??= firstPersonLimbs(body, scene, /^(upperarm|forearm|hand|thumb|index|middle|ring|pinky)/)
      arms(true)
    }
  }
  return { reset, update }
}
