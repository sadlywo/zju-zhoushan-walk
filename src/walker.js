import { below, sameLevel } from './garage.js'
import * as THREE from 'three'
import { createBodyMotion, createStepSurface } from './bodyMotion.js'
import { updatePortrait } from './faces.js'
import { createShootingPose } from './shooting.js'
import { createCyclist } from './cycling.js'
import { createPaddler } from './paddling.js'
import { createGesture } from './gestures.js'
import { createJumpPose } from './jump.js'
import { asset } from './assets.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Test a circular footprint in the obstacle's local XZ plane. The nearest-point
// normal rounds off corners and keeps the tangential part of each step.
function separate(p, box, radius) {
  const dx = p.x - box.x,
    dz = p.z - box.z
  const hw = box.w * 0.5,
    hd = box.d * 0.5
  const reach = hw + hd + radius
  if (Math.abs(dx) >= reach || Math.abs(dz) >= reach) return false

  const c = box.rot ? Math.cos(box.rot) : 1
  const s = box.rot ? Math.sin(box.rot) : 0
  const x = dx * c - dz * s,
    z = dz * c + dx * s
  const ox = Math.abs(x) - hw,
    oz = Math.abs(z) - hd
  if (ox >= radius || oz >= radius) return false

  let pushX = 0,
    pushZ = 0
  if (ox > 0 && oz > 0) {
    const distance = Math.hypot(ox, oz)
    if (distance >= radius) return false
    const scale = (radius - distance) / distance
    pushX = Math.sign(x) * ox * scale
    pushZ = Math.sign(z) * oz * scale
  } else if (ox > oz) {
    pushX = (x < 0 ? -1 : 1) * (radius - ox)
  } else {
    pushZ = (z < 0 ? -1 : 1) * (radius - oz)
  }
  p.x += c * pushX + s * pushZ
  p.z += c * pushZ - s * pushX
  return Math.abs(pushX) + Math.abs(pushZ) > 1e-7
}

export function moveWithCollisions(position, dx, dz, colliders, radius = 0.38) {
  // Even a thin fence must not be crossed during a dropped frame.
  const lower = below(position.x, position.z, position.y)
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / Math.max(0.01, radius * 0.6)))
  for (let i = 0; i < steps; i++) {
    position.x += dx / steps
    position.z += dz / steps
    for (let pass = 0; pass < 4; pass++) {
      let corrected = false
      for (const box of colliders) {
        if (sameLevel(box, lower) && separate(position, box, radius)) corrected = true
      }
      if (!corrected) break
    }
  }
  return position
}

function contactShadow() {
  const geometry = new THREE.PlaneGeometry(0.94, 0.88, 14, 14)
  const uv = geometry.attributes.uv
  const colors = []
  for (let i = 0; i < uv.count; i++) {
    const r = Math.hypot(uv.getX(i) - 0.5, uv.getY(i) - 0.5)
    colors.push(0.012, 0.016, 0.021, 0.39 * Math.max(0, 1 - 4 * r * r) ** 3)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
  geometry.rotateX(-Math.PI / 2)
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  })
  const shadow = new THREE.Mesh(geometry, material)
  shadow.position.set(0, 0.012, 0.04)
  return shadow
}

// Distances travelled during the full left-to-left cycles in student.glb.
// The shared model scale is applied before the per-person proportions.
const MODEL_SCALE = 0.98
export function strideLength(running) {
  return MODEL_SCALE * THREE.MathUtils.lerp(1.58, 3.32, running)
}

// Blending two valid poses can straighten the knee enough to put the sole
// underground. Re-bend that leg while preserving the foot angle and hip height.
function footPlant(model, side) {
  const skin = model.getObjectByName('casual-walker')
  const sole = skin.userData.soles?.[side] ?? []
  const bones = ['thigh', 'calf', 'foot'].map((name) => model.getObjectByName(name + side))
  const saved = bones.map(() => new THREE.Quaternion())
  const [hip, knee, ankle] = bones
  const [upper, lower, axis, bend, target] = Array.from({ length: 5 }, () => new THREE.Vector3())
  const [parentQ, upperQ, lowerQ, footQ, delta] = Array.from({ length: 5 }, () => new THREE.Quaternion())
  let applied = false

  function restore() {
    if (applied) bones.forEach((bone, i) => bone.quaternion.copy(saved[i]))
    applied = false
  }
  const offset = new THREE.Vector3()
  function solve(steps, phase, motion) {
    offset.set(0, 0, 0)
    if (steps.blend > 0) {
      // Bring the heel and toe closer to the hip. The leading foot rises to the
      // higher tread first; during swing the sole clears the vertical riser.
      target.setFromMatrixPosition(ankle.matrixWorld).sub(model.parent.position)
      offset.copy(steps.forward).multiplyScalar(-steps.blend * motion * 0.5 * (target.dot(steps.forward) + 0.067))
      let lift = -Infinity
      for (const i of sole) {
        skin.getVertexPosition(i, target).applyMatrix4(skin.matrixWorld).add(offset)
        const tread = steps.height(target.x, target.z)
        lift = Math.max(lift, tread - target.y)
      }
      const swing = Math.max(0, -Math.sin(phase * Math.PI * 2))
      offset.y = lift + 0.004 + motion * swing * (0.1 + 0.07 * steps.blend)
    } else {
      let low = 0
      for (const i of sole) low = Math.min(low, skin.getVertexPosition(i, target).y)
      if (low >= -0.001) return
      offset.y = -MODEL_SCALE * low
    }
    applied = true
    bones.forEach((bone, i) => saved[i].copy(bone.quaternion))
    adjust(steps)
    if (!steps.blend) return
    // Some heel vertices are also influenced by the calf. Recheck the
    // deformed sole at riser edges before accepting the ankle target.
    hip.updateMatrixWorld(true)
    let deficit = 0
    for (const i of sole) {
      skin.getVertexPosition(i, target).applyMatrix4(skin.matrixWorld)
      deficit = Math.max(deficit, steps.height(target.x, target.z) - target.y)
    }
    if (deficit > 0.004) {
      bones.forEach((bone, i) => bone.quaternion.copy(saved[i]))
      hip.updateMatrixWorld(true)
      offset.y += deficit + 0.004
      adjust(steps)
    }
  }
  function adjust(steps) {
    upper.setFromMatrixPosition(knee.matrixWorld).sub(target.setFromMatrixPosition(hip.matrixWorld))
    lower.setFromMatrixPosition(ankle.matrixWorld).sub(target.setFromMatrixPosition(knee.matrixWorld))
    axis.addVectors(upper, lower)
    axis.add(offset)
    if (steps.blend) {
      // On a descent a low target can lie outside the leg's arc. Clamp only
      // its height, never the heel's horizontal position on the step edge.
      const limit = upper.length() + lower.length() - 0.0002
      axis.y = Math.max(axis.y, -Math.sqrt(Math.max(0, limit * limit - axis.x * axis.x - axis.z * axis.z)))
    }
    const distance = axis.length()
    axis.normalize()
    if (steps.blend) bend.copy(steps.forward)
    else bend.copy(upper)
    bend.addScaledVector(axis, -bend.dot(axis)).normalize()
    const along = (upper.lengthSq() - lower.lengthSq() + distance ** 2) / (2 * distance)
    const rise = Math.sqrt(Math.max(0, upper.lengthSq() - along ** 2))

    hip.parent.getWorldQuaternion(parentQ)
    hip.getWorldQuaternion(upperQ)
    knee.getWorldQuaternion(lowerQ)
    ankle.getWorldQuaternion(footQ)
    target.copy(axis).multiplyScalar(along).addScaledVector(bend, rise)
    upperQ.premultiply(delta.setFromUnitVectors(upper.normalize(), target.normalize()))
    target
      .copy(axis)
      .multiplyScalar(distance - along)
      .addScaledVector(bend, -rise)
    lowerQ.premultiply(delta.setFromUnitVectors(lower.normalize(), target.normalize()))
    hip.quaternion.copy(parentQ.invert().multiply(upperQ))
    knee.quaternion.copy(upperQ.invert().multiply(lowerQ))
    ankle.quaternion.copy(lowerQ.invert().multiply(footQ))
  }
  return { restore, solve }
}

// First-person gestures use the same skinned arms as the full character.
// Keep the head and backpack out of the camera, including when looking down.
export function firstPersonLimbs(root, scene, pattern) {
  const body = root.getObjectByName('casual-walker')
  const source = body.geometry
  const geo = new THREE.BufferGeometry()
  Object.assign(geo.attributes, source.attributes)
  const indices = []
  const a = geo.attributes.skinIndex
  const limbs = body.skeleton.bones.map((b) => pattern.test(b.name))
  for (let i = 0; i < source.index.count; i += 3) {
    const tri = [source.index.getX(i), source.index.getX(i + 1), source.index.getX(i + 2)]
    if (tri.every((v) => limbs[a.getX(v)])) indices.push(...tri)
  }
  geo.setIndex(indices)
  const mesh = new THREE.SkinnedMesh(geo, body.material)
  mesh.bind(body.skeleton, body.bindMatrix)
  mesh.matrixAutoUpdate = false
  mesh.frustumCulled = false
  scene.add(mesh)
  return (enabled) => {
    mesh.visible = enabled
    if (enabled) {
      geo.attributes.position = body.geometry.attributes.position
      geo.attributes.normal = body.geometry.attributes.normal
      mesh.material = body.material
      root.updateMatrixWorld(true)
      mesh.matrix.copy(body.matrixWorld)
      mesh.matrixWorldNeedsUpdate = true
    }
  }
}

export function createWalker(scene) {
  const root = new THREE.Group()
  root.name = '校园访客'
  const contact = contactShadow()
  const clips = {}
  scene.add(root)
  let mixer, idle, walk, run, look, spine, left, right, gesture, cyclist, sleeves, legs, shooter, paddler, jumper
  let bodyMotion, steps
  let motion = 0,
    running = 0,
    still = 0,
    phase = 0,
    glance = 0,
    bank = 0,
    lastHeading
  const url = asset('character/student.glb')
  const ready = new GLTFLoader().loadAsync(url).then(({ scene: model, animations }) => {
    for (const clip of animations) clips[clip.name] = clip
    model.scale.setScalar(MODEL_SCALE)
    spine = model.getObjectByName('spine')
    left = footPlant(model, '_L')
    right = footPlant(model, '_R')
    model.traverse((obj) => {
      // The jacket tint is stored relative to the neutral 101/255 vertex color.
      if (obj.isSkinnedMesh) obj.material.color.setScalar(255 / 101)
      if (obj.isMesh) {
        obj.castShadow = true
        obj.receiveShadow = true
      }
    })
    root.add(model, contact)
    bodyMotion = createBodyMotion(root)
    steps = createStepSurface(root)
    gesture = createGesture(root)
    jumper = createJumpPose(model)
    cyclist = createCyclist(root)
    shooter = createShootingPose(root)
    mixer = new THREE.AnimationMixer(model)
    const clip = (name) =>
      mixer.clipAction(THREE.AnimationClip.findByName(animations, name)).setEffectiveWeight(0).play()
    idle = clip('idle').setEffectiveWeight(1)
    walk = clip('walk')
    run = clip('run')
    look = clip('look_around')
    idle.paused = walk.paused = run.paused = look.paused = true
    mixer.update(0)
  })

  let breath=0
  const gaze={yaw:0,pitch:0,effort:0}
  function update(dt, speed, heading, firstPerson, action, bike, ball, kayak, leap, surfaceHeight,yaw=heading,pitch=-.23) {
    root.visible = !firstPerson
    root.rotation.y = Math.PI - heading
    if (!mixer) return
    contact.visible = !kayak

    const { damp, smoothstep, clamp } = THREE.MathUtils
    const tuck = leap?.tuck ?? 0
    const compression = action || bike || ball || kayak ? 0 : (leap?.compression ?? 0)
    const gait = 1 - Math.max(smoothstep(tuck, 0, 0.68), compression)
    contact.material.opacity = 1 - 0.72 * smoothstep(leap?.lift ?? 0, 0, 1.15)
    motion = damp(motion, smoothstep(speed, 0.04, 1.05), 15, dt)
    running = damp(running, smoothstep(speed, 2.05, 3.8), 12, dt)
    contact.scale.z = 1 + 0.4 * motion
    still = speed > 0.04 ? 0 : (still + dt) % 18
    const attention = smoothstep(still, 4, 5.5) * (1 - smoothstep(still, 11, 13))
    glance = damp(glance, attention, 6, dt)
    look.time = idle.time = (idle.time + dt) % idle.getClip().duration
    idle.setEffectiveWeight(1 - gait + gait * (1 - motion) * (1 - glance))
    look.setEffectiveWeight(gait * (1 - motion) * glance)
    walk.setEffectiveWeight(gait * motion * (1 - running))
    run.setEffectiveWeight(gait * motion * running)

    // Both gaits start at the same heel strike. Speed controls the distance
    // travelled, even when a wall or a tight turn interrupts the movement.
    if (still > 0.4 && motion < 0.003) phase = (Math.round(phase * 2) * 0.5) % 1
    // Lengthen the stride before increasing cadence at sprint speeds. The
    // boost is intentionally faster than human running, so cap the animation.
    const onFoot = !firstPerson && !action && !bike && !ball && !kayak && !leap?.airborne && !compression
    steps.sample(onFoot && surfaceHeight)
    const cadence = 1.76 + 0.34 * smoothstep(speed, 5.3, 8.2) + 0.28 * smoothstep(speed, 8.2, 15.5)
    const stepLength = strideLength(running) * (1 - 0.5 * steps.blend)
    phase = (phase + dt * Math.min(cadence + 0.42 * steps.blend, speed / stepLength)) % 1
    walk.time = phase * walk.getClip().duration
    run.time = phase * run.getClip().duration
    // Bank only the torso, so a turn doesn't tilt the supporting foot.
    const delta = heading - (lastHeading ?? heading)
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta)) / Math.max(dt, 0.001)
    lastHeading = heading
    paddler?.reset()
    shooter.reset()
    cyclist.reset()
    gesture.reset()
    left.restore()
    right.restore()
    steps.reset()
    bodyMotion.reset()
    jumper.reset()
    spine.rotateZ(-bank)
    mixer.update(dt)
    bank = damp(bank, clamp(turn, -5, 5) * motion * (0.008 + 0.019 * running), 10, dt)
    spine.rotateZ(bank)
    jumper.apply(leap?.lift ?? 0, tuck, compression)
    breath+=dt*(1+running*.88)
    const view=heading-yaw, side=Math.atan2(Math.sin(view),Math.cos(view))
    const aim=onFoot?(1-running*.64)*(1-smoothstep(Math.abs(side),1.68,2.67)):0
    gaze.yaw=damp(gaze.yaw,aim*clamp(side,-.92,.92),7.2,dt)
    gaze.pitch=damp(gaze.pitch,aim*clamp(pitch+.23,-.37,.4),6.7,dt)
    gaze.effort=damp(gaze.effort,action&&action.kind!=='wave'?1:running*.67,9,dt)
    if (onFoot) {
      bodyMotion.apply(phase, motion, running, steps.grade, turn,breath,gaze)
      steps.apply(MODEL_SCALE)
    }
    if (
      !firstPerson &&
      (steps.blend || compression || (motion > 0.005 && motion < 0.995) || (running > 0.005 && running < 0.995))
    ) {
      root.updateMatrixWorld(true)
      left.solve(steps, phase, motion)
      right.solve(steps, phase + 0.5, motion)
    }
    updatePortrait(root, dt, action?.kind === 'wave', 0.117 * (1 - motion)-.15*gaze.effort,gaze)
    if (action) gesture.apply(action.kind, action.time, firstPerson)
    if (bike) cyclist.apply(bike.phase, bike.steer, bike.scooter)
    if (ball) shooter.apply(ball)
    if (kayak) {
      paddler ??= createPaddler(root, scene)
      paddler.apply(kayak, firstPerson)
    }
    const hands = !!(firstPerson && (action || bike || ball || kayak || leap?.airborne))
    if (hands && !sleeves)
      sleeves = firstPersonLimbs(root, scene, /^(upperarm|forearm|hand|thumb|index|middle|ring|pinky)/)
    sleeves?.(hands)
    const showLegs = !!(firstPerson && (action?.kind === 'kick' || kayak || leap?.airborne))
    if (showLegs && !legs) legs = firstPersonLimbs(root, scene, /^(thigh|calf|foot|toe)/)
    legs?.(showLegs)
  }
  return { root, update, ready, clips }
}
