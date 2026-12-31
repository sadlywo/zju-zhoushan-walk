import * as T from 'three'
import { decal, vesselKit } from './zijinVesselKit.js'
import { bridgeInterior } from './zijinVesselBridge.js'

// Principal dimensions and propulsion: https://ocac.zju.edu.cn/2014/1210/c50537a2093503/pagem.htm
// Side elevation reference: https://zoceanc.zju.edu.cn/2026/0224/c54914a3134938/page.htm
// Station offsets, superstructure and fittings are reconstructed visually.
export const vesselSpec = {
  length: 29.8,
  beam: 5.6,
  depth: 2.06,
  draft: 1.1,
  deck: 0.96,
  maxKnots: 15,
  bridge: [0, 4.96, -1.79],
}

const white = 0xf5f4eb,
  shade = 0xd6ddd9,
  frame = 0x233039,
  black = 0x10151b
const steel = 0xabbabe,
  deck = 0x6b8582,
  glass = 0x224350,
  orange = 0xec4514
const sides = [-1, 1],
  halfPi = Math.PI / 2

function names(root) {
  function lettering(c, text, y, size, font, gap) {
    c.font = 'bold ' + size + 'px ' + font
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#16212a'
    ;[...text].forEach((char, i) =>
      c.fillText(char, c.canvas.width / 2 + (i - (text.length - 1) / 2) * gap, y),
    )
  }
  const kai = 'KaiTi, STKaiti, FangSong, serif'
  return {
    bow: decal(root, 1024, 330, (c) => {
      lettering(c, '紫金港', 125, 216, kai, 318)
      lettering(c, 'ZI JIN GANG', 275, 74, 'Georgia, serif', 85)
    }),
    university: decal(root, 1280, 220, (c) => lettering(c, '浙江大学', 109, 205, kai, 317)),
    crest: decal(root, 256, 256, (c) => {
      c.strokeStyle = c.fillStyle = '#243644'
      c.lineWidth = 7
      for (const r of [119, 94]) {
        c.beginPath()
        c.arc(128, 128, r, 0, 2 * Math.PI)
        c.stroke()
      }
      for (const s of sides) {
        for (let i = 0; i < 5; i++) {
          c.beginPath()
          c.moveTo(128, 102 + i * 11)
          c.lineTo(128 + s * (83 - i * 8), 86 + i * 17)
          c.lineTo(128 + s * 18, 143 + i * 9)
          c.fill()
        }
      }
      lettering(c, '1897', 197, 22, 'serif', 17)
    }),
    stern: decal(root, 1024, 176, (c) => {
      lettering(c, '杭州', 55, 101, kai, 576)
      lettering(c, 'HANG    ZHOU', 140, 62, 'Georgia, serif', 76)
    }),
  }
}

// Use the shell plating's own triangles, including their shared diagonal, so
// the lettering follows the compound curvature without clipping into the bow.
function bowLettering(rows, s) {
  const g = new T.BufferGeometry(),
    pos = [],
    uv = []
  const indices = []
  for (let i = 2; i <= 4; i++) {
    const u = 0.5 - s * (i - 3) * 0.56
    for (const j of [1, 2]) {
      const [x, y, z] = rows[i][j]
      pos.push(x + 0.012 * s, y, z)
      uv.push(u, j === 1 ? 1.079 : -0.93)
    }
  }
  for (const i of [0, 2]) {
    const tri = [i, i + 1, i + 3, i, i + 3, i + 2]
    indices.push(...(s > 0 ? tri.reverse() : tri))
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  return g
}

function hull(k, signs) {
  const { box, rod, ball, ring, path, face, rubber, metal } = k
  // Station, half breadth at deck, sheer, waterline half breadth, forefoot rake.
  const sections = [
    [-14.9, 0.045, 2.42, 0.02, 1.96],
    [-14.4, 0.39, 2.32, 0.09, 1.73],
    [-13.1, 1.15, 2.12, 0.63, 1.31],
    [-11.4, 1.89, 1.83, 1.33, 0.84],
    [-9.7, 2.43, 1.54, 2.04, 0.39],
    [-8.3, 2.635, 1.32, 2.39, 0.17],
    [-6.9, 2.682, 1.14, 2.61, 0],
    [-4.7, 2.694, 0.98, 2.652, 0],
    [0, 2.694, 0.96, 2.673, 0],
    [9, 2.694, 0.96, 2.673, 0],
    [13, 2.687, 0.96, 2.64, 0],
    [14.5, 2.662, 0.96, 2.6, 0],
    [14.9, 2.58, 0.96, 2.46, 0],
  ]
  for (const s of sides) {
    const rows = sections.map(([z, x, y, w, r]) => {
      const keel = z > 9 ? -1.1 + (z - 9) * 0.122 : -1.1 + r * 0.32
      return [
        [0, y, z],
        [s * x, y, z],
        [s * w, 0.04, z + r],
        [s * w * 0.98, -0.14, z + r * 1.09],
        [s * w * 0.81, keel * 0.77, z + r * 1.23],
        [s * w * 0.55, keel * 0.94, z + r * 1.42],
        [0, keel, z + r * 1.45],
      ]
    })
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        b = rows[i]
      for (let j = 0; j < a.length - 1; j++) {
        const color = [deck, white, 0x602923, 0x893529, 0x753528, 0x61291f][j]
        face([a[j], a[j + 1], b[j + 1], b[j]], color)
      }
    }
    for (const end of [rows[0], rows.at(-1)]) {
      face([end[0], end[1], end[2], [0, end[2][1], end[2][2]]], white)
      face([[0, end[2][1], end[2][2]], ...end.slice(2)], 0x712d20)
    }
    path(
      rows.map((r) => [r[1][0] * 0.984, r[1][1] + 0.016, T.MathUtils.clamp(r[1][2], -14.86, 14.86)]),
      0.038,
      white,
    )
    path(
      rows.slice(5).map((r) => [r[1][0], r[1][1] - 0.112, Math.min(14.82, r[1][2])]),
      0.106,
      black,
      rubber,
    )
    for (const [i, z] of [-8, -5.4, -2.7, -0.35, 2.1, 4.55, 8.13, 11.36, 14.24].entries()) {
      const h = z < -6 ? 0.84 : 0.62 + 0.021 * (i % 3)
      const x = s * (z < -6 ? 2.66 : 2.715)
      ring([x, h, z], 0.295, 0.084, black, [0, halfPi, 0], rubber)
      ring([x + s * 0.074, h, z], 0.24, 0.009, 0x303436, [0, halfPi, 0], rubber)
      for (const t of sides)
        rod([s * 2.56, h + 0.51, z + t * 0.23], [x, h + 0.244, z + t * 0.135], 0.017, frame)
    }
    // Fairleads, stem anchor and chain.
    for (const [x, y, z] of [
      [0.83, 1.55, -13.05],
      [2.425, 1.24, -9.39],
    ]) {
      ball([x * s, y, z], [0.151, 0.128, 0.28], frame)
      rod([s * (x + 0.146), y, z - 0.08], [s * (x + 0.146), y, z + 0.08], 0.032, steel, metal)
    }
    rod([s * 0.935, 0.877, -12.223], [s * 0.89, 0.333, -12.243], 0.064, frame, metal)
    path(
      [
        [s * 0.974, 0.526, -11.953],
        [s * 0.89, 0.333, -12.243],
        [s * 0.755, 0.512, -12.59],
      ],
      0.076,
      frame,
      metal,
    )
    for (const t of sides)
      box(
        [s * (0.87 + t * 0.112), 0.539, -12.27 + t * 0.302],
        [0.163, 0.251, 0.128],
        frame,
        [0.542 * t, 0, 0],
        metal,
      )
    signs.bow([0, 0, 0], 0, 0, [0, 0, 0], bowLettering(rows, s))
    // Raised bow cap rails, repeated stanchions and aft gangway gap.
    rail(
      k,
      rows.slice(0, 6).map((r) => [r[1][0] * 0.935, r[1][1], r[1][2] + 0.07]),
      0.24,
      steel,
      1,
    )
    for (const stations of [
      [-8.2, -7, -5.3, -3.7, -2, -0.6, 0.53],
      [1.97, 3.5, 5.1, 6.7, 8.2, 10, 11.7, 13.3, 14.57],
    ]) {
      rail(
        k,
        stations.map((z) => [s * (Math.abs(z) > 14 || z < -8 ? 2.5 : 2.65), z < -6 ? 1.18 : 0.96, z]),
        0.95,
        frame,
      )
    }
    for (const z of [-10.2, -8.8, 10.5, 13.74]) {
      const x = s * (z < 0 ? 1.54 : 2.19),
        y = z < -10 ? 1.65 : z < 0 ? 1.41 : 0.98
      box([x, y, z], [0.33, 0.083, 0.62], frame)
      for (const t of sides) {
        rod([x, y, z + t * 0.16], [x, y + 0.24, z + t * 0.16], 0.079, black)
        rod([x, y + 0.21, z + t * 0.16], [x, y + 0.255, z + t * 0.16], 0.102, steel, metal)
      }
    }
    rod([s * 0.98, -0.64, 10.9], [s * 0.98, -0.69, 13.57], 0.075, steel, metal)
  }
  rail(
    k,
    [-2.5, -1.24, 0, 1.24, 2.5].map((x) => [x, 0.96, 14.57]),
    0.95,
    frame,
  )
  signs.stern([0, 0.489, 14.9], 4.35, 0.735, [0, 0, 0])
  box([0, 1.756, -10.8], [1.3, 0.16, 0.7], white, [0.165, 0, 0])
  for (const s of sides) {
    rod([s * 0.4, 1.8, -10.82], [s * 0.4, 2.08, -10.82], 0.17, frame, metal, 16)
    rod([s * 0.4, 2.04, -10.82], [s * 0.4, 2.1, -10.82], 0.21, steel, metal, 16)
  }
  box([0, 2.47, -14.27], [0.05, 0.54, 0.05], frame)
  for (let i = 0; i < 3; i++) box([0, 2.49 + i * 0.09, -14.27], [0.076, 0.043, 0.076], white)
}

function rail(k, points, h, c, lines = 2) {
  for (const [x, y, z] of points) k.rod([x, y, z], [x, y + h, z], 0.024, c, k.metal, 6)
  for (let i = 1; i <= lines; i++)
    k.path(
      points.map(([x, y, z]) => [x, y + (i * h) / lines, z]),
      i === lines ? 0.026 : 0.015,
      c,
      k.metal,
      6,
    )
}

function cabins(k, signs) {
  const { box, soft, profile, face, rod, ring, ball, metal, glazing } = k
  soft([0, 1.48, 0.158], [4.19, 1.09, 15.41], white, 0.245)
  soft([0, 2.55, 0.786], [4.08, 1.22, 13.956], glass, 0.106)
  soft([0, 3.103, 0.22], [4.62, 0.24, 15.91], shade, 0.116)
  soft([0, 3.244, 0.702], [5.1, 0.177, 15.067], white, 0.088)
  // Low, rounded fast-launch brow rising to the wheelhouse sill.
  for (const s of sides) {
    const outer = [
      [-7.71, 3.17, 1.92],
      [-7.29, 3.43, 2.31],
      [-6.71, 3.63, 2.49],
      [-5.66, 3.83, 2.58],
      [-3.61, 4.06, 2.67],
      [-2.42, 4.1, 2.67],
      [5.72, 4.1, 2.67],
      [6.15, 4.1, 2.67],
    ]
    for (let i = 1; i < outer.length; i++) {
      const [az, ay, ax] = outer[i - 1],
        [bz, by, bx] = outer[i]
      face(
        [
          [0, ay, az],
          [s * ax, ay, az],
          [s * bx, by, bz],
          [0, by, bz],
        ],
        white,
      )
      face(
        [
          [s * ax, ay, az],
          [s * bx, by, bz],
          [s * bx, 3.16, bz],
          [s * ax, 3.16, az],
        ],
        white,
      )
    }
    profile(
      s * 2.583,
      0.174,
      [
        [-7.45, 3.15],
        [-6.57, 3.56],
        [-4.45, 3.92],
        [-2.41, 4.1],
        [5.69, 4.1],
        [6.25, 3.16],
        [0.1, 3.16],
        [-0.68, 3.1],
        [-1.41, 2.94],
        [-1.89, 2.72],
        [-2.22, 2.43],
        [-2.35, 2.19],
        [-2.35, 1.92],
        [-1.75, 0.965],
        [-3.83, 0.965],
        [-3.28, 1.95],
        [-3.2, 2.35],
        [-3.29, 2.73],
        [-3.5, 2.98],
        [-3.81, 3.12],
      ],
      white,
    )
    profile(
      s * 2.585,
      0.188,
      [
        [4.92, 5.79],
        [5.91, 5.79],
        [8.92, 0.97],
        [7.96, 0.97],
      ],
      white,
    )
    signs.university([s * 2.692, 3.619, 1.27], 3.71, 0.635, [0, s * halfPi, 0])
    signs.crest([s * 2.692, 3.619, 1.27 + s * 2.56], 0.726, 0.726, [0, s * halfPi, 0])
    for (const z of [-6.4, -5.4, -4.35, -3.15, -1.8, -0.37, 1.04, 2.55, 4.15, 5.62, 7]) {
      box([s * 2.053, 2.52, z], [0.04, 1.17, 0.073], frame)
    }
    for (const [z, len] of [
      [-2.41, 1.43],
      [3.13, 3.83],
      [5.447, 0.8],
      [6.88, 2.09],
    ]) {
      box([s * 2.065, 2.11, z], [0.095, 2.07, len], white)
    }
    for (const z of [1.54, 5.9]) {
      box([s * 2.111, 2.03, z], [0.09, 2.08, 0.858], frame)
      box([s * 2.17, 2.04, z + 0.097], [0.046, 2.02, 0.65], shade)
      box([s * 2.207, 2.51, z + 0.097], [0.04, 0.69, 0.517], glass)
      box([s * 2.207, 1.98, z - 0.09], [0.08, 0.046, 0.157], steel, undefined, metal)
    }
    for (const z of [3.31, 4.13, 7.15]) {
      rod([s * 2.09, 2.47, z], [s * 2.16, 2.47, z], 0.227, steel, metal, 16)
      rod([s * 2.16, 2.47, z], [s * 2.176, 2.47, z], 0.179, glass, undefined, 16)
    }
    // The forward windows slope back and wrap around the lower cabin's corners.
    const windscreen = [
      [0, -7.49],
      [0.627, -7.472],
      [1.384, -7.398],
      [1.764, -7.292],
      [1.958, -7.137],
      [2.042, -6.91],
      [2.042, -6.085],
    ]
    const pane = (y) => windscreen.map(([x, z]) => [s * x, y, z + (y - 2.024) * 0.488])
    const bottom = pane(2.024),
      top = pane(2.995)
    for (let i = 1; i < bottom.length; i++) {
      face([bottom[i - 1], bottom[i], top[i], top[i - 1]], glass)
      if ([1, 2, 4, 6].includes(i)) rod(bottom[i], top[i], 0.038, frame)
    }
    pathTrim(pane(2.061), 0.036)
    pathTrim(pane(2.931), 0.049)
    function pathTrim(points, r) {
      k.path([...points, [s * 2.043, points[0][1], -3.24]], r, frame)
    }
  }
  box([0, 2.084, 7.81], [4.16, 2.24, 0.28], white)
  box([0, 2.01, 7.97], [0.88, 2.028, 0.06], frame)
  box([0, 2.02, 8.016], [0.79, 1.964, 0.046], shade)
  box([0, 2.4, 8.05], [0.54, 0.56, 0.02], glass)

  // Raised salon and bridge. Leave the forward view open through glazed panels.
  box([0, 4.963, 2.633], [4.628, 1.834, 5.598], white)
  box([0, 3.69, 5.062], [4.628, 0.837, 0.735], shade)
  box([1.348, 4.379, 5.437], [0.968, 1.93, 0.042], frame)
  box([1.348, 4.379, 5.471], [0.891, 1.837, 0.039], shade)
  box([1.348, 4.906, 5.503], [0.621, 0.571, 0.035], glass)
  box([1.635, 4.282, 5.541], [0.226, 0.029, 0.05], steel, undefined, metal)
  box([0, 4.257, -3.351], [4.678, 0.392, 0.318], white)
  soft([0, 5.839, 1.464], [5.182, 0.257, 10.867], white, 0.127)
  soft([0, 5.997, 1.418], [4.926, 0.17, 10.42], shade, 0.084)
  box([0, 5.602, -1.648], [4.654, 0.227, 3.056], white)
  for (const s of sides) {
    rod([s * 1.189, 2.472, 7.943], [s * 1.189, 2.472, 8.013], 0.221, steel, metal, 16)
    rod([s * 1.189, 2.472, 8.013], [s * 1.189, 2.472, 8.028], 0.183, glass, undefined, 16)
    box([s * 1.195, 1.652, 7.977], [0.792, 0.475, 0.036], frame)
    for (let i = 0; i < 7; i++) box([s * 1.195, 1.48 + i * 0.058, 8.01], [0.722, 0.031, 0.062], shade)
    const aftX = s * 0.619 - 0.823
    box([aftX, 4.958, 5.44], [1.138, 0.803, 0.056], frame)
    box([aftX, 4.958, 5.478], [1.041, 0.709, 0.034], glass)
    for (const [x, z, w, y, h, c] of [
      [2.353, 2.976, 3.184, 4.963, 0.923, frame],
      [2.39, 2.976, 3.04, 4.963, 0.769, glass],
      [2.357, 0.685, 0.859, 4.899, 1.58, frame],
      [2.389, 0.621, 0.672, 4.913, 1.505, shade],
      [2.41, 0.621, 0.532, 5.134, 0.743, glass],
    ])
      box([s * x, y, z], [0.046, h, w], c)
    for (const z of [2.044, 3.081, 4.087]) box([s * 2.425, 4.963, z], [0.045, 0.87, 0.057], frame)
    profile(
      s * 2.299,
      0.094,
      [
        [-3.572, 4.101],
        [-0.096, 4.101],
        [-0.096, 4.552],
        [-3.446, 4.552],
      ],
      white,
    )
    profile(
      s * 2.299,
      0.094,
      [
        [-3.446, 4.55],
        [-0.1, 4.55],
        [-0.1, 5.479],
        [-3.095, 5.479],
      ],
      0x427686,
      glazing,
    )
    for (const z of [-2.134, -0.15]) box([s * 2.3, 5.01, z], [0.09, 1.034, 0.089], frame)
    box([s * 2.309, 5.02, -0.291], [0.095, 1.548, 0.202], white)
    box([s * 2.337, 4.559, -1.778], [0.067, 0.069, 3.399], frame)
    rail(
      k,
      [
        [-1.136, 4.116],
        [-2.445, 4.116],
        [-3.705, 4.083],
        [-4.227, 4.01],
      ].map(([z, y]) => [s * 2.575, y, z]),
      0.31,
      steel,
      1,
    )
    rod([s * 2.266, 4.41, -3.49], [s * 2.266, 5.692, -3.025], 0.103, white)
    rod([s * 0.776, 4.443, -3.505], [s * 0.776, 5.594, -3.074], 0.06, white)
    // Two windscreen wipers park at the mullions to preserve the sight line.
    rod([s * 0.94, 4.456, -3.557], [s * 1.339, 4.982, -3.366], 0.014, frame)
    rod([s * 1.224, 4.674, -3.476], [s * 1.434, 5.344, -3.229], 0.018, black)
    rail(
      k,
      [1.67, 3.37, 5.04, 6.62].map((z) => [s * 2.43, 5.965, z]),
      0.387,
      steel,
    )
    rail(
      k,
      [5.24, 6.491, 8.02].map((z) => [s * 2.491, 3.332, z]),
      0.977,
      steel,
    )
    for (const z of [6.237, 7.368]) {
      box([s * 2.07, 3.524, z], [0.892, 0.21, 0.229], frame)
      rod([s * 1.595, 3.81, z], [s * 2.452, 3.81, z], 0.308, white, undefined, 16)
      for (const x of [1.721, 2.297]) ring([s * x, 3.81, z], 0.303, 0.026, steel, [0, halfPi, 0])
      ball([s * 2.446, 3.81, z], [0.078, 0.294, 0.294], shade)
    }
    for (const [x, y, z] of [
      [2.61, 1.64, 13.369],
      [2.474, 3.847, 7.924],
    ]) {
      ring([s * x, y, z], 0.274, 0.062, orange, [0, halfPi, 0])
      for (const d of sides)
        for (const b of sides) {
          box([s * x, y + d * 0.193, z + b * 0.193], [0.131, 0.143, 0.106], white, [d * b * 0.784, 0, 0])
        }
    }
  }
  for (const [a, b] of [
    [4.086, 4.497],
    [4.497, 5.483],
    [5.483, 5.719],
  ]) {
    const corner = (x, y) => [x, y, -3.64 + (y - 4.086) * 0.373]
    const pane = a === 4.497
    face(
      [corner(-2.273, a), corner(2.273, a), corner(2.273, b), corner(-2.273, b)],
      pane ? 0x4f8191 : white,
      pane ? glazing : k.paint,
    )
    rod(corner(-2.27, b), corner(2.27, b), 0.038, frame)
  }
}

function roof(k) {
  const { box, rod, ring, ball, metal, lights } = k
  rod([0, 6, 1.31], [0, 8.736, 3.016], 0.193, white, undefined, 12, 0.38)
  for (const [h, z, s] of [
    [6.46, 1.61, -1],
    [7.393, 2.16, 1],
    [8.109, 2.62, -1],
  ]) {
    rod([0, h, z], [s * 1.06, h, z], 0.043, white)
    box([s * 1.06, h, z], [0.294, 0.079, 0.238], white)
    rod([s * 1.06, h, z], [s * 1.06, h + 0.151, z], 0.077, frame)
    ball([s * 1.06, h + 0.165, z], [0.061, 0.068, 0.061], s < 0 ? 0xff412f : 0x24cc80, lights)
  }
  for (const s of sides) {
    rod([s * 1.774, 6, -0.36], [s * 1.774, 8.323, -0.36], 0.018, steel, metal)
    rod([s * 1.774, 6, -0.36], [s * 1.774, 6.395, -0.36], 0.056, frame)
    box([s * 2.129, 6.099, 0.496], [0.25, 0.271, 0.669], frame)
    box([s * 2.268, 6.109, 0.496], [0.028, 0.162, 0.361], s < 0 ? 0xb52824 : 0x108859, undefined, lights)
  }
  rod([0, 6, -1.96], [0, 6.561, -1.96], 0.14, steel, metal)
  rod([0, 6.727, -1.677], [0, 6.727, -2.162], 0.311, steel, metal, 20)
  ring([0, 6.727, -2.165], 0.287, 0.039, frame)
  ball([0, 6.727, -2.155], [0.268, 0.268, 0.091], 0xffffd4, lights)
  rod([0, 7.875, 2.462], [0, 7.875, 1.523], 0.072, white)
  rod([0, 7.875, 1.523], [0, 8.075, 1.523], 0.154, frame)
  rod([0, 8.682, 3.014], [0, 8.97, 3.014], 0.068, frame)
  ball([0, 8.959, 3.014], [0.05, 0.079, 0.05], orange, lights)
}

function workingDeck(k) {
  const { box, rod, path, ring, metal } = k
  box([0, 1.011, 9.928], [2.29, 0.09, 2.392], shade)
  for (let i = 0; i < 8; i++) box([0, 1.066, 8.928 + i * 0.279], [2.158, 0.037, 0.023], deck)
  for (const s of sides) {
    box([s * 1.242, 1.176, 12.562], [0.711, 0.342, 0.81], shade)
    box([s * 1.242, 1.368, 12.562], [0.745, 0.073, 0.863], deck)
    for (let i = 0; i < 6; i++) box([s * 1.242, 1.046 + i * 0.045, 12.98], [0.557, 0.019, 0.028], frame)
  }
  for (let i = 0; i < 10; i++) box([1.58, 1.098 + i * 0.24, 9.713 - i * 0.167], [0.729, 0.058, 0.26], shade)
  for (const x of [1.193, 1.967]) {
    rod([x, 0.99, 9.917], [x, 3.378, 8.086], 0.057, frame)
    path(
      [
        [x, 1.12, 9.754],
        [x, 1.88, 9.754],
        [x, 4.16, 8.146],
        [x, 3.401, 8.146],
      ],
      0.031,
      steel,
      metal,
    )
  }
  // Hydraulic knuckle-boom crane, silver cylinder rods, hoses and suspended tackle.
  const x = -1.49
  rod([x, 0.96, 12.38], [x, 1.82, 12.38], 0.372, shade, metal, 16)
  rod([x, 1.77, 12.38], [x, 1.918, 12.38], 0.423, frame, metal, 16)
  box([x, 2.319, 12.38], [0.425, 0.856, 0.487], shade)
  box([x, 3.365, 12.376], [0.325, 1.762, 0.357], shade, [0.105, 0, 0])
  box([x, 4.145, 11.24], [0.374, 0.358, 2.612], shade, [0.127, 0, 0])
  box([x, 4, 9.492], [0.254, 0.251, 1.996], steel, [0.029, 0, 0], metal)
  for (const s of sides) {
    rod([x + s * 0.187, 2.68, 12.422], [x + s * 0.187, 3.495, 11.839], 0.081, frame, metal)
    rod([x + s * 0.187, 3.495, 11.839], [x + s * 0.187, 4.028, 11.418], 0.047, steel, metal)
    path(
      [
        [x + s * 0.214, 2.236, 12.461],
        [x + s * 0.273, 2.965, 12.745],
        [x + s * 0.274, 4.21, 12.852],
        [x + s * 0.224, 4.552, 12.534],
        [x + s * 0.208, 4.508, 11.861],
        [x + s * 0.172, 4.118, 10.01],
      ],
      0.022,
      black,
    )
  }
  for (const [y, z] of [
    [2.661, 12.31],
    [4.275, 12.443],
    [3.968, 8.543],
  ]) {
    rod([x - 0.249, y, z], [x + 0.249, y, z], 0.117, frame, metal, 12)
    rod([x - 0.26, y, z], [x + 0.26, y, z], 0.073, steel, metal, 12)
  }
  rod([x, 3.954, 8.562], [x, 2.808, 8.562], 0.018, black)
  box([x, 2.841, 8.562], [0.144, 0.201, 0.173], 0xeea12b)
  ring([x, 2.671, 8.562], 0.105, 0.024, steel, [0, halfPi, 0], metal)
  // Sampling frame and wire winch.
  for (const s of sides) {
    box([s * 0.474, 1.33, 12.759], [0.099, 0.752, 0.603], frame)
    rod([s * 0.439, 1.642, 12.759], [s * 0.404, 1.642, 12.759], 0.414, 0xe29327, metal, 24)
  }
  rod([-0.397, 1.642, 12.759], [0.397, 1.642, 12.759], 0.303, frame, metal, 24)
  for (let i = 0; i < 8; i++)
    ring([-0.349 + i * 0.099, 1.642, 12.759], 0.304, 0.015, steel, [0, halfPi, 0], metal)
  for (const y of [1.102, 1.976]) ring([-1.611, y, 10.368], 0.477, 0.041, steel, [halfPi, 0, 0], metal)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      px = -1.611 + 0.363 * Math.cos(a),
      z = 10.368 + 0.363 * Math.sin(a)
    rod([px, 1.033, z], [px, 2.037, z], 0.092, steel, metal)
    rod([px, 1.164, z], [px, 1.911, z], 0.1, 0xdd9828)
  }
}

function pivot(root, name, pos, build) {
  const part = new T.Group()
  part.name = name
  part.position.set(...pos)
  root.add(part)
  const k = vesselKit(part)
  build(k)
  return k.finish()
}

export function createZijinVessel() {
  const root = new T.Group()
  root.name = '浙江大学 · 紫金港号'
  const k = vesselKit(root)
  const signs = names(root)
  hull(k, signs)
  cabins(k, signs)
  roof(k)
  workingDeck(k)
  const radar = pivot(root, '雷达', [0, 8.078, 1.523], (kit) => {
    kit.soft([0, 0.115, 0], [1.316, 0.172, 0.209], white, 0.055)
  })
  const screws = sides.map((s) =>
    pivot(root, '螺旋桨', [s * 0.98, -0.69, 13.574], (kit) => {
      kit.rod([0, 0, -0.146], [0, 0, 0.154], 0.102, 0xcb914a, kit.metal, 12, 0.58)
      for (let i = 0; i < 4; i++) {
        const a = 0.5 * Math.PI * i
        kit.soft(
          [Math.sin(a) * 0.19, Math.cos(a) * 0.19, 0],
          [0.145, 0.355, 0.056],
          0xc39256,
          0.026,
          [0, 0.474 * s, -a, 'ZXY'],
          kit.metal,
        )
      }
    }),
  )
  const rudders = sides.map((s) =>
    pivot(root, '舵', [s * 0.98, -0.665, 14.019], (kit) => {
      kit.box([0, 0, 0.123], [0.065, 0.656, 0.506], 0x792e28)
    }),
  )
  const helm = bridgeInterior(root, k, pivot)
  k.finish()
  function update(dt, speed = 0, rudder = 0) {
    radar.rotation.y += dt * 1.72
    screws.forEach((p, i) => {
      p.rotation.z += dt * speed * 7 * sides[i]
      rudders[i].rotation.y = rudder * 0.56
    })
    helm(speed, rudder)
  }
  update(0)
  return { root, update }
}
