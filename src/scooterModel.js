import * as T from 'three'
import { decal, vesselKit } from './zijinVesselKit.js'
import { bayOffset } from './scooter.js'

const { PI } = Math
const black = 0x19252e,
  trim = 0x324351,
  silver = 0xb2c3cf,
  white = 0xeff6ed,
  mint = 0x55f6cd,
  amber = 0xffa321
export const scooterDimensions = { axle: 0.595, wheel: 0.235, label: '电瓶车' }

// The fixed body, steerable fork and wheels are separate batches. The same
// geometry also serves the remote avatar, without sharing its material tint.
function wheel() {
  const root = new T.Group()
  const { ring, rod, box, finish } = vesselKit(root)
  const across = [0, PI / 2, 0]
  ring([0, 0, 0], 0.187, 0.048, black, across)
  ring([0, 0, 0], 0.146, 0.018, silver, across)
  rod([-0.042, 0, 0], [0.042, 0, 0], 0.056, trim, undefined, 16)
  for (const side of [-1, 1]) {
    ring([side * 0.041, 0, 0], 0.17, 0.004, trim, across)
    rod([side * 0.041, 0, 0], [side * 0.052, 0, 0], 0.031, silver)
  }
  for (let j = 0; j < 10; j++) {
    const a = (PI * j) / 5
    box([0, 0.091 * Math.cos(a), 0.091 * Math.sin(a)], [0.038, 0.101, 0.015], silver, [a + 0.2, 0, 0])
  }
  ring([0.046, 0, 0], 0.1, 0.01, silver, across)
  return finish()
}

function chassis() {
  const group = new T.Group()
  const { soft, box, ball, path, rod, profile, lights, metal, finish } = vesselKit(group)
  // Smooth side panels under the two-level saddle, a recessed battery tray
  // below the footboards and a swept front splash shield.
  soft([0, 0.567, -0.397], [0.418, 0.257, 0.806], 0xffffff, 0.121, [-0.067, 0, 0], metal)
  soft([0, 0.377, -0.176], [0.344, 0.469, 0.316], 0xffffff, 0.071, [0.11, 0, 0], metal)
  soft([0, 0.707, -0.353], [0.412, 0.147, 0.712], black, 0.07)
  soft([0, 0.758, -0.543], [0.4, 0.122, 0.393], trim, 0.059)
  soft([0, 0.15, 0.006], [0.446, 0.099, 0.72], black, 0.048)
  soft([0, 0.179, 0.099], [0.445, 0.038, 0.54], trim, 0.019)
  soft([0, 0.495, 0.412], [0.406, 0.722, 0.144], 0xffffff, 0.072, [0.219, 0, 0], metal)
  soft([0, 0.633, 0.507], [0.33, 0.498, 0.14], 0xffffff, 0.069, [0.17, 0, 0], metal)
  soft([0, 0.682, 0.583], [0.115, 0.36, 0.03], trim, 0.014, [0.17, 0, 0])
  ball([0, 0.718, 0.607], [0.039, 0.039, 0.011], silver)
  for (const s of [-1, 1]) {
    const x = s * 0.123
    soft([x, 0.199, 0.117], [0.168, 0.012, 0.426], black, 0.006)
    for (let j = 0; j < 8; j++) box([x, 0.206, 0.049 * j - 0.05], [0.152, 0.004, 0.009], trim)
    box([0.223 * s, 0.143, 0.048], [0.006, 0.018, 0.538], silver)
    soft([0.145 * s, 0.689, 0.564], [0.038, 0.135, 0.026], amber, 0.012, [0.2, 0, 0])
    // Swing arm and twin shocks.
    rod([x, 0.24, -0.222], [x, 0.235, -0.595], 0.046, trim)
    rod([x, 0.248, -0.59], [x, 0.492, -0.48], 0.023, silver)
    for (let j = 0; j < 6; j++)
      rod([x, 0.316 + 0.021 * j, -0.56 + 0.01 * j], [x, 0.327 + 0.021 * j, -0.554 + 0.01 * j], 0.034, black)
    box([s * 0.21, 0.595, -0.438], [0.008, 0.024, 0.39], silver, [-0.07, 0, 0])
    profile(
      s * 0.214,
      0.01,
      [
        [-0.38, 0.633],
        [-0.417, 0.563],
        [-0.38, 0.563],
        [-0.396, 0.51],
        [-0.32, 0.59],
        [-0.359, 0.59],
        [-0.33, 0.633],
      ],
      white,
    )
    path(
      [
        [s * 0.182, 0.702, -0.542],
        [s * 0.231, 0.782, -0.604],
        [s * 0.212, 0.809, -0.766],
        [s * 0.136, 0.81, -0.812],
        [0, 0.81, -0.812],
      ],
      0.014,
      silver,
    )
    soft([s * 0.149, 0.626, -0.784], [0.057, 0.037, 0.028], amber, 0.013)
  }
  soft([0, 0.627, -0.798], [0.212, 0.056, 0.031], white, 0.015, undefined, lights)
  soft([0, 0.49, -0.788], [0.167, 0.169, 0.032], black, 0.016, [0.35, 0, 0])
  box([0, 0.475, -0.818], [0.15, 0.083, 0.008], 0x40ad76, [0.35, 0, 0])
  finish()
  group.children.find((mesh) => mesh.material === lights).name = '制动灯'
  return group
}

function handlebar() {
  const group = new T.Group()
  const { rod, ball, path, soft, ring, box, lights, metal, finish } = vesselKit(group)
  for (const s of [-1, 1]) {
    const x = s * 0.081
    rod([x, 0.235, 0], [x, 0.64, -0.097], 0.021, silver)
    rod([x, 0.224, 0], [x, 0.392, -0.04], 0.029, trim)
    rod([x, 0.539, -0.079], [0, 0.612, -0.093], 0.03, black)
    soft([s * 0.082, 0.301, 0.013], [0.029, 0.075, 0.032], 0xca3a21, 0.014)
    path(
      [
        [0, 1.017, -0.161],
        [s * 0.161, 1.04, -0.174],
        [s * 0.235, 1.049, -0.215],
      ],
      0.021,
      silver,
    )
    rod([s * 0.214, 1.049, -0.215], [s * 0.359, 1.049, -0.215], 0.022, black)
    rod([s * 0.189, 1.044, -0.211], [s * 0.226, 1.044, -0.211], 0.037, trim)
    rod([s * 0.207, 1.035, -0.2], [s * 0.34, 1.018, -0.155], 0.009, silver)
    path(
      [
        [s * 0.192, 1.052, -0.182],
        [s * 0.219, 1.162, -0.137],
        [s * 0.308, 1.217, -0.122],
      ],
      0.009,
      trim,
    )
    ball([s * 0.312, 1.23, -0.12], [0.076, 0.052, 0.03], black)
    ball([s * 0.312, 1.23, -0.133], [0.068, 0.044, 0.02], 0xb6e4f2)
  }
  soft([0, 0.493, 0], [0.16, 0.091, 0.399], 0xffffff, 0.045, undefined, metal)
  rod([0, 0.532, -0.081], [0, 1.054, -0.167], 0.057, trim)
  soft([0, 1.015, -0.132], [0.409, 0.116, 0.155], 0xffffff, 0.056, undefined, metal)
  rod([0, 1.024, -0.146], [0, 1.024, -0.014], 0.103, black, undefined, 28)
  ring([0, 1.024, -0.013], 0.092, 0.011, silver)
  ring([0, 1.024, -0.007], 0.077, 0.006, white, undefined, lights)
  ball([0, 1.024, -0.015], [0.062, 0.062, 0.012], 0xb5e3ea)
  box([0, 1.024, -0.001], [0.114, 0.02, 0.006], white, undefined, lights)
  soft([0, 1.084, -0.194], [0.19, 0.059, 0.099], trim, 0.021, [-0.56, 0, 0])
  box([0, 1.108, -0.21], [0.149, 0.009, 0.061], black, [-0.56, 0, 0])
  for (let j = 0; j < 5; j++) box([0.02 * j - 0.04, 1.114, -0.215], [0.014, 0.004, 0.027], mint, [-0.56, 0, 0], lights)
  return finish()
}

let template
const movingParts = new WeakMap()
export function scooterModel(paint) {
  if (!template) {
    const front = handlebar()
    front.name = '转向总成'
    front.position.z = scooterDimensions.axle
    const rear = wheel(),
      tire = rear.clone()
    tire.name = '前轮'
    rear.name = '后轮'
    rear.position.set(0, scooterDimensions.wheel, -scooterDimensions.axle)
    tire.position.y = scooterDimensions.wheel
    front.add(tire)
    template = new T.Group()
    template.name = '校园电瓶车'
    template.add(chassis(), front, rear)
  }
  const model = template.clone()
  model.traverse((mesh) => {
    if (mesh.isMesh && mesh.material.metalness > 0) {
      mesh.material = mesh.material.clone()
      mesh.material.color.setHex(paint)
      mesh.name = '烤漆'
    }
  })
  const lamp = model.getObjectByName('制动灯')
  lamp.material = lamp.material.clone()
  lamp.material.color.setHex(0xa52222)
  movingParts.set(model, {
    fork: model.getObjectByName('转向总成'),
    rear: model.getObjectByName('后轮'),
    front: model.getObjectByName('前轮'),
    lamp,
  })
  return model
}

export function moveScooter(group, { steer, spin, brake }) {
  const { fork, rear, front, lamp } = movingParts.get(group)
  fork.rotation.y = steer
  rear.rotation.x = front.rotation.x = spin
  lamp.material.color.setHex(brake ? 0xff493a : 0xa52222)
}

function terminal() {
  const group = new T.Group()
  group.name = '电瓶车充电桩'
  const { box, soft, rod, path, ring, face, lights, finish } = vesselKit(group)
  soft([0, 0.048, 0], [0.764, 0.107, 0.476], trim, 0.047)
  soft([0, 0.864, 0], [0.542, 1.668, 0.285], white, 0.087)
  soft([0, 1.592, 0], [0.558, 0.259, 0.312], 0x067f73, 0.079)
  soft([0, 0.977, 0.13], [0.442, 0.835, 0.058], black, 0.029)
  box([0, 1.18, 0.162], [0.337, 0.211, 0.017], 0x173e45)
  for (let i = 0; i < 6; i++) box([-0.109 + 0.043 * i, 1.18, 0.172], [0.034, 0.112, 0.008], i < 5 ? mint : trim)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++)
      rod([0.307 * s, 0.1, 0.173 * (2 * j - 1)], [0.307 * s, 0.114, 0.173 * (2 * j - 1)], 0.021, silver)
    // Coiled leads, insulated plugs and twin sockets.
    const x = s * 0.105
    ring([x, 0.829, 0.163], 0.069, 0.013, 0x66bea9)
    rod([x, 0.829, 0.163], [x, 0.829, 0.214], 0.056, trim)
    rod([x, 0.829, 0.216], [s * 0.151, 0.708, 0.253], 0.029, 0x38be8f)
    const lead = new T.CatmullRomCurve3(
      [
        [s * 0.151, 0.708, 0.25],
        [s * 0.199, 0.265, 0.236],
        [s * 0.29, 0.225, 0.155],
        [s * 0.375, 0.47, 0.1],
        [s * 0.36, 0.938, 0.016],
        [s * 0.255, 1.045, 0],
      ].map((a) => new T.Vector3(...a)),
    )
    path(
      lead.getPoints(22).map((p) => p.toArray()),
      0.015,
      black,
    )
    box([bayOffset + s * 0.666, 0.014, 1.58], [0.062, 0.013, 2.24], 0x1da989)
    // Illuminated lightning bolt visible from both directions.
    const z = s * 0.158
    face(
      [
        [-0.006, 1.684, z],
        [-0.079, 1.577, z],
        [0.015, 1.577, z],
        [0.06, 1.684, z],
      ],
      white,
      lights,
    )
    face(
      [
        [0.08, 1.611, z],
        [-0.011, 1.611, z],
        [-0.045, 1.493, z],
      ],
      white,
      lights,
    )
  }
  box([bayOffset, 0.014, 0.46], [1.38, 0.013, 0.062], 0x1da989)
  // Approaching the south gate, the rider sees the back of the terminal.
  const sign = decal(group, 512, 224, (g) => {
    g.fillStyle = '#0e4a47'
    g.textAlign = 'center'
    g.font = 'bold 104px "Microsoft YaHei", sans-serif'
    g.fillText('充电桩', 256, 110)
    g.font = 'bold 48px Arial, sans-serif'
    g.fillText('CHARGING', 256, 184)
  })
  sign([0, 1.22, -0.145], 0.48, 0.21, [0, PI, 0])
  finish()
  return group
}

export function chargerModel() {
  const template = terminal()
  const lamp = new T.BoxGeometry(0.394, 0.037, 0.294)
  return function build(scene, site) {
    const group = template.clone()
    group.position.set(site.x, site.y, site.z)
    group.rotation.y = site.rot
    const led = new T.Mesh(lamp, new T.MeshBasicMaterial({ color: mint }))
    led.position.y = 1.431
    group.add(led)
    scene.add(group)
    return (charging) => led.material.color.setHex(charging ? amber : mint)
  }
}
