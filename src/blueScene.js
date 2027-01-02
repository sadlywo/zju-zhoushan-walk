import * as T from 'three'
import { parts, specimen } from './blueModels.js'
import { fieldActor } from './bluePlayer.js'
import { expeditionScene } from './blueDiveScene.js'
import { creature } from './blueExpeditionModels.js'
import { habitat, paint } from './blueHabitat.js'
import { blueStations, terrainHeight, surveys } from './blueMission.js'
import { canvasMap } from './kit.js'
import { worldPoint, quayAngle } from './harbor.js'

const layer = 24,
  { PI, sin, cos } = Math
const V = (...p) => new T.Vector3(...p)

export function blueSigns(scene) {
  const hub = new T.Group()
  hub.name = '惠民桥 · 海洋调查站'
  for (const [i, s] of Object.values(blueStations).entries()) {
    const sign = new T.Group()
    const [x, z] = worldPoint(9.4 + i * 4.4, -4.33)
    sign.position.set(x, 0, z)
    sign.rotation.y = quayAngle
    hub.add(sign)
    const k = parts(sign, new T.MeshPhongMaterial({ vertexColors: true }))
    k.box(0x0e3a47, 0, 2.58, 0, 3.55, 1.047, 0.133)
    for (const side of [-1, 1]) {
      k.rod(0x8cb3b6, 0.06, [1.39 * side, 0.076, 0], [1.39 * side, 2.58, 0])
      k.box(0xfba839, side * 1.39, 0.83, 0, 0.151, 0.15, 0.153)
    }
    k.box(0xd1ebee, 0, 3.139, 0, 3.78, 0.055, 0.299)
    k.finish()
    const map = canvasMap(768, 210, (g, w, h) => {
      g.fillStyle = '#0b4557'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#ffcc6c'
      g.fillRect(0, 0, 25, h)
      g.textAlign = 'center'
      g.fillStyle = '#c3f0da'
      g.font = 'bold 35px Microsoft YaHei'
      g.fillText('海 洋 调 查 站    /    0' + (i + 1), w / 2, 61)
      g.font = 'bold 72px Microsoft YaHei'
      g.fillStyle = '#fff7ec'
      g.fillText(s.name, w / 2, 157, 686)
    })
    const panel = new T.Mesh(new T.PlaneGeometry(3.453, 0.964), new T.MeshBasicMaterial({ map }))
    panel.position.set(0, 2.586, 0.071)
    sign.add(panel)
  }
  scene.add(hub)
  return hub
}
function arrow(light) {
  const g = new T.Group()
  const edge = new T.Mesh(new T.TorusGeometry(0.456, 0.016, 7, 56), light)
  edge.rotation.x = PI / 2
  g.add(edge)
  const point = new T.Mesh(new T.ConeGeometry(0.135, 0.223, 5), light)
  point.rotation.z = PI
  g.add(point)
  return { root: g, point }
}
function setLayer(obj) {
  obj.layers.set(layer)
}

function breathing(root) {
  const geo = new T.SphereGeometry(1, 8, 6),
    mat = new T.MeshBasicMaterial({ color: 0xc2eaf4, fog: false, transparent: true, opacity: 0.45, wireframe: true })
  const bubbles = new T.InstancedMesh(geo, mat, 22),
    q = new T.Object3D()
  bubbles.frustumCulled = false
  root.add(bubbles)
  return (s) => {
    for (let i = 0; i < 22; i++) {
      const j = (i * 0.271 + s.sceneTime * 0.64) % 1
      q.position.set(
        s.x + sin(s.yaw) * 0.47 + sin(i * 13 + j * 6) * j * 0.34,
        s.y + 0.294 + j * 1.9,
        s.z - cos(s.yaw) * 0.47 + cos(i * 7 + j * 8) * j * 0.32,
      )
      q.scale.setScalar(0.019 + 0.017 * sin(i * 5.7) + 0.011 * j)
      q.updateMatrix()
      bubbles.setMatrixAt(i, q.matrix)
    }
    bubbles.instanceMatrix.needsUpdate = true
  }
}

// A dedicated camera layer lets the pilot survey a local 3D model without
// moving the multiplayer body, hiding teammates or mutating scene fog.
function area(s, scene) {
  const root = new T.Group()
  const land = s.mode === 'tide',
    rov = s.mode === 'rov'
  root.name = '实习样区 · ' + surveys[s.mode].area
  root.visible = false
  scene.add(root)
  const tint = land ? 0xf1f9f8 : rov ? 0x07415a : 0x117386
  const uniforms = {
    t: { value: 0 },
    level: { value: 0 },
    shadowPoint: { value: V() },
    haze: { value: new T.Color(tint) },
    attenuation: { value: land ? 0.007 : rov ? 0.093 : 0.061 },
  }
  const material = paint(uniforms, !land)
  const animate = habitat(root, s, material, uniforms)
  const actor = fieldActor(s.mode, material)
  root.add(actor.root)
  const foam = s.mode === 'dive' ? breathing(root) : null
  const light = new T.HemisphereLight(
    land ? 0xf6faff : 0xacf7ff,
    land ? 0xe7b17e : 0x398fb9,
    land ? 1.71 : rov ? 1.42 : 1.93,
  )
  const sun = new T.DirectionalLight(land ? 0xfff4d2 : 0xcaebff, land ? 2.46 : rov ? 0.942 : 1.94)
  sun.position.set(-4, 12, 5)
  root.add(light, sun, sun.target)
  const lamp = new T.SpotLight(0xcef9ff, 26, 12, 0.68, 0.62, 1.5)
  if (!land) root.add(lamp, lamp.target)
  const specimens = s.samples.map((sample) => {
    const model = specimen(sample.id, material)
    model.position.set(sample.x, sample.y + 0.058, sample.z)
    model.scale.setScalar(sample.size)
    root.add(model)
    const color = new T.MeshBasicMaterial({ color: 0xedffb4, fog: false })
    const flag = arrow(color)
    flag.root.position.set(sample.x, sample.y + 0.13, sample.z)
    root.add(flag.root)
    return { sample, model, flag, color }
  })
  root.traverse(setLayer)
  const eye = V(),
    aim = V(),
    facing = V()
  function draw(s, camera, dt) {
    const t = s.sceneTime
    uniforms.t.value = t
    uniforms.level.value = s.tide.height
    animate(t, s)
    foam?.(s)
    facing.set(sin(s.yaw), 0, -cos(s.yaw))
    actor.root.position.set(s.x, s.y, s.z)
    uniforms.shadowPoint.value.copy(actor.root.position)
    actor.root.rotation.y = -s.yaw
    actor.root.visible = !s.view
    actor.animate(s, dt)
    lamp.visible = s.light
    const reach = rov ? 2.77 : 2.25
    const y = land ? 1.44 : 0.45
    const step = s.view ? 0.08 : land ? 4.38 : rov ? 4.33 : 3.84
    // The observation camera follows the actual find during the short action.
    const sampling = sin(s.scan * PI)
    const pitch = s.pitch
    aim.set(s.x, s.y + (s.view ? y + 0.16 : land ? 0.66 : 0), s.z)
    eye.copy(aim).addScaledVector(facing, -step * cos(pitch))
    eye.y += step * sin(pitch) + (s.view ? 0 : land ? 1.42 : 0.634)
    const floor = terrainHeight(s.mode, eye.x, eye.z)
    eye.y = Math.max(eye.y, floor + 0.49)
    if (!land) eye.y = Math.min(-0.08, eye.y)
    const side = s.view ? 0 : camera.aspect < 0.92 ? 0.68 : 1.08
    eye.x += side * cos(s.yaw)
    eye.z += side * sin(s.yaw)
    aim.addScaledVector(facing, s.view ? 3.46 : reach)
    aim.y -= (s.view ? 3.46 : 1.11) * sin(pitch) + (s.view ? 0 : land ? 0.18 : 0.48)
    if (s.scan > 0) aim.lerp(V(s.target.x, s.target.y + s.target.size * 0.42, s.target.z), sampling * 0.76)
    lamp.position.copy(actor.root.position).addScaledVector(facing, 0.471)
    lamp.position.y += 0.24
    lamp.target.position.copy(aim)
    lamp.target.position.y -= 0.47
    camera.position.copy(eye)
    camera.lookAt(aim)
    for (const { sample: p, model, flag, color } of specimens) {
      if (p.id === 'crab')
        for (const part of model.children) if (part.name === 'pincer') part.rotation.x = 0.29 * sin(t * 2.8)
      if (p.id === 'anemone') model.rotation.z = 0.11 * sin(t * 2.04)
      const active = s.target.id === p.id
      flag.root.visible = active || !s.notes[p.id]
      flag.point.position.y = 0.52 + 1.54 * p.size + 0.112 * sin(3.66 * t + p.number)
      flag.point.rotation.y = t * 1.88
      color.color.setHex(active ? 0xffce57 : 0x88ecd1)
      flag.root.scale.setScalar(active ? 1 : 0.53)
      model.position.y = p.y + 0.048 + (active ? sampling * 0.119 : 0)
    }
  }
  return { root, draw }
}

function displayCase(scene) {
  const root = new T.Group()
  const center = V(400, 150, 0)
  root.position.copy(center)
  root.visible = false
  const ring = new T.Mesh(
    new T.TorusGeometry(1.15, 0.006, 6, 90),
    new T.MeshBasicMaterial({ color: 0x6bc2c7, fog: false }),
  )
  ring.position.y = -0.648
  ring.rotation.x = PI / 2
  const lamp = new T.DirectionalLight(0xfff7e8, 2.9)
  lamp.position.set(2, 5, 4)
  const edge = new T.DirectionalLight(0x9fcfff, 2.15)
  edge.position.set(-4, 1, -3)
  root.add(ring, lamp, edge, lamp.target, edge.target, new T.HemisphereLight(0xf7fdff, 0x9dd5df, 1.95))
  root.add(
    new T.Mesh(
      new T.SphereGeometry(9, 24, 16),
      new T.MeshBasicMaterial({ color: 0x12374d, side: T.BackSide, fog: false }),
    ),
  )
  root.traverse(setLayer)
  scene.add(root)
  const material = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })
  const models = {}
  let current
  function draw(sample, camera, angle) {
    if (current?.name !== sample.id) {
      if (current) current.visible = false
      if (!models[sample.id]) {
        const m = sample.mode === 'photo' ? creature(sample.id, material) : specimen(sample.id, material)
        m.traverse(setLayer)
        m.position.y = -0.582
        root.add(m)
        models[sample.id] = m
      }
      current = models[sample.id]
      current.visible = true
      current.rotation.y = 0.35
    }
    const portrait = camera.aspect < 0.96
    const flat = ['scallop', 'net', 'star', 'octopus', 'cucumber'].includes(sample.id)
    current.rotation.y = angle
    current.rotation.x = 0.054
    const distance = portrait ? Math.max(4.75, 2.54 / camera.aspect) : Math.max(3.14, 5.21 / camera.aspect)
    const pitch = flat ? 0.706 : 0.374
    const shift = portrait ? 0 : 0.202 * distance * camera.aspect
    const up = portrait ? -0.238 * distance : 0
    const height = center.y + (flat ? -0.289 : 0.029) + up * cos(pitch)
    const z = -up * sin(pitch)
    camera.position.set(center.x + shift, height + distance * sin(pitch), z + distance * cos(pitch))
    camera.lookAt(center.x + shift, height, z)
  }
  return { root, draw }
}

export function fieldScene(scene, camera) {
  const spaces = {}
  const turntable = displayCase(scene)
  let previous, space
  function enter(s) {
    if (!previous) previous = { mask: camera.layers.mask, near: camera.near, far: camera.far, fov: camera.fov }
    camera.layers.set(layer)
    camera.near = 0.025
    camera.far = 340
    camera.fov = 58
    camera.updateProjectionMatrix()
    if (space) space.root.visible = false
    space?.dispose?.()
    space = s.project ? expeditionScene(scene, s, layer) : (spaces[s.mode] ??= area(s, scene))
    space.root.visible = true
  }
  function draw(s, dt, angle) {
    const show = !!s.opened
    space.root.visible = !show
    turntable.root.visible = show
    if (show) turntable.draw(s.opened, camera, angle ?? s.sceneTime * 0.53)
    else space.draw(s, camera, dt)
    camera.updateMatrixWorld()
  }
  function exit() {
    if (!previous) return
    camera.layers.mask = previous.mask
    camera.near = previous.near
    camera.far = previous.far
    camera.fov = previous.fov
    camera.updateProjectionMatrix()
    previous = null
    space.root.visible = false
    space.dispose?.()
    space = null
    turntable.root.visible = false
  }
  return { enter, draw, exit }
}
