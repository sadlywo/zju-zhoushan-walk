import * as T from 'three'
import { grade } from './garage.js'
import { carTools } from './m4.js'
import { buildShell, distantShell } from './exoticBody.js'
import { cockpit } from './exoticCockpit.js'

// Metres. Nose on +Z, left wheels on +X.
export const exoticModels = {
  veloce: { w: 1.98, d: 4.64, h: 1.21, axle: 1.34, wheel: 0.344, accent: 0xff3948 },
  fulmine: { w: 2.02, d: 4.78, h: 1.17, axle: 1.39, wheel: 0.35, accent: 0xffbe1c, sharp: true },
  brezza: {
    w: 1.98,
    d: 4.64,
    h: 1.145,
    axle: 1.34,
    wheel: 0.344,
    accent: 0x55ddff,
    roadster: true,
    spokes: 7,
    rim: 0xe6f5ff,
    caliper: 0xff641d,
  },
  ombra: {
    w: 2.08,
    d: 4.86,
    h: 1.25,
    axle: 1.39,
    wheel: 0.35,
    accent: 0xc7ff2a,
    sharp: true,
    racer: true,
    spokes: 6,
    rim: 0xa1adbf,
    caliper: 0xc7ff2a,
  },
  lunga: {
    w: 2,
    d: 5.04,
    h: 1.21,
    axle: 1.34,
    wheel: 0.344,
    accent: 0x13e5cb,
    longtail: true,
    spokes: 8,
    rim: 0xdfab73,
    caliper: 0x12bca6,
  },
}

const { sin, cos, PI } = Math
const sides = [-1, 1]
const black = 0x0c0f16,
  steel = 0x6a7079

// One shared wheel mesh per design. The two right hubs mirror the left hubs.
// The painted caliper follows steering but never rotates with the tyre.
function wheel(b, m, spec) {
  const { add, rod, flush, box } = b
  const { trim } = m
  const hub = new T.Group()
  const rim = new T.Group()
  const { sharp } = spec
  const r = spec.wheel,
    lip = r - 0.078
  const ring = (radius, width, offset, color) =>
    add(trim, new T.TorusGeometry(radius, width, 5, 36).rotateY(PI / 2).translate(offset, 0, 0), color)
  const disk = (a, d, radius, color) => rod(trim, color, [a, 0, 0], [d, 0, 0], radius, 32)
  const tread = [
    [lip, -0.133],
    [r - 0.03, -0.141],
    [r, -0.108],
    [r, 0.106],
    [r - 0.012, 0.133],
    [r - 0.036, 0.15],
    [lip, 0.144],
    [lip, -0.133],
  ]
  add(
    trim,
    new T.LatheGeometry(
      tread.map(([x, y]) => new T.Vector2(x, y)),
      40,
    ).rotateZ(-PI / 2),
    0x15171c,
  )
  disk(-0.128, 0.07, lip, black)
  disk(0.07, 0.081, 0.21, steel)
  disk(0.081, 0.083, 0.121, 0x343842)
  ring(0.302, 0.003, 0.149, 0x303438)
  ring(lip, 0.012, 0.141, 0x313846)
  const {
    spokes = 5,
    rim: finish = sharp ? 0xc79747 : 0xc2c7d1,
    caliper = sharp ? 0xe52b13 : 0xffc01b,
  } = spec
  ring(lip + 0.004, 0.004, 0.153, finish)
  box(trim, caliper, 0.095, 0.01, -0.169, 0.043, 0.2, 0.083, 0.019)
  flush(hub)
  const polar = (a, d, x) => [x, d * cos(a), d * sin(a)]
  for (let i = 0; i < spokes; i++) {
    const a = (i * 2 * PI) / spokes
    const start = polar(a, 0.045, 0.113),
      fork = polar(a, 0.142, 0.143)
    rod(trim, 0x292e38, start, fork, 0.031, 6)
    for (const s of sides) {
      const angle = a + s * (sharp ? 0.324 : 0.189) + (sharp ? 0.203 : spec.roadster ? -0.238 : 0)
      const end = polar(angle, lip, 0.147)
      rod(trim, 0x222731, fork, end, 0.018, 6)
      rod(trim, finish, polar(a + s * 0.067, 0.117, 0.164), polar(angle, lip, 0.162), 0.0055, 5)
    }
    rod(trim, steel, polar(a, 0.047, 0.132), polar(a, 0.047, 0.143), 0.008, 6)
    const holes = Math.round(25 / spokes)
    for (let j = 0; j < holes; j++) {
      const angle = a + (2 * PI * j) / (spokes * holes),
        r = 0.179 + 0.009 * (j % 2)
      rod(trim, black, polar(angle, r, 0.081), polar(angle, r, 0.083), 0.005, 5)
    }
  }
  disk(0.086, 0.14, 0.06, black)
  disk(0.14, 0.148, 0.031, spec.spokes ? caliper : sharp ? 0xe6b749 : 0xb51c26)
  ring(0.032, 0.003, 0.148, steel)
  flush(rim)
  hub.add(rim)
  return hub
}

function distant(b, m, spec, paint) {
  const far = new T.Group()
  distantShell(b, m, spec, paint)
  for (const s of sides)
    for (const f of sides)
      b.rod(
        m.trim,
        black,
        [s * 0.7, spec.wheel, spec.axle * f],
        [s * spec.w * 0.49, spec.wheel, spec.axle * f],
        spec.wheel,
        10,
      )
  b.flush(far)
  return far
}

export function createExotic(scene, kit, car) {
  const root = new T.Group()
  root.name = 'traffic/' + car.type
  scene.add(root)
  const close = new T.Group()
  const spec = exoticModels[car.type]
  const b = carTools()
  // The narrow seams and lamp guides already follow sampled curves.
  // A four-sided cross section suffices at the scale of these details.
  b.line = (material, color, radius, points, closed = false) => {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      closed,
    )
    const n = Math.max(5, points.length + (closed ? 0 : -1))
    b.add(material, new T.TubeGeometry(curve, n, radius, radius < 0.016 ? 4 : 6, closed), color)
  }
  const finish = (shininess, specular, reflectivity) =>
    new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      shininess,
      specular,
      reflectivity,
      combine: T.MixOperation,
      envMap: kit.glass?.envMap ?? null,
    })
  const glow = () => new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
  const m = {
    coat: finish(89, 0xe4c7ac, 0.119),
    trim: finish(63, 0x464956, 0.024),
    glass: finish(127, 0x52677e, 0.188),
    led: glow(),
    brake: glow(),
    turn: { 1: glow(), '-1': glow() },
  }
  Object.assign(m.glass, { transparent: true, opacity: 0.524, depthWrite: false, forceSinglePass: true })
  m.glass.color.set(0x3d526c)
  const wheelModel = wheel(b, m, spec),
    wheels = []
  for (const s of sides)
    for (const f of sides) {
      const hub = wheelModel.clone()
      hub.position.set((spec.w * 0.5 - 0.166) * s, spec.wheel, f * spec.axle)
      hub.scale.x = s
      close.add(hub)
      wheels.push({ hub, rim: hub.children.at(-1), front: f === 1 })
    }
  // Batch fixed interior trim and lights with the corresponding body meshes.
  buildShell(b, m, spec, car.paint)
  const cabin = cockpit(b, m, close, spec, car)
  const far = distant(b, m, spec, car.paint)
  root.add(close, far)
  return (time, camera) => {
    root.position.copy(car.position)
    const { x, z, rot } = car.body
    const tilt = grade(x, z)
    root.rotation.set(-tilt * cos(rot), rot, tilt * sin(rot), 'YXZ')
    if (kit.glass) for (const mat of [m.coat, m.trim, m.glass]) mat.envMap = kit.glass.envMap
    const dist = camera?.position?.distanceToSquared(car.position) ?? 0
    far.visible = dist > 75 ** 2
    close.visible = !far.visible
    if (far.visible) return
    for (const { hub, rim, front } of wheels) {
      if (front) hub.rotation.y = car.steer
      rim.rotation.x = car.spin
    }
    for (const s of sides) m.turn[s].color.set(car.signal === s && time % 1 < 0.53 ? 0xff980e : 0xb2ceef)
    m.brake.color.set(car.brake ? 0xff4141 : 0xc40319)
    const inside = !!car.body.driven && !!camera?.position && dist < 2.25
    m.glass.opacity = inside ? 0.026 : 0.632
    cabin(car, inside)
  }
}
