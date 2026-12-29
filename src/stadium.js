import * as T from 'three'
import data from './osm.json' with { type: 'json' }
import { local, PI } from './kit.js'

// Local +x follows the home straight. Keep the paint, runners, excavation and
// vehicle exclusion zone in the same coordinate frame, even on the bends.
const site = data.sports.find((s) => s.kind === 'soccer')
const C = Math.cos(site.angle),
  S = Math.sin(site.angle)
export const STRAIGHT = 42.195,
  INNER = 36.5,
  LANE = 1.22,
  TRACK_Y = -3.248
const R = 50.4,
  TOP = 58.8,
  GRADE = -0.008,
  RISE = GRADE - TRACK_Y,
  RAMP = 25,
  SIDE = 34,
  STEPS = 20,
  TREAD = (TOP - R) / STEPS,
  PANELS = 48

export const fieldPoint = (x, z) => local(site.x, site.z, site.angle, x, z)

export function insideStadium(x, z, padding = 0) {
  const dx = x - site.x,
    dz = z - site.z
  const u = Math.abs(C * dx - S * dz) - STRAIGHT,
    v = Math.abs(S * dx + C * dz)
  return (u <= padding && v <= TOP + padding) || Math.max(u, 0) ** 2 + v ** 2 <= (R + padding) ** 2
}

// Undefined means ordinary campus terrain. Never clamp a below-grade floor
// against the grass at y=0. Stair treads and the ramp have matching meshes.
export function stadiumHeight(x, z) {
  const dx = x - site.x,
    dz = z - site.z
  if (Math.abs(dx) > 103 || Math.abs(dz) > 103) return
  const u = C * dx - S * dz,
    v = S * dx + C * dz
  const a = Math.abs(u),
    b = Math.abs(v)
  if (a > STRAIGHT) {
    if ((a - STRAIGHT) ** 2 + b ** 2 <= R ** 2) return TRACK_Y
    return
  }
  if (b <= R) return TRACK_Y
  if (b > TOP) return
  if (v > 0 && a < SIDE) return rampHeight(u)
  const count = v < 0 && a > 3 && a < SIDE ? 8 : STEPS
  return TRACK_Y + RISE * (Math.ceil(((b - R) * count) / (TOP - R)) / count)
}

function rampHeight(u) {
  return TRACK_Y + RISE * T.MathUtils.clamp((u + RAMP) / (2 * RAMP), 0, 1)
}

// Exact arc lengths and tangents, measured from the beginning of the home
// straight. Running counterclockwise puts lane one on the athlete's left.
export function runningLane(lane) {
  const r = INNER + (lane - 0.5) * LANE
  const straight = STRAIGHT * 2,
    half = straight + PI * r
  function sample(distance, position) {
    const sign = distance < half ? 1 : -1
    const d = sign === 1 ? distance : distance - half
    const angle = Math.max(0, (d - straight) / r)
    const x = sign * (d < straight ? d - STRAIGHT : STRAIGHT + Math.sin(angle) * r)
    const z = sign * Math.cos(angle) * r
    position.x = site.x + C * x + S * z
    position.z = site.z - S * x + C * z
    return site.angle + (sign * PI) / 2 + angle
  }
  return { length: half * 2, sample }
}

function endPoint(side, i) {
  const a = (i * PI) / PANELS
  return [side * (STRAIGHT + Math.sin(a) * R), -side * R * Math.cos(a)]
}

function outline(terraces) {
  const points = []
  function point(x, z) {
    const [u, v] = fieldPoint(x, z)
    points.push(new T.Vector2(u, -v))
  }
  for (const side of [1, -1]) {
    if (terraces) point(side * STRAIGHT, -side * TOP)
    for (let i = 0; i <= PANELS; i++) point(...endPoint(side, i))
    if (terraces) point(side * STRAIGHT, side * TOP)
  }
  return points
}

export function stadiumTerrain(size, openings = []) {
  const h = size / 2
  const lawn = new T.Shape(
    [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ].map(([x, y]) => new T.Vector2(x, y)),
  )
  lawn.holes.push(new T.Path(outline(true)))
  for (const points of openings) lawn.holes.push(new T.Path(points.map(([x, z]) => new T.Vector2(x, -z))))
  return new T.ShapeGeometry(lawn).rotateX(-PI / 2).translate(0, GRADE, 0)
}

export function stadiumApron() {
  return new T.ShapeGeometry(new T.Shape(outline(false))).rotateX(-PI / 2).translate(0, TRACK_Y - 0.012, 0)
}

// The long sides of the cut are occupied by an accessible ramp on the south
// and two sheltered grandstands on the north. Aisles connect both levels.
export function buildStadium(kit) {
  const stone = 0xb8b9b1,
    pale = 0xe2e5dd,
    steel = 0x49646d,
    teal = 0x176583,
    navy = 0x17435b,
    amber = 0xeec567
  const materials = new Map()
  function solid(geometry, color) {
    if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({ color }))
    geometry.rotateY(site.angle).translate(site.x, 0, site.z)
    kit.grouped(geometry, materials.get(color))
  }
  function box(x, y, z, w, h, d, color, rot = 0) {
    const [u, v] = fieldPoint(x, z)
    kit.box(u, y, v, w, h, d, color, site.angle + rot)
  }
  function block(x, z, w, d, rot = 0, height = 1.1) {
    kit.obstacle(...fieldPoint(x, z), w, d, site.angle + rot, height)
  }
  function poster(x, y, z, w, h, rot, draw) {
    const [u, v] = fieldPoint(x, z)
    kit.poster(u, y, v, w, h, site.angle + rot, draw)
  }
  function beam(x, y, z, u, v, w, radius, color) {
    const dir = new T.Vector3(u - x, v - y, w - z)
    const pipe = new T.CylinderGeometry(radius, radius, dir.length() + radius, 7)
    pipe.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
    solid(pipe.translate((x + u) / 2, (y + v) / 2, (z + w) / 2), color)
  }
  function rail(x, y, z, u, v, w) {
    const posts = Math.ceil(Math.hypot(x - u, z - w) / 2.1)
    for (let j = 0; j <= posts; j++) {
      const t = j / posts
      box(x + (u - x) * t, y + (v - y) * t + 0.47, z + (w - z) * t, 0.065, 1.16, 0.065, steel)
    }
    for (const h of [0.55, 1.05]) beam(x, y + h, z, u, v + h, w, h === 0.55 ? 0.025 : 0.043, steel)
  }

  // Each curved retaining panel overlaps its neighbours at the corners. The
  // collision rectangles use the very same chord, so there are no open seams.
  for (const side of [-1, 1]) {
    for (let i = 0; i < PANELS; i++) {
      const [x, z] = endPoint(side, i)
      const [u, v] = endPoint(side, i + 1)
      const angle = Math.atan2(z - v, u - x)
      const w = Math.hypot(u - x, v - z) + 0.033
      const X = (x + u) / 2,
        Z = (z + v) / 2
      box(X, -1.66, Z, w, 3.46, 0.36, i % 2 ? 0xb1b5b1 : stone, angle)
      box(X, -2.97, Z, w, 0.58, 0.412, navy, angle)
      box(X, -2.61, Z, w, 0.108, 0.41, 0x68b7c0, angle)
      box(X, -0.087, Z, w, 0.22, 0.448, pale, angle)
      for (const h of [0.41, 0.73, 1.06]) box(X, h, Z, w, 0.055, 0.067, steel, angle)
      box(x, 0.53, z, 0.078, 1.06, 0.078, steel, angle)
      box(X, 0.53, Z, 0.056, 1.06, 0.056, steel, angle)
      block(X, Z, w, 0.44, angle)
    }
    box(0, GRADE - 0.065, side * (TOP + 1.35), STRAIGHT * 2, 0.142, 2.7, stone)
    for (let i = -21; i <= 21; i++) box(i * 1.97, 0.001, side * (TOP + 1.35), 0.022, 0.006, 2.69, 0x969e9c)
  }

  function stairs(x, width, side) {
    for (let i = 1; i <= STEPS; i++) {
      const z = side * (R + TREAD * (i - 0.5))
      const h = (i / STEPS) * RISE
      box(x, TRACK_Y + h / 2 - 0.02, z, width, h + 0.04, TREAD, i % 2 ? stone : 0xc0c2bc)
      const stripe = i === 1 || i === STEPS ? amber : pale
      box(x, TRACK_Y + h + 0.003, z - side * TREAD * 0.405, width - 0.17, 0.008, 0.056, stripe)
    }
    for (const edge of [-1, 1]) {
      const u = x + edge * width * 0.5
      rail(u, TRACK_Y + 0.08, side * R, u, GRADE + 0.08, side * TOP)
      block(u, (side * (TOP + R)) / 2, 0.154, TOP - R + 0.18)
    }
  }
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) {
      stairs((s * (STRAIGHT + SIDE)) / 2, STRAIGHT - SIDE, d)
      // Slab closes the exposed edge of the cut alongside the outer stairs.
      box(s * STRAIGHT, -1.67, (d * (TOP + R)) / 2, 0.18, 3.34, TOP - R, stone)
      rail(s * STRAIGHT, GRADE, d * R, s * STRAIGHT, GRADE, d * TOP)
    }
  }
  stairs(0, 6, -1)

  // A 50 m sloping run with level landings at both ends. The lower entrance
  // opens onto the track at x < -25 and the upper one at x > 25.
  const profile = new T.Shape()
  profile.moveTo(-SIDE, TRACK_Y - 0.18)
  profile.lineTo(SIDE, TRACK_Y - 0.18)
  profile.lineTo(SIDE, GRADE)
  profile.lineTo(RAMP, GRADE)
  profile.lineTo(-RAMP, TRACK_Y)
  profile.lineTo(-SIDE, TRACK_Y)
  profile.closePath()
  const slab = new T.ExtrudeGeometry(profile, { depth: TOP - R, bevelEnabled: false })
  solid(slab.translate(0, 0, R), stone)
  for (const edge of [-1, 1]) {
    const z = edge < 0 ? R : TOP
    const a = edge < 0 ? -RAMP : -SIDE,
      b = edge < 0 ? SIDE : RAMP
    block((a + b) / 2, z, b - a, 0.2)
    rail(-RAMP, TRACK_Y, z - edge * 0.08, RAMP, GRADE, z - edge * 0.08)
    if (edge > 0) {
      box((a + b) / 2, -1.67, z, b - a, 3.34, 0.176, stone)
      rail(a, GRADE, z, b, GRADE, z)
    } else {
      rail(RAMP, GRADE, z, SIDE, GRADE, z)
      box((RAMP + SIDE) / 2, -3.045, z, SIDE - RAMP, 0.478, 0.1, navy)
    }
    const stripe = new T.BoxGeometry(Math.hypot(2 * RAMP, RISE), 0.01, 0.135)
    stripe.rotateZ(Math.atan2(RISE, 2 * RAMP))
    solid(stripe.translate(0, (GRADE + TRACK_Y) / 2 + 0.005, z - edge * 0.42), amber)
  }
  for (let i = -12; i <= 12; i++)
    box(i * 2, rampHeight(i * 2) + 0.007, (R + TOP) / 2, 0.032, 0.014, TOP - R - 1, pale)

  // Twin cantilever roofs and eight banks of moulded seats sunk into the cut.
  for (const s of [-1, 1]) {
    const cx = s * 18.5
    block(cx, -(R + TOP) / 2, 31, TOP - R, 0, 4.7)
    for (let row = 0; row < 8; row++) {
      const y = TRACK_Y + ((row + 1) / 8) * RISE
      const z = -(R + ((row + 0.5) * (TOP - R)) / 8)
      box(cx, (TRACK_Y + y) / 2 - 0.05, z, 31, y - TRACK_Y + 0.1, 1.05, stone)
      box(cx, y - 0.075, z + 0.525, 31, 0.13, 0.024, pale)
      for (let j = -24; j <= 24; j++) {
        const x = cx + j * 0.61
        const band = (row + Math.floor((j + 40) / 4)) % 8
        const tint = [pale, 0x7ec0d3, 0x529abc, teal, teal, 0x246489, 0x20517c, navy][band]
        box(x, y + 0.18, z - 0.09, 0.283, 0.36, 0.25, steel)
        box(x, y + 0.38, z - 0.09, 0.536, 0.106, 0.466, tint)
        box(x, y + 0.56, z - 0.28, 0.536, 0.43, 0.076, tint)
      }
    }
    for (let i = -2; i <= 2; i++) {
      const x = cx + 7.45 * i
      box(x, 1.56, -58.34, 0.22, 3.28, 0.25, steel)
      beam(x, 1.43, -58.34, x, 3.46, -54.42, 0.105, pale)
      beam(x, 2.91, -58.9, x, 4.39, -49.48, 0.117, pale)
      beam(x, 2.19, -58.32, x, 4.32, -49.48, 0.077, steel)
    }
    for (let i = 0; i <= 7; i++) box(cx, 3.16 + i * 0.201, -58.94 + i * 1.28, 31.38, 0.12, 0.121, steel)
    const roof = new T.BoxGeometry(31.49, 0.127, 10.07)
    solid(roof.rotateX(-0.156).translate(cx, 3.966, -54.24), 0xc1d6da)
    // Raised seams follow the existing canopy pitch. The ribs and the light
    // brackets sit above the seating and do not encroach on either aisle.
    for (let i = -21; i <= 21; i++) {
      const seam = new T.BoxGeometry(.043, .058, 10.06)
      solid(seam.rotateX(-.156).translate(cx + i * .745, 4.054, -54.24), pale)
    }
    for (let i = -2; i <= 2; i++) {
      const x = cx + i * 7.45
      for (let j = 0; j < 8; j++) {
        const z = -58.69 + j * 1.135
        const y = 2.96 + j * .178
        const depth = .892 - .083 * j
        beam(x, y, z, x, y - depth / 2, z + .568, .049, pale)
        beam(x, y - depth / 2, z + .568, x, y + .178, z + 1.135, .049, pale)
      }
      box(x, 3.79, -49.68, 1.47, .35, .33, navy)
      for (let j = -3; j <= 3; j++)
        box(x + j * .194, 3.76, -49.497, .165, .185, .07, 0xfff2cb)
    }
    box(cx, 3.081, -59.237, 31.48, .235, .205, steel)
    for (const sign of [-1, 1]) {
      const x = cx + sign * 14.9
      beam(x, 3.04, -59.23, x, 2.8, -58.704, .091, steel)
      beam(x, 2.8, -58.704, x, .036, -58.704, .091, steel)
    }
    box(cx, 4.56, -49.27, 31.6, 0.585, 0.164, teal)
    box(cx, 4.854, -49.27, 31.6, 0.066, 0.219, pale)
    const [x, z] = fieldPoint(cx, -49.173)
    kit.sign(
      s < 0 ? '浙江大学舟山校区' : 'Z H E J I A N G   U N I V E R S I T Y',
      x,
      4.56,
      z,
      s < 0 ? 7.5 : 14,
      0.516,
      site.angle,
      'white',
    )
  }

  // Infield-facing board at the bend, clear of the outermost lane.
  const end = -STRAIGHT - R + 0.98
  for (const z of [-4, 4]) {
    box(end, -0.42, z, 0.3, 5.72, 0.352, steel)
    block(end, z, 0.34, 0.352)
  }
  box(end, 2.16, 0, 0.4, 4.84, 13.75, navy)
  poster(end + 0.206, 2.16, 0, 13.42, 4.53, PI / 2, (g, w, h) => {
    g.scale(w / 1080, h / 360)
    const gradient = g.createLinearGradient(0, 0, 1080, 360)
    gradient.addColorStop(0, '#0f3855')
    gradient.addColorStop(1, '#147b8a')
    g.fillStyle = gradient
    g.fillRect(0, 0, 1080, 360)
    g.strokeStyle = '#8ac9cb'
    g.lineWidth = 4
    for (let i = 0; i < 9; i++) {
      g.beginPath()
      g.arc(790, 490, 184 + 24 * i, PI, 2 * PI)
      g.stroke()
    }
    g.fillStyle = '#d9f1ef'
    g.font = 'bold 29px Arial'
    g.fillText('ZHEJIANG UNIVERSITY    /    ZHOUSHAN', 56, 72)
    g.fillStyle = '#ffffff'
    g.font = 'bold 86px SimHei, sans-serif'
    g.fillText('田径运动场', 52, 192)
    g.font = 'bold 38px Arial'
    g.fillStyle = '#ffdc87'
    g.fillText('400 m   ·   8 LANES', 57, 285)
  })
}
