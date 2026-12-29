import * as T from 'three'
import { canvasMap, local, texture, random } from '../kit.js'
import { inside, createWater } from '../grounds.js'
import { forestMaterial } from '../forest.js'
import { edgeDistance } from './campus.js'
import { angle, axis, uv, onBridge, terrace, zhijiang } from './zhijiang.js'

const { water, sports } = zhijiang.data
const shore = water[0].points
const smooth = T.MathUtils.smoothstep
const ramp = (v, lo, hi) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)))

// A compressed hillside. Elevations are visual estimates, not DEM data.
// Keep the river road, sports grounds and quadrangle on level terraces.
function rise(u, v) {
  const west = smooth(u, -183, -127)
  const start = 12 + 31 * smooth(-u, 34, 81)
  const end = 60 + 13 * smooth(-u, 34, 81)
  let hill = terrace * west * (1 - ramp(v, start, end))
  // Cut a level cross-section into the hillside along the gate drive.
  const along = (u + 110) * 0.86 - (v - 81) * 0.51
  const across = (u + 110) * 0.51 + (v - 81) * 0.86
  if (along > -12 && along < 79 && Math.abs(across) < 14) {
    const weight = (1 - smooth(Math.abs(across), 5.1, 14)) * (1 - smooth(along, 64, 79))
    hill = T.MathUtils.lerp(hill, 5.2 * Math.pow(ramp(along, 3, 65), 1.55), weight)
  }
  const carpark = smooth(-u, 116, 129) * smooth(v, 43, 54)
  const ridge = smooth(-v, 199, 458) * (74 + 20 * Math.sin(u * 0.018) + 14 * Math.sin(v * 0.05 + u * 0.04))
  const gym = 1 - smooth(Math.hypot(u + 150, v + 68), 18, 37)
  return (
    T.MathUtils.lerp(hill * (1 - carpark), 6, gym) +
    ridge +
    smooth(-v, 350, 695) * (54 + 36 * Math.sin(u * 0.009))
  )
}
export function land(x, z) {
  return rise(...uv(x, z))
}

// Four flights of 18 treads with level landings. Both the stonework and
// walking controller use this section so shoes touch each individual step.
export function stair(v) {
  const t = T.MathUtils.clamp(v - 12, 0, 48)
  return terrace - 3 * Math.floor(t / 12) - Math.min(18, Math.floor((t % 12) * 1.8)) / 6
}
export function surfaceHeight(x, z) {
  const [u, v] = uv(x, z)
  if (Math.abs(u) < 3.55 && v >= 12 && v <= 60) return stair(v)
  if (Math.abs(u) < 1.7 && Math.abs(v) < 8.3) return terrace + 0.07
  if (Math.abs(u) < 4.6 && v >= -78.7 && v <= -74.2)
    return terrace + 0.16 * Math.min(5, 1 + Math.floor((-74.2 - v) / 0.34))
  if (onBridge(x, z)) return terrace
  if (sports.some((s) => Math.abs(s.x - x) < s.w + s.d && inside(x, z, s.points))) return 0.06
  return rise(u, v)
}

// Encode grass, paved walks and vehicle lanes once. Sampling these channels
// on the relief mesh keeps every road junction flush with the hillside.
function groundMaterial(data) {
  // Align the mask with the river so the divided road can run to the
  // horizon at both ends. The scenery outside the survey is illustrative.
  const streets = data.roads.map((r) => {
    if (r.id === 582232108) return { ...r, points: [axis(-900, 88), ...r.points, axis(580, 115), axis(680, 115)] }
    if (r.id === 1106006445) return { ...r, points: [axis(680, 96), ...r.points, axis(-820, 70), axis(-900, 70)] }
    return r
  })
  const mask = canvasMap(4096, 2048, (g, w, h) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    g.scale(w / 1460, h / 730)
    g.translate(855, 390)
    g.rotate(angle)
    const [x, z] = axis(0, 0)
    g.translate(-x, -z)
    g.lineCap = g.lineJoin = 'round'
    function path(points, color, width) {
      g.beginPath()
      for (const [x, z] of points) g.lineTo(x, z)
      if (width) {
        g.strokeStyle = color
        g.lineWidth = width
        g.stroke()
      } else {
        g.fillStyle = color
        g.fill()
      }
    }
    for (const area of data.parking) path(area.points, '#f00')
    for (const b of data.buildings) {
      const margin = b.style === 'clock' ? 4.3 : b.style === 'hall' ? 6.65 : 1.1
      path([...b.points, b.points[0]], '#f00', margin * 2)
      path(b.points, '#f00')
    }
    for (const r of streets) path(r.points, '#f00', r.width + (r.role === 'walk' ? 0 : 2.6))
    path([axis(-35, -67), axis(34, -67)], '#f00', 8.4)
    path([axis(-35, -10), axis(36, -10)], '#f00', 5.4)
    path([axis(0, 10), axis(0, 60)], '#f00', 7.2)
    path([zhijiang.atGate(0, -10), zhijiang.atGate(0, 14)], '#f00', 20)
    for (const r of streets) if (r.role !== 'walk') path(r.points, '#0f0', r.width)
    for (const r of streets) {
      if (r.role !== 'main' && r.role !== 'city') continue
      g.setLineDash([2.75, 4.8])
      path(r.points, '#00f', 0.21)
      g.setLineDash([])
    }
    const [cx, cz] = axis(0, -32)
    g.beginPath()
    g.arc(cx, cz, 5.3, 0, Math.PI * 2)
    g.fillStyle = '#f00'
    g.fill()
  })
  mask.colorSpace = T.NoColorSpace
  const m = new T.MeshLambertMaterial({ map: texture('leafy_grass', 5.2) })
  const paving = texture('pavement_01'),
    asphalt = texture('asphalt_04')
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      zoning: { value: mask },
      paving: { value: paving },
      asphalt: { value: asphalt },
    })
    shader.fragmentShader =
      'uniform sampler2D zoning, paving, asphalt;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 metres=vMapUv*5.2;
      vec2 offset=metres-vec2(${axis(0, 0)[0].toFixed(3)},${(-axis(0, 0)[1]).toFixed(3)});
      const float c=${Math.cos(angle)}, s=${Math.sin(angle)};
      vec2 planCoord=mat2(c,-s,s,c)*offset;
      vec3 zones=texture2D(zoning,(planCoord+vec2(855.,340.))/vec2(1460.,730.)).rgb;
      vec3 grass=texture2D(map,vMapUv).rgb*vec3(.62,.94,.45);
      grass*=.94+.09*sin(metres.x*.28+sin(metres.y*.32))+.07*sin(metres.y*.51);
      vec3 walk=texture2D(paving,metres/3.1).rgb*vec3(1.68,1.64,1.5);
      vec3 road=texture2D(asphalt,metres/6.8).rgb*vec3(.23,.24,.25);
      diffuseColor.rgb*=grass*max(0.,1.-zones.r-zones.g-zones.b)+zones.r*walk+zones.g*road+zones.b*vec3(.88,.85,.71);
    `,
      )
  }
  return m
}

function relief(scene, data) {
  const m = groundMaterial(data)
  // Shared vertices along patch boundaries. Denser sampling around the
  // reservoir prevents the slope from hiding the underside of the arch.
  const samples = (ranges) => {
    const coords = []
    for (let i = 1; i < ranges.length; i++) {
      const left = ranges[i - 1][0],
        [right, step] = ranges[i]
      for (let n = left; n < right; n += step) coords.push(n)
    }
    return [...coords, ranges.at(-1)[0]]
  }
  const us = samples([
    [-1280],
    [-700, 10],
    [-180, 4],
    [-10, 2],
    [10, 1],
    [96, 2],
    [150, 0.5],
    [360, 3],
    [1240, 10],
  ])
  const vs = samples([[-830], [-270, 8], [-140, 3], [-54, 0.5], [8, 2], [80, 1], [148, 2]])
  const grid = new T.PlaneGeometry(1, 1, us.length - 1, vs.length - 1)
  const { position, uv: tex } = grid.attributes
  vs.forEach((v, j) =>
    us.forEach((u, i) => {
      const [x, z] = axis(u, v)
      let y = rise(u, v)
      if (u > 92 && u < 145 && v > -140 && v < -53) {
        const sign = inside(x, z, shore) ? 1 : -1
        y -= 3.25 * smooth(sign * edgeDistance(x, z, shore), -1.6, 0.42)
      }
      if (Math.abs(u) <= 3.5 && v >= 12 && v <= 60) y -= 0.64
      const n = j * us.length + i
      position.setXYZ(n, x, y - 0.012, z)
      tex.setXY(n, x, -z)
    }),
  )
  grid.computeVertexNormals()
  const mesh = new T.Mesh(grid, m)
  mesh.name = '月轮山 · 校园台地'
  mesh.receiveShadow = true
  scene.add(mesh)
}

function backdrop(scene, campus) {
  const rand = random(1911)
  // Follow the riverside road, extending its embankment beyond both ends.
  const points = campus.data.river
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
  const waterMat = new T.MeshPhongMaterial({ color: 0x387471, shininess: 32, specular: 0x73938b })
  waterMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 flow;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      flow=mat2(${Math.cos(angle)},${Math.sin(angle)},-${Math.sin(angle)},${Math.cos(angle)})*position.xz;`,
      )
    shader.fragmentShader =
      'varying vec2 flow;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      float chop=sin(flow.y*2.7+sin(flow.x*.41+flow.y*.93))*sin(flow.y*1.15+flow.x*.22);
      float current=sin(.08*flow.y+sin(flow.x*.019)+.3*sin(flow.y*.42+.1*flow.x));
      diffuseColor.rgb*=.95+.07*current+.075*chop;
      diffuseColor.rgb+=.08*smoothstep(.72,1.,chop);`,
      )
  }
  const river = new T.Mesh(new T.ShapeGeometry(shape).rotateX(-Math.PI / 2), waterMat)
  river.name = '钱塘江'
  river.position.y = 0.035
  scene.add(river)
  const geo = new T.PlaneGeometry()
  const normal = geo.attributes.normal
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0)
  const trees = new T.InstancedMesh(geo, forestMaterial(), 32000)
  const matrix = new T.Matrix4(),
    color = new T.Color()
  let n = 0
  for (let u = -1140; u < 1080; u += 8)
    for (let v = -830; v < 87; v += 8) {
      const [x, z] = axis(u + rand() * 8, v + rand() * 8)
      if (v > (u > 130 || u < -680 ? 44 : 79) || inside(x, z, campus.data.boundary) || campus.permitted(x, z))
        continue
      const h = 11 + rand() * 13
      matrix.makeScale(h * 1.1, h, h).setPosition(x, land(x, z) + h * 0.39, z)
      trees.setMatrixAt(n, matrix)
      trees.setColorAt(n++, color.setHex([0x587547, 0x335f45, 0x6d8447, 0x496747][Math.floor(rand() * 4)]))
    }
  trees.count = n
  trees.name = '月轮山 · 林冠'
  scene.add(trees)
}

export function terrain(scene, kit, campus) {
  relief(scene, campus.data)
  backdrop(scene, campus)
  const reflect = createWater(scene, kit, shore, {
    elevation: terrace - 2.3,
    openBank: true,
    close: ({ x, y, z }) => Math.hypot(x - 289, z + 30, y - terrace) < 85,
  })
  const rand = random(1936)
  // Round, mottled granite with dark wet feet and a moss line above.
  const rock = new T.MeshLambertMaterial({ map: texture('concrete_wall_007', 3.4), vertexColors: true })
  for (let i = 0; i < shore.length; i++) {
    const [x, z] = shore[i],
      [a, b] = shore[(i + 1) % shore.length]
    const length = Math.hypot(a - x, b - z)
    const rot = Math.atan2(z - b, a - x)
    const count = Math.ceil(length / 1.12)
    for (let k = 0; k < count; k++) {
      const [u, v] = local(x, z, rot, (k * length) / count, 0)
      if (onBridge(u, v)) continue
      const g = new T.DodecahedronGeometry(1, 1).rotateY(rand() * 6)
      g.scale(1.14 + rand() * 0.5, 1.34 + rand() * 0.61, 0.64 + rand() * 0.51).rotateY(rot)
      const { position, uv: tex } = g.attributes
      const colors = []
      const tint = 0.86 + rand() * 0.41
      for (let j = 0; j < position.count; j++) {
        const a = position.getX(j),
          b = position.getZ(j),
          h = position.getY(j)
        const roughness = Math.sin(a * 7 + b * 3) * 0.053 + Math.sin(h * 9 - a * 3) * 0.038
        const moss = smooth(h + roughness * 4, 0.46, 1.47)
        const light = (0.51 + 0.46 * smooth(h, -1, 0.82) + roughness) * tint
        colors.push(light * (1.08 - 0.55 * moss), light * (1.02 - 0.16 * moss), light * (0.85 - 0.63 * moss))
        tex.setXY(j, a + b * 0.65, h + b * 0.31)
        position.setXYZ(j, a, h + roughness, b)
      }
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.computeVertexNormals()
      kit.grouped(g.translate(u, terrace - 1.55, v), rock)
    }
  }
  return reflect
}
