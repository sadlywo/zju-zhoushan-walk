import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasMap } from './kit.js'

const cream = 0xfff1d4,
  oak = 0xd7a36f,
  teak = 0x94634c,
  metal = 0x293b45,
  brass = 0xe4b774,
  jade = 0x266567,
  sea = 0x50969a
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 })
const shapes = new Map()

function parts() {
  const blocks = []
  function add(g, c) {
    const rgb = new T.Color(c)
    const cols = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < cols.length; i += 3) rgb.toArray(cols, i)
    g.setAttribute('color', new T.BufferAttribute(cols, 3))
    blocks.push(g.index ? g.toNonIndexed() : g)
    return g
  }
  const box = (x, y, z, w, h, d, c, r = 0) =>
    add((r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)).translate(x, y, z), c)
  const pot = (x, y, z, r, h, c, b = r) => add(new T.CylinderGeometry(r, b, h, 24).translate(x, y, z), c)
  const oval = (x, y, z, w, h, d, c) => add(new T.SphereGeometry(1, 16, 12).scale(w, h, d).translate(x, y, z), c)
  return { add, box, pot, oval, mesh: () => mergeGeometries(blocks) }
}

function object(id) {
  const { add, box, pot, oval, mesh } = parts()
  if (id === 'sea' || id === 'gingham') {
    const ocean = id === 'sea',
      ink = ocean ? jade : 0xb45240,
      accent = ocean ? 0x77b8b9 : 0xffc583
    box(0.277, 0.322, 0, 1.428, 0.046, 0.962, ink, 0.023)
    box(0.262, 0.211, 0.484, 1.351, 0.239, 0.039, ink, 0.019)
    box(-0.316, 0.366, 0, 0.24, 0.068, 0.941, cream, 0.03)
    box(-0.73, 0.349, 0, 0.417, 0.092, 0.764, accent, 0.043)
    for (let j = 0; j < 7; j++) {
      const x = -0.15 + j * 0.176
      box(x, 0.346, 0, 0.045, 0.004, 0.91, accent)
      box(x, 0.22, 0.507, 0.045, 0.22, 0.003, accent)
      if (ocean) {
        box(x + 0.046, 0.346, 0, 0.007, 0.004, 0.91, cream)
        box(x + 0.046, 0.22, 0.507, 0.007, 0.22, 0.003, cream)
      }
    }
    if (!ocean) for (let j = 0; j < 6; j++) box(0.372, 0.35, -0.397 + 0.155 * j, 1.16, 0.006, 0.045, cream)
    for (const s of [-1, 1]) box(-0.735, 0.395, s * 0.218, 0.315, 0.006, 0.023, cream)
  } else if (id === 'oak') {
    box(0, 0.279, 0, 0.415, 0.391, 0.35, teak, 0.017)
    box(0, 0.481, 0, 0.425, 0.042, 0.364, oak, 0.015)
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) pot(s * 0.154, 0.062, 0.129 * t, 0.027, 0.124, teak, 0.019)
      box(0, 0.277 + s * 0.09, 0.176, 0.363, 0.162, 0.017, oak, 0.007)
      for (let j = -9; j <= 9; j++) box(j * 0.017, 0.277 + s * 0.09, 0.19, 0.007, 0.135, 0.009, 0xbf8352)
      box(0, 0.289 + s * 0.09, 0.197, 0.089, 0.021, 0.023, brass, 0.007)
    }
    for (let j = 0; j < 2; j++) {
      box(-0.038, 0.518 + j * 0.034, 0.008, 0.221, 0.026, 0.222, cream)
      box(-0.038, 0.534 + j * 0.034, 0.008, 0.227, 0.006, 0.225, j ? jade : 0xb65135)
    }
  } else if (id === 'seat') {
    for (const s of [-1, 1]) for (const t of [-1, 1]) pot(s * 0.134, 0.17, 0.116 * t, 0.026, 0.351, teak, 0.018)
    box(0, 0.333, 0, 0.352, 0.061, 0.335, oak, 0.017)
    box(0, 0.387, 0, 0.396, 0.101, 0.371, sea, 0.044)
    for (let i = -7; i <= 7; i++) box(0.019 * i, 0.437, 0, 0.005, 0.003, 0.314, jade)
  } else if (id === 'rug') {
    box(0, 0.005, 0, 0.66, 0.01, 0.43, 0x183f58, 0.005)
    for (let i = -3; i <= 3; i++)
      for (let j = -12; j <= 12; j++) {
        box(
          j * 0.024,
          0.011,
          i * 0.048 + 0.018 * Math.cos(j * 0.53 + i * 0.16),
          0.025,
          0.003,
          0.014,
          i % 2 ? sea : cream,
        )
      }
    for (const s of [-1, 1])
      for (let i = -11; i <= 11; i++) box(s * 0.342, 0.005, i * 0.017, 0.036, 0.006, 0.008, cream)
  } else if (id === 'cactus') {
    pot(0, 0.031, 0, 0.051, 0.064, 0xcb7449, 0.036)
    pot(0, 0.056, 0, 0.056, 0.012, cream)
    pot(0, 0.064, 0, 0.046, 0.003, teak)
    oval(0, 0.102, 0, 0.032, 0.062, 0.031, 0x45765b)
    for (const s of [-1, 1]) oval(s * 0.034, 0.105, s * 0.005, 0.017, 0.033, 0.016, 0x79aa68)
    for (let i = 0; i < 6; i++) oval(0.012 * Math.cos(i), 0.163, 0.012 * Math.sin(i), 0.007, 0.008, 0.007, 0xf1a053)
  } else if (id === 'yacht') {
    box(0, 0.009, 0, 0.209, 0.018, 0.079, teak, 0.004)
    for (const s of [-1, 1]) pot(s * 0.048, 0.026, 0, 0.006, 0.02, brass)
    oval(0, 0.048, 0, 0.102, 0.022, 0.032, jade)
    box(0, 0.06, 0, 0.167, 0.009, 0.048, cream)
    pot(0, 0.118, 0, 0.003, 0.122, teak)
    for (const s of [-1, 1]) {
      const shape = new T.Shape()
      shape.moveTo(0.006 * s, 0.073)
      shape.lineTo(0.089 * s, 0.073)
      shape.quadraticCurveTo(0.046 * s, 0.149, 0.006 * s, s < 0 ? 0.16 : 0.179)
      add(new T.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: false }), s < 0 ? 0xe0a54b : cream)
    }
  } else if (id === 'pc') {
    box(0, 0, 0, 0.739, 0.413, 0.046, metal, 0.014)
    for (const s of [-1, 1]) box(s * 0.352, 0, 0.024, 0.008, 0.378, 0.005, 0x4fd7cf)
    box(0, -0.191, 0.026, 0.372, 0.006, 0.006, 0xeaa856)
    box(0, 0.201, 0.026, 0.026, 0.022, 0.008, 0x171819)
    box(0, 0.202, 0.03, 0.013, 0.01, 0.006, sea)
  } else if (id === 'shelf') {
    box(0, -0.015, 0, 1.27, 0.03, 0.272, oak, 0.007)
    for (const s of [-1, 1]) box(s * 0.531, -0.064, 0, 0.034, 0.088, 0.263, teak)
  } else if (id === 'cover') {
    box(0.219, 0.519, 0, 1.488, 0.409, 0.848, jade, 0.159)
    box(-0.382, 0.641, 0, 0.175, 0.165, 0.758, cream, 0.079)
    for (const s of [-1, 1]) box(0.496, 0.724, s * 0.117, 0.617, 0.011, 0.021, sea)
  } else if (id === 'bath') {
    // Opaque, private shower stall under the dormitory washroom lights.
    const tile = 0xc2d9d2
    box(0, 1.72, -0.688, 3.74, 3.44, 0.088, 0x638c91)
    box(0, 0.039, 0.17, 3.94, 0.072, 3.98, 0x688a90)
    for (let j = 0; j < 11; j++)
      for (let i = -6; i <= 6; i++) box(i * 0.284, 0.187 + j * 0.297, -0.636, 0.28, 0.292, 0.021, j === 7 ? sea : tile)
    for (const s of [-1, 1]) {
      box(s * 1.644, 1.691, 0.51, 0.104, 3.491, 3.02, 0xb2ceca)
      box(s * 0.77, 1.094, 0.57, 0.036, 2.198, 0.043, metal)
      box(s * 0.383, 0.989, 0.584, 0.754, 1.954, 0.038, 0x76aaa6)
      for (let i = 0; i < 12; i++) box(s * (0.028 + 0.062 * i), 1, 0.61, 0.026, 1.908, 0.02, 0x92c1ba)
      box(s * 0.043, 1.016, 0.656, 0.023, 0.293, 0.047, metal)
      box(s * 0.384, 0.197, 0.628, 0.726, 0.048, 0.018, jade)
      box(s * 0.384, 1.718, 0.628, 0.726, 0.044, 0.018, jade)
    }
    box(0, 1.964, 0.593, 1.602, 0.041, 0.099, metal)
    box(0, 2.634, -0.3, 2.54, 0.049, 0.228, cream)
    pot(0, 1.701, -0.591, 0.022, 1.376, metal)
    box(0, 2.372, -0.299, 0.048, 0.053, 0.596, metal)
    pot(0, 2.312, -0.011, 0.081, 0.116, zinc, 0.208)
    pot(0, 2.25, -0.011, 0.217, 0.024, metal)
    box(-1.226, 1.642, -0.392, 0.746, 0.046, 0.315, teak)
    for (let j = 0; j < 3; j++) {
      const x = -1.476 + j * 0.219,
        base = 1.789 + j * 0.024
      pot(x, base, -0.415, 0.078, (base - 1.661) * 2, [cream, jade, 0xe0a760][j])
      pot(x, 2 * base - 1.633, -0.415, 0.043, 0.066, metal)
      box(x, base, -0.331, 0.073, 0.086, 0.013, cream)
    }
    box(1.187, 1.889, -0.31, 0.875, 0.044, 0.041, metal)
    for (const s of [-1, 1]) {
      box(1.186 + 0.201 * s, 1.546, -0.249, 0.34, 0.719, 0.073, s > 0 ? cream : jade, 0.029)
      box(1.186 + 0.201 * s, 1.243, -0.206, 0.337, 0.038, 0.009, brass)
    }
  }
  return mesh()
}
const zinc = 0xb2bdc1
export function furnishing(id) {
  if (!shapes.has(id)) shapes.set(id, object(id))
  const m = new T.Mesh(shapes.get(id), paint)
  m.name = '寝室/' + id
  m.receiveShadow = true
  return m
}

export function dormMonitor() {
  let g
  const texture = canvasMap(640, 340, (c) => {
    g = c
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(0.6, 0.321), new T.MeshBasicMaterial({ map: texture, toneMapped: false }))
  let last = ''
  function render(game, t) {
    const { round = 0, t: progress = 0 } = game?.state || {}
    const key = game?.state.done ? 'done' : game ? String(t) : 'idle'
    if (key === last) return
    last = key
    g.fillStyle = '#123649'
    g.fillRect(0, 0, 640, 340)
    g.fillStyle = '#b2ece3'
    g.font = 'bold 31px Arial'
    g.fillText('ISLAND   /   ' + (game?.state.done ? 'FINISH' : '0' + (round + 1)), 36, 62)
    if (!game) {
      for (let j = 0; j < 4; j++) {
        g.fillStyle = ['#dd9d5c', '#288a94', '#237986', '#20556b'][j]
        g.beginPath()
        if (!j) g.arc(471, 162, 75, 0, Math.PI * 2)
        else {
          for (let i = 0; i <= 64; i++) g.lineTo(i * 10, 120 + j * 44 + 32 * Math.sin(0.108 * i + j * 0.84))
          g.lineTo(640, 340)
          g.lineTo(0, 340)
        }
        g.fill()
      }
    } else if (game.state.done) {
      g.fillStyle = '#f9f3dd'
      g.font = 'bold 56px Microsoft YaHei'
      g.fillText('潮汐捕手　' + game.state.hits + ' / 8', 84, 210)
    } else {
      g.fillStyle = '#294c5d'
      g.fillRect(40, 162, 560, 45)
      g.fillStyle = '#39cf94'
      g.fillRect(40 + 560 * (game.centre() - 0.127), 162, 142, 45)
      g.fillStyle = '#ffe79c'
      g.beginPath()
      g.arc(40 + progress * 560, 184, 23, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#f9f3dd'
      g.font = 'bold 28px Microsoft YaHei'
      g.fillText('潮汐捕手       ' + game.state.hits + ' / 8', 40, 292)
    }
    texture.needsUpdate = true
  }
  return { mesh, render }
}

export function shower() {
  const root = new T.Group()
  root.add(furnishing('bath'))
  const drops = []
  for (let i = 0; i < 96; i++) {
    const a = i * 2.4,
      r = 0.196 * Math.sqrt(i / 96)
    drops.push([r * Math.cos(a), r * Math.sin(a), (i * 0.618) % 1])
  }
  const geometry = new T.BufferGeometry()
  const positions = new T.Float32BufferAttribute(new Float32Array(drops.length * 6), 3)
  geometry.setAttribute('position', positions)
  const spray = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.91 }),
  )
  spray.frustumCulled = false
  root.add(spray)
  const steam = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xdefcf3, transparent: true, opacity: 0.13, depthWrite: false }),
    42,
  )
  steam.frustumCulled = false
  root.add(steam)
  const matrix = new T.Matrix4()
  function run(t) {
    drops.forEach(([x, z, phase], i) => {
      const u = (phase + t * 1.65) % 1
      positions.setXYZ(2 * i, x * (1 + u), 2.24 - u * 0.82, z * (1 + u))
      positions.setXYZ(2 * i + 1, x * (1 + u + 0.09), 2.17 - u * 0.82, z * (1 + u + 0.09))
    })
    positions.needsUpdate = true
    for (let i = 0; i < 42; i++) {
      const r = (i * 0.613 + t * 0.51) % 1,
        s = 0.061 + r * 0.055
      matrix
        .makeScale(s, s * 1.15, s)
        .setPosition(0.417 * Math.sin(i * 4 + r * 1.4), 1.861 + r * 0.64, 0.24 * Math.cos(i))
      steam.setMatrixAt(i, matrix)
    }
    steam.instanceMatrix.needsUpdate = true
  }
  return { root, run }
}
