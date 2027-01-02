import * as T from 'three'
import { replicaWorkshop } from './motorClub.js'
import { vesselKit } from './zijinVesselKit.js'
import { scooterModel, moveScooter } from './scooterModel.js'

// Float panels, reflective tape, straps and a radio are rigid in chest space.
// Bake both colourways once and reuse the same geometry for all crew members.
const vests = new Map()
export function issueVest(instructor) {
  if (!vests.has(instructor)) {
    const vest = new T.Group()
    vest.name = '甲板救生衣'
    const { box, soft, rod, face, finish } = vesselKit(vest)
    const navy = 0x172b3c,
      cloth = instructor ? 0xfa5a13 : 0xe89613,
      tape = 0xe5f1df
    function wrap(angle, arc, y, height, r, c) {
      const point = (a, h) => [(0.197 + r + 0.042 * h) * Math.sin(a), h, 0.019 + (0.161 + r + 0.026 * h) * Math.cos(a)]
      for (let i = 0; i < 14; i++) {
        const a = angle + arc * (i / 14 - 0.5),
          b = a + arc / 14
        face([point(a, y), point(b, y), point(b, y + height), point(a, y + height)], c)
      }
    }
    for (const side of [-1, 1]) {
      const a = (side * Math.PI) / 2
      wrap(a, Math.PI, -0.16, 0.312, 0, navy)
      wrap(a, Math.PI - 0.132, -0.156, 0.304, 0.006, cloth)
      for (const mid of [0.61, Math.PI - 0.61]) {
        wrap(mid * side, 0.354, 0.042, 0.08, 0.009, tape)
        wrap(mid * side, 0.362, 0.081, 0.005, 0.012, navy)
      }
      for (const y of [-0.124, -0.041]) wrap(a, Math.PI, y, 0.032, 0.012, navy)
      const strap = [0, 0.5, 1, 1.5, 2, 2.5, Math.PI].map((t) => [
        side * 0.111,
        0.115 + Math.sin(t) * 0.156,
        0.02 + Math.cos(t) * 0.145,
      ])
      for (let i = 1; i < strap.length; i++) rod(strap[i - 1], strap[i], 0.034, navy)
      soft([side * 0.111, 0.166, 0.151], [0.079, 0.108, 0.037], cloth, 0.012, [-0.19, 0, 0])
      box([side * 0.111, 0.168, 0.174], [0.061, 0.043, 0.005], tape, [-0.19, 0, 0])
    }
    for (const y of [-0.124, -0.041]) {
      box([0, y + 0.015, 0.194], [0.064, 0.042, 0.015], navy)
      box([0, y + 0.015, 0.204], [0.032, 0.016, 0.008], tape)
    }
    if (instructor) {
      soft([-0.091, 0.003, 0.198], [0.064, 0.115, 0.041], navy, 0.007, [0, -0.28, 0])
      rod([-0.104, 0.048, 0.198], [-0.104, 0.149, 0.198], 0.0036, navy)
      box([-0.091, 0.031, 0.22], [0.04, 0.016, 0.007], 0x74d7bc, [0, -0.28, 0])
      for (let i = 0; i < 5; i++) box([-0.091, 0.011 - i * 0.007, 0.22], [0.039, 0.003, 0.007], 0x51646c, [0, -0.28, 0])
    }
    finish()
    vests.set(instructor, vest)
  }
  return vests.get(instructor).clone()
}

// Labels are scene sprites. Opaque walls still occlude the names behind them.
export function crewTag(teacher) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const g = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, toneMapped: false }))
  sprite.name = '队员标记'
  sprite.visible = false
  let text = ''
  function draw(name) {
    if (name === text) return
    text = name
    g.clearRect(0, 0, 512, 96)
    g.font = 'bold 45px "Microsoft YaHei",sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const w = Math.min(506, Math.round(g.measureText(name)?.width ?? 315) + 88)
    g.beginPath()
    g.roundRect(256 - w / 2, 3, w, 76, 32)
    g.fillStyle = teacher ? '#523313eb' : '#102f45e8'
    g.fill()
    const accent = teacher ? '#ffcf60' : '#82f6d9'
    g.fillStyle = accent
    g.beginPath()
    g.arc(293 - w / 2, 41, 10, 0, 2 * Math.PI)
    g.fill()
    g.beginPath()
    g.moveTo(242, 79)
    g.lineTo(270, 79)
    g.lineTo(256, 95)
    g.fill()
    g.fillStyle = '#ffffff'
    g.fillText(name, 273, 44, w - 77)
    map.needsUpdate = true
  }
  return { sprite, draw }
}

// Borrow the existing campus models without adding a second collision body or
// moving a local player's parked car. A regular traffic car is instanced, so
// its shell, trim and wheels must be extracted separately.
const remoteControls = new WeakMap()
const carSize = { sedan: [0.91, 1.36, 0.325], suv: [0.955, 1.39, 0.363], bus: [1.07, 1.98, 0.402] }
function car(scene, type) {
  const shell = scene.getObjectByName('traffic/' + type)
  const trim = scene.getObjectByName('traffic/' + type + '-trim')
  const tire = scene.getObjectByName('traffic/wheels')
  if (!shell || !trim || !tire) return
  const group = new T.Group()
  const paint = shell.material.clone()
  const mesh = new T.Mesh(shell.geometry, paint)
  mesh.castShadow = true
  group.add(mesh, new T.Mesh(trim.geometry, trim.material))
  const [half, axle, r] = carSize[type]
  for (const side of [-1, 1])
    for (const sign of [-1, 1]) {
      const w = new T.Mesh(tire.geometry, tire.material)
      w.position.set(side * (half - 0.042), r, sign * axle)
      w.scale.setScalar(r)
      w.rotation.y = side < 0 ? Math.PI : 0
      group.add(w)
    }
  return group
}
export function copyVehicle(scene, type) {
  if (type === 'scooter') return scooterModel(0x30d3c0)
  if (Object.hasOwn(carSize, type)) return car(scene, type)
  const name =
    type === 'bike'
      ? '校园自行车'
      : type === 'kayak'
        ? '舟山校区 · 皮划艇 1'
        : 'traffic/' + (type === 'm4' ? 'M4' : type)
  const original = scene.children.find((el) => el.name === name && el.isGroup)
  const copy = original?.clone()
  if (!copy) return
  copy.position.set(0, 0, 0)
  copy.rotation.set(0, 0, 0)
  if (type === 'm4') {
    const controls = replicaWorkshop(original, copy)
    if (controls) remoteControls.set(copy, controls)
    const driver = copy.getObjectByName('Driver')
    if (driver) driver.visible = true
  } else if (type !== 'bike' && type !== 'kayak') {
    copy.children[0].visible = true
    copy.children[1].visible = false
    const hubs = copy.children[0].children.slice(0, 4)
    copy.traverse((part) => {
      if (part.material?.isMeshPhongMaterial && part.material.transparent) {
        part.material = part.material.clone()
        part.material.opacity = 0.632
      }
    })
    remoteControls.set(copy, ({ steer, spin }) => {
      for (const hub of hubs) {
        if (hub.position.z > 0) hub.rotation.y = steer
        hub.children.at(-1).rotation.x = spin
      }
    })
  }
  return copy
}

export function moveVehicle(model, state) {
  const { ride, spin, phase, steer, paint } = state
  if (remoteControls.has(model)) return remoteControls.get(model)(state)
  if (ride === 'scooter') {
    moveScooter(model, state)
    if (model.userData.paint !== paint) {
      model.traverse((mesh) => {
        if (mesh.name === '烤漆') mesh.material.color.setHex(paint)
      })
      model.userData.paint = paint
    }
  } else if (ride === 'bike') {
    const [, front, rear, crank] = model.children
    front.rotation.y = steer
    front.children[1].rotation.x = rear.rotation.x = spin
    crank.rotation.x = phase
    for (const pedal of crank.children.slice(0, 2)) pedal.rotation.x = -phase
  } else if (Object.hasOwn(carSize, ride)) {
    model.children[0].material.color.setHex(paint)
    for (let i = 2; i < 6; i++) {
      const tire = model.children[i]
      tire.rotation.set(spin * (i < 4 ? -1 : 1), (i < 4 ? Math.PI : 0) + (i % 2 ? steer : 0), 0, 'YXZ')
    }
  }
}
