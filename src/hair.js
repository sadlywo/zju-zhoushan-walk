import * as T from 'three'

const { sin, cos, PI, sqrt, atan2 } = Math
const { lerp, clamp, smoothstep: smooth } = T.MathUtils
const point = (x, y, z) => new T.Vector3(x, y, z)
const bell = (x) => Math.exp(-x * x)
function sequence(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// Each card maps root to tip, with an opaque strip for the undercoat and
// three progressively airier strips. Split ends follow the pigment streaks.
function fibreAtlas() {
  const w = 128,
    h = 256
  const pixels = new Uint8Array(w * 4 * h * 4)
  const random = sequence(171)
  for (let tile = 0; tile < 4; tile++) {
    const yarn = Array.from({ length: w + 2 }, () => ({
      light: random(),
      phase: random() * 6.28,
      end: 0.58 + random() * 0.38,
    }))
    for (let j = 0; j < h; j++) {
      const t = j / (h - 1)
      for (let i = 0; i < w; i++) {
        const u = i / w,
          edge = Math.min(u, 1 - u) * 2
        const p = i + (3 * sin(t * 5 + i * 0.14) + 2 * sin(t * 2 + i * 0.31)) * sin(PI * u)
        const a = yarn[Math.floor(p)],
          b = yarn[Math.floor(p) + 1]
        const f = p % 1,
          end = lerp(a.end, b.end, f)
        const fibre = lerp(a.light, b.light, f)
        const band = sin(0.32 * p - t * 2.5) + sin(0.15 * p + t * 1.84)
        const length = end + 0.12 * edge + 0.05 * band
        const alpha = tile
          ? smooth(edge + 0.47 * fibre - 0.2 - 0.04 * tile, 0.06, 0.4) *
            (1 - smooth(t, length - 0.058, length + 0.008)) *
            smooth(fibre + 0.04 * band, (tile - 1) * 0.155, (tile - 1) * 0.155 + 0.24)
          : 1
        const sheen = sin(3 * t + 0.12 * band + a.phase * 0.09) ** 10
        const tint = clamp(18 + 170 * fibre + 29 * band + 24 * sheen, 9, 255)
        const k = 4 * (j * w * 4 + i + tile * w)
        pixels[k] = pixels[k + 1] = pixels[k + 2] = tint
        pixels[k + 3] = 255 * alpha * (tile ? smooth(t, 0, 0.1 * fibre + 0.075) : 1)
      }
    }
  }
  const map = new T.DataTexture(pixels, 4 * w, h)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return new T.MeshPhysicalMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.64,
    specularIntensity: 0.26,
    anisotropy: 0.59,
    anisotropyRotation: PI / 2,
    alphaTest: 0.24,
  })
}

function haircut(look, cap, narrow, fringeOnly = false) {
  const random = sequence(317 + look)
  const positions = [],
    colors = [],
    coords = [],
    indices = []
  const tone = new T.Color((fringeOnly ? [0x332a29, 0x2a2727, 0x3b2b29] : [0x30282a, 0x392927, 0x422d28])[look])
  const width = narrow ? 0.962 : 1
  // Coordinates are millimetres in the head joint's local frame. The shorter
  // skull has a more anterior ear and nape, but the same brow and eye plane.
  function vertex(v, brightness, u, t, tile, color = tone) {
    const k = narrow ? 1 - smooth(v.z, -65, 86) : 0
    positions.push(v.x * width, v.y * (1 - 0.024 * k), v.z + 25 * k)
    colors.push(color.r * brightness, color.g * brightness, color.b * brightness)
    coords.push((tile + 0.025 + 0.95 * u) / 4, 0.01 + 0.98 * t)
  }
  function row(columns, rows, add) {
    const start = positions.length / 3
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        add(i / columns, j / rows, j)
        if (!i || !j) continue
        const d = start + j * (columns + 1) + i,
          c = d - 1,
          b = d - columns - 1,
          a = b - 1
        indices.push(a, b, d, a, d, c)
      }
    }
  }
  function scalp(a, t) {
    const angle = Math.abs(atan2(sin(a), cos(a)))
    const front = 115 + 6 * bell((angle - 0.73) / 0.17) - 9 * smooth(angle, 0.4, 0.8)
    const side = 31 + 27 * bell((angle - 1.59) / 0.2)
    const rear = -16 + 42 * bell((angle - 1.92) / 0.56)
    const hairline = front + 6 * bell((angle - 0.34) / 0.22) + 1.2 * sin(a * 15)
    const hem = lerp(lerp(hairline, side, smooth(angle, 0.73, 1.27)), rear, smooth(angle, 1.67, 2.03))
    const phi = Math.acos((hem - 55) / 104) * t
    const r = sin(phi)
    const y = 55 + 104 * cos(phi)
    const taper = 14 * (1 - smooth(y, -12, 57))
    return point(79 * r * sin(a), y, (cos(a) > 0 ? 110 : 111 - taper) * r * cos(a) - 1)
  }
  const centre = point(0, 61, -2)
  if (!fringeOnly) row(64, 14, (u, t) => {
    const a = 2 * PI * u
    const v = scalp(a, 1 - t)
    if (t === 0) v.lerp(centre, 0.145)
    vertex(v, 0.65 + 0.08 * sin(20 * a + t * 3), (6 * u) % 1, 1 - t, 0)
  })

  // A bent strip follows a combing guide. The side vectors are parallel
  // transported, avoiding a flip where the guide approaches the scalp normal.
  function lock(path, w, lift, shade = 1, tile = 1, outward = null, steps = 10, color = tone) {
    const curve = new T.CatmullRomCurve3(path.map((p) => (p.isVector3 ? p : point(...p))))
    const cols = tile === 3 ? 1 : tile === 2 ? 2 : 4
    let side, axis, v, normal
    const phase = random() * 6.28
    row(cols, steps, (u, t) => {
      if (u === 0) {
        v = curve.getPoint(t)
        axis = curve.getTangent(t)
        const n = outward || v.clone().sub(centre)
        const next = point().crossVectors(axis, n).normalize()
        if (side && next.dot(side) < 0) next.negate()
        if (side) next.lerp(side, 0.4).normalize()
        side = next
        normal = point().crossVectors(side, axis).normalize()
      }
      const m = u * 2 - 1,
        bend = sin(phase + t * 4)
      const size = (0.4 + 0.61 * sin(PI * t) - 0.31 * t ** 4)*(fringeOnly?1-.32*t:1)
      const p = v
        .clone()
        .addScaledVector(side, (m + 0.09 * bend) * size * w)
        .addScaledVector(normal, lift * (1 - m * m) * size)
      const bright = (0.54 + 0.7 * sin(PI * t * 0.91) + 0.1 * bend) * (1 - 0.26 * m * m)
      vertex(p, shade * bright, u, t, tile, color)
    })
  }
  // Sublayers follow loose rather than identical ribbons at the outline.
  function tuft(path, w, lift = 4, shade = 1.7, detail = 2, outward = null) {
    const points = path.map((q) => (q.isVector3 ? q : point(...q)))
    lock(points, w, lift * 0.64, shade, 1, outward, detail === 1 ? 10 : 12)
    for (let i = 0; i < detail; i++) {
      const phase = random() * 6.28,
        side = i % 2 ? 1 : -1
      const shift = side * (0.25 + random() * 0.66) * w
      const v = points.map((p, k) => {
        const t = k / (points.length - 1)
        const dir = (points[k + 1] || p)
          .clone()
          .sub(points[k - 1] || p)
          .normalize()
        const n = outward || p.clone().sub(centre).normalize()
        const q = point().crossVectors(dir, n).normalize()
        return p
          .clone()
          .addScaledVector(q, (shift + sin(phase + t * 4) * 3) * smooth(t, 0, 0.35))
          .addScaledVector(n, lift * 0.6 + 1.1 + sin(t * PI) * 2)
          .addScaledVector(dir, t * t * 9)
      })
      lock(v, i < 2 ? w * 0.34 : 2.2, 0.8, shade * (0.84 + 0.47 * random()), i < 2 ? 2 : 3, outward, 10)
    }
    if (detail >= 2 && !outward) {
      // A few single hairs leave the clumps early, especially above the brow.
      for (let i = 0; i < 4; i++) {
        const amp = random() - 0.5
        const v = points.map((p, k) => {
          const t = k / (points.length - 1)
          const dir = (points[k + 1] || p)
            .clone()
            .sub(points[k - 1] || p)
            .normalize()
          const n = p.clone().sub(centre).normalize()
          const q = point().crossVectors(dir, n).normalize()
          const sway = sin(t * PI + amp * 3)
          return p
            .clone()
            .addScaledVector(q, (w * amp * 1.83 + 7 * sway) * smooth(t, 0, 0.5))
            .addScaledVector(n, (lift + 4 * sway + 2) * sin(PI * t))
            .addScaledVector(dir, t * t * (7 + 12 * amp))
        })
        lock(v, 1.13 + 0.47 * random(), 0.33, shade * (0.93 + 0.63 * random()), 3, null, 13)
      }
    }
  }

  const pony = look === 2
  const part = [-10, 29, -3][look]
  for (const s of fringeOnly ? [] : [-1, 1]) {
    const mirror = (path) => path.map(([x, y, z]) => [s * x, y, z])
    // Back and side locks taper in front of the ear and meet at the nape.
    for (let i = 0; i < 21; i++) {
      const a = s * (1.09 + i * 0.103)
      const v = 1 + random() * 0.055
      const sway = 0.18 + 0.14 * sin(i * 1.85)
      const guide = [0.06, 0.23, 0.45, 0.66, 0.85, 0.96, v].map((t) => {
        const p = scalp(a - s * sway * sin(PI * t), t)
        const n = p.clone().sub(centre).normalize()
        return p.addScaledVector(
          n,
          (cap ? 1 : pony ? 2 : 5) * sin(PI * t * 0.92) - 11 * smooth(t, 0.85, 1.09),
        )
      })
      if (!cap && !pony && i % 3 === 1) tuft(guide, 11, 4, 1.5, 1)
      else lock(guide, 11, cap ? 1.2 : 2.5, 1.05 + random() * 0.6)
    }
    tuft(
      mirror([
        [67, 106, 33],
        [76, 85, 31],
        [74, 52, 32],
        [72, 21, 27],
      ]),
      9,
      2,
      1.18,
      1,
    )
    if (cap) continue
    // The part recedes towards a whorl slightly behind the crown.
    for (let i = 0; !pony && i < 11; i++) {
      const t = i / 10,
        z = 53 - 115 * t
      const x = part * (1 - t * 0.55)
      const end = scalp(s * (1.19 + 1.56 * t), 0.86 + 0.14 * random())
      const start = point(x / 80, sqrt(1 - (x / 80) ** 2 - (z / 114) ** 2), z / 114)
      const target = point(end.x / 80, (end.y - 55) / 104, end.z / 111)
      const guide = point(s * (0.52 + 0.23 * sin(PI * t)), 0.54, 0.48 - 0.95 * t)
      const lift = 10 + 5 * random()
      const path = []
      for (let j = 0; j <= 8; j++) {
        const u = j / 8
        const p = point()
          .lerpVectors(start, target, u)
          .addScaledVector(guide, 0.7 * sin(PI * u))
          .normalize()
        p.z += 0.075 * sin(PI * 2 * u + i * 0.16)
        p.normalize()
        const delta = lift * sin(PI * u) - 12 * (1 - smooth(u, 0, 0.24))
        path.push(point(p.x * (80 + delta), 55 + p.y * (109 + delta), p.z * (111 + delta)))
      }
      tuft(path, 19, 4, 1.25 + 0.56 * random(), i % 3 === 0 ? 2 : 1)
    }
    if (pony) {
      // Comb the sides up and back into the band, including the shorter
      // nape layers, so the flow stays continuous from either profile.
      for (let i = 0; i < 16; i++) {
        const t = i / 15
        const tilt = (PI / 2) * (0.16 + 0.82 * t)
        const x = cos(tilt) * 86
        const y = 55 + sin(tilt) * 114
        const sweep = sin(i * 1.75) * 3 * (1 - t * t)
        tuft(
          mirror([
            [51 - 48 * t, 76 + 50 * t, 48],
            [x * 0.77, y - 15, 53],
            [x - 2, y - 7 + 8 * t + sweep, 10 + 10 * t],
            [x * 0.94, y - 6 * t + sweep, -41],
            [x * 0.7, y * 0.66 + 32 - sweep, -88],
            [x * 0.35, y * 0.42 + 55, -111],
            [6, 103, -130],
          ]),
          13,
          2,
          1.24 + 0.35 * random(),
          1,
        )
      }
      for (let i = 0; i < 8; i++) {
        const t = i / 7
        tuft(
          mirror([
            [53 * t, 5 + 39 * t, -45 + 18 * t],
            [58 * t, 7 + 37 * t, -85 + 45 * t * t],
            [64 * t, 37 + 26 * t, -110 + 45 * t * t],
            [46 * t, 70 + 10 * t, -113 + 8 * t],
            [19 * t, 85 + 13 * t, -120],
            [7, 100, -131],
          ]),
          15,
          2,
          1.34 + 0.22 * random(),
          1,
        )
      }
    }
    for (let j = 0; j < 4; j++) {
      const o = j * 8
      tuft(
        mirror([
          [35, 146, 52],
          [65, 128, 64 - o],
          [78, 99, 59 - o],
          [81, 72, 42 - o],
          [77, 49 + 3 * j, 34 - o],
        ]),
        12,
        4,
        1.28 + 0.36 * random(),
        1,
      )
    }
  }
  if (!cap) {
    if (fringeOnly && narrow && !pony) {
      for(const s of [-1,1]){
        for(let j=0;j<6;j++){
          const q = 1.65*j
          const guide = [
            [6+q,137,61],[25+q,116,93-q*.14],[48+q,90,94-q*.51],
            [69+q,53,70-q*.64],[75+q,14,48-q],[80+q,-32-j*5,36-q]
          ]
          lock(guide.map(([x,y,z])=>[s*x,y+s*3,z]),2.3,1.38,1.43+j*.1,j%2?3:2,null,16)
        }
      }
      // Soften the bob's diagonal part and the longer style at the temples.
      // Fine locks sit above the opaque fitted mesh, away from the eyes.
      if (look === 0) {
        for (let i = 0; i < 4; i++) {
          const d = i * 3
          tuft([[30,129,66],[23,112+d,97],[1,93+d,107],[-30,82+d,106],[-62,66+d,85],[-78,41+d,58]],
            2 + i, 1.4, 1.8, 2)
        }
      } else {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            const d = i * 5
            const path = [[2,129,74],[24+d,116,96],[49+d,88,88-d],[64+d,61,73-d],[65+d,22,73-d],[78+d,-32,46-d]]
            tuft(path.map(([x,y,z]) => [s*x, y + 3*s, z]), 2.6+i, .94, 1.75, 2)
          }
        }
      }
    } else if (fringeOnly) {
      fringe(look, (path, w, lift, shade, detail) => {
        const guides = path.map(([x,y,z]) => {
          const top = smooth(y, 106, 148)
          return [x, y - top * 11, z - top * 9]
        })
        tuft(guides, w * (pony ? .52 : .69), lift * .56, shade * .93, detail)
        // Mix narrower, overlapping wisps into the brow instead of ending
        // all locks at the same sharp silhouette.
        if (w>5){
          for (const s of [-1,1]){
            const fine = guides.map(([x,y,z],j)=>{
              const t = j/(guides.length-1)
              return [x+s*(w*.44+2.3*sin(t*4+s)), y+(.8+s*3.7)*t, z+1.48*t]
            })
            lock(fine,1.7,w*.13,shade*1.15,2,null,13)
          }
        }
      })
    } else {
      fringe(look, tuft)
      if (pony) ponytail(tuft, lock)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function fringe(look, tuft) {
  if (look === 1) {
    for (let i = 0; i < 7; i++) {
      const t = i / 6
      tuft(
        [
          [28, 121 + 18 * t, 66 - 47 * t],
          [14, 135 + 26 * t, 96 - 63 * t],
          [-24, 118 + 45 * t, 107 - 84 * t],
          [-61, 99 + 42 * t, 85 - 73 * t],
          [-79, 78 + 22 * t, 41 - 56 * t],
          [-76, 61, 22 - 33 * t],
        ],
        18,
        5,
        1.72,
        2,
      )
    }
    tuft(
      [
        [28, 129, 69],
        [21, 126, 97],
        [-12, 108, 112],
        [-49, 91, 93],
        [-68, 83, 61],
      ],
      8,
      2,
      1.66,
      3,
    )
    tuft(
      [
        [27, 126, 71],
        [21, 118, 104],
        [1, 96, 113],
        [-22, 85, 102],
      ],
      3,
      1,
      1.38,
      2,
    )
    for (let i = 0; i < 4; i++) {
      const o = i * 9
      tuft(
        [
          [26, 122 + o * 0.5, 68 - o],
          [51, 136 + o * 0.4, 78 - o],
          [69, 118, 71 - o],
          [82, 89, 36 - o],
          [76, 61, 17 - o],
        ],
        14,
        4,
        1.49,
        2,
      )
    }
    return
  }
  for (const s of [-1, 1]) {
    const part = look === 2 ? -3 : -10
    const path = (pts) => pts.map(([x, y, z]) => [x * s + part * (1 - smooth(x, 12, 80)), y + s * 2, z])
    for (let i = 0; i < 4; i++) {
      const t = i / 3
      tuft(
        path([
          [1, 122 + 19 * t, 63 - 39 * t],
          [22, 132 + 24 * t, 96 - 53 * t],
          [51, 105 + 38 * t, 94 - 52 * t],
          [72, 82 + 20 * t, 68 - 47 * t],
          [76, 53 + 8 * t, 39 - 38 * t],
        ]),
        16,
        4,
        1.75,
        2,
      )
    }
    if (look === 2) {
      tuft(
        path([
          [4, 132, 69],
          [23, 125, 93],
          [48, 95, 94],
          [64, 62, 72],
          [66, 26, 65],
          [72, -30, 37],
        ]),
        8,
        3,
        1.87,
        4,
      )
      tuft(
        path([
          [3, 130, 68],
          [17, 116, 103],
          [34, 89, 104],
          [56, 65, 84],
        ]),
        6,
        1,
        1.7,
        3,
      )
      tuft(
        path([
          [1, 125, 70],
          [9, 113, 104],
          [18, 93, 105],
          [41, 70, 99],
        ]),
        2.5,
        1,
        1.7,
        3,
      )
      tuft(
        path([
          [0, 134, 62],
          [5, 113, 100],
          [9, 89, 104],
          [14, 79, 104],
        ]),
        1.65,
        1,
        1.78,
        2,
      )
      tuft(
        path([
          [51, 113, 74],
          [71, 69, 63],
          [62, 25, 68],
          [70, -12, 58],
        ]),
        3,
        1,
        1.39,
        3,
      )
    } else {
      tuft(
        path([
          [3, 137, 66],
          [19, 141, 99],
          [39, 117, 109],
          [56, 85, 92],
          [64, 65, 71],
        ]),
        13,
        4,
        1.73,
        4,
      )
      tuft(
        path([
          [0, 136, 66],
          [13, 128, 110],
          [26, 99, 114],
          [45, 75, 103],
          [54, 63, 84],
        ]),
        10,
        3,
        1.81,
        5,
      )
      tuft(
        path([
          [0, 129, 76],
          [6, 118, 107],
          [8, 94, 114],
          [22, 66, 103],
        ]),
        6,
        2,
        1.65,
        4,
      )
      tuft(
        path([
          [0, 133, 71],
          [3, 113, 106],
          [0, 91, 112],
          [6, 69, 110],
        ]),
        2.8,
        1,
        1.57,
        2,
      )
      tuft(
        path([
          [14, 135, 76],
          [28, 129, 107],
          [40, 95, 114],
          [51, 79, 96],
          [59, 59, 80],
        ]),
        3,
        2,
        1.93,
        3,
      )
      if (s === 1)
        tuft(
          path([
            [9, 135, 76],
            [12, 118, 106],
            [18, 96, 115],
            [15, 70, 110],
          ]),
          4,
          1,
          1.78,
          3,
        )
    }
  }
}

function ponytail(tuft, lock) {
  const back = point(0, 0, -1)
  for (let i = 0; i < 14; i++) {
    const a = (2 * PI * i) / 14,
      x = cos(a),
      z = sin(a)
    const n = point(x, 0, z)
    tuft(
      [
        [0, 106, -108],
        [20 * x, 108, -130 + 15 * z],
        [31 * x, 84, -156 + 24 * z],
        [31 * x, 37, -163 + 22 * z],
        [26 * x, -23, -154 + 15 * z],
        [16 * x + 9, -91 + sin(i * 7) * 13, -173 + 14 * z],
      ],
      14,
      5,
      1.75,
      2,
      n,
    )
  }
  for (let i = 0; i < 12; i++) {
    const a = (2 * PI * i) / 12
    lock(
      [
        [24 * cos(a), 108 + 23 * sin(a), -112],
        [25 * cos(a), 109 + 24 * sin(a), -120],
        [24 * cos(a), 108 + 23 * sin(a), -128],
      ],
      12,
      3,
      1,
      0,
      point(cos(a), sin(a), 0),
      3,
      new T.Color(0xb36046),
    )
  }
  tuft(
    [
      [-4, 105, -96],
      [0, 98, -124],
      [1, 65, -141],
      [2, -14, -153],
      [9, -91, -171],
    ],
    21,
    4,
    1.49,
    2,
    back,
  )
}

let material
const styles = new Map()
export function fringeFor(look, face) {
  const key = 'fringe' + look + (face >= 2 ? 'n' : 'w')
  if (!styles.has(key)) styles.set(key, haircut(look, false, face >= 2, true))
  return { geometry: styles.get(key), material: (material ??= fibreAtlas()) }
}
export function hairFor(look, hat, face) {
  const key = look * 4 + (hat ? 2 : 0) + (face >= 2 ? 1 : 0)
  if (!styles.has(key)) styles.set(key, haircut(look, hat, face >= 2))
  return { geometry: styles.get(key), material: (material ??= fibreAtlas()) }
}
