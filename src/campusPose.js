import * as T from 'three'
import { createRiderRig } from './cycling.js'
import { updatePortrait } from './faces.js'

const { sin, cos, PI } = Math
const forward = new T.Vector3(0, 0, 1)
const side = new T.Vector3(-1, 0, 0)
const across = new T.Vector3(1, 0, 0)

// Small rigid props live beside the character so cloning a currently seated
// player for the pedestrian pool cannot copy an open book or a paper cup.
function accessory(kind) {
  const prop = new T.Group()
  prop.name = 'Campus / ' + kind
  const swatches = new Map()
  function part(geometry, color, x, y, z) {
    if (!swatches.has(color)) swatches.set(color, new T.MeshStandardMaterial({ color, roughness: 0.58 }))
    const obj = new T.Mesh(geometry, swatches.get(color))
    obj.position.set(x, y, z)
    obj.castShadow = true
    prop.add(obj)
    return obj
  }
  const box = (x, y, z, w, h, d, c) => part(new T.BoxGeometry(w, h, d), c, x, y, z)
  const disc = (y, r, h, c, r2 = r) => part(new T.CylinderGeometry(r, r2, h, 32), c, 0, y, 0)
  const cream = 0xfff9e7,
    blue = 0x164958,
    gold = 0xe1b168
  if (kind === 'cup') {
    disc(0, 0.041, 0.146, cream, 0.031)
    disc(-0.001, 0.04, 0.075, blue, 0.035)
    disc(0.028, 0.0408, 0.003, gold)
    disc(0.074, 0.043, 0.009, cream)
    disc(0.08, 0.04, 0.007, blue)
    box(0, 0.084, -0.032, 0.016, 0.004, 0.005, 0x242b2d)
    box(0, 0.083, 0.01, 0.016, 0.001, 0.019, cream)
    for (let i = 0; i < 3; i++) box(0, -0.013 + i * 0.009, 0.037 + i * 0.0006, 0.017 + 0.005 * i, 0.002, 0.003, gold)
  } else if (kind === 'phone') {
    box(0, 0, 0, 0.077, 0.148, 0.01, 0x222b35)
    box(0, 0, -0.0055, 0.072, 0.141, 0.001, 0x246c82)
    box(0, 0.055, -0.0063, 0.047, 0.006, 0.001, cream)
    for (let j = 0; j < 4; j++)
      for (let i = -1; i <= 1; i++)
        box(0.021 * i, 0.031 - j * 0.023, -0.0063, 0.015, 0.016, 0.001, [0xe0b17e, 0x6bb8b5, 0xffffff][(i + j + 1) % 3])
    box(-0.021, 0.05, 0.006, 0.026, 0.033, 0.004, 0x4e5864)
    for (const n of [-1, 1])
      part(new T.CylinderGeometry(0.005, 0.005, 0.005, 16).rotateX(PI / 2), 0x111111, -0.021, 0.05 + n * 0.007, 0.009)
  } else {
    for (const s of [-1, 1]) {
      const page = new T.Group()
      const cover = box(s * 0.076, 0, 0.003, 0.153, 0.213, 0.014, blue)
      page.add(cover, box(s * 0.076, 0, -0.005, 0.148, 0.206, 0.013, cream))
      page.add(box(s * 0.077, 0.072, -0.012, 0.083, 0.009, 0.001, blue))
      for (let i = 0; i < 10; i++)
        page.add(box(s * 0.071, 0.051 - 0.014 * i, -0.012, 0.106 - 0.018 * (i % 3), 0.002, 0.001, 0x668989))
      page.rotation.y = 0.29 * s
      prop.add(page)
    }
  }
  return prop
}

// time in seconds, seatHeight in metres above the ground, sip from 0 to 1.
// Call after the base mixer pose; reset before switching to another overlay.
export function createCampusPose(root) {
  const rig = createRiderRig(root)
  const { bones, bag, aim, reach, torso, grasp, orient } = rig
  const props = new Map()
  const holder = new T.Group()
  const target = new T.Vector3(),
    pole = new T.Vector3(),
    direction = new T.Vector3()
  const local = new T.Vector3(),
    temp = new T.Vector3()
  const rotation = new T.Quaternion(),
    frame = new T.Quaternion(),
    shoulder = new T.Quaternion(),
    euler = new T.Euler()
  const down = new T.Vector3(0, -1, 0)
  let current, last
  function reset() {
    rig.reset()
    if (current) current.visible = false
    current = undefined
  }
  function apply({ time = 0, seated = false, seatHeight = 0.46, hold = null, sip = 0 } = {}) {
    reset()
    const drink = hold === 'cup'
    const phone = hold === 'phone'
    const book = hold === 'book'
    const lift = drink ? T.MathUtils.clamp(sip, 0, 1) : 0
    const breathe = 0.007 * sin(time * 2.1)
    const pelvis = seated ? T.MathUtils.clamp(seatHeight, 0.33, 0.66) + 0.094 : 0.904
    const lean = (seated ? 0.09 : 0.021) + (book ? 0.087 : phone ? 0.064 : 0) + breathe
    const gaze = book ? 0.44 : phone ? 0.381 : 0.071
    rig.start(0, pelvis, 0)
    if (seated && bag) bag.visible = false
    torso('hips', lean * 0.39, 0, 0)
    torso('spine', lean * 0.57, 0, 0)
    torso('spine1', lean * 0.76, 0, 0)
    torso('chest', lean, 0, 0)
    torso('neck', gaze * 0.61 - 0.125 * lift, 0, 0)
    torso('head', gaze - 0.246 * lift + breathe, phone ? -0.15 : book ? 0.046 * sin(time * 2) : -0.079 * lift, 0)
    if (drink || book || phone) {
      if (!props.has(hold)) {
        const prop = accessory(hold)
        props.set(hold, prop)
        holder.add(prop)
      }
      current = props.get(hold)
      if (root.parent && holder.parent !== root.parent) root.parent.add(holder)
      current.visible = true
      const pitch = phone ? 0.42 : book ? 0.94 : -0.81 * lift
      rotation.setFromAxisAngle(across, pitch)
      if (drink) {
        // The lip of the tilted lid tracks the mouth, not a fixed wrist pivot.
        const head = bones.get('head')
        local.set(0, -0.021, 0.103)
        for (let p = head; p && p !== root; p = p.parent)
          local.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position)
        local.sub(temp.set(0, 0.085, -0.032).applyQuaternion(rotation))
        local.lerpVectors(temp.set(-0.121, pelvis + 0.313 + breathe, 0.344), local, lift)
      } else if (phone) local.set(-0.066, pelvis + 0.444 + breathe, 0.343)
      else local.set(0, pelvis + 0.331 + breathe, 0.362)
      holder.position.copy(root.position)
      holder.scale.copy(root.scale)
      holder.quaternion.copy(root.quaternion)
      current.position.copy(local)
      current.quaternion.copy(rotation)
    }
    for (const s of [-1, 1]) {
      const suffix = s > 0 ? '_L' : '_R'
      const bone = (n) => bones.get(n + suffix)
      reach(
        bone('thigh'),
        bone('calf'),
        bone('foot'),
        target.set(s * (seated ? 0.129 : 0.103), 0.082, seated ? 0.365 + 0.057 * s : 0.054 * s),
        pole.set(0.12 * s, 0, 1),
        side,
      )
      aim(bone('foot'), direction.set(0.109 * s, -0.415, 0.902), temp.set(-0.96, -0.26 * s, 0.05 * s))
      aim(bone('toe'), direction.set(0.14 * s, -0.05, 1), temp.set(-0.36, -0.93 * s, 0))
      frame.setFromAxisAngle(across, lean)
      frame.multiply(shoulder.setFromEuler(euler.set(0.02, s * 0.099, -1.51 * s)))
      orient(bone('shoulder'), frame)
      const using = book || ((drink || phone) && s < 0)
      if (using) {
        if (drink) target.set(-0.047, 0, -0.083)
        if (phone) target.set(-0.093, -0.032, 0.024)
        if (book) target.set(0.168 * s, -0.095, 0.024)
        target.applyQuaternion(rotation).add(local)
      } else target.set((seated ? 0.184 : 0.235) * s, pelvis + (seated ? 0.098 : -0.043), seated ? 0.219 : 0.051)
      reach(bone('upperarm'), bone('forearm'), bone('hand'), target, pole.set(0.63 * s, -1, -0.64), side)
      if (using) {
        if (phone) aim(bone('hand'), direction.copy(across), temp.copy(forward).applyQuaternion(rotation))
        else if (book)
          aim(bone('hand'), direction.set(-0.26 * s, 1, -0.2).applyQuaternion(rotation), temp.set(-1, 0, 0))
        else aim(bone('hand'), direction.copy(forward).applyQuaternion(rotation), side)
        grasp(s, suffix, phone ? 0.32 : book ? 0.44 : 0.53)
      } else {
        aim(bone('hand'), seated ? direction.set(-s * 0.46, -0.45, 0.86) : down, seated ? temp.set(0, -s, 0) : side)
        grasp(s, suffix, 0.14)
      }
    }
    updatePortrait(root, Math.max(0, Math.min(0.06, time - (last ?? time))), false, 0.04)
    last = time
  }
  function dispose() {
    reset()
    for (const prop of props.values()) {
      prop.removeFromParent()
      const materials = new Set()
      prop.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          materials.add(o.material)
        }
      })
      for (const material of materials) material.dispose()
    }
    props.clear()
    holder.removeFromParent()
  }
  return { apply, reset, dispose }
}
