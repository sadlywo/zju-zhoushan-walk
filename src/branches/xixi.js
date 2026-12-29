import * as T from 'three'
import { courtFor } from '../court.js'
import { local, random } from '../kit.js'
import data from './xixi.json' with { type: 'json' }

// X points east and Z south. Court, ball and spawn share the same frame.
const { PI } = Math
const court = courtFor(data.sports.find((p) => p.kind === 'basketball'))
const stops = [
  ['西溪南门', 47.4, 380.5, 0.144, undefined, -0.055, 'south'],
  ['世纪之光', 41, 311, 0.108, undefined, 0.097, 'century'],
  ['田家炳书院', 92, 186, 1.26, undefined, 0.14, 'academy'],
  ['图书馆南楼', 34, 151, 0.04, undefined, 0.227, 'library'],
  ['教学主楼', 100, 137, 0.835, undefined, 0.23, 'main'],
  ['西二教学楼', 3, 296, -1.3, undefined, 0.136, 'west'],
  ['田径运动场', -87, -120, -1.83, undefined, -0.12, 'track'],
  ['北园', -319, -248, -0.03, undefined, -0.06, 'north'],
  ['北园篮球场', ...court.start, undefined, -0.095, 'basketball'],
  ['图书馆北楼', 7, -12, 2.694, undefined, 0.228, 'stacks'],
]

const clearings = [
  [45, 371, 22],
  [43, 350, 10],
  [42, 332, 8],
  [40, 314, 11],
  [39.3, 295, 14],
  [89, 182, 16],
  [106, 178, 14],
  [103, 138, 14],
  [29, 107, 17],
  [31, 128, 13],
  [34, 145, 13],
  [-7, 290, 12],
  [16, -4, 14],
  [-319, -253, 12],
  ...stops.map(([, x, z]) => [x, z, 8]),
]

const sides = [-1, 1]
const granite = 0xb99c89,
  trim = 0xe5decb,
  ink = 0x31373c,
  umber = 0x754442

// Local coordinates are in metres relative to each entrance or wing.
function frame(kit, x, z, rotation) {
  const point = (u, v) => local(x, z, rotation, u, v)
  return {
    point,
    block(u, y, v, w, h, d, mat, tint, shadow = true) {
      const [a, b] = point(u, v)
      kit.box(a, y, b, w, h, d, mat, rotation, tint, shadow)
    },
    solid(u, v, w, d, height) {
      kit.obstacle(...point(u, v), w, d, rotation, height)
    },
    text(label, u, y, v, w, h, style, back = false) {
      const [a, b] = point(u, v)
      kit.sign(label, a, y, b, w, h, rotation + (back ? PI : 0), style)
    },
    pole(u, y, v, r, base, h, color) {
      const [a, b] = point(u, v)
      kit.cylinder(a, y, b, r, base, h, color, 14)
    },
  }
}

// 2019 entrance photograph, looking north from Tianmushan Road.
// https://commons.wikimedia.org/wiki/File:201907_Gate_of_ZJU_Xixi_Campus.jpg
function southGate(kit, plant) {
  const { point, block, pole, text, solid } = frame(kit, 45, 369, 0.059)
  // Granite paving broken into staggered, subtly varied slabs.
  block(0, 0.005, 2.06, 41.5, 0.078, 29.9, 0x776f69, undefined, false)
  const rand = random(1997)
  for (let j = -12; j <= 16; j++) {
    for (let i = -10; i <= 10; i++) {
      const end = j % 2 && i === 10
      const tone = [0xc8b9aa, 0xd2c4b9, 0xd9cdc1, 0xcec0b4][Math.floor(rand() * 4)]
      block(
        i * 1.97 + (j % 2 ? (end ? 0.49 : 0.985) : 0),
        0.025,
        j * 1.03,
        end ? 0.964 : 1.949,
        0.06,
        1.012,
        kit.stone,
        tone,
        false,
      )
    }
  }
  block(0, 1.61, 0, 12.45, 3.2, 0.79, 0x5f504b)
  for (let i = -4; i <= 4; i++)
    block(1.38 * i, 1.63, 0, 1.372, 3.22, 0.84, kit.stone, i % 2 ? 0x987163 : 0x997365)
  block(0, 3.255, 0, 12.5, 0.055, 0.89, granite)
  text('浙江大学', 0, 1.952, 0.45, 9.74, 2.03)
  text('求是创新', 0, 1.72, -0.45, 6.4, 1.4, 'gold', true)
  block(0, 0.13, 1.17, 12.1, 0.23, 1.45, 0xc6b4a0)
  solid(0, 0.74, 12.45, 2.35, 3.26)
  for (let i = -29; i <= 29; i++) {
    plant(...point(i * 0.197, 0.98), 0.58, 0.36, 'green')
    for (let j = 0; j < 3; j++) {
      const u = i * 0.2 + rand() * 0.083,
        v = 1.33 + j * 0.203
      plant(...point(u, v), 0.421 - j * 0.038, 0.183, 'green')
      for (let k = 0; k < 3; k++)
        plant(
          ...point(u + rand() * 0.17 - 0.085, v + rand() * 0.132),
          0.534 - j * 0.043 + rand() * 0.052,
          0.063,
          j < 2 ? 'red' : 'amber',
        )
    }
  }
  // Globe lamps along the tree-lined path, set back from the vehicle loop.
  const opal = new T.MeshPhongMaterial({ color: 0xfff7e4, emissive: 0x725530, shininess: 72 })
  for (const s of sides) {
    for (const v of [-22, -36, -50, -63]) {
      const u = 7.35 * s
      pole(u, 2.54, v, 0.076, 0.106, 5.04, ink)
      pole(u, 0.42, v, 0.143, 0.261, 0.84, ink)
      block(u, 4.52, v, 1.41, 0.09, 0.09, ink)
      solid(u, v, 0.31, 0.31, 5.5)
      for (const arm of [-1, 0, 1]) {
        const tip = u + arm * 0.65,
          y = arm ? 4.82 : 5.32
        const [x, z] = point(tip, v)
        pole(tip, y - 0.16, v, 0.16, 0.045, 0.24, ink)
        kit.grouped(new T.SphereGeometry(0.227, 10, 8).translate(x, y + 0.086, z), opal)
      }
    }
    pole(4.63 * s, 0.94, 0.9, 0.265, 0.158, 0.48, trim)
    plant(...point(4.63 * s, 0.9), 1.25, 0.31, 'green')
    const u = 15.5 * s
    solid(u, -1, 5.6, 5.9, 5.4)
    block(u, 1.6, -1, 5.58, 3.2, 5.9, kit.glass)
    block(u, 0.48, -1, 5.65, 0.93, 5.92, kit.stone, granite)
    block(u, 3.5, -1, 8.9, 0.32, 8.4, ink)
    for (let i = -4; i <= 4; i++) block(u + i, 4.18, -1, 0.992, 1.24, 8.56, kit.stone, 0xe2d2bf)
    for (const n of sides) {
      block(u + n * 2.76, 2.8, 1.8, 0.48, 5.6, 0.46, kit.stone, 0xb49d89)
      for (let i = -2; i <= 2; i++) {
        block(u + n * 2.81, 2.2, i - 1, 0.076, 2.5, 0.07, ink)
        block(u + i, 2.2, n * 2.97 - 1, 0.065, 2.5, 0.08, ink)
      }
      block(u, 2.68, n * 2.97 - 1, 5.6, 0.081, 0.085, ink)
    }
    block(u, 1.58, 2.04, 1.37, 2.98, 0.13, ink)
    block(u, 1.68, 2.13, 1.23, 2.66, 0.07, kit.glass)
    text(s < 0 ? '天目山路148号' : '西溪校区', u, 4.18, 3.31, s < 0 ? 5.72 : 4.02, 0.77, 'white')
    for (let k = -6; k <= 6; k++)
      block(9.11 * s + k * 0.35, 0.064, 3.1, 0.34, 0.067, 0.41, k % 2 ? 0xe5b43f : ink)
  }
}

// The two curled zeroes and the open book silhouette are modelled in relief.
// https://www.zju.edu.cn/2016/1209/c32810a1515540/page.htm
// Photographs of the sculpture and library: https://www.thepaper.cn/newsDetail_forward_18656595
function century(kit, plant) {
  const x = 39.3,
    z = 294.9
  const { pole, block, solid, text } = frame(kit, x, z, 0)
  pole(0, 0.087, 0, 6, 6, 0.125, 0xeaded4)
  block(0, 0.19, 0, 6.2, 0.14, 4.62, 0xb07c60)
  block(0, 0.27, 0, 5.92, 0.09, 4.34, 0xe5d1b6)
  block(0, 0.47, 0, 4.05, 0.34, 2.39, 0x835244)
  block(0, 1.36, 0, 3.77, 1.53, 2.09, kit.stone, 0x9d513f)
  solid(0, 0, 4, 2.46, 8)
  text('世 纪 之 光', 0, 1.68, 1.07, 2.89, 0.44, 'white')
  text('1897 — 1997', 0, 1.09, 1.07, 1.83, 0.22, 'white')
  for (let j = 0; j < 86; j++) {
    const a = (j * PI) / 43
    if (Math.abs(Math.sin(a)) < 0.25) continue
    const add = (r, y, scale, color) => plant(x + Math.sin(a) * r, z + Math.cos(a) * r, y, scale, color)
    add(5.95, 0.42, 0.46, 'green')
    add(5.78, 0.74, 0.27, j % 3 ? 'amber' : 'red')
  }
  const metal = new T.MeshPhongMaterial({
    color: 0xdfdcd5,
    specular: 0xeeeeee,
    envMap: kit.glass.envMap,
    combine: T.MixOperation,
    reflectivity: 0.63,
    shininess: 100,
  })
  for (const s of sides) {
    const curl = new T.TorusGeometry(0.82, 0.435, 12, 44)
    const p = curl.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i)
      const tip = Math.pow(Math.max(0, -u / 1.255), 6)
      p.setXYZ(i, u * (s < 0 ? 1.14 : 1) - tip * 0.58, v * 0.84 + u * 0.13 + tip * 0.41, p.getZ(i) * 1.5)
    }
    curl.computeVertexNormals()
    curl.rotateY(0.25).translate(x + s * 0.28, 4.03 - s * 0.97, z)
    kit.grouped(curl, metal)
  }
  // Curved, tapering silver pages. Elliptic sections follow each centreline.
  function page(points, widths) {
    const spine = new T.CatmullRomCurve3(points.map(([u, y, v]) => new T.Vector3(x + u, y, z + v)))
    const tube = new T.TubeGeometry(spine, 40, 1, 12, false)
    const p = tube.attributes.position
    for (let i = 0; i <= 40; i++) {
      const u = i / 40,
        c = spine.getPointAt(u)
      const f = u * (widths.length - 1),
        n = Math.floor(f)
      const w = T.MathUtils.lerp(widths[n], widths[n + 1] ?? widths[n], f - n)
      for (let j = 0; j <= 12; j++) {
        const k = i * 13 + j
        p.setXYZ(
          k,
          c.x + (p.getX(k) - c.x) * w,
          c.y + (p.getY(k) - c.y) * w,
          c.z + (p.getZ(k) - c.z) * w * 1.5,
        )
      }
    }
    tube.computeVertexNormals()
    kit.grouped(tube, metal)
  }
  page(
    [
      [-2.74, 5.92, 0.38],
      [-1.6, 5.77, 0.4],
      [0, 6.66, 0],
      [2.19, 6.83, -0.1],
      [3.32, 8.03, -0.6],
    ],
    [0.03, 0.26, 0.28, 0.44, 0.04],
  )
  page(
    [
      [-0.45, 5.88, 0.24],
      [-0.62, 6.71, 0.23],
      [-1.8, 7.46, 0],
      [-2.71, 8.24, 0],
      [-3.06, 9.96, -0.23],
    ],
    [0.08, 0.24, 0.26, 0.17, 0.055],
  )
}

function academicBuildings(kit, plant, detailed) {
  // Local façade facing +Z, with independent rear windows and roof edges.
  function wing(x, z, w, d, rot, floors, style) {
    const { block, solid } = frame(kit, x, z, rot)
    const old = style === 'west',
      library = style === 'library',
      tower = style === 'tower'
    if (library && detailed) {
      solid(0, 0, w, d, floors === 9 ? 38.3 : w > 20 ? 22.2 : 26)
      return
    }
    const h = 3.78 * floors + 0.65
    const face = old ? 0xf3d18c : library ? new T.Color(1.45, 1.56, 1.63) : tower ? 0xb0bec3 : 0xead8bb
    block(0, h / 2, 0, w, h, d, kit.stone, face)
    block(0, 0.41, 0, w + 0.17, 0.82, d + 0.17, 0x787875)
    solid(0, 0, w, d, h)
    if (old) block(0, 2.38, 0, w + 0.05, 3.11, d + 0.05, umber)
    for (const s of sides) {
      const n = Math.max(2, Math.floor(w / (library ? 3.18 : 3.87)))
      const spacing = (w - 1) / n
      for (let i = 0; i < n; i++) {
        const u = spacing * (i - (n - 1) / 2)
        for (let j = 0; j < floors; j++) {
          const y = 2.52 + j * 3.78,
            width = spacing * (tower ? 0.91 : old ? 0.5 : 0.71)
          block(u, y, s * (d / 2 + 0.056), width, old ? 2.44 : 2.23, 0.12, kit.glass)
          if (!tower) {
            block(u, y - 1.18, s * (d / 2 + 0.12), width + 0.21, 0.133, 0.31, trim)
            block(u, y, s * (d / 2 + 0.133), 0.086, 2.26, 0.063, old ? ink : trim)
          }
          if (old) block(u, y + 0.45, s * (d / 2 + 0.15), width, 0.095, 0.11, ink)
        }
      }
      for (let j = 0; j < floors; j++) {
        const y = 2.54 + j * 3.78
        for (let v = -d / 2 + 2; v < d / 2 - 1.5; v += 3.86)
          block(s * (w / 2 + 0.056), y, v, 0.12, 2.12, 1.83, kit.glass)
      }
    }
    block(0, h + 0.05, 0, w + 1.56, 0.41, d + 1.56, trim)
    if (library || old) kit.roof(x, h + 0.54, z, w + 1.86, d + 1.86, 1.95, rot)
    else {
      block(0, h + 0.32, 0, w + 1.2, 0.14, d + 1.2, ink)
      block(0, h + 1.35, -d * 0.17, w * 0.31, 2.25, d * 0.39, 0xc5c4bd)
      for (let j = 1; j <= floors; j++) block(0, j * 3.78 + 0.42, 0, w + 0.56, 0.25, d + 0.56, trim)
    }
    if (tower) {
      for (const s of sides)
        for (let i = -3; i <= 3; i++) block((i * w) / 7, h / 2, s * (d / 2 + 0.18), 0.34, h, 0.6, 0xe2e6e6)
    }
  }

  function portico(x, z, rot, label, w, height, style) {
    const { block, pole, solid, text, point } = frame(kit, x, z, rot)
    const lib = style === 'library'
    block(0, height, 1.96, w, 0.66, 4.3, trim)
    block(0, height + 0.41, 1.96, w + 0.39, 0.22, 4.56, lib ? ink : granite)
    for (let i = 0; i < 6; i++)
      block(0, 0.135 + i * 0.12, 3.05 - i * 0.23, w - 0.7, 0.2, 6.08 - i * 0.46, kit.stone)
    for (const j of [-3, -1, 1, 3]) {
      const u = j * w * 0.132
      if (style === 'west') pole(u, height / 2, 3.2, 0.39, 0.43, height, trim)
      else block(u, height / 2, 3.2, 0.67, height, 0.67, kit.stone, 0xfff7e8)
      block(u, 1, 3.2, 0.87, 0.6, 0.87, trim)
    }
    for (let j = -1; j <= 1; j++) {
      block(j * w * 0.264, 2.42, 0.27, w * 0.204, 3.51, 0.35, ink)
      for (const s of sides) block((j * 0.264 + s * 0.05) * w, 2.42, 0.465, w * 0.092, 3.4, 0.09, kit.glass)
    }
    solid(0, 3, w, 6.12, height + 0.4)
    block(0, height - 0.34, 4.17, 5.87, 1.38, 0.28, 0x422d26)
    text(label, 0, height - 0.34, 4.335, lib ? 3.77 : 5.38, 1.16)
    for (const s of sides) {
      const u = s * (w / 2 + 1.62)
      block(u, 0.49, 2.15, 3.18, 0.94, 4.23, kit.stone)
      solid(u, 2.15, 3.18, 4.23, 1.4)
      for (let i = 0; i < 15; i++)
        plant(...point(u + ((i % 3) - 1), 0.52 + Math.floor(i / 3) * 0.79), 1.23, 0.74, 'green')
    }
  }

  // Separate the two low wings from the nine-storey axial book tower.
  const r = 0.063758
  for (const s of sides) {
    wing(...local(26.53, 82.32, r, 23 * s + 1, -2.2), 27.7, 15.8, r, 6, 'library')
    wing(...local(26.53, 82.32, r, 43.7 * s, -0.4), 15.7, 20.5, r, 6, 'library')
  }
  wing(28, 82, 21.6, 24.5, r, 9, 'library')
  const top = frame(kit, 28, 82, r)
  if (detailed) {
    top.solid(0, 14.5, 16.6, 4.56, 6.5)
    top.text('圖書館', 0, 5.18, 15.48, 2.64, 0.86, 'gold')
    for (const side of sides) {
      const x = side * 9.45
      top.solid(x, 14.52, 2.3, 4.58, 1.54)
      for (let row = 0; row < 5; row++) {
        for (const dx of sides) plant(...top.point(x + dx * 0.42, 12.9 + row * 0.8), 1.73, 0.7, 'green')
      }
    }
  } else {
    top.block(0, 36.89, 0, 13.1, 4.31, 16.6, kit.stone, new T.Color(1.45, 1.56, 1.63))
    for (let i = -4; i <= 4; i++) top.block(i * 1.36, 37.03, 8.36, 0.74, 2.47, 0.14, kit.glass)
    kit.roof(28, 39.4, 82, 16.5, 19, 1.87, r)
    for (const i of [-3, -1, 1, 3]) top.block(i * 2.11, 20.21, 12.52, 0.52, 28.4, 0.59, 0xefefeb)
    portico(...top.point(0, 12.23), r, '图书馆', 17.1, 5.88, 'library')
  }

  // West II: ochre render above a red plinth, projecting round-column porch.
  const west = 0.05059
  wing(-21.62, 290.9, 48, 14.2, west - PI / 2, 4, 'west')
  wing(-67.6, 303.11, 78.5, 16.55, west, 3, 'west')
  wing(-54.13, 273.61, 50.9, 10.51, west, 3, 'west')
  portico(-14.48, 290.5, west + PI / 2, '西二教学楼', 10.7, 4.56, 'west')

  // Two narrow open courtyards separate the academy's wings.
  const a = 0.027181
  wing(120.22, 178.58, 33.49, 21.22, a - PI / 2, 7, 'academy')
  wing(154.22, 184.03, 51.02, 10.68, a, 5, 'academy')
  wing(154.95, 161.11, 50.04, 10.08, a, 4, 'academy')
  for (const x of [136, 155, 174]) wing(x, 172.3, x === 155 ? 5.55 : 11, 13.85, a, 4, 'academy')
  portico(109.58, 178.98, a - PI / 2, '田家炳书院', 12.55, 5.34, 'academy')

  const m = 0.068088
  wing(141.42, 86, 76.2, 22.6, m, 9, 'tower')
  wing(122.3, 106.15, 36.28, 20.13, m, 5, 'tower')
  wing(160.6, 113.13, 39.14, 36.7, m, 4, 'tower')
  portico(122.43, 116.2, m, '教学主楼', 12.8, 5.1, 'tower')
}

function build(kit, scene, detailed) {
  const rand = random(19970503)
  const leaves = {}
  const palette = {
    green: [0x36552a, 0x596f32, 0x2f532c],
    red: [0x9f2236, 0xd53546, 0xb12a36],
    amber: [0xffbb43, 0xf2862d, 0xffebae],
  }
  function plant(x, z, y, r, color) {
    const c = palette[color][Math.floor(rand() * 3)]
    const mat = (leaves[c] ??= new T.MeshLambertMaterial({ color: c, flatShading: true }))
    const g = new T.IcosahedronGeometry(r, 0).rotateY(rand() * PI)
    kit.grouped(g.scale(1, 0.73 + rand() * 0.26, 1).translate(x, y, z), mat)
  }
  southGate(kit, plant)
  century(kit, plant)
  academicBuildings(kit, plant, detailed)
}

export const xixi = {
  id: 'xixi',
  name: '西溪校区',
  data,
  stops,
  build,
  clearings,
  decks: [{ center: local(45, 369, 0.059, 0, 2.06), w: 41.5, d: 29.9, y: 0.055, angle: 0.059 }],
}
