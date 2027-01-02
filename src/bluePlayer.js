import * as T from 'three'
import { parts } from './blueModels.js'

const { sin, cos, PI } = Math
const sides = [-1, 1]
const yellow = 0xffad24,
  red = 0xf05023,
  dark = 0x162837,
  ink = 0x081c26,
  white = 0xe7f5ef,
  steel = 0xa6c1c8,
  teal = 0x13b7bc
function at(group, x, y, z) {
  const obj = new T.Group()
  obj.position.set(x, y, z)
  group.add(obj)
  return obj
}
export function fieldActor(mode, material) {
  if (mode === 'rov') return vehicle(material)
  const root = new T.Group(),
    dive = mode === 'dive'
  const torso = at(root, 0, dive ? 0 : 0.86, 0)
  const k = parts(torso, material)
  const { oval, rod, tube, box, small, ring } = k
  const face = dive ? dark : 0xe7ac86
  oval(dive ? ink : 0xb76334, 0, 0.251, 0, 0.227, 0.378, 0.161)
  oval(dive ? dark : yellow, 0, 0.443, 0, 0.228, 0.14, 0.156)
  oval(face, 0, 0.707, -0.014, 0.128, 0.169, 0.138)
  rod(face, 0.076, [0, 0.511, 0], [0, 0.69, 0])
  if (dive) {
    oval(ink, 0, 0.729, -0.014, 0.136, 0.168, 0.142)
    box(teal, 0, 0.711, -0.146, 0.238, 0.094, 0.037)
    box(ink, 0, 0.711, -0.165, 0.012, 0.094, 0.03)
    oval(yellow, 0, 0.63, -0.145, 0.063, 0.056, 0.055)
    tube(ink, 0.019, [
      [0, 0.63, -0.162],
      [0.18, 0.571, -0.116],
      [0.284, 0.46, 0.184],
      [0, 0.667, 0.229],
    ])
    for (const s of sides) {
      const x = s * 0.079
      rod(steel, 0.082, [x, 0.043, 0.228], [x, 0.524, 0.228])
      for (const y of [0.044, 0.53]) oval(steel, x, y, 0.228, 0.082, 0.081, 0.082)
      for (const y of [0.115, 0.258, 0.412])
        rod(y === 0.258 ? yellow : dark, 0.087, [x, y, 0.228], [x, y + 0.052, 0.228])
      rod(yellow, 0.033, [x, 0.591, 0.228], [x, 0.656, 0.228])
      tube(yellow, 0.013, [
        [x, 0.633, 0.228],
        [x * 1.93, 0.614, 0.192],
        [x * 2.87, 0.428, 0.136],
      ])
    }
  } else {
    oval(0x47261e, 0, 0.771, 0.024, 0.153, 0.123, 0.137)
    oval(yellow, 0, 0.786, 0, 0.255, 0.026, 0.238)
    oval(0xf5b24c, 0, 0.823, 0, 0.149, 0.086, 0.153)
    ring(0x58392d, 0, 0.812, 0, 0.143, 0.011, PI / 2)
    box(red, 0, 0.093, 0, 0.385, 0.21, 0.317)
    box(0x203e40, 0, 0.244, 0.164, 0.312, 0.336, 0.159)
    box(0xe8a34a, 0, 0.244, 0.239, 0.296, 0.098, 0.034)
    for (const side of sides) small(ink, side * 0.048, 0.712, -0.138, 0.012)
    oval(0xeca87f, 0, 0.667, -0.148, 0.019, 0.031, 0.013)
  }
  const limbs = []
  for (const side of sides) {
    const x = side * 0.108
    tube(dark, 0.023, [
      [x, 0.092, -0.132],
      [x * 1.29, 0.553, -0.084],
      [x * 1.25, 0.558, 0.129],
      [x, 0.205, 0.175],
    ])
    const leg = at(torso, x, 0, 0),
      knee = at(leg, 0, -0.414, 0)
    const thigh = parts(leg, material),
      calf = parts(knee, material)
    thigh.oval(dive ? ink : 0x395451, 0, -0.197, 0, 0.112, 0.261, 0.118)
    thigh.box(dive ? yellow : 0x537668, side * 0.101, -0.182, 0.007, 0.022, 0.171, 0.095)
    calf.oval(dive ? dark : 0x425b55, 0, -0.143, 0.012, 0.084, 0.242, 0.092)
    calf.rod(dive ? ink : 0x284547, 0.086, [0, -0.352, 0], [0, -0.192, 0])
    calf.rod(yellow, 0.089, [0, -0.215, 0], [0, -0.186, 0])
    calf.oval(ink, 0, -0.374, -0.052, 0.088, 0.077, 0.161)
    if (dive) {
      calf.box(yellow, 0, -0.588, -0.038, 0.182, 0.418, 0.044, 0.13)
      for (const s of sides) calf.box(ink, 0.079 * s, -0.589, -0.038, 0.018, 0.442, 0.058, 0.13)
    }
    const arm = at(torso, side * 0.208, 0.447, 0.002)
    const elbow = at(arm, 0.068 * side, -0.278, 0)
    const upper = parts(arm, material),
      lower = parts(elbow, material)
    upper.oval(dive ? dark : red, 0.034 * side, -0.122, 0, 0.086, 0.192, 0.097, 0, 0, side * 0.206)
    lower.oval(dive ? ink : yellow, 0, -0.137, 0, 0.066, 0.176, 0.07)
    lower.rod(white, 0.067, [0, -0.166, 0], [0, -0.121, 0])
    lower.oval(ink, 0, -0.32, 0, 0.061, 0.086, 0.062)
    let bucket
    if (!dive && side > 0) {
      bucket = at(elbow, 0.057, -0.343, 0)
      const p = parts(bucket, material)
      p.tube(steel, 0.007, [
        [0, -0.165, -0.144],
        [0, 0, 0],
        [0, -0.165, 0.144],
      ])
      p.piece(0x17a8aa, new T.CylinderGeometry(0.149, 0.109, 0.245, 24, 1, true), 0, -0.29, 0)
      p.ring(white, 0, -0.168, 0, 0.148, 0.012, PI / 2)
      p.rod(dark, 0.106, [0, -0.402, 0], [0, -0.414, 0])
      p.finish()
    }
    for (const m of [thigh, calf, upper, lower]) m.finish()
    limbs.push({ side, leg, knee, arm, elbow, bucket })
  }
  k.finish()
  let phase = 0
  function animate(s, dt) {
    const speed = Math.min(1, s.speed / 2.4)
    phase += dt * (dive ? 2.12 + speed * 3.94 : s.speed * 3.4)
    const grab = sin(s.scan * PI)
    torso.rotation.x = dive ? -1.243 + Math.min(0.41, s.vy * 0.135) - grab * 0.33 : -0.09 * speed - 0.59 * grab
    torso.position.y = dive ? 0.044 * sin(phase * 0.57) : 0.86 + 0.027 * speed * Math.abs(sin(phase)) - 0.133 * grab
    for (const { side, leg, knee, arm, elbow, bucket } of limbs) {
      const t = sin(phase) * side
      leg.rotation.x = dive ? -0.29 + t * (0.152 + 0.198 * speed) : 0.529 * t * speed + 0.54 * grab
      knee.rotation.x = dive
        ? -0.34 + 0.29 * cos(phase) * side
        : -0.048 - 0.61 * speed * Math.max(0, -cos(phase) * side) - 1.011 * grab
      arm.rotation.x = dive
        ? 2.41 + side * 0.166 * sin(phase) + grab * 0.24
        : -0.11 - 0.31 * speed * t + (side < 0 ? 0.881 * grab : 0.37 * grab)
      arm.rotation.z = dive ? side * 0.284 : side * 0.051
      elbow.rotation.x = dive ? 0.54 : 0.32 + 0.095 * speed
      if (bucket) bucket.rotation.x = -(arm.rotation.x + elbow.rotation.x + torso.rotation.x)
    }
  }
  return { root, animate }
}

function vehicle(mat) {
  const root = new T.Group()
  const hull = at(root, 0, 0, 0)
  const k = parts(hull, mat),
    props = []
  const { box, rod, ring, oval, tube } = k
  for (const side of sides) {
    const x = 0.389 * side
    for (const z of [-0.39, 0.39]) {
      rod(steel, 0.036, [x, -0.256, z], [x, 0.318, z])
      box(ink, x, 0.272, z, 0.099, 0.125, 0.124)
    }
    for (const y of [-0.238, 0.286]) {
      box(dark, x, y, 0, 0.086, 0.072, 0.96)
      box(yellow, 0, y, side * 0.404, 0.86, 0.066, 0.066)
    }
    box(yellow, x * 0.613, 0.336, 0, 0.285, 0.124, 0.896)
    box(white, x * 0.613, 0.401, -0.291, 0.285, 0.014, 0.119)
    box(ink, x * 0.613, 0.401, -0.186, 0.285, 0.014, 0.071)
    box(teal, x * 0.613, 0.401, 0.213, 0.285, 0.014, 0.052)
    rod(ink, 0.036, [x, -0.29, -0.48], [x, -0.29, 0.48])
    for (const z of [-0.236, 0.236]) {
      const p = at(hull, x * 1.277, 0, z)
      const housing = parts(p, mat)
      housing.ring(dark, 0, 0, 0, 0.132, 0.031, PI / 2)
      housing.ring(steel, 0, 0.042, 0, 0.12, 0.012, PI / 2)
      housing.finish()
      props.push([at(p, 0, 0, 0), side])
    }
    ring(dark, 0.214 * side, 0.021, 0.447, 0.126, 0.039)
    ring(steel, 0.214 * side, 0.021, 0.488, 0.131, 0.008)
    const rotor = at(hull, 0.214 * side, 0.021, 0.461)
    rotor.rotation.x = PI / 2
    props.push([rotor, side])
    rod(ink, 0.059, [x * 0.61, 0.19, -0.359], [x * 0.61, 0.19, -0.538])
    oval(0xfcffd6, x * 0.61, 0.19, -0.539, 0.057, 0.057, 0.017)
  }
  for (const [p] of props) {
    const part = parts(p, mat)
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2
      part.oval(0x70898c, 0.073 * sin(a), 0, 0.073 * cos(a), 0.032, 0.012, 0.053, 0, a, 0.46)
    }
    part.small(yellow, 0, 0, 0, 0.028)
    part.finish()
  }
  rod(0x446673, 0.157, [0, 0, -0.385], [0, 0, 0.315])
  rod(ink, 0.129, [0, 0, -0.337], [0, 0, -0.503])
  ring(steel, 0, 0, -0.486, 0.101, 0.014)
  oval(0x0767aa, 0, 0, -0.503, 0.081, 0.081, 0.044)
  tube(
    red,
    0.019,
    [
      [0, 0.406, 0.24],
      [0, 0.747, 0.5],
      [0.22, 1, 0.71],
      [0.516, 1.67, 0.774],
      [0.711, 3.19, 1.16],
      [1.34, 8.76, 1.574],
      [1.722, 15, 1.82],
      [2.66, 28, 1.88],
    ],
    42,
  )
  const arm = at(hull, 0, -0.208, -0.443)
  const jaws = []
  const boom = parts(arm, mat)
  boom.rod(steel, 0.054, [0, 0, 0], [0, 0, -0.416])
  boom.rod(dark, 0.067, [0, 0, -0.363], [0, 0, -0.465])
  boom.finish()
  for (const side of sides) {
    const jaw = at(arm, side * 0.061, 0, -0.417)
    const claw = parts(jaw, mat)
    claw.tube(yellow, 0.023, [
      [0, 0, 0],
      [0.082 * side, 0, -0.136],
      [0.048 * side, 0, -0.188],
    ])
    claw.finish()
    jaws.push([side, jaw])
  }
  k.finish()
  return {
    root,
    animate(s, dt) {
      hull.rotation.z = 0.04 * sin(s.sceneTime * 1.57)
      hull.rotation.x = -0.075 + 0.078 * s.vy
      hull.position.y = 0.027 * cos(s.sceneTime)
      for (const [p, side] of props) p.rotation.y += side * dt * (5 + s.speed * 18)
      arm.rotation.x = -0.13 - 0.62 * sin(s.scan * PI)
      arm.scale.z = 1 + sin(s.scan * PI) * 1.38
      for (const [side, jaw] of jaws) jaw.rotation.y = side * (0.27 - 0.67 * cos(s.scan * PI * 1.67))
    },
  }
}
