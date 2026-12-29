import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random } from './kit.js'
import { WATER } from './kayak.js'

const { PI, sin, cos } = Math

function tint(shape, value) {
  const n = shape.attributes.position.count
  const colors = new Float32Array(3 * n)
  const color = new T.Color(value)
  for (let i = 0; i < n; i++) color.toArray(colors, i * 3)
  shape.setAttribute('color', new T.BufferAttribute(colors, 3))
  return shape
}

function logGeometry() {
  const rng = random(461)
  const pieces = []
  function trunk(x, y, top, base, length, lean, color, sides = 14) {
    const shape = new T.CylinderGeometry(top, base, length, sides).rotateZ(lean).translate(x, y, 0)
    pieces.push(tint(shape, color))
  }
  trunk(0, 0, 0.177, 0.203, 2.56, -PI / 2, 0x815237)
  for (let i = 0; i < 19; i++) {
    const a = PI * i / 19
    const x = rng() - 0.5
    const r = 0.182 - 0.01 * x
    const groove = new T.CylinderGeometry(0.01, 0.025, rng() * 0.95 + 0.57, 5)
    groove.rotateZ(PI / 2).translate(x, r * sin(a), r * cos(a))
    pieces.push(tint(groove, i % 2 ? 0x472616 : 0x9f6841))
  }
  trunk(-0.38, 0.19, 0.048, 0.09, 0.54, 0.47, 0x704329, 8)
  trunk(-0.56, 0.31, 0.018, 0.04, 0.33, 1.39, 0x754931, 6)
  trunk(0.76, 0.15, 0.034, 0.079, 0.36, -0.72, 0x61321d, 7)
  for (const sign of [-1, 1]) {
    const r = sign > 0 ? 0.173 : 0.196
    for (let i = 0; i < 5; i++) {
      const radius = r * (1 - 0.19 * i)
      trunk(sign * (1.28 + 0.003 * i), 0, radius, radius, 0.006, PI / 2, i % 2 ? 0x9b5e27 : 0xe2ab66)
    }
  }
  return mergeGeometries(pieces)
}

// Chevron and stripe markings sit just above the reflector. Local -Z
// points down the course, or along the current for white streaks.
function chevron() {
  const shape = new T.Shape()
  shape.moveTo(0, 0.47)
  shape.lineTo(1.24, -0.15)
  shape.lineTo(1.24, -0.49)
  shape.lineTo(0, 0.02)
  shape.lineTo(-1.24, -0.49)
  shape.lineTo(-1.24, -0.15)
  shape.closePath()
  return new T.ShapeGeometry(shape).rotateX(-PI / 2)
}

function warning() {
  const arcs = []
  for (let i = 0; i < 8; i++)
    arcs.push(new T.RingGeometry(0.99, 1.14, 12, 1, i * PI / 4, PI * 0.19).rotateX(-PI / 2))
  return mergeGeometries(arcs)
}

function streak() {
  const line = new T.PlaneGeometry(1, 1, 1, 6).rotateX(-PI / 2)
  const p = line.attributes.position
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i)
    p.setX(i, p.getX(i) * cos(PI * z) + 0.5 * sin(9 * z))
  }
  return line
}

export function createRaceMarkers(scene, capacity) {
  const dummy = new T.Object3D(), color = new T.Color()
  const flat = new T.MeshBasicMaterial({
    side: T.DoubleSide, transparent: true, opacity: 0.87, depthWrite: false,
  })
  flat.forceSinglePass = true
  const batches = []
  function batch(name, geometry, n, material = flat) {
    const mesh = new T.InstancedMesh(geometry, material, n * capacity)
    mesh.name = 'kayak/' + name
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.count = 0
    scene.add(mesh)
    batches.push(mesh)
    return mesh
  }
  const logs = batch('driftwood', logGeometry(), 1, new T.MeshLambertMaterial({ vertexColors: true }))
  const amber = batch('warning', warning(), 1)
  const arrows = batch('accelerator', chevron(), 3)
  const currents = batch('foam', streak(), 60)
  function draw(mesh, x, y, z, yaw, width, length, shade, roll = 0) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(roll, -yaw, 0, 'YXZ')
    dummy.scale.set(width, 1, length)
    dummy.updateMatrix()
    if (shade) mesh.setColorAt(mesh.count, color.set(shade))
    mesh.setMatrixAt(mesh.count++, dummy.matrix)
  }
  return (objects, time) => {
    if (!objects.length && !batches.some((b) => b.visible)) return
    for (const mesh of batches) mesh.count = 0
    const y = WATER + 0.046
    for (const f of objects) {
      const { kind, x, z, yaw, dx, dz, fade } = f
      if (fade >= 1) continue
      if (kind === 'wood') {
        draw(logs, x, WATER + 0.025 * sin(time * 4) - 0.55 * fade, z, yaw,
          1, 1, null, sin(time * 2.4) * 0.19 + fade * 2.2)
        if (!f.spent) draw(amber, x, y, z, yaw, 1.62, 0.83 + 0.09 * sin(6 * time), 0xffa821)
        else draw(amber, x, y, z, yaw, 1.62 + fade, 0.75 + fade, 0xe3ffff)
      } else if (kind === 'boost') {
        for (let j = 0; j < 3; j++) {
          const t = j - 1 + 0.11 * sin(time * 5)
          const glow = Math.floor(time * 4) % 3 === j
          draw(arrows, x + t * dz, y, z - t * dx, yaw, 1.16 * (1 - fade),
            1.07, glow ? 0xecfff3 : 0x1cffe5)
        }
      } else {
        const a = yaw + f.strength * PI / 2
        for (let j = 0; j < 60; j++) {
          const u = ((j * 13.89 + time * 2.1) % 10 - 5) * f.strength
          const v = (j * 3.7) % 6 - 3
          const width = 0.024 + 0.018 * sin(j * 17)
          draw(currents, x + u * dx + v * dz, y, z + u * dz - v * dx, a,
            width, 0.76 + 0.32 * sin(j + time), j % 3 ? 0xfffece : 0x83e7ff)
        }
        for (let j = -1; j <= 1; j++) {
          const u = (2.9 * j + 0.42 * sin(time * 2)) * f.strength
          draw(arrows, x + u * dx, y + 0.006, z + u * dz, a, 0.52, 0.84, 0xffefaa)
        }
      }
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
  }
}
