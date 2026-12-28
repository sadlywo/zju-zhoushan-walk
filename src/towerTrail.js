import * as T from 'three'

export const trailStart = { x: 23, z: 156, yaw: Math.PI / 2, name: '灯塔小径' }
export const trailCheckpoints = [
  { x: 38, z: 155, label: '精神石东侧', radius: 3.5 },
  { x: 65, z: 157, label: '林间石阶', radius: 4 },
  { x: 80.36, z: 162.37, label: '山腰弯道', radius: 3.5 },
  { x: 102.79, z: 158.02, label: '望海坡', radius: 4 },
  { x: 115.67, z: 150.53, label: '山顶岔口', radius: 3.5 },
  { x: 128.27, z: 151.8, label: '启真塔正门', radius: 2.5 },
]

// Connect the east footway to the southern switchback of the surveyed
// hillside path, then turn north to arrive squarely at the tower door.
const point = ({ x, z }) => [x, z]
const [stone, stairs, bend, slope, fork, door] = trailCheckpoints.map(point)
const controls = [
  [18.8, 156], point(trailStart), [30.8, 156.4], stone, [46, 155], [55, 155.55],
  stairs, [74.52, 159.85], bend, [87.09, 161.4], slope, fork,
  [121, 151.22], [125, 152.25], door, [128.27, 150.5], [128.27, 148.76],
]
const curve = new T.CatmullRomCurve3(controls.map(([x, z]) => new T.Vector3(x, 0, z)))
const length = curve.getLength(), halfWidth = 1.36
export const trailPath = curve.getSpacedPoints(Math.ceil(length / 0.7)).map(point)

function section(distance, offset = 0) {
  const t = distance / length
  const { x, z } = curve.getPointAt(t)
  const tangent = curve.getTangentAt(t)
  return {
    x: x + tangent.z * offset, z: z - tangent.x * offset,
    angle: Math.atan2(tangent.x, tangent.z),
  }
}

// Use the high edge of each cross-section to keep the uphill corner clear
// of the grass. Shorten the slabs into steps wherever the grade picks up.
function steps(ground) {
  const rows = []
  const count = Math.ceil(length / 0.04)
  for (let i = 0; i <= count; i++) {
    const s = length * i / count, { x, z, angle } = section(s)
    const dx = Math.cos(angle), dz = -Math.sin(angle)
    const edge = (u) => [x + dx * u, z + dz * u]
    const y = Math.max(ground(x, z), ground(...edge(-halfWidth)), ground(...edge(halfWidth))) + 0.1
    const last = rows.at(-1)
    if (!last || i === count || (length - s > 0.25 && (s - last.s >= 0.92 || Math.abs(y - last.y) >= 0.146)))
      rows.push({ s, y, edge })
  }
  return rows
}

function paving(ground, surfaces) {
  const positions = [], colors = [], uv = [], indices = []
  function face(a, b, c, d, tint) {
    const n = positions.length / 3
    for (const [x, y, z] of [a, b, c, d]) {
      positions.push(x, y, z)
      colors.push(...tint)
      uv.push(x, -z + y)
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  const coping = [0.68, 0.72, 0.74], wall = [0.78, 0.75, 0.68]
  const rows = steps(ground)
  let previous = 0
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i]
    const y = Math.max(a.y, b.y)
    function vertex(row, u, h = y) {
      const [x, z] = row.edge(u)
      return [x, h, z]
    }
    const left = -halfWidth, right = halfWidth
    // Flush edge stones and a light anti-slip leading edge.
    const lip = { edge: (u) => {
      const [x, z] = a.edge(u), [X, Z] = b.edge(u)
      const k = 0.037 / (b.s - a.s)
      return [x + k * (X - x), z + k * (Z - z)]
    } }
    const l = left + 0.16, r = right - 0.16
    const tint = i % 2 ? [1.39, 1.31, 1.14] : [1.28, 1.23, 1.12]
    face(vertex(a, l), vertex(lip, l), vertex(lip, r), vertex(a, r), [1.85, 1.68, 1.26])
    face(vertex(lip, l), vertex(b, l), vertex(b, r), vertex(lip, r), tint)
    for (const u of [left, right]) {
      const inner = u < 0 ? l : r
      face(vertex(a, u), vertex(b, u), vertex(b, inner), vertex(a, inner), coping)
      const foot = Math.min(ground(...a.edge(u)), ground(...b.edge(u))) - 0.12
      face(vertex(a, u), vertex(b, u), vertex(b, u, foot), vertex(a, u, foot), wall)
    }
    if (y !== previous)
      face(vertex(a, left), vertex(a, right), vertex(a, right, previous), vertex(a, left, previous), wall)
    previous = y
  }
  // One draw call for the whole stairway. The same treads are the walker's
  // ground, including the inside and outside edges of each curved flight.
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  surfaces.add(g)
  return g
}

// Bake the lamps' falloff into the treads and risers. A horizontal decal
// would float over the lower steps and disappear into the uphill side.
function bakeLampLight(kit, stairs, map) {
  const vertices = stairs.attributes.position
  const falloff = new Float32Array(vertices.count)
  for (let i = 0; i < vertices.count; i++) {
    for (const lamp of kit.trailLights) {
      const d2 = (lamp.x - vertices.getX(i)) ** 2 + (lamp.z - vertices.getZ(i)) ** 2 +
        (lamp.y - vertices.getY(i)) ** 2
      if (d2 < 18) falloff[i] += (1 - d2 / 18) ** 2 / (1 + d2)
    }
  }
  stairs.setAttribute('lampLight', new T.BufferAttribute(falloff, 1))
  const material = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })
  kit.trailNight = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.trailNight = kit.trailNight
    shader.vertexShader = 'attribute float lampLight;\nvarying float warm;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwarm = lampLight;')
    shader.fragmentShader = 'uniform float trailNight;\nvarying float warm;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(3.,1.42,.47) * warm * trailNight;')
  }
  kit.mesh(stairs, material, false)
}

const iron = 0x2c4245, brass = 0xb99457
function lantern(kit, ground, surfaces, distance, side) {
  const { x, z, angle } = section(distance, side * 1.24)
  const y = surfaces.height(x, z)
  const foot = Math.min(y - 0.15, ground(x, z) - 0.18)
  const block = (h, size, height, color) => kit.box(x, y + h, z, size, height, size, color, angle)
  block((foot - y + 0.14) / 2, 0.32, y - foot + 0.14, 0x978f80)
  block(0.42, 0.14, 0.56, iron)
  block(0.67, 0.16, 0.06, brass)
  block(0.73, 0.26, 0.07, iron)
  block(0.91, 0.19, 0.29, 0xffdf9b)
  block(0.91, 0.21, 0.025, brass)
  block(1.08, 0.29, 0.06, iron)
  block(1.13, 0.19, 0.04, brass)
  kit.obstacle(x, z, 0.32, 0.32, angle, y + 1.15)
  kit.trailLights.push({ x, y: y + 0.91, z })
}

function signpost(kit, ground, distance) {
  const { x, z, angle } = section(distance, -2.48)
  const rot = angle - Math.PI, y = ground(x, z)
  kit.box(x, y + 0.54, z, 0.13, 1.38, 0.13, iron, rot)
  kit.box(x, y + 0.24, z, 0.15, 0.07, 0.15, brass, rot)
  kit.box(x, y + 1.59, z, 1.88, 0.72, 0.1, iron, rot)
  kit.obstacle(x, z, 0.17, 0.17, rot, y + 1.95)
  kit.poster(x + 0.052 * Math.sin(rot), y + 1.59, z + 0.052 * Math.cos(rot), 1.81, 0.66, rot, (g, w, h) => {
    g.fillStyle = '#18474b'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#eabd73'
    g.lineWidth = 3
    g.strokeRect(3, 3, w - 6, h - 6)
    g.textBaseline = 'middle'
    g.fillStyle = '#fff5dc'
    g.font = 'bold 50px sans-serif'
    g.fillText('启真塔', 24, 49)
    g.fillStyle = '#ffda89'
    g.font = 'bold 26px sans-serif'
    g.fillText('灯塔小径  ·  ' + Math.round(length - distance) + ' m', 26, 105)
    g.font = 'bold 78px sans-serif'
    g.fillText('↑', w - 88, 67)
  })
}

export function buildTowerTrail(kit, ground, surfaces, map) {
  const stairs = paving(ground, surfaces)
  kit.trailLights = []
  for (let distance = 3; distance < length - 4; distance += 7) {
    // Keep the northern branch and the two trail junctions clear.
    const side = distance < 7 || (distance > 23 && distance < 48) ? 1 : -1
    lantern(kit, ground, surfaces, distance, side)
  }
  bakeLampLight(kit, stairs, map)
  for (const distance of [7, 56, 99]) signpost(kit, ground, distance)
}
