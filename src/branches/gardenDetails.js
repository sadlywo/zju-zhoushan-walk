import * as T from 'three'
import { canvasMap, local, random } from '../kit.js'

// Static instances only. Neither leaf litter nor plants in the water add
// collision hulls, shadow passes or work to the landscape update loop.
function scatter(scene, name, geometry, options, samples) {
  if (!samples.length) return
  const mesh = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(options), samples.length)
  mesh.name = name
  mesh.receiveShadow = true
  const matrix = new T.Matrix4(), scale = new T.Vector3(), tint = new T.Color()
  samples.forEach(({ x, y, z, angle, size, color }, i) => {
    matrix.makeRotationY(angle).scale(scale.setScalar(size)).setPosition(x, y, z)
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, tint.setHex(color))
  })
  scene.add(mesh)
}

// A split fan with radiating veins and a long petiole, folded once along
// the midline. One small cutout texture serves the entire south garden.
function ginkgoMap() {
  return canvasMap(192, 192, (g) => {
    g.beginPath()
    g.moveTo(96, 124)
    g.bezierCurveTo(70, 96, 36, 111, 5, 61)
    g.quadraticCurveTo(10, 45, 22, 39)
    g.lineTo(26, 43)
    g.quadraticCurveTo(54, 10, 85, 12)
    g.quadraticCurveTo(89, 17, 93, 49)
    g.lineTo(101, 12)
    g.quadraticCurveTo(119, 6, 141, 20)
    g.lineTo(139, 28)
    g.quadraticCurveTo(145, 16, 166, 34)
    g.quadraticCurveTo(181, 44, 188, 64)
    g.bezierCurveTo(159, 98, 121, 92, 96, 124)
    const gold = g.createLinearGradient(0, 10, 0, 124)
    gold.addColorStop(0, '#fffacf')
    gold.addColorStop(0.58, '#ffd675')
    gold.addColorStop(1, '#df9637')
    g.fillStyle = gold
    g.fill()
    g.beginPath()
    g.moveTo(96, 121)
    g.quadraticCurveTo(96, 157, 109, 186)
    g.strokeStyle = '#e4a648'
    g.lineWidth = 4
    g.stroke()
    g.globalCompositeOperation = 'source-atop'
    for (let i = -14; i <= 14; i++) {
      g.beginPath()
      g.moveTo(96, 124)
      g.quadraticCurveTo(96 + i * 2.1, 94, 96 + Math.sin(i * 0.08) * 124, 124 - Math.cos(i * 0.08) * 124)
      g.lineWidth = 1.5
      g.strokeStyle = i % 2 ? '#fffce681' : '#ba641c64'
      g.stroke()
    }
  })
}

export function fallenGinkgo(scene, avenue, heightAt) {
  const rand = random(3038)
  const samples = []
  const colors = [0xffe164, 0xf8aa53, 0xffed87, 0xfffaaf, 0xe88740]
  for (const tree of avenue) {
    const { x, z, rot, side } = tree
    for (let i = 0; i < 11; i++) {
      // Accumulate in small drifts at the verge and around exposed roots.
      const u = i < 7 ? -side * (1.63 + rand() * 0.5) : rand() * 2 - 1
      const v = (rand() - 0.5) * (i < 7 ? 11 : 3.7)
      for (let j = 0; j < 21; j++) {
        const [X, Z] = local(x, z, rot, u + (rand() + rand() - 1) * 1.05, v + (rand() - 0.5) * 2.7)
        const h = heightAt(X, Z)
        if (h > 0.026 || Math.hypot(X - x, Z - z) < 0.38) continue
        samples.push({
          x: X, z: Z, y: h + 0.003 + rand() * 0.006,
          angle: rand() * 2 * Math.PI, size: 0.112 + rand() * 0.108,
          color: colors[Math.floor(rand() * colors.length)],
        })
      }
    }
  }
  const blade = new T.PlaneGeometry(1, 1, 2, 1).rotateX(-Math.PI / 2)
  blade.attributes.position.setY(1, 0.093)
  blade.attributes.position.setY(4, 0.026)
  blade.computeVertexNormals()
  scatter(scene, '西溪南园 · 银杏落叶', blade, { map: ginkgoMap(), alphaTest: 0.36 }, samples)
}

// Tapered sword leaves, upright standards and three recurved falls. Colours
// follow the blade from the dark waterline to its pale sunlit tip.
function iris() {
  const positions = [], colors = [], indices = []
  const tint = new T.Color()
  function ribbon(angle, rows) {
    const c = Math.cos(angle), s = Math.sin(angle)
    rows.forEach(([r, y, width, color], i) => {
      const n = positions.length / 3
      tint.setHex(color)
      for (const side of [-width, width]) {
        positions.push(r * c - side * s, y, r * s + side * c)
        colors.push(tint.r, tint.g, tint.b)
      }
      if (i) indices.push(n - 2, n, n - 1, n - 1, n, n + 1)
    })
  }
  for (let i = 0; i < 10; i++) {
    const reach = 0.11 + i * 0.036, h = 0.82 - i * 0.028 + 0.075 * Math.sin(i * 8)
    ribbon(i * 2.4, [
      [0.04, -0.06, 0.019, 0x184531],
      [reach * 0.33, h * 0.64, 0.032, i % 2 ? 0x478447 : 0x72983f],
      [reach * 0.67, h, 0.019, 0x8cbf56],
      [reach, h + 0.142 - i * 0.017, 0.001, 0xcddd65],
    ])
  }
  for (const a of [0, Math.PI / 2]) ribbon(a, [[0, -0.04, 0.011, 0x2f5b2f], [0, 0.88, 0.008, 0xbccc52]])
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3
    ribbon(a, [
      [0, 0.877, 0.012, 0xffaa22], [0.054, 0.904, 0.025, 0xffef93],
      [0.092, 0.882, 0.048, 0xd8c4ff], [0.123, 0.828, 0.044, 0x7752e1],
      [0.112, 0.81, 0.019, 0x6041c6],
    ])
    ribbon(a + Math.PI / 3, [
      [0, 0.871, 0.013, 0x7141a9], [0.057, 0.935, 0.039, 0xb279ed],
      [0.031, 0.997, 0.029, 0xe1bcff], [0.011, 1.012, 0.009, 0xf6e6ff],
    ])
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function watersideIrises(scene, campus) {
  const rand = random(7651), shape = iris()
  const options = { vertexColors: true, side: T.DoubleSide }
  // Separate the two distant shorelines for frustum culling. The short
  // bridge has open views between the beds and the adjacent lotus patches.
  for (const { center, w, d, angle } of campus.decks) {
    const bridge = d < 20
    const beds = bridge ? [[1.8, 1], [3.6, -1], [6.1, 1], [8.2, -1]]
      : [[9, 1], [14, -1], [21, 1], [32, -1], [49, 1], [56, 1], [83, -1], [97, 1]]
    const samples = []
    for (const [along, bank] of beds) {
      for (let i = 0; i < 12; i++) {
        const u = bank * (w / 2 + 0.57 + rand() * 0.79)
        const v = along + (rand() - 0.5) * (bridge ? 2.7 : 4.2) - d / 2
        const [x, z] = local(...center, angle, u, v)
        if (!campus.wet(x, z)) continue
        samples.push({
          x, y: 0, z, angle: rand() * Math.PI * 2, size: 0.67 + rand() * 0.58,
          color: i % 3 ? 0xffffff : 0xc9eeff,
        })
      }
    }
    scatter(scene, (bridge ? '和平岛' : '紫藤长廊') + ' · 水生鸢尾', shape, options, samples)
  }
}

// Two low rose borders, set behind the pavement on either side of the
// library axis. Use separate instances for the foliage and cupped petals
// so amber and red blooms can share the same evergreen leaves.
export function libraryRoses(scene) {
  const rand = random(1019)
  const stems = [], roses = []
  const point = (a, radius, y) => [radius * Math.cos(a), y, radius * Math.sin(a)]
  stems.push(-0.014, 0, 0, 0.014, 0, 0, 0, 0.58, 0, 0, 0, -0.014, 0, 0, 0.014, 0, 0.58, 0)
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, y = 0.06 + i * 0.025
    const root = [0, y, 0], tip = point(a, 0.23 - i * 0.007, y + 0.09)
    const fold = point(a, 0.08, y + 0.084)
    for (const side of [-1, 1]) {
      const edge = point(a + side * 0.63, 0.095, y + 0.047)
      stems.push(...root, ...edge, ...fold, ...fold, ...edge, ...tip)
    }
  }
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4, r = 0.096 - i * 0.005, h = 0.042 + i * 0.0034
    const left = point(a - 0.69, r, h), right = point(a + 0.69, r, h)
    const rim = point(a, r * 1.14, h + 0.018)
    roses.push(0, 0, 0, ...left, ...rim, 0, 0, 0, ...rim, ...right)
  }
  const plants = [], blooms = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < 35; i++) {
      for (let j = 0; j < 5; j++) {
        const [x, z] = local(27, 103, 0.0655, side * (3.65 + i * 0.25 + rand() * 0.1), 12 + j * 0.25 + rand() * 0.1)
        const size = 0.77 + rand() * 0.47
        const pose = { x, z, size, angle: rand() * 6.28 }
        plants.push({ ...pose, y: 0, color: rand() < 0.5 ? 0x48752b : 0x374f22 })
        if (rand() < 0.75) {
          const color = i % 12 < 3 ? 0xffab28 : rand() < 0.5 ? 0xf83931 : 0xce2135
          blooms.push({ ...pose, y: 0.57 * size, color })
        }
      }
    }
  }
  for (const [name, vertices, samples] of [['枝叶', stems, plants], ['花瓣', roses, blooms]]) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geometry.computeVertexNormals()
    scatter(scene, '西溪月季 · ' + name, geometry, { side: T.DoubleSide }, samples)
  }
}
