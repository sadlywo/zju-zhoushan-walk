import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasMap, local, PI, random } from './kit.js'
import sites from './lakeSites.json' with { type: 'json' }

const steel = 0x354955,
  aluminum = 0xb1bec0,
  charcoal = 0x1d252c
const vertexPaint = () => new T.MeshLambertMaterial({ vertexColors: true })
export const cycleShelters = [
  [-30.6, 43, 0, '图书馆'],
  [81, 16, PI, '智海楼'],
  [105, -67, 0, '知味馆'],
  [244, 121.45, PI, '教学楼'],
]

// A single lightweight mesh per paint colour, including tyres, spokes and basket.
function cityBike(paint) {
  const parts = []
  const add = (g, color) => {
    const colors = new Float32Array(g.attributes.position.count * 3)
    const c = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(g)
  }
  const box = (x, y, z, w, h, d, color) => add(new T.BoxGeometry(w, h, d).translate(x, y, z), color)
  function pipe(a, b, r, c) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const axis = end.clone().sub(start)
    const g = new T.CylinderGeometry(r, r, axis.length(), 5, 1, true)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    const center = start.lerp(end, 0.5)
    add(g.translate(center.x, center.y, center.z), c)
  }
  for (const z of [-0.52, 0.52]) {
    add(new T.TorusGeometry(0.314, 0.024, 5, 24).rotateY(PI / 2).translate(0, 0.338, z), charcoal)
    add(new T.TorusGeometry(0.289, 0.012, 4, 24).rotateY(PI / 2).translate(0, 0.338, z), aluminum)
    for (let i = 0; i < 7; i++) {
      const a = (i * PI) / 7,
        y = Math.sin(a) * 0.29,
        dz = Math.cos(a) * 0.29
      pipe([0, 0.338 - y, z - dz], [0, 0.338 + y, z + dz], 0.0038, aluminum)
    }
    pipe([-0.046, 0.338, z], [0.046, 0.338, z], 0.033, aluminum)
  }
  for (const s of [-1, 1]) {
    const x = s * 0.034
    pipe([x, 0.338, -0.52], [x, 0.3, -0.067], 0.013, paint)
    pipe([x, 0.338, -0.52], [x, 0.735, -0.175], 0.013, paint)
    pipe([x, 0.338, 0.52], [x, 0.69, 0.402], 0.017, paint)
    pipe([x, 0.338, -0.52], [x, 0.702, -0.624], 0.009, steel)
    pipe([x, 0.701, -0.35], [x, 0.719, -0.182], 0.009, steel)
    pipe([s * 0.13, 1.022, 0.328], [s * 0.273, 1.022, 0.328], 0.021, charcoal)
    pipe([s * 0.056, 0.3, -0.067], [s * 0.056, 0.3 + s * 0.121, -0.068], 0.012, aluminum)
    box(s * 0.105, 0.3 + s * 0.121, -0.067, 0.1, 0.021, 0.064, charcoal)
    for (let j = 0; j < 4; j++) box(s * 0.142, 0.806 + j * 0.051, 0.555, 0.011, 0.014, 0.231, steel)
  }
  pipe([0, 0.296, -0.067], [0, 0.895, -0.211], 0.026, paint)
  pipe([0, 0.296, -0.067], [0, 0.725, 0.393], 0.036, paint)
  pipe([0, 0.492, -0.112], [0, 0.795, 0.382], 0.019, paint)
  pipe([0, 0.662, 0.408], [0, 1.022, 0.328], 0.023, aluminum)
  pipe([0, 0.795, 0.374], [0, 0.8, 0.56], 0.013, steel)
  pipe([0, 0.311, -0.067], [0.112, 0.003, -0.263], 0.012, steel)
  pipe([-0.245, 1.022, 0.328], [0.245, 1.022, 0.328], 0.016, aluminum)
  box(0, 0.895, -0.216, 0.161, 0.055, 0.21, charcoal)
  box(0, 0.898, -0.103, 0.073, 0.043, 0.082, charcoal)
  box(0, 0.801, 0.555, 0.29, 0.022, 0.232, steel)
  for (let s of [-1, 1]) {
    const z = 0.555 + s * 0.11
    for (let j = 0; j < 4; j++) box(0, 0.806 + j * 0.051, z, 0.29, 0.013, 0.014, steel)
    for (let j = -2; j <= 2; j++) box(j * 0.069, 0.882, z, 0.012, 0.17, 0.01, steel)
  }
  box(0, 0.702, -0.522, 0.146, 0.022, 0.35, paint)
  box(0, 0.686, -0.695, 0.076, 0.036, 0.021, 0xe74028)
  return mergeGeometries(parts)
}

function batches(scene) {
  const items = new Map(),
    dummy = new T.Object3D()
  function place(key, x, y, z, rot, sx = 1, sy = 1, sz = 1, color = 0xffffff) {
    dummy.position.set(x, y, z)
    dummy.rotation.y = rot
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    if (!items.has(key)) items.set(key, [])
    items.get(key).push([dummy.matrix.clone(), new T.Color(color)])
  }
  function flush(key, geometry, material, cast = false) {
    const entries = items.get(key)
    if (!entries) return
    const mesh = new T.InstancedMesh(geometry, material, entries.length)
    mesh.name = 'campus/' + key
    entries.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c)
    })
    mesh.castShadow = cast
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  return { place, flush }
}

function lettering(w, h, draw) {
  const map = canvasMap(w, h, (ctx) => {
    const text = (str, x, y, size, color = '#fff') => {
      ctx.font = 'bold ' + size + 'px "Microsoft YaHei", sans-serif'
      ctx.fillStyle = color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(str, x, y)
    }
    const fill = (x, y, width, height, color) => {
      ctx.fillStyle = color
      ctx.fillRect(x, y, width, height)
    }
    draw(ctx, text, fill)
  })
  return new T.MeshLambertMaterial({ map })
}

// Draw the displayed campus plan from the same local outlines used for navigation.
function informationPanel(data) {
  return lettering(1440, 640, (ctx, text, fill) => {
    fill(0, 0, 1440, 640, '#f5f2e8')
    fill(0, 0, 1440, 102, '#104768')
    text('浙江大学舟山校区  ·  校园导览', 347, 51, 38)
    text('ZHOUSHAN  CAMPUS   /   DIRECTORY', 1110, 53, 26)
    ctx.save()
    ctx.translate(329, 419)
    ctx.scale(0.6, 0.6)
    function polygon(points, fillColor, strokeColor, width) {
      ctx.beginPath()
      points.forEach(([x, z]) => ctx.lineTo(x, z))
      if (fillColor) {
        ctx.fillStyle = fillColor
        ctx.fill()
      }
      if (strokeColor) {
        ctx.lineWidth = width
        ctx.strokeStyle = strokeColor
        ctx.stroke()
      }
    }
    polygon(data.boundary, '#c8dabb')
    for (const road of data.roads) if (road.role !== 'city') polygon(road.points, null, '#fff', road.width)
    polygon(data.water[0].points, '#5ba2b7')
    for (const b of data.buildings) polygon(b.points, '#b56944')
    ctx.restore()
    for (const [i, [name, x, z]] of [
      ['南门', -3, 295],
      ['图书馆', 0, 0],
      ['教学楼', 227, 67],
      ['海工楼', -95, 234],
      ['体育馆', 197, -48],
      ['学生宿舍', 25, -345],
      ['启真塔', 128, 145],
      ['海科楼', 348, 119],
    ].entries()) {
      const px = 329 + x * 0.6,
        pz = 419 + z * 0.6
      ctx.fillStyle = '#154968'
      ctx.beginPath()
      ctx.arc(px, pz, 14, 0, PI * 2)
      ctx.fill()
      text(i + 1, px, pz, 18)
      text(i + 1 + '   ' + name, 754, 159 + i * 58, 26, '#24485e')
    }
    fill(903, 124, 511, 490, '#175370')
    for (let j = 0; j < 6; j++) {
      ctx.fillStyle = ['#267594', '#418ca9', '#6eb2c2', '#9bcdd0', '#bde5d8', '#e1eabf'][j]
      ctx.beginPath()
      for (let x = 0; x <= 511; x++) ctx.lineTo(903 + x, 388 + 32 * j + Math.sin(x / 71 + j) * 28)
      ctx.lineTo(1414, 614)
      ctx.lineTo(903, 614)
      ctx.fill()
    }
    text('求是创新', 1158, 226, 64)
    text('浙 江 大 学    ·    舟 山 校 区', 1158, 310, 24)
  })
}

export function addCampusDetails(scene, kit, data, ground) {
  const { place, flush } = batches(scene)
  const rand = random(6204)
  const { box, obstacle, grouped } = kit
  const panel = informationPanel(data)
  const parking = lettering(1024, 96, (_, text, fill) => {
    fill(0, 0, 1024, 96, '#21566b')
    text('P     自行车停放处      /      BICYCLE  PARKING', 512, 50, 42)
  })
  const bins = lettering(512, 208, (_, text, fill) => {
    for (let i = 0; i < 2; i++) {
      fill(i * 256, 0, 256, 208, i ? '#535f64' : '#1477a0')
      text(i ? '其他垃圾' : '可回收物', 128 + i * 256, 80, 39)
      text(i ? 'RESIDUAL' : 'RECYCLABLE', 128 + i * 256, 143, 21)
    }
  })
  function front(x, z, rot) {
    function block(u, y, v, w, h, d, color) {
      const [X, Z] = local(x, z, rot, u, v)
      box(X, y, Z, w, h, d, color, rot)
    }
    function label(y, v, w, h, mat) {
      const [X, Z] = local(x, z, rot, 0, v)
      grouped(new T.PlaneGeometry(w, h).rotateY(rot).translate(X, y, Z), mat, false)
    }
    return { block, label }
  }
  const paints = [0x17a4b7, 0xe8ad23, 0xe2e5df]
  for (const [x, z, a] of cycleShelters) {
    const { block, label } = front(x, z, a)
    block(0, 0.026, 0, 8.45, 0.092, 3.32, 0xb6b5aa)
    for (const u of [-3.75, 0, 3.75]) {
      block(u, 1.23, -1, 0.105, 2.42, 0.105, steel)
      block(u, 2.392, 0, 0.1, 0.135, 2.85, steel)
      block(u, 2.51, 0.967, 0.11, 0.161, 0.136, steel)
      block(u, 0.22, -1, 0.185, 0.31, 0.185, aluminum)
      obstacle(...local(x, z, a, u, -1), 0.19, 0.19, a, 2.69)
    }
    block(0, 2.334, -1, 7.78, 0.145, 0.14, steel)
    for (let i = 0; i < 7; i++) {
      block(0, 2.472 + i * 0.026, -1.2 + i * 0.4, 8.11, 0.08, 0.42, 0x62848b)
      block(0, 2.521 + i * 0.026, -1.036 + i * 0.4, 8.12, 0.033, 0.036, aluminum)
    }
    block(0, 2.49, 1.413, 8.17, 0.235, 0.094, steel)
    block(0, 2.49, 1.476, 2.83, 0.282, 0.058, steel)
    label(2.49, 1.511, 2.78, 0.258, parking)
    for (let i = 0; i < 10; i++) {
      const u = (i - 4.5) * 0.73
      block(u - 0.362, 0.074, 0, 0.036, 0.004, 2.15, 0xf0d58b)
      if (i < 8) block(u, 0.137, -0.675, 0.074, 0.145, 0.51, steel)
      if (rand() < 0.22) continue
      const [px, pz] = local(x, z, a, u + 0.046 + rand() * 0.11, rand() * 0.27 - 0.14)
      const kind = 'bike' + Math.floor(rand() * 3),
        yaw = a + (rand() - 0.5) * 0.21
      if (i < 8) place(kind, px, 0.073, pz, yaw)
    }
    block(3.65, 0.074, 0, 0.036, 0.004, 2.15, 0xf0d58b)
  }
  // Keep batching by paint. The bike controller moves just the slot that was struck.
  kit.parkedBikeMeshes = paints
    .map((color, i) => flush('bike' + i, cityBike(color), vertexPaint(), true))
    .filter(Boolean)
  for (const [x, z, a] of [
    [21.6, 47, 0],
    [-11.8, 266.4, PI / 2],
    [70, -68, 0],
    [267, 198, -PI / 2],
    [192, 32, 0],
  ]) {
    const { block, label } = front(x, z, a)
    for (const u of [-1.62, 1.62]) {
      block(u, 1.125, 0, 0.108, 2.25, 0.115, steel)
      block(u, 0.14, 0, 0.226, 0.262, 0.23, aluminum)
    }
    block(0, 1.425, 0, 3.36, 1.58, 0.144, steel)
    block(0, 2.285, 0, 3.65, 0.122, 0.82, 0x294857)
    block(0, 2.223, 0.372, 3.65, 0.052, 0.052, aluminum)
    label(1.425, 0.083, 3.25, 1.443, panel)
    obstacle(x, z, 3.36, 0.22, a, 2.35)
  }
  for (const [x, z, a] of [
    [-11.7, 73, PI / 2],
    [3.7, 146, -PI / 2],
    [-11.7, 239, PI / 2],
    [32, 48, 0],
    [55, 16, PI],
    [269, 154, -PI / 2],
    [269, 199, -PI / 2],
    [232, 128, 0],
    [85, -68, 0],
  ]) {
    const { block, label } = front(x, z, a)
    block(0, 0.075, 0, 1.02, 0.174, 0.56, steel)
    for (const s of [-1, 1]) {
      block(s * 0.237, 0.421, 0, 0.448, 0.551, 0.494, s < 0 ? 0x21789e : 0x545f62)
      block(s * 0.462, 0.835, 0, 0.06, 0.365, 0.534, steel)
    }
    block(0, 0.833, 0, 0.043, 0.34, 0.541, steel)
    block(0, 0.812, -0.22, 0.88, 0.305, 0.062, charcoal)
    block(0, 1.04, 0, 1.073, 0.102, 0.633, aluminum)
    label(0.454, 0.251, 0.91, 0.374, bins)
    obstacle(x, z, 1.05, 0.554, a, 1.09)
  }
  waterside(place, flush, data.water[0].points, rand, ground)
  entryGardens(kit, place, flush, rand)
}

function reedClump(rand) {
  const p = [],
    rgb = []
  function triangle(a, b, c, base, tip) {
    p.push(...a, ...b, ...c)
    rgb.push(...base, ...base, ...tip)
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      u = Math.cos(a),
      v = Math.sin(a)
    const r = rand() * 0.15,
      h = 0.43 + rand() * 0.55 - r,
      w = 0.013 + rand() * 0.021
    const point = (d, y, s = 0) => [u * (r + d) - s * v, y, v * (r + d) + u * s]
    const green = [0.065, 0.149, 0.026],
      straw = [0.47, 0.56, 0.127]
    const l = point(0, 0, -w),
      b = point(0, 0, w),
      m = point(0.053, h * 0.59, -w),
      n = point(0.053, h * 0.59, w)
    triangle(l, b, m, green, straw)
    triangle(b, n, m, green, straw)
    triangle(m, n, point(0.196 + r, h), straw, [0.58, 0.643, 0.185])
    if (i < 3) {
      const brown = [0.395, 0.247, 0.081],
        cream = [0.826, 0.71, 0.393]
      const tip = point(0.116, 1.19)
      triangle(point(0, 0, -0.011), point(0, 0, 0.011), tip, green, straw)
      triangle(point(0.098, 1, -0.026), point(0.098, 1, 0.026), tip, brown, cream)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.computeVertexNormals()
  return g
}

function waterside(place, flush, lake, rand, ground) {
  let distance = 0
  for (let i = 0; i < lake.length; i++) {
    const [x, z] = lake[i],
      [endX, endZ] = lake[(i + 1) % lake.length]
    const length = Math.hypot(endX - x, endZ - z)
    const dx = (endX - x) / length,
      dz = (endZ - z) / length
    for (let j = 0.3; j < length; j += 0.33) {
      const s = distance + j
      const px = x + dx * j,
        pz = z + dz * j
      // Keep the steps and the lake viewpoint unobstructed.
      if (
        sites.some(s => Math.hypot(px-s.x,pz-s.z) < 3.35) ||
        (pz < 135 && px > 208 && px < 242) ||
        Math.hypot(px - 241, pz - 231) < 9 ||
        (px > 229.3 && px < 239.4 && pz > 227 && pz < 230)
      )
        continue
      if (ground(px, pz) > 0.05) continue
      const patch = Math.sin(0.52 * s) + Math.sin(0.29 * s) + 0.42 * Math.sin(0.91 * s)
      if (patch > -0.8) {
        const w = 0.14 + rand() * 0.32
        place(
          'shore-stone',
          px + w * dz,
          0.061,
          pz - w * dx,
          rand() * PI,
          w,
          0.07 + rand() * 0.146,
          w * 0.78,
          rand() < 0.5 ? 0x867c66 : 0xa3987b,
        )
      }
      if (patch > 0.08) {
        const w = 0.28 + rand() * 0.59,
          scale = 0.62 + rand() * 0.62
        place(
          'reeds',
          px + w * dz,
          0.019,
          pz - w * dx,
          rand() * PI,
          scale,
          scale * (0.53 + 0.28 * patch),
          scale,
        )
      }
      if (patch > 1 || rand() < 0.155) {
        const w = 0.235 + rand() * 0.355
        place('reeds', px - w * dz, -0.015, pz + w * dx, rand() * PI, 0.91, 0.23 + rand() * 0.34, 0.91)
      }
    }
    distance += length
  }
  const reeds = vertexPaint()
  reeds.side = T.DoubleSide
  flush('reeds', reedClump(rand), reeds)
  flush('shore-stone', new T.IcosahedronGeometry(1), new T.MeshLambertMaterial({ flatShading: true }))
}

function entryGardens(kit, place, flush, rand) {
  const bouquet = canvasMap(256, 192, (ctx) => {
    for (let i = 0; i < 155; i++) {
      const x = 14 + rand() * 228,
        y = 36 + rand() * 129
      ctx.strokeStyle = '#33531f'
      ctx.lineWidth = 2.8
      ctx.beginPath()
      ctx.moveTo(119 + rand() * 24, 198)
      ctx.lineTo(x, y)
      ctx.stroke()
      ctx.fillStyle = rand() > 0.5 ? '#5d8034' : '#7f9c37'
      ctx.beginPath()
      ctx.ellipse(x, y, 7, 17, rand() * PI, 0, PI * 2)
      ctx.fill()
      if (i % 3 === 0) {
        ctx.fillStyle = rand() < 0.29 ? '#fff2cf' : rand() < 0.66 ? '#fdc225' : '#df4224'
        const h = y * 0.59 - 4
        for (let j = 0; j < 6; j++) {
          const a = (j * PI) / 3
          ctx.beginPath()
          ctx.arc(x + 6 * Math.cos(a), h + 6 * Math.sin(a), 4.5, 0, PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#e29818'
        ctx.beginPath()
        ctx.arc(x, h, 3.1, 0, PI * 2)
        ctx.fill()
      }
    }
  })
  for (const [x, z, w] of [
    [-29.42, 292.48, 3.38],
    [23.42, 292.48, 3.38],
    [-18, 40, 3.26],
    [9.7, 40, 3.26],
  ]) {
    kit.box(x, 0.23, z, w, 0.48, 0.915, kit.stone)
    kit.box(x, 0.456, z, w + 0.09, 0.102, 1, 0xe5deca)
    kit.box(x, 0.514, z, w - 0.146, 0.037, 0.797, 0x483f30)
    kit.obstacle(x, z, w + 0.09, 1, 0, 0.54)
    for (let u = -w / 2 + 0.25; u < w / 2 - 0.15; u += 0.235) {
      for (let j = 0; j < 3; j++) {
        const h = 0.29 + rand() * 0.22
        place('planter', x + u, 0.508, z + (j - 1) * 0.244, rand() * PI, 0.49, h, 0.5)
      }
    }
  }
  flush(
    'planter',
    new T.PlaneGeometry().translate(0, 0.5, 0),
    new T.MeshLambertMaterial({
      map: bouquet,
      alphaTest: 0.38,
      side: T.DoubleSide,
    }),
  )
}
