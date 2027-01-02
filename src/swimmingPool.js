import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import { swimStroke } from './swimmerMotion.js'
import { canvasMap } from './kit.js'
import { gymStage } from './gymStage.js'
import { lanePose, raceLength, leagueLane } from './swimming.js'

const { sin, cos, PI } = Math,
  waterY = 0.561,
  lane = 1.2
const white = 0xe4f1ef,
  steel = 0x779093,
  navy = 0x12304a,
  turquoise = 0x137980,
  yellow = 0xffb549,
  crimson = 0xe6573c
const sides = [-1, 1],
  V = (...p) => new T.Vector3(...p)

function hall(stage, league) {
  const { box, tube, lit, sign, stamp } = stage
  const count = league ? 8 : 4
  const halfLane = (lane * 4) / count
  const centres = Array.from({ length: count }, (_, i) => (i * 2 + 1 - count) * halfLane)
  const tile = 0xc6dcdf
  box(tile, 0, 0.021, 0, 12.4, 0.03, 37)
  box(0xe2eaeb, 0, 3.67, 0, 12.54, 0.16, 37)
  for (let i = -6; i <= 6; i++) {
    box(0x466d7f, 0, 3.51, 2.9 * i, 12.447, 0.22, 0.122)
    for (const j of [-1, 0, 1]) {
      box(navy, j * 3.798, 3.378, 2.9 * i, 2.93, 0.092, 0.28)
      box(0xf5ffff, j * 3.798, 3.324, 2.9 * i, 2.883, 0.026, 0.238, 0, 0, 0, lit)
    }
  }
  for (const s of sides) {
    box(tile, 0, 1.825, 18.37 * s, 12.48, 3.65, 0.109)
    box(navy, 0, 1.973, 18.26 * s, 12.48, 2.18, 0.125)
    box(turquoise, 0, 1.114, 18.128 * s, 12.31, 0.089, 0.151)
    sign(
      '浙 江 大 学   /   游 泳 馆',
      'Z H O U S H A N     •     2 5 M',
      0,
      2.16,
      18.17 * s,
      5.214,
      1.04,
      s > 0 ? PI : 0,
    )
    box(white, 6.24 * s, 1.827, 0, 0.08, 3.67, 36.8)
    box(turquoise, 6.19 * s, 1.118, 0, 0.085, 0.44, 36.8)
    box(navy, 6.152 * s, 0.822, 0, 0.075, 0.069, 36.8)
    for (let j = -6; j <= 6; j++) {
      box(navy, 6.125 * s, 2.436, 2.9 * j, 0.076, 1.82, 2.815)
      for (let f = -1; f <= 1; f++)
        box(0xc1e6f3, 6.08 * s, 2.433, 2.9 * j + 0.915 * f, 0.046, 1.716, 0.858, 0, 0, 0, lit)
      box(steel, 6.033 * s, 2.18, 2.9 * j, 0.082, 0.056, 2.793)
      box(tile, 6.01 * s, 1.97, 2.9 * j + 1.428, 0.2, 3.438, 0.155)
    }
    box(white, s * 5.51, 0.341, 0, 1.344, 0.617, 36.82)
    box(white, 0, 0.341, s * 15.432, 9.762, 0.617, 5.82)
    for (let i = -12; i <= 12; i++) box(0xa9c5cf, s * 5.5, 0.65, i, 1.234, 0.007, 0.013)
    box(0xa9c5cf, 5.647 * s, 0.65, 0, 0.012, 0.008, 35.94)
    for (let i = -4; i <= 4; i++) box(0xa9c5cf, i, 0.65, 15.41 * s, 0.013, 0.008, 5.822)
    // Slotted drains alongside contrasting pool-edge coping.
    box(navy, s * 5.026, 0.653, 0, 0.181, 0.014, 25.12)
    for (let i = 0; i < 311; i++) box(tile, 5.026 * s, 0.665, -12.41 + i * 0.08, 0.175, 0.012, 0.045)
    box(0xe3d69f, 4.857 * s, 0.655, 0, 0.132, 0.022, 25.08)
    for (const [index, x] of centres.entries()) {
      box(navy, x, 0.053, 10.62 * s, 1.05, 0.037, 0.138)
      box(navy, x, 0.316, 12.496 * s, 0.16, 0.593, 0.05)
      box(steel, x, 0.922, 13.218 * s, 0.197, 0.542, 0.41)
      box(0x316482, x, 0.696, 13.218 * s, 0.443, 0.083, 0.61)
      box(white, x, 1.188, 13.148 * s, 0.608, 0.154, 0.809)
      box(0x2c6893, x, 1.273, 13.148 * s, 0.61, 0.033, 0.811)
      for (let j = 0; j < 6; j++) box(0x6ba8c8, x, 1.294, 13.259 * s + 0.032 * j * s, 0.548, 0.011, 0.016)
      const number = String(index + 1)
      sign(number, 'LANE', x, 0.943, 12.974 * s, 0.295, 0.315, s > 0 ? PI : 0, '#145379')
    }
    for (let j = -2; j <= 2; j++) box(0x90b8bd, 0, 0.652, s * (15.56 + j), 9.66, 0.009, 0.014)
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 2.81
      box(turquoise, x, 0.933, 16.46 * s, 2.563, 0.077, 0.453)
      box(navy, x, 1.147, 16.669 * s, 2.581, 0.444, 0.053)
      for (const j of sides) box(steel, x + j * 0.932, 0.795, 16.46 * s, 0.042, 0.306, 0.358)
    }
    // Entry ladders with curved grab bars.
    for (const end of sides)
      for (const dz of [-0.24, 0.24]) {
        const z = end * 10.07 + dz
        tube(steel, s * 4.677, 0.703, z, 0.027, 0.847)
        tube(steel, s * 5.276, 0.856, z, 0.027, 0.514)
        const arc = new T.TorusGeometry(0.298, 0.027, 8, 20, PI)
        stamp(arc, steel, s * 4.975, 1.116, z, 1, 1, 1)
        if (dz < 0) for (const y of [0.218, 0.45, 0.692]) tube(steel, 4.681 * s, y, z + 0.24, 0.028, 0.483, PI / 2)
      }
    // Backstroke flag lines, five metres from each end.
    tube(steel, 0, 3.255, 7.5 * s, 0.009, 12.225, 0, PI / 2)
    const flag = new T.ConeGeometry(0.184, 0.374, 3).rotateX(PI).scale(1, 1, 0.1)
    for (let i = -14; i <= 14; i++) stamp(flag, i % 2 ? yellow : turquoise, i * 0.399, 3.076, 7.5 * s, 1, 1, 1)
  }
  box(0x60c8d8, 0, 0.047, 0, 9.642, 0.02, 24.94)
  for (let i = 0; i < 25; i++) box(0x91d3d8, 0, 0.06, i - 12, 9.614, 0.004, 0.022)
  for (let j = -24; j <= 24; j++) box(0x99d8de, 0.2 * j, 0.061, 0, 0.01, 0.003, 24.94)
  for (const x of centres) box(0x105179, x, 0.067, 0, 0.162, 0.013, 21.345)
  const float = new T.CylinderGeometry(0.067, 0.063, 0.146, 11)
  for (let n = -count / 2; n <= count / 2; n++) {
    const x = n * 2 * halfLane
    tube(navy, x, waterY, 0, 0.016, 25, PI / 2)
    for (let j = 0; j < 150; j++) {
      const z = (j - 74.5) / 6
      const color = Math.abs(z) > 7.5 ? crimson : n === 0 ? yellow : Math.abs(n) === 1 ? 0x145d98 : turquoise
      stamp(float, j % 4 === 0 ? white : color, x, waterY, z, 1, 1, 1, PI / 2)
    }
  }
  stage.finish()
}
function poolSurface({ add }) {
  const map = canvasMap(512, 512, (g, w, h) => {
    g.fillStyle = '#51bbd8'
    g.fillRect(0, 0, w, h)
    for (let j = 0; j < 128; j++) {
      g.strokeStyle = '#eeffff35'
      g.lineWidth = 1.7
      g.beginPath()
      for (let i = 0; i <= 80; i++) {
        const u = i / 80,
          v = j / 128
        g.lineTo(
          w * u + 7 * cos(u * 6 * PI + v * 8 * PI),
          h * v + 11 * sin(u * 8 * PI + v * 10 * PI) + 9 * cos(u * 6 * PI - v * 6 * PI),
        )
      }
      g.stroke()
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(2, 5)
  const material = new T.MeshPhongMaterial({
    map,
    shininess: 81,
    specular: 0xbaf4ff,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  })
  const geo = new T.PlaneGeometry(9.644, 25, 48, 120).rotateX(-PI / 2)
  const water = add(geo, material, 0, waterY, 0)
  water.renderOrder = 1
  const p = geo.attributes.position
  return (t, tracks) => {
    map.offset.set(0.04 * sin(t * 0.9), t * 0.054)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        v = p.getZ(i)
      let d = Infinity
      for (let j = 0; j < tracks.length; j++) {
        const p = tracks[j]
        d = Math.min(d, (v - p.z) ** 2 + (x - p.x) ** 2)
      }
      if (!tracks.length) d = 100
      const y =
        0.009 * sin(v * 6 + x * 3 + t * 3) +
        0.007 * cos(7 * x - 3 * v + t * 4) +
        (0.027 * sin(Math.sqrt(d) * 11 - t * 7)) / (1 + d)
      p.setY(i, y)
    }
    p.needsUpdate = true
    geo.computeVertexNormals()
  }
}
// A full-sleeve racing suit, cap and goggles. Limbs use two-bone chains so
// both hands can trace an underwater pull and a high-elbow recovery arc.
function swimmer({ add, root }, team, cap) {
  const body = new T.Group(),
    rig = new T.Group()
  root.add(body)
  body.add(rig)
  const skin = 0xd39a73
  const mats = new Map()
  const sphere = new T.SphereGeometry(1, 20, 14)
  function mat(c) {
    if (!mats.has(c)) mats.set(c, new T.MeshPhongMaterial({ color: c, shininess: 38, specular: 0x283639 }))
    return mats.get(c)
  }
  function oval(parent, c, x, y, z, w, h, d) {
    const obj = add(sphere, mat(c), x, y, z, parent)
    obj.scale.set(w, h, d)
    return obj
  }
  const profile = [
    [0.026, -0.321],
    [0.124, -0.28],
    [0.187, -0.22],
    [0.168, -0.118],
    [0.137, 0.041],
    [0.119, 0.128],
    [0.144, 0.23],
    [0.123, 0.274],
    [0.058, 0.336],
    [0, 0.344],
  ]
  const torso = add(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      32,
    ),
    mat(team),
    0,
    0,
    0,
    rig,
  )
  torso.rotation.x = PI / 2
  torso.scale.z = 0.697
  oval(rig, navy, 0, 0.004, -0.128, 0.122, 0.118, 0.219)
  oval(rig, cap, 0, 0.111, -0.14, 0.021, 0.013, 0.132)
  oval(rig, skin, 0, -0.014, -0.302, 0.065, 0.074, 0.107)
  const head = new T.Group()
  head.position.set(0, 0.014, -0.444)
  rig.add(head)
  oval(head, skin, 0, -0.025, 0, 0.088, 0.109, 0.114)
  oval(head, cap, 0, 0.026, -0.011, 0.098, 0.094, 0.122)
  oval(head, navy, 0, 0.002, -0.042, 0.102, 0.031, 0.054)
  oval(head, cap, 0, 0.014, -0.032, 0.104, 0.027, 0.039)
  oval(head, skin, 0, -0.132, -0.021, 0.015, 0.027, 0.023)
  const chain = []
  function segment(a, b, start, end, c) {
    const g = new T.LatheGeometry([
      new T.Vector2(end*.89,-.5),new T.Vector2(end,-.43),
      new T.Vector2((start+end)*.527,-.08),new T.Vector2(start*1.06,.16),
      new T.Vector2(start,.39),new T.Vector2(start*.92,.5),
    ],16)
    const obj = add(g, mat(c), 0, 0, 0, rig)
    const d = V(),
      up = V(0, 1, 0)
    return () => {
      d.subVectors(a, b)
      obj.position.lerpVectors(a, b, 0.5)
      obj.scale.y = d.length()
      obj.quaternion.setFromUnitVectors(up, d.normalize())
    }
  }
  const parts = sides.map((s) => {
    oval(head, navy, s * 0.041, -0.119, -0.038, 0.044, 0.023, 0.033)
    oval(head, 0x47b4bf, s * 0.041, -0.134, -0.038, 0.036, 0.017, 0.025)
    const shoulder = V(s * 0.155, 0, -0.217),
      hip = V(s * 0.074, 0, 0.22)
    const elbow = V(),
      wrist = V(),
      knee = V(),
      ankle = V()
    oval(rig, team, shoulder.x, 0, shoulder.z, 0.073, 0.078, 0.082)
    const e = oval(rig, cap, 0, 0, 0, 0.05, 0.051, 0.05)
    const k = oval(rig, navy, 0, 0, 0, 0.056, 0.057, 0.057)
    const finger=new T.SphereGeometry(1,8,6)
    const digits=[finger.clone().scale(.041,.019,.066).translate(0,0,.045)]
    // One continuous palm, staggered fingertips and an opposed thumb.
    for(let i=0;i<4;i++)digits.push(finger.clone().scale([.009,.01,.009,.008][i],.01,[.042,.048,.045,.036][i]).translate((i-1.5)*.017,0,.116))
    digits.push(finger.scale(.014,.015,.041).rotateY(.25*s).translate(s*.035,.005,.066))
    const hand=add(mergeGeometries(digits),mat(skin),0,0,0,rig)
    const foot = oval(rig, skin, 0, 0, 0, 0.038, 0.036, 0.115)
    chain.push(
      segment(shoulder, elbow, 0.068, 0.047, team),
      segment(elbow, wrist, 0.046, 0.029, team),
      segment(hip, knee, 0.076, 0.054, navy),
      segment(knee, ankle, 0.052, 0.035, team),
    )
    const toward = V(), axis=V(0,0,1)
    return (phase) => {
      const a = phase + (s > 0 ? PI : 0)
      swimStroke(s,phase,shoulder,elbow,wrist,knee,ankle,toward)
      e.position.copy(elbow)
      hand.position.copy(wrist)
      hand.quaternion.setFromUnitVectors(axis,toward)
      const kick = sin(3 * a)
      k.position.copy(knee)
      foot.position.copy(ankle)
      foot.position.z += 0.078
      foot.rotation.x = 0.148 + 0.18 * kick
    }
  })
  return (x, z, yaw, t, phase) => {
    body.position.set(x, waterY - 0.037 + 0.027 * sin(phase * 2), z)
    body.rotation.y = yaw
    rig.rotation.z = .412 * cos(phase-.24)
    const breath=Math.max(0,cos(phase-.39))**2
    head.rotation.z = 1.06*breath+.043*sin(t*4)
    head.rotation.x= .049*breath-.108
    head.position.y=.014+.049*breath
    for (const place of parts) place(phase)
    for (const update of chain) update()
  }
}

function wake(root, x) {
  const mist = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 5),
    new T.MeshBasicMaterial({ color: 0xf3ffff, transparent: true, opacity: 0.73, depthWrite: false }),
    104,
  )
  mist.frustumCulled = false
  mist.renderOrder = 2
  root.add(mist)
  const particle = new T.Object3D()
  return (z, dir, t, speed, phase) => {
    mist.visible = speed > 0.17
    if (!mist.visible) return
    for (let i = 0; i < mist.count; i++) {
      const a = (i * 0.3134 + t * 1.28) % 1,
        s = i % 2 ? 1 : -1
      const splash = i < 51
      const w = splash ? 0.284 + 0.132 * a : 0.117 + 0.315 * a
      const off = splash ? -0.22 - 0.49 * cos(phase - 1.62 * a + (s > 0 ? PI : 0)) : 0.837 + 0.555 * a
      const height = splash ? 0.063 + 0.29 * (0.5 + 0.5 * cos(i * 34.5)) : 0.082
      particle.position.set(x + s * w + 0.077 * sin(i * 47), waterY + 0.013 + 4 * a * (1 - a) * height, z + off * dir)
      particle.scale.setScalar(0.012 + 0.015 * (1 - a) * speed * 0.5)
      particle.updateMatrix()
      mist.setMatrixAt(i, particle.matrix)
    }
    mist.instanceMatrix.needsUpdate = true
  }
}
export function swimmingPool(scene, entry, league = false) {
  const stage = gymStage(scene, entry, true),
    { root, view } = stage
  hall(stage, league)
  const water = poolSurface(stage)
  const caps = [yellow, white, 0xee7552, 0x67e6d5, 0xe59bee, 0x69aff1, 0xe7ff78, 0xdd465d]
  const tracks = [],
    pool = []
  function createTrack(i) {
    const group = new T.Group()
    root.add(group)
    const x = league ? (leagueLane[i] - 4.5) * lane : i ? lane : -lane
    const actor = swimmer({ ...stage, root: group }, i % 2 ? 0x9f394b : 0x15558a, caps[i])
    return { group, x, z: 11.328, yaw: 0, phase: 0, actor, wake: wake(group, x) }
  }
  const light = new T.PointLight(0xecfcff, 7, 7.3)
  root.add(light)
  const eye = V(),
    aim = V()
  let time = 0,
    phase = 0,
    yaw = 0,
    camYaw = 0,
    firstRight = false
  function render(s, camera, dt, mode, lanes) {
    const a = lanePose(s.travel)
    const ready = s.phase === 'ready'
    if (ready) {
      yaw = camYaw = 0
      phase = 0
      firstRight = false
    }
    const turn = s.phase === 'turn' ? Math.min(PI, (PI * s.age) / 0.55) : a.dir === 1 ? 0 : PI
    yaw = T.MathUtils.damp(yaw, turn, 11, dt)
    camYaw = T.MathUtils.damp(camYaw, turn, 4.15, dt)
    time += dt
    if (s.strokes === 1) firstRight = s.last === 1
    // One actual half-cycle per accepted arm input, interpolated between taps.
    const target = PI * (s.strokes + Number(firstRight))
    if (s.strokes === 1 && firstRight && phase < PI) phase = PI
    phase = Math.min(target, phase + dt * (5.2 + Math.max(0, target - phase - PI) * 6))
    const count = lanes?.length || 2
    tracks.length = 0
    for (let i = 0; i < Math.max(pool.length, count); i++) {
      const track = (pool[i] ??= createTrack(i))
      const person = lanes?.[i]
      track.group.visible = i < count && person?.phase !== 'lost'
      if (!track.group.visible) continue
      const self = i === (s.index ?? 0)
      const distance = self ? s.travel : (person?.travel ?? s.rival)
      const b = lanePose(distance)
      const speed = self ? s.speed : (person?.speed ?? (ready || distance >= raceLength ? 0 : 1.6))
      const targetYaw = self
        ? yaw
        : person?.phase === 'turn'
          ? Math.min(PI, (PI * person.age) / 0.55)
          : b.dir === 1
            ? 0
            : PI
      const hasMoved = distance > 0
      track.yaw = self || !hasMoved ? targetYaw : T.MathUtils.damp(track.yaw, targetYaw, 12, dt)
      track.z =
        league && hasMoved && Math.abs(track.z - b.z) < 1.7 && distance < raceLength
          ? T.MathUtils.damp(track.z, b.z, 18, dt)
          : b.z
      if (!hasMoved) track.phase = 0
      if (self) track.phase = phase + 0.28 + 0.072 * sin(3 * time)
      else if (person) track.phase = Math.min(PI * person.strokes, track.phase + dt * 6.5)
      else track.phase = 0.76 + 5.28 * s.elapsed
      track.actor(track.x, track.z, track.yaw, time, track.phase)
      track.wake(track.z, b.dir, time, speed, track.phase)
      tracks.push(track)
    }
    const own = pool[s.index ?? 0],
      x = own.x
    a.z = own.z
    light.position.set(x, 2.981, a.z)
    water(time, tracks)
    const tall = camera.aspect < 0.89
    if (mode === 1 && league) {
      const dir = camYaw < PI / 2 ? 1 : -1
      eye.set(tall ? x * 0.45 : 0, 3.052, a.z + dir * 5.63)
      aim.set(tall ? x * 0.9 : 0, 0.53, a.z - 0.73 * dir)
      view(camera, tall ? 85 : 62, eye, aim)
    } else if (mode === 1) {
      eye.set(-4.5, 1.621, a.z + 1.22)
      aim.set(-lane, 0.541, a.z)
      view(camera, tall ? 76 : 49, eye, aim)
    } else {
      const nearBlock = T.MathUtils.smoothstep(Math.abs(a.z), 9.45, 11.36)
      const stretch = (tall ? 3.723 : 3.159) - 0.372 * nearBlock
      eye.set(
        T.MathUtils.clamp(x + stretch * sin(camYaw) + (0.35 + 1.13 * nearBlock) * cos(camYaw), -5.68, 5.68),
        (tall ? 2.744 : 2.533) + 0.593 * nearBlock,
        a.z + stretch * cos(camYaw),
      )
      aim.set(x + (tall ? 0.13 : 0.557), 0.596, a.z - (0.502 - 0.134 * nearBlock) * cos(camYaw))
      view(camera, tall ? 65 : 51, eye, aim)
    }
  }
  return { render, root }
}
