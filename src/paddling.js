import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createRiderRig } from './cycling.js'

const { sin, cos, PI } = Math
const HALF = 1.16
const GRIP = 0.336
const navy = 0x152a41,
  binding = 0x264962,
  silver = 0xe1f6f6,
  blaze = 0xff671e

// A light touch on the joystick mainly slows cadence. Keep enough amplitude
// to immerse the working blade until the paddler actually rests the shaft.
const amplitude = (effort) => 1 - (1 - effort) ** 6

// Both the arm solver and the wake use the same shaft. The positive blade
// pulls on the left between catch and recovery, with its low point at pi/2.
// Reversing the stroke clock reverses the blade's travel through the water.
export function paddleTip(out, boat, side) {
  const { phase, steer } = boat
  const effort = amplitude(boat.effort)
  const stroke = effort * sin(phase)
  const sweep = effort * cos(phase)
  const tilt = 0.93 * stroke * (1 + 0.42 * sweep * sweep + 0.048 * steer * stroke)
  const angle = 0.71 * sweep
  return out.set(
    0.126 * stroke + 0.019 * steer + side * HALF * cos(tilt) * cos(angle),
    0.556 + 0.089 * effort + 0.048 * sweep * sweep - side * HALF * sin(tilt),
    0.411 + 0.073 * effort + 0.018 * sweep * sweep + side * HALF * cos(tilt) * sin(angle),
  )
}

// One draw call for the entire paddle and one for the buoyancy vest.
function assembly(name, roughness) {
  const pieces = []
  function add(g, tint) {
    g = g.index ? g.toNonIndexed() : g
    g.deleteAttribute('uv')
    const color = new T.Color(tint)
    const rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    pieces.push(g)
  }
  function finish() {
    const mesh = new T.Mesh(
      mergeGeometries(pieces),
      new T.MeshStandardMaterial({ vertexColors: true, roughness }),
    )
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  return { add, finish }
}

function doublePaddle() {
  const { add, finish } = assembly('双叶桨', 0.41)
  function tube(x, length, radius, tint) {
    add(new T.CylinderGeometry(radius, radius, length, 14).rotateZ(PI / 2).translate(x, 0, 0), tint)
  }
  tube(0, 1.57, 0.0148, 0x102233)
  tube(0, 0.042, 0.016, binding)
  for (const side of [-1, 1]) {
    tube(side * GRIP, 0.188, 0.016, 0x283c48)
    tube(side * 0.43, 0.012, 0.0166, blaze)
    tube(side * 0.238, 0.012, 0.0166, silver)
    tube(side * 0.621, 0.012, 0.036, navy)
    tube(side * 0.64, 0.041, 0.018, navy)
    tube(side * 0.668, 0.014, 0.017, blaze)
    // Sweep asymmetrical sections into a cupped blade. The centreline
    // carries the stiffening rib outward from the shaft.
    const profile = [
      // Radius along shaft, blade half-width, offset, rib height, finish
      [0.706, 0.014, 0, 0.016, navy],
      [0.77, 0.031, 0.006, 0.014, binding],
      [0.844, 0.066, 0.011, 0.012, blaze],
      [0.962, 0.087, 0.012, 0.008, blaze],
      [1.03, 0.091, 0.01, 0.006, silver],
      [1.053, 0.091, 0.009, 0.005, navy],
      [1.067, 0.09, 0.009, 0.004, blaze],
      [1.112, 0.082, 0.007, 0.003, blaze],
      [1.144, 0.059, 0.005, 0.003, navy],
      [HALF, 0.0, 0, 0.001, navy],
    ]
    function section([u, w, h, r], a) {
      const k = cos(a)
      return new T.Vector3(
        side * u,
        side * (h + k * w),
        2.1 * w * w * k * k + sin(a) * (0.002 + r * Math.exp(-k * k * 12)),
      )
    }
    for (let i = 1; i < profile.length; i++) {
      const p = []
      for (let j = 0; j < 24; j++) {
        const a = (PI * j) / 12,
          b = (PI * (j + 1)) / 12
        const v = section(profile[i - 1], a),
          w = section(profile[i - 1], b)
        const u = section(profile[i], a),
          t = section(profile[i], b)
        p.push(v, w, u, u, w, t)
      }
      const g = new T.BufferGeometry().setFromPoints(p)
      g.computeVertexNormals()
      add(g, profile[i - 1][4])
    }
  }
  return finish()
}

function buoyancyVest() {
  const { add, finish } = assembly('运动浮力背心', 0.86)
  // Chest-local foam panels with a narrow dark zip and clearance for the arms.
  function panel(a, b, low, high, depth, tint) {
    const geometry = new T.CylinderGeometry(1, 1, high - low, 36, 1, false, a, b - a)
    geometry.scale(0.19 + depth, 1, 0.163 + depth).translate(0, (low + high) / 2, 0.019)
    add(geometry, tint)
  }
  panel(0, 2 * PI, -0.148, 0.118, 0, navy)
  for (const side of [-1, 1]) {
    const mid = side > 0 ? 0.91 : -0.91
    panel(mid - 0.866, mid + 0.866, -0.139, 0.121, 0.008, blaze)
    panel(PI + mid - 0.77, PI + mid + 0.77, -0.137, 0.115, 0.007, blaze)
    for (const angle of [side * 0.63, PI + side * 0.63]) {
      panel(angle - 0.205, angle + 0.205, 0.017, 0.092, 0.011, silver)
      panel(angle - 0.205, angle + 0.205, 0.045, 0.051, 0.012, binding)
    }
    const strap = new T.TorusGeometry(0.139, 0.025, 8, 32, PI)
    strap
      .scale(1, 1.22, 1.32)
      .rotateY(PI / 2)
      .translate(0.116 * side, 0.08, 0.017)
    add(strap, navy)
  }
  for (const y of [-0.102, -0.024]) {
    panel(0, 2 * PI, y - 0.014, y + 0.014, 0.013, navy)
    add(new T.BoxGeometry(0.072, 0.039, 0.018).translate(0, y, 0.196), binding)
    add(new T.BoxGeometry(0.029, 0.013, 0.003).translate(0, y, 0.206), silver)
  }
  return finish()
}

export function createPaddler(root, scene) {
  const { bones, bag, start, reset: restore, torso, reach, aim, grasp } = createRiderRig(root)
  const paddle = doublePaddle(),
    vest = buoyancyVest()
  // Scene siblings keep the shaft visible in first person and out of the
  // visitor hierarchy cloned for the avatar preview and the crowd.
  scene.add(paddle, vest)
  const center = new T.Vector3(),
    lateral = new T.Vector3(),
    up = new T.Vector3(),
    forward = new T.Vector3()
  const goal = new T.Vector3(),
    pole = new T.Vector3(),
    hint = new T.Vector3()
  const basis = new T.Matrix4()
  const chest = bones.get('chest')

  function reset() {
    restore()
    vest.visible = paddle.visible = false
  }
  reset()

  function leg(s, suffix) {
    const ankle = bones.get('foot' + suffix)
    reach(
      bones.get('thigh' + suffix),
      bones.get('calf' + suffix),
      ankle,
      goal.set(0.114 * s, 0.2, 0.683),
      pole.set(0.27 * s, 1, 0),
      hint.set(-1, 0, 0),
    )
    aim(ankle, goal.set(0.036 * s, 0.55, 0.83), hint.set(-0.96, -0.058 * s, 0.18 * s))
    aim(bones.get('toe' + suffix), goal.set(0.05 * s, 0.85, 0.52), hint.set(-0.364, -0.47 * s, 0.8 * s))
  }

  function arm(s, suffix) {
    const hand = bones.get('hand' + suffix)
    goal
      .copy(center)
      .addScaledVector(lateral, s * GRIP)
      .addScaledVector(forward, -0.102)
      .addScaledVector(up, 0.024)
    reach(
      bones.get('upperarm' + suffix),
      bones.get('forearm' + suffix),
      hand,
      goal,
      pole.set(s, -0.65, -0.35),
      hint.set(-0.87, -0.41 * s, 0),
    )
    aim(hand, forward, hint.copy(up).multiplyScalar(-s))
    grasp(s, suffix)
  }

  function apply(boat, firstPerson) {
    const { phase, steer } = boat
    const effort = amplitude(boat.effort)
    const twist = -0.51 * cos(phase) * effort
    const lean = -0.115 * sin(phase) * effort + 0.075 * steer
    const pitch = 0.105 + 0.052 * effort + 0.025 * effort * cos(phase * 2)
    start(0, 0.248, 0)
    if (bag) bag.visible = false
    torso('hips', 0.16, 0.092 * twist, 0)
    torso('spine', pitch, 0.38 * twist, lean * 0.32)
    torso('spine1', pitch, 0.68 * twist, lean * 0.65)
    torso('chest', pitch, twist, lean)
    torso('neck', pitch * 0.52, 0.5 * twist - 0.075 * steer, lean * 0.62)
    torso('head', 0.038, 0.12 * twist - 0.19 * steer, lean * 0.16)
    leg(1, '_L')
    leg(-1, '_R')

    paddleTip(lateral, boat, 1)
    paddleTip(center, boat, -1)
    center.lerp(lateral, 0.5)
    lateral.sub(center).normalize()
    forward.set(-lateral.z, 0, lateral.x).normalize()
    up.crossVectors(forward, lateral)
    arm(1, '_L')
    arm(-1, '_R')

    paddle.visible = true
    paddle.position.copy(center).applyQuaternion(root.quaternion).add(root.position)
    paddle.quaternion
      .setFromRotationMatrix(basis.makeBasis(lateral, up, forward))
      .premultiply(root.quaternion)
    vest.visible = !firstPerson
    if (vest.visible) {
      chest.updateWorldMatrix(true, false)
      chest.matrixWorld.decompose(vest.position, vest.quaternion, vest.scale)
    }
  }
  return { apply, reset }
}
