import * as T from 'three'
import { fieldPoint, TRACK_Y } from './stadium.js'

// Truncate an icosahedron at one third of each edge. Each curved patch
// shares a recessed dark seam with its neighbours, including at the poles.
export function footballGeometry() {
  const stock = new T.IcosahedronGeometry(1, 0)
  const raw = stock.attributes.position,
    vertices = [],
    rings = [],
    panels = []
  const point = (i) => {
    const v = new T.Vector3().fromBufferAttribute(raw, i)
    let j = vertices.findIndex((p) => p.distanceToSquared(v) < 1e-8)
    if (j < 0) {
      j = vertices.push(v) - 1
      rings.push([])
    }
    return j
  }
  for (let i = 0; i < raw.count; i += 3) {
    const tri = [point(i), point(i + 1), point(i + 2)],
      hex = []
    for (let j = 0; j < 3; j++) {
      const a = tri[j],
        b = tri[(j + 1) % 3]
      const q = vertices[a]
        .clone()
        .lerp(vertices[b], 1 / 3)
        .normalize()
      rings[a].push(q)
      hex.push(
        q,
        vertices[b]
          .clone()
          .lerp(vertices[a], 1 / 3)
          .normalize(),
      )
    }
    panels.push(hex)
  }
  stock.dispose()
  for (const [i, ring] of rings.entries()) {
    const normal = vertices[i],
      x = ring[0],
      y = new T.Vector3().crossVectors(normal, x)
    const tangent = new T.Vector3().crossVectors(y, normal)
    const angle = (v) => Math.atan2(v.dot(y), v.dot(tangent))
    panels.push(ring.sort((a, b) => angle(a) - angle(b)))
  }
  const positions = [],
    colors = []
  for (const polygon of panels) {
    const centre = polygon.reduce((v, w) => v.add(w), new T.Vector3()).normalize()
    const color = new T.Color(polygon.length === 5 ? 0x16273a : 0xfffdf2)
    function add(v, t) {
      const point = centre
        .clone()
        .lerp(v, t)
        .setLength(t === 1 ? 0.1084 : 0.11)
      positions.push(...point.toArray())
      const gain = t === 1 ? 0.085 : 1
      colors.push(color.r * gain, color.g * gain, color.b * gain)
    }
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i],
        b = polygon[(i + 1) % polygon.length]
      for (let j = 0; j < 3; j++) {
        const l = a
          .clone()
          .lerp(b, j / 3)
          .normalize()
        const r = a
          .clone()
          .lerp(b, (j + 1) / 3)
          .normalize()
        let previous = 0
        for (const t of [0.4, 0.72, 0.951, 1]) {
          add(l, previous)
          add(l, t)
          add(r, t)
          if (previous) {
            add(l, previous)
            add(r, t)
            add(r, previous)
          }
          previous = t
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

export function createPitch(scene) {
  const group = new T.Group()
  group.name = '体育场 · 中场开球'
  scene.add(group)
  const ball = new T.Mesh(footballGeometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.59 }))
  ball.castShadow = true
  const material = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
  const shadow = new T.Mesh(new T.CircleGeometry(0.16, 28).rotateX(-Math.PI / 2), material(0x172911, 0.55))
  const ring = new T.Mesh(new T.RingGeometry(0.29, 0.33, 36).rotateX(-Math.PI / 2), material(0xffd55e, 0.9))
  const flag = new T.Mesh(new T.ConeGeometry(0.12, 0.18, 5).rotateX(Math.PI), material(0xffd55e, 0.95))
  const post = new T.Mesh(new T.BoxGeometry(7.32, 0.095, 0.09), material(0x50ffcc, 0.97))
  const halo = new T.RingGeometry(0.41, 0.454, 40).rotateX(-Math.PI / 2)
  const badges = Array.from({ length: 6 }, () => new T.Mesh(halo, material(0xffffff, 0.88)))
  group.add(ball, shadow, ring, flag, post, ...badges)
  const axis = new T.Vector3(),
    orientation = new T.Quaternion()
  let active = false
  function draw(dt, b, member, visible, members) {
    group.visible = visible
    if (!visible) {
      active = false
      return
    }
    const [x, z] = fieldPoint(b.u, b.v)
    const dx = x - ball.position.x,
      dz = z - ball.position.z
    const blend = !active || dx * dx + dz * dz > 16 ? 1 : 1 - Math.exp(-38 * dt)
    active = true
    ball.position.x += blend * dx
    ball.position.z += blend * dz
    ball.position.y += blend * (TRACK_Y + b.h + 0.009 - ball.position.y)
    if (dx * dx + dz * dz > 0.00001) {
      axis.set(dz, 0, -dx).normalize()
      ball.quaternion.premultiply(orientation.setFromAxisAngle(axis, (blend * Math.hypot(dx, dz)) / 0.11))
    }
    const { x: u, z: v, y } = ball.position
    shadow.position.set(u, TRACK_Y + 0.012, v)
    shadow.scale.setScalar(1 + 0.2 * b.h)
    shadow.material.opacity = 0.55 / (1 + b.h)
    ring.position.set(u, TRACK_Y + 0.017, v)
    flag.position.set(u, y + 0.5, v)
    for (const [i, badge] of badges.entries()) {
      const p = members[i]
      badge.visible = !!member && p?.game === 'football'
      if (!badge.visible) continue
      const [x, z] = fieldPoint(p.u, p.v)
      badge.position.set(x, TRACK_Y + 0.014, z)
      badge.material.color.setHex(p.team > 0 ? 0x59fce7 : 0xffad61)
    }
    ring.visible = flag.visible = post.visible = !!member
    if (!member) return
    const team = member.team
    const [gx, gz] = fieldPoint(52.5 * team, 0)
    const [a, d] = fieldPoint(52.5 * team, 1)
    post.rotation.y = Math.atan2(a - gx, d - gz) - Math.PI / 2
    post.position.set(gx, TRACK_Y + 2.64, gz)
    post.material.color.setHex(team > 0 ? 0x4defdd : 0xffb74e)
    const tint = b.owner === member.id ? 0x71ffdb : 0xffd55e
    ring.material.color.setHex(tint)
    flag.material.color.setHex(tint)
  }
  return { draw }
}
