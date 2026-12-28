import * as T from 'three'
import { canvasMap, random } from './kit.js'
import { STONE } from './locations.js'

// Read top to bottom, starting at the right. The short fifth column and
// the two smaller columns of attribution follow the unveiling photograph.
const columns = ['大學教育的', '目標是培養', '公忠堅毅能', '擔當大任主', '持風會轉', '移國運的領', '導人才']

function granite() {
  return canvasMap(1536, 640, (ctx, w, h) => {
    const rand = random(19381101)
    const img = ctx.createImageData(w, h)
    const pixels = img.data
    // Fine mica, quartz flecks and broader weathering on a warm granite face.
    const grain = Array.from({ length: 256 * 128 }, () => rand() - 0.5)
    for (let y = 0; y < h; y++) {
      const band = Math.sin(y * 0.023) * 12
      for (let x = 0; x < w; x++) {
        const dx = x + band + Math.sin((x + y) * 0.09) * 2
        const dy = y + 0.14 * x + 9 * Math.cos(x * 0.018)
        const fine = grain[((dx >> 1) & 255) + 256 * ((dy >> 1) & 127)]
        const mid = grain[((dx >> 3) & 255) + 256 * ((dy >> 3) & 127)]
        const shade = 188 + 45 * rand() + 43 * fine + 18 * mid - (fine < -0.45 ? 64 : 0) -
          26 * Math.max(0, (y / h - 0.58) * 2.4) + 6 * Math.sin((dy - band) * 0.078)
        const i = 4 * (y * w + x)
        pixels[i] = shade + 6
        pixels[i + 1] = shade + 1
        pixels[i + 2] = shade - 10
        pixels[i + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    function carve(line, x, y, size, advance) {
      ctx.font = 'bold ' + size + 'px KaiTi, STKaiti, FangSong, SimSun, serif'
      for (const glyph of line) {
        ctx.save()
        ctx.translate(x + (rand() - 0.5) * 4, y)
        ctx.rotate((rand() - 0.5) * 0.1)
        ctx.fillStyle = '#fff7db'
        ctx.fillText(glyph, 1.5, 2.2)
        ctx.fillStyle = '#191917'
        ctx.fillText(glyph, 0, 0)
        ctx.restore()
        y += advance
      }
    }
    columns.forEach((line, i) => carve(line, 1159 - i * 104, 159 + 3 * Math.cos(i), 76, 76))
    carve('前浙江大學校長', 437, 220, 30, 34)
    carve('竺可楨', 378, 334, 46, 50)
    ctx.strokeStyle = '#993828'
    ctx.lineWidth = 4
    ctx.strokeRect(1220, 131, 32, 43)
    ctx.fillStyle = '#993828'
    ctx.font = 'bold 18px SimSun, serif'
    ctx.fillText('求', 1236, 144)
    ctx.fillText('是', 1236, 162)
  })
}

// A bowed, polished face with a sloping shoulder, chipped edges and a rough
// back. Project the carving onto the actual surface so it casts no decal shadow.
export function stoneGeometry() {
  const rand = random(1897)
  const edge = new T.CatmullRomCurve3([
    [-2.7, -0.06], [-1.82, -0.17], [0, -0.19], [2.27, -0.11], [2.75, 0.12],
    [2.82, 0.79], [2.64, 1.58], [2.28, 1.89], [1.23, 2.03], [0.15, 2.095],
    [-0.66, 2.04], [-1.35, 1.97], [-2, 1.68], [-2.5, 1.06], [-2.86, 0.54],
  ].map(([x, y]) => new T.Vector3(x, y, 0)), true)
  const n = 80, points = edge.getSpacedPoints(n)
  const vertices = [], uv = [], indices = []
  // Scale of each outline, depth and degree of chipping.
  const rings = [[0.15, 0.878, 0.012], [0.48, 0.852, 0.024], [0.76, 0.79, 0.042],
    [0.88, 0.698, 0.07], [0.97, 0.5, 0.1], [1, 0.15, 0.12],
    [0.979, -0.31, 0.14], [0.835, -0.63, 0.2], [0.53, -0.88, 0.19], [0.2, -0.94, 0.13]]
  rings.forEach(([radius, depth, rough], layer) => {
    for (let i = 0; i < n; i++) {
      const noise = () => (rand() - 0.5) * rough
      const { x, y } = points[i]
      const a = x * radius + noise(), b = 0.96 + (y - 0.96) * radius + noise()
      vertices.push(a, b, depth + noise() - b * 0.072)
      const u = 0.5 + a / 6, v = (b + 0.23) / 2.5
      uv.push(u, v)
      if (layer) {
        const j = layer * n + i, k = layer * n + (i + 1) % n
        indices.push(j - n, j, k, j - n, k, k - n)
      }
    }
  })
  const last = n * (rings.length - 1)
  for (let i = 1; i < n - 1; i++) indices.push(0, i, i + 1, last, last + i + 1, last + i)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  // The back shares the silhouette, but uses only an unmarked strip of granite.
  // Split UVs along that edge so no triangle stretches lettering over the sides.
  const surface = g.toNonIndexed()
  const coords = surface.attributes.uv
  for (let i = 5 * n * 6; i < coords.count; i += 3) {
    if (surface.attributes.position.getZ(i + 1) > 0) continue
    for (let j = i; j < i + 3; j++) coords.setX(j, 0.02 + 0.18 * coords.getX(j))
  }
  return surface
}

export function buildSpiritStone(kit) {
  const { x, z, name } = STONE
  const map = granite()
  const material = new T.MeshPhongMaterial({ map, bumpMap: map, bumpScale: 0.009, shininess: 8, specular: 0x181613 })
  const rock = kit.mesh(stoneGeometry(), material)
  rock.name = name
  rock.rotation.y = -Math.PI / 2
  rock.position.set(x, 0, z)
  kit.obstacle(x, z, 1.74, 5.54, 0, 2.08)

  // Low flowering border. Share one geometry and one draw call for the bed.
  const rand = random(20171227)
  const bed = new T.IcosahedronGeometry(1, 0)
  const parts = [], colors = []
  const matrix = new T.Matrix4(), vertex = new T.Vector3()
  function sprig(dx, y, dz, size, color, tilt) {
    matrix.makeRotationY(rand() * Math.PI * 2)
    matrix.multiply(new T.Matrix4().makeRotationX(tilt))
    matrix.scale(new T.Vector3(size * 0.62, size, size * 0.49))
    matrix.setPosition(x + dx, y, z + dz)
    const shade = new T.Color(color).multiplyScalar(0.65 + rand() * 0.55)
    for (let j = 0; j < bed.attributes.position.count; j++) {
      vertex.fromBufferAttribute(bed.attributes.position, j).applyMatrix4(matrix)
      parts.push(vertex.x, vertex.y, vertex.z)
      colors.push(shade.r, shade.g, shade.b)
    }
  }
  for (let i = 0; i < 240; i++) {
    const angle = i * 2.4, radius = 0.82 + rand() * 0.2
    const dx = 1.18 * Math.sin(angle) * radius, dz = 3.24 * Math.cos(angle) * radius
    const size = 0.095 + rand() * 0.075
    sprig(dx, 0.078, dz, size, i % 2 ? 0x41621d : 0x527627, 0.33)
    sprig(dx * 1.05, 0.06, dz * 1.05, size * 0.9, 0x6e9031, 1.03)
    if (i % 3) {
      const color = [0xc72552, 0xdd417a, 0xa82e4d, 0xfe7173][i % 4]
      for (let k = 0; k < 3; k++)
        sprig(dx + 0.043 * Math.sin(k * 2.1), size + 0.087, dz + 0.041 * Math.cos(k * 2.1), 0.059, color, 0.87)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(parts, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  kit.mesh(g, new T.MeshLambertMaterial({ vertexColors: true }))
}
