import * as T from 'three'
import { vesselKit } from './zijinVesselKit.js'

const pi = Math.PI,
  navy = 0x183245,
  steel = 0xc2d0d7,
  yellow = 0xffad18,
  white = 0xecf3e1
const up = new T.Vector3(0, 1, 0)

export function cable(root, diameter, paint = navy) {
  const wire = new T.Mesh(
    new T.CylinderGeometry(diameter / 2, diameter / 2, 1, 10),
    new T.MeshStandardMaterial({ color: paint }),
  )
  root.add(wire)
  const axis = new T.Vector3()
  return (a, b) => {
    axis.subVectors(b, a)
    wire.scale.y = Math.max(0.001, axis.length())
    wire.position.lerpVectors(a, b, 0.5)
    wire.quaternion.setFromUnitVectors(up, axis.normalize())
  }
}

// A temporary stern A-frame pays out line from the winch already on the boat.
// The pivots turn about the same drive axis. The hanging load stays vertical.
export function frame(boat) {
  const base = new T.Group(),
    arch = new T.Group()
  base.name = '教学用艉架'
  base.visible = false
  boat.add(base)
  base.add(arch)
  arch.position.set(0, 1.18, 14.06)
  const k = vesselKit(arch),
    s = vesselKit(base)
  const hoist = [],
    height = 3.85
  for (const side of [-1, 1]) {
    const x = side * 1.04
    s.box([x, 1.12, 14.06], [0.31, 0.32, 0.48], navy)
    s.box([x, 0.993, 14.06], [0.43, 0.064, 0.62], steel)
    k.box([x, height / 2, 0], [0.142, height, 0.175], yellow)
    for (let i = 0; i < 4; i++) k.box([x, 0.59 + i * 0.2, 0], [0.144, 0.065, 0.178], navy)
    for (const y of [0, 1.55, height]) {
      k.rod([x - 0.14, y, 0], [x + 0.14, y, 0], 0.114, navy, k.metal, 20)
      k.rod([x - 0.158, y, 0], [x + 0.158, y, 0], 0.068, steel, k.metal, 16)
    }
    k.rod([x, height - 0.62, 0], [x * 0.3, height - 0.025, 0], 0.044, yellow, k.metal)
    const outer = cable(base, 0.111, steel),
      inner = cable(base, 0.058, navy)
    const shoe = new T.Vector3(x, 1.35, 13.15),
      elbow = new T.Vector3(),
      point = new T.Vector3()
    hoist.push(() => {
      point.set(x, 1.55, 0).applyQuaternion(arch.quaternion).add(arch.position)
      elbow.copy(point).sub(shoe).setLength(0.92).add(shoe)
      outer(shoe, elbow)
      inner(elbow, point)
    })
  }
  k.box([0, height, 0], [2.19, 0.147, 0.171], yellow)
  for (const x of [-0.063, 0.063]) {
    k.box([x, height - 0.072, 0], [0.025, 0.32, 0.292], navy)
    k.rod([x - 0.03, height, 0], [x + 0.03, height, 0], 0.069, white, k.metal, 14)
  }
  k.rod([-0.048, height, 0], [0.048, height, 0], 0.124, steel, k.metal, 28)
  k.finish()
  s.finish()
  const pulley = new T.Vector3(),
    ring = new T.Vector3(),
    spool = new T.Vector3(0, 1.946, 12.76)
  const feed = cable(base, 0.022),
    line = cable(base, 0.019)
  function lift(item, t) {
    const { smoothstep } = T.MathUtils
    const a = -0.089 + 0.78 * smoothstep(t, 0.25, 0.74)
    arch.rotation.x = a
    const z = 14.06 + height * Math.sin(a)
    const y = 1.07 + 1.18 * smoothstep(t, 0, 0.25) - 2.16 * smoothstep(t, 0.74, 1)
    pulley.set(0, 1.18 + height * Math.cos(a), z)
    ring.set(0, y + item.height, z)
    feed(spool, pulley)
    line(pulley, ring)
    item.root.position.set(0, y, z)
    item.root.rotation.set(0.025 * Math.sin(t * pi * 4), 0.14 * Math.sin(t * pi * 2), 0)
    for (const h of hoist) h()
    return new T.Vector3(0, y + item.height * 0.47, z)
  }
  return { base, lift }
}

export function radar(boat) {
  const group = new T.Group()
  group.name = '海面雷达回转扇区'
  group.position.set(0, 8.19, 1.523)
  group.visible = false
  boat.add(group)
  const head = boat.getObjectByName('雷达')
  const sweep = new T.Mesh(
    new T.CircleGeometry(12, 28, -pi / 2 - 0.16, 0.32),
    new T.MeshBasicMaterial({
      color: 0x93ffd2,
      transparent: true,
      opacity: 0.36,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  sweep.rotation.x = pi / 2
  group.add(sweep)
  const rings = []
  for (let i = 0; i < 3; i++) {
    const ring = new T.Mesh(
      new T.RingGeometry(1, 1.008, 96),
      new T.MeshBasicMaterial({
        color: 0x8affe4,
        transparent: true,
        opacity: 0.6,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    ring.rotation.x = pi * 0.5
    group.add(ring)
    rings.push(ring)
  }
  return {
    group,
    update(t) {
      group.rotation.y = -t * pi * 2
      if (head) head.rotation.y = group.rotation.y
      rings.forEach((r, i) => {
        const p = (t * 2 + i / 3) % 1
        r.scale.setScalar(0.9 + p * 11.1)
        r.material.opacity = 1 - p
      })
    },
  }
}
