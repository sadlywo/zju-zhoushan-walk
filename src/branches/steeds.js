import * as T from 'three'
import { random } from '../kit.js'

// 奔腾, in the north recess of the fountain. Section measurements refer to
// the side photograph in the university gallery (sce.zju.edu.cn/79511/).
// The figures share a stone core. Their combined envelope is 5.7 by 4.5 m.
const cx = -26, cz = -319, base = 1.54

// Survey the contours in the east elevation. Each section is
// [station, drop, in-plane radius, half breadth, lateral offset].
// Sampling all five channels together keeps the taper on a bent leg.
function sections(path, slices) {
  const rows = [path[0]]
  for (let i = 1; i < path.length; i++) {
    const p = path[Math.max(0, i - 2)], a = path[i - 1]
    const b = path[i], q = path[Math.min(i + 1, path.length - 1)]
    for (let j = 1; j <= slices; j++) {
      const t = j / slices
      rows.push(a.map((v, k) => {
        const delta = b[k] - v, l = (b[k] - p[k]) / 2, r = (q[k] - v) / 2
        return v + t * (l + t * (3 * delta - 2 * l - r + t * (l + r - 2 * delta)))
      }))
    }
  }
  return rows
}

function carving() {
  const vertices = [], colors = [], indices = [], uv = []
  const grain = random(1934)
  const stone = 0xc5a18a, hair = 0xb28c76, light = 0xd0ad95, cut = 0x79594b
  function vertex(u, drop, w, tint, shade) {
    vertices.push(w / 66, (480 - drop) / 63, (450 - u) / 67)
    colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
    uv.push((u - w * 0.69) / 41, (drop + w * 0.48) / 41)
  }
  function strip(start, n) {
    for (let j = 0; j < n; j++) {
      const a = start + j, b = start + (j + 1) % n
      indices.push(a, b, a + n, b, b + n, a + n)
    }
  }
  function sweep(path, color, n, slices) {
    const rows = sections(path, slices), tint = new T.Color(color)
    const first = vertices.length / 3
    for (let i = 0; i < rows.length; i++) {
      const [u, y, r, d, w] = rows[i]
      const next = rows[Math.min(i + 1, rows.length - 1)], prev = rows[Math.max(0, i - 1)]
      const a = Math.atan2(next[1] - prev[1], next[0] - prev[0])
      for (let k = 0; k < n; k++) {
        const theta = k * 2 * Math.PI / n, side = Math.max(0.08, r) * Math.cos(theta)
        vertex(u - side * Math.sin(a), y + side * Math.cos(a), w - Math.max(0.08, d) * Math.sin(theta),
          tint, 0.94 + grain() * 0.12)
      }
      if (i) strip(first + (i - 1) * n, n)
    }
    const last = first + (rows.length - 1) * n
    for (let k = 1; k < n - 1; k++)
      indices.push(first, first + k + 1, first + k, last, last + k, last + k + 1)
  }

  function steed(lead) {
    const w = lead ? 39 : -41
    // The other horse is further back, its head turned out and its hind
    // legs extended. The two profiles overlap only at the stone pedestal.
    function part(path, color = stone, n = 10, slices = 2) {
      sweep(path.map(([u, y, r, d = r, offset = 0]) => {
        const spread = Math.max(0, 400 - u)
        return lead
          ? [u, y, r, d, w + offset + spread * 0.09]
          : [u + 102 - (u - 270) * 0.08, y + (383 - u) * 0.34, r, d, w + offset - spread * 0.13]
      }), color, n, slices)
    }

    // Rib cage, croup and the continuous arch from breast to poll.
    part([[292, 306, 2], [301, 308, 23, 22], [320, 314, 37, 32], [346, 327, 40, 35],
      [374, 337, 32, 30], [403, 343, 28, 29], [426, 344, 27, 28], [441, 346, 19, 19],
      [448, 345, 2]], stone, 20, 3)
    part([[338, 331, 12], [330, 308, 40, 30], [322, 282, 32, 25], [310, 253, 24, 18],
      [293, 230, 18, 16], [278, 222, 13, 14], [268, 224, 1]], stone, 18, 3)
    // Long, bowed face, squared lip, nose and jaw.
    part([[279, 211, 4, 5], [277, 222, 15, 14], [277, 237, 16, 15],
      [277, 249, 13, 12], [276, 265, 9, 9], [278, 277, 10, 11],
      [280, 284, 7, 8], [282, 287, 1, 2]], light, 16, 3)
    for (const s of [-1, 1]) {
      const detail = (rows, color = light, n = 9) =>
        part(rows.map(([u, y, r, d, offset]) => [u, y, r, d, s * offset]), color, n)
      detail([[286, 222, 4, 4, 7], [281, 211, 5, 4, 9], [277, 197, 0.5, 0.6, 11]])
      detail([[278, 222, 1, 1, 10], [269, 228, 3, 2, 13], [264, 236, 0.5, 0.6, 9]])
      detail([[265, 235, 0.2, 0.2, 11], [269, 233, 1.9, 1.4, 13.2], [273, 232, 0.2, 0.2, 15]], cut)
      detail([[279, 231, 1, 1, 12], [285, 240, 8, 5, 12], [286, 252, 1, 1, 9]], stone)
      detail([[267, 244, 1, 1, 9], [270, 258, 1.3, 1, 8], [272, 273, 0.6, 1, 8]])
      detail([[272, 280, 0.4, 0.8, 9], [274, 275, 2.1, 1.1, 10.2], [278, 272, 0.5, 0.4, 10]], cut)
      detail([[273, 283, 0.4, 0.5, 7], [279, 282, 0.8, 0.9, 9], [286, 279, 0.2, 0.5, 6]], cut)
      // Shallow relief follows the neck tendons and the curve of the shoulder.
      detail([[287, 229, 1, 1, 12], [302, 252, 5, 3, 17], [322, 278, 7, 4, 23],
        [336, 303, 1, 1, 29]])
      detail([[315, 277, 2, 1, 23], [333, 299, 11, 6, 27],
        [321, 319, 21, 9, 28], [312, 341, 2, 2, 22]], stone, 12)
      detail([[340, 296, 2, 1, 22], [350, 319, 7, 5, 33], [377, 335, 1, 1, 29]], stone)
      // Folded forelegs, fetlocks and flared hooves.
      const lift = (s > 0) === lead ? 0 : 14
      detail([[323, 326, 6, 7, 20], [307, 319, 14, 12, 24], [287, 305 + lift, 10, 9, 23],
        [270 + lift, 301 + lift, 10, 9, 23], [269 + lift, 309 + lift, 7, 7, 23],
        [281 + lift, 324 + lift, 6, 6, 22], [286 + lift, 329 + lift, 7, 6, 22]], stone, 12)
      detail([[282 + lift, 326 + lift, 6, 6, 22], [290 + lift, 332 + lift, 7, 7, 22],
        [300 + lift, 337 + lift, 9, 8, 22], [303 + lift, 338 + lift, 8, 8, 22]], hair, 10)
      const shift = s > 0 ? 0 : 16
      if (lead) {
        detail([[402, 320, 4, 4, 16], [416, 340, 23, 15, 21],
          [415, 368, 20, 14, 24], [430, 391, 12, 10, 22], [448, 406, 4, 4, 21]], stone, 14)
        detail([[414, 361, 8, 7, 19], [425, 383, 15, 13, 23], [456 + shift, 405, 10, 9, 23],
          [458 + shift, 418, 7, 7, 24], [462 + shift, 437, 7, 6, 22],
          [464 + shift, 446, 8, 7, 21]], stone, 12)
        detail([[463 + shift, 440, 6, 6, 22], [464 + shift, 446, 9, 9, 23],
          [464 + shift, 449, 7, 7, 23]], stone)
        detail([[464 + shift, 448, 6, 6, 23], [465 + shift, 451, 8, 8, 23],
          [466 + shift, 461, 11, 11, 23], [466 + shift, 464, 10, 10, 23]], hair)
      } else {
        detail([[399, 318, 4, 5, 17], [416, 341, 21, 15, 21],
          [422, 360, 23, 16, 22], [444, 370, 14, 9, 21], [457, 368 + shift, 3, 3, 22]], stone, 14)
        detail([[409, 354, 9, 9, 19], [431, 368, 19, 12, 22], [466, 366 + shift, 10, 9, 22],
          [492, 383 + shift, 7, 7, 23], [515, 401 + shift, 7, 6, 22]], stone, 12)
        detail([[510, 398 + shift, 6, 6, 22], [519, 405 + shift, 8, 8, 21],
          [528, 414 + shift, 10, 9, 21]], hair)
      }
    }

    // Raised ribbons make the wind-swept locks readable even in silhouette.
    part([[267, 228, 1], [279, 213, 12, 15], [309, 219, 15, 13], [334, 241, 15, 16],
      [357, 261, 17, 14], [389, 268, 13, 10], [407, 272, 1]], hair, 14)
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const k = j * 6, tip = 392 - j * 6 + 10 * Math.sin(j * 2.3)
        part([[269, 228, 1, 1, s * 8], [285, 203 + k, 4, 4, s * 12],
          [313, 206 + k * 1.6, 6, 5, s * 15], [331, 224 + k * 1.8, 5, 5, s * 16],
          [354, 242 + k * 2, 6, 5, s * 15], [tip - 14, 251 + k * 1.8, 5, 4, s * 10],
          [tip, 266 + k, 0.4, 0.5, s * 4]], j % 2 ? hair : stone, 8, 3)
      }
      part([[288, 214, 0.5, 1, s * 9], [267, 215, 4, 3, s * 11], [263, 232, 3, 3, s * 10],
        [269, 242, 3, 3, s * 13], [279, 238, 0.3, 0.3, s * 17]], hair)
    }
    const tail = lead
      ? [[425, 340], [451, 346], [478, 355], [508, 349], [533, 338], [555, 330], [573, 311]]
      : [[426, 338], [448, 324], [478, 313], [502, 319], [527, 334], [553, 337], [563, 329]]
    for (let j = -2; j <= 2; j++) {
      part(tail.map(([u, y], i) => {
        const end = i === tail.length - 1
        const curl = lead ? 17 * Math.sin(i * 0.6) : -7 * Math.sin(1.2 * i)
        return [u - Math.abs(j) * i - (j === 2 ? i * 3 : 0),
          y + j * (i > 0 ? 6 : 2) + Math.sin(j + i) * 4,
          end ? 0.6 : 6, end ? 1 : 10, curl + j * 2]
      }), j % 2 ? hair : stone, 9)
    }
  }
  steed(true)
  steed(false)

  // A rough-hewn wedge bridges both raised bellies. Ring vertices have
  // shared angular chips, unlike the smooth carved surfaces above.
  const core = new T.Color(0xb38d74)
  const count = 32
  const ridges = Array.from({ length: count }, () => 0.89 + grain() * 0.2)
  const rock = [[484, 91, 75], [472, 88, 73], [451, 69, 65], [405, 57, 55],
    [384, 66, 56], [362, 87, 53], [345, 94, 44], [333, 61, 36], [327, 24, 9], [326, 0, 0]]
  rock.forEach(([y, r, d], row) => {
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count
      const scale = ridges[i] * (0.96 + grain() * 0.07)
      const tilt = Math.max(0, 405 - y) * 0.45
      vertex(431 + Math.cos(a) * r * scale, y + (row && r ? 6 * grain() : 0),
        -Math.sin(a) * d * scale - tilt * (r ? Math.cos(a) : 0), core, 0.73 + grain() * 0.38)
    }
    if (row) strip(vertices.length / 3 - count * 2, count)
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeBoundingBox()
  const size = g.boundingBox.getSize(new T.Vector3())
  g.center().scale(1, 4.5 / size.y, 5.7 / size.z)
  g.computeVertexNormals()
  return g
}

// Fine veining and mineral flecks in a small repeating luminance map.
function flecks() {
  const rand = random(1928), pixels = new Uint8Array(128 * 128 * 4)
  for (let p = 0; p < pixels.length; p += 4) {
    const v = rand(), value = v < 0.07 ? 55 + v * 800 : 145 + v * 110
    pixels.set([value, value, value, 255], p)
  }
  const map = new T.DataTexture(pixels, 128, 128)
  map.wrapT = map.wrapS = T.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

function plinth(kit, scene) {
  // Three stepped stone courses extend over the pool, with two shorter
  // wings for the lettering. Grass is clipped low against the rock.
  const slab = (x, y, z, w, h, d, color) => kit.box(cx + x, y, cz + z, w, h, d, kit.stone, 0, color)
  slab(0, 0.34, 0, 16.86, 0.71, 5.78, 0x8a8178)
  slab(0, 0.735, 0, 17.23, 0.17, 6.13, 0xc5b8a6)
  slab(0, 0.464, 0, 7.23, 0.972, 6.91, 0x958575)
  slab(0, 0.991, 0, 7.54, 0.165, 7.26, 0xccbdab)
  slab(0, 1.211, 0, 5.96, 0.31, 5.85, 0x947963)
  slab(0, 1.394, 0, 6.04, 0.067, 5.94, 0xba9e85)
  kit.box(cx, 1.478, cz, 5.88, 0.106, 5.78, 0x638333)
  kit.obstacle(cx, cz, 7.54, 7.26, 0, base + 4.5)
  const red = new T.MeshLambertMaterial({ color: 0xa64330 })
  for (const s of [-1, 1]) {
    const x = s * 6.16
    kit.obstacle(cx + x, cz, 4.78, 6.13, 0, 1.98)
    slab(x, 0.89, 0.9, 2.92, 0.14, 1.13, 0x794c3c)
    // Sloping backs of the red stone tablets face the central building.
    const profile = new T.Shape()
    profile.moveTo(-0.49, 0)
    profile.lineTo(0.49, 0)
    profile.lineTo(0.49, 1.15)
    profile.lineTo(0.22, 1.15)
    profile.closePath()
    const tablet = new T.ExtrudeGeometry(profile, {
      depth: 2.66, bevelSize: 0.026, bevelThickness: 0.026, bevelSegments: 1,
    })
    tablet.translate(0, 0, -1.33).rotateY(-Math.PI / 2).translate(cx + x, 0.96, cz + 0.9)
    kit.grouped(tablet, red)
    kit.sign(s < 0 ? '求是' : '奋进', cx + x, 1.535, cz + 1.46, 2.2, 0.93, 0, 'gold')
  }
  const rand = random(1998), blades = [], greens = []
  for (let i = 0; i < 2300; i++) {
    const x = (rand() - 0.5) * 5.86, z = (rand() - 0.5) * 5.75
    const a = rand() * Math.PI * 2, w = Math.cos(a) * 0.024, d = Math.sin(a) * 0.024
    blades.push(x - w, -0.01, z - d, x + w, -0.01, z + d, x - d, rand() * 0.09 + 0.023, z + w)
    greens.push(0.053, 0.129, 0.024, 0.07, 0.16, 0.028, 0.21 + rand() * 0.21, 0.45, 0.071)
  }
  const turf = new T.BufferGeometry()
  turf.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
  turf.setAttribute('color', new T.Float32BufferAttribute(greens, 3))
  turf.computeVertexNormals()
  const grass = new T.Mesh(turf, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  grass.name = '奋进广场 · 石座草坪'
  grass.position.set(cx, base, cz)
  grass.receiveShadow = true
  scene.add(grass)
}

export function sculpture(kit, scene) {
  plinth(kit, scene)
  const figures = new T.Mesh(carving(), new T.MeshLambertMaterial({ vertexColors: true, map: flecks() }))
  figures.name = '奋进广场 · 奔腾'
  figures.position.set(cx, base + 2.25, cz)
  figures.castShadow = figures.receiveShadow = true
  scene.add(figures)
}
