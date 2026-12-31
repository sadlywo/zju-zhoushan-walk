import * as T from 'three'
import { random } from './kit.js'
import { vesselKit, decal } from './zijinVesselKit.js'
import { dopplerAxes } from './oceanGear.js'
import { cable } from './oceanGearRig.js'

const pi = Math.PI,
  up = new T.Vector3(0, 1, 0)
const cyan = 0x5bfff4,
  amber = 0xffb438
const { lerp, smoothstep } = T.MathUtils

// Camera-local gradient and light shafts keep the cut-away independent of
// day/night settings without replacing the main scene's sky, fog or lights.
export function waterColumn(stage) {
  const clock = { value: 0 }
  const dome = new T.Mesh(
    new T.SphereGeometry(80, 28, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { clock },
      vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float clock; varying vec3 ray;
    void main(){
      vec3 dir=normalize(ray);
      float h=dir.y+.46;
      float p=1.5*dir.x+dir.y*.38+dir.z;
      float shafts=.6*sin(39.*p+clock*.45)+.24*cos(61.*p-clock*.39)+.16*sin(81.*p+clock*.24);
      vec3 base=mix(vec3(.004,.016,.052),vec3(.012,.225,.277),smoothstep(-.16,1.17,h));
      gl_FragColor=vec4(base*(.99+.13*shafts)+vec3(.023,.12,.1)*pow(max(0.,h),3.),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  )
  dome.renderOrder = -50
  stage.add(dome)
  const rand = random(7521)
  const particles = new T.BufferGeometry(),
    coords = []
  for (let i = 0; i < 900; i++) coords.push(rand() - 0.5, rand() - 0.5, rand() - 0.5)
  particles.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      color: 0xcaf9ff,
      size: 1.65,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.33,
      depthWrite: false,
    }),
  )
  stage.add(dust)
  const key = new T.DirectionalLight(0xfff6e0, 3.3),
    rim = new T.DirectionalLight(0x88eaff, 2.4)
  key.position.set(3, 3, 6)
  rim.position.set(-5, 4, -4)
  stage.add(new T.HemisphereLight(0xcbffff, 0x9fc3ed, 1.68), key, rim)
  return function water(dt, camera, aim, span, depth) {
    clock.value += dt
    dome.position.copy(camera.position)
    dust.position.copy(aim)
    dust.position.y = -depth + span * (0.4 + 0.13 * Math.sin(0.46 * clock.value))
    dust.rotation.y = 0.031 * clock.value
    dust.scale.setScalar(2.4 * span)
  }
}

// A metre rule moves through the field of view as the camera follows the
// suspended package. This stays in the water's frame, not the instrument's.
export function depthMarks() {
  const root = new T.Group()
  const k = vesselKit(root)
  for (let i = 0; i <= 260; i++) {
    const major = i % 10 === 0,
      w = major ? 0.132 : i % 5 === 0 ? 0.078 : 0.037
    k.box([w * 0.5, -i * 0.1, 0], [w, major ? 0.008 : 0.003, 0.003], major ? amber : 0x8cdde4, undefined, k.lights)
    if (major)
      decal(root, 220, 70, (g) => {
        g.fillStyle = '#fefbf0'
        g.font = 'bold 53px Arial'
        g.fillText(i / 10 + ' m', 3, 56)
      })([0.27, -i * 0.1, 0.003], 0.252, 0.081, [0, 0, 0])
  }
  k.finish()
  return root
}

export function sediment() {
  const root = new T.Group(),
    rand = random(881)
  const k = vesselKit(root)
  const colors = [0xd7ac72, 0xc58144, 0x683e2b, 0x80523e]
  const levels = [0, -0.3, -0.64, -0.85, -2.2]
  const grains = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshStandardMaterial({ roughness: 1 }),
    4 * 245 + 225,
  )
  const transform = new T.Matrix4(),
    tint = new T.Color()
  let count = 0
  function pebble(x, y, z, w, h, d, color) {
    grains.setMatrixAt(count, transform.makeScale(w, h, d).setPosition(x, y, z))
    grains.setColorAt(count++, tint.set(color))
  }
  root.add(grains)
  function p(i, x) {
    return [x, levels[i] + Math.sin(x * 9 + i) * 0.018 + Math.sin(x * 23) * 0.01, -0.064]
  }
  for (let i = 0; i < 4; i++) {
    for (let j = -80; j < 80; j++) {
      const x = j * 0.05,
        b = x + 0.05
      k.face([p(i, x), p(i, b), p(i + 1, b), p(i + 1, x)], new T.Color(colors[i]).multiplyScalar(0.93 + rand() * 0.1))
    }
    for (let j = 0; j < 245; j++) {
      const x = rand() * 6 - 3
      const y = lerp(p(i, x)[1], p(i + 1, x)[1], rand())
      pebble(x, y, -0.063, 0.005 + rand() * 0.041, 0.003 + rand() * 0.009, 0.003, rand() > 0.5 ? 0x8a6149 : 0xdfb986)
    }
  }
  k.box([0, -0.052, -10.074], [32, 0.074, 20], 0xa88a68)
  for (let i = 0; i < 225; i++) {
    const x = rand() * 12 - 6,
      z = -0.12 - rand() * 5,
      r = 0.011 + rand() * 0.07
    pebble(x, 0.001, z, r, r * 0.55, r * 0.75, colors[i % 4])
  }
  k.finish()
  return root
}

function beam(group, axis, start, tan) {
  const root = new T.Group()
  group.add(root)
  root.position.copy(start)
  root.quaternion.setFromUnitVectors(up, axis)
  const material = new T.MeshBasicMaterial({
    color: cyan,
    transparent: true,
    opacity: 0.14,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const cone = new T.Mesh(new T.CylinderGeometry(tan, 0.018, 1, 36, 1, true), material)
  const ring = new T.Mesh(new T.TorusGeometry(1, 0.043, 8, 48), new T.MeshBasicMaterial({ color: cyan }))
  ring.rotation.x = pi * 0.5
  root.add(cone, ring)
  const line = cable(root, 0.006, cyan)
  return (length, progress, receive) => {
    material.color.set(receive ? amber : cyan)
    ring.material.color.copy(material.color)
    const d = length * progress
    ring.position.y = d
    ring.scale.setScalar(Math.max(0.018, tan * d))
    cone.scale.set(length, length, length)
    cone.position.y = length / 2
    line(new T.Vector3(), new T.Vector3(0, length, 0))
  }
}

// Active single-beam sounder: a single pulse travels to the seabed and back.
// The water column is compressed into a diagram while the elapsed pulse
// time on the data panel remains the interval for the full depth.
export function sounder(stage) {
  const root = new T.Group()
  stage.add(root)
  const k = vesselKit(root),
    { rod, metal, ring } = k
  k.box([0, 0.23, 0], [1.53, 0.095, 1.1], 0x89392e)
  rod([0, 0.132, 0], [0, 0.207, 0], 0.268, 0x172939, metal, 36)
  rod([0, 0.04, 0], [0, 0.142, 0], 0.199, 0xe99427, metal, 36)
  rod([0, 0.025, 0], [0, 0.044, 0], 0.181, 0x102b46, metal, 36)
  rod([0, 0.015, 0], [0, 0.035, 0], 0.153, 0x984835, metal, 44)
  for (let i = 0; i < 12; i++) {
    const x = 0.236 * Math.cos((i * pi) / 6),
      z = 0.236 * Math.sin((i * pi) / 6)
    rod([x, 0.126, z], [x, 0.139, z], 0.013, 0xbecad1, metal, 6)
  }
  for (const r of [0.125, 0.144, 0.176]) ring([0, 0.019, 0], r, 0.005, 0x9daeb6, [pi / 2, 0, 0], metal)
  k.finish()
  const pulse = beam(root, new T.Vector3(0, -1, 0), new T.Vector3(), 0.176)
  const spot = new T.Mesh(
    new T.RingGeometry(0.82, 1, 56),
    new T.MeshBasicMaterial({ color: amber, side: T.DoubleSide, depthWrite: false, transparent: true }),
  )
  spot.rotation.x = -pi / 2
  root.add(spot)
  const arrows = [
    new T.ArrowHelper(new T.Vector3(0, -1, 0), new T.Vector3(-0.77, -0.12, 0), 2.67, cyan, 0.19, 0.088),
    new T.ArrowHelper(up, new T.Vector3(0.77, -2.79, 0), 2.67, amber, 0.19, 0.088),
  ]
  root.add(...arrows)
  function update(phase, t) {
    const upcast = phase === 2 || (phase === 3 && t > 0.5)
    const p = phase === 3 ? 1 - Math.abs(2 * t - 1) : phase === 2 ? 1 - t : t
    const length = 2.9
    pulse(length, p, upcast)
    spot.position.set(0, -length + 0.018, 0)
    spot.scale.setScalar(0.51 + (1 - p) * 0.5)
    spot.material.opacity = smoothstep(p, 0.45, 1)
    for (let j = 0; j < 2; j++) arrows[j].visible = phase >= j + 1
  }
  return { root, update }
}

export const profileSpeeds = [0.54, 0.62, 0.46, 0.33]
export function currentProfile(stage) {
  const root = new T.Group()
  stage.add(root)
  const rand = random(37345)
  const pulses = dopplerAxes.map((v) => beam(root, v, new T.Vector3(v.x * 0.181, 0.031, v.z * 0.181), 0.045))
  const targets = new T.InstancedMesh(
    new T.SphereGeometry(0.0045, 5, 4),
    new T.MeshBasicMaterial({ color: 0xb5fff5 }),
    190,
  )
  const matrix = new T.Matrix4()
  const locations = Array.from({ length: targets.count }, () => [rand() * 1.6, rand() * 1.85, rand() * 0.94 - 0.47])
  const vectors = new T.Group()
  const field = new T.Group()
  for (let i = 0; i < 4; i++) {
    const length = 2 * profileSpeeds[i]
    const color = i === 1 ? cyan : amber
    const arrow = new T.ArrowHelper(
      new T.Vector3(1, 0, 0),
      new T.Vector3(-length * 0.5, -0.38 - i * 0.36, 0),
      length,
      color,
      0.076,
      0.044,
    )
    // A finite radius keeps the arrows legible on both mobile and high-DPI displays.
    const shaft = new T.Mesh(
      new T.CylinderGeometry(0.007, 0.007, length - 0.058, 9),
      new T.MeshBasicMaterial({ color }),
    )
    shaft.rotation.z = pi * 0.5
    shaft.position.set(-0.03, -0.38 - i * 0.36, 0)
    vectors.add(arrow, shaft)
  }
  field.add(targets, vectors)
  root.add(field)
  const update = (phase, t, reading) => {
    for (let i = 0; i < 4; i++) pulses[i](1.88, 1 - Math.abs(2 * ((t * 2.48) % 1) - 1), (t * 2.48) % 1 > 0.5)
    for (let i = 0; i < targets.count; i++) {
      const [x, y, z] = locations[i]
      const layer = T.MathUtils.clamp(Math.round((y - 0.38) / 0.36), 0, 3)
      const travel = 2 * (phase + t) * profileSpeeds[layer]
      targets.setMatrixAt(i, matrix.makeTranslation(((x + travel) % 1.6) - 0.8, -0.1 - y, z))
    }
    targets.instanceMatrix.needsUpdate = true
    vectors.visible = phase === 3
    field.rotation.y = ((90 - reading.bearing) * pi) / 180
    vectors.scale.x = Math.max(0.001, t)
  }
  return { root, update }
}
