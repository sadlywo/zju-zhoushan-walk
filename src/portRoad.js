import { BoxGeometry, MeshLambertMaterial } from 'three'
import { local, random, PI } from './kit.js'
import { coastlineAt, portRoads, quayAngle, worldPoint } from './harbor.js'

// Each road is measured along its centreline. Keep the paint, shelters and
// signs in this same frame, including the last bend into the wharf car park.
function sections({ points, width }) {
  return points.slice(1).map(([u, v], index) => {
    const [x, z] = points[index]
    const length = Math.hypot(u - x, v - z)
    const angle = Math.atan2(u - x, v - z)
    const at = (side, along) => local(x, z, angle, side, along)
    return { at, length, angle, width }
  })
}

function wayfinding(kit, road, along, reverse, arrow, next, destination) {
  const { angle, width, at } = road
  const facing = angle + (reverse ? 0 : PI)
  const [x, z] = at((reverse ? 1 : -1) * (width / 2 + 1.2), along)
  const wharf = destination === '惠民桥码头'
  const [px, pz] = local(x, z, facing, 0, 0.1)
  kit.cylinder(x, 1.94, z, 0.083, 0.102, 3.88, 0xa6b1b6, 10)
  kit.obstacle(x, z, 0.19, 0.19, facing, 3.9)
  kit.box(x, 3.65, z, 4.54, 1.58, 0.14, 0x697b86, facing)
  kit.poster(px, 3.65, pz, 4.5, 1.55, facing, (g, w, h) => {
    g.scale(w / 900, h / 310)
    g.fillStyle = '#0853a8'
    g.fillRect(0, 0, 900, 310)
    g.fillStyle = g.strokeStyle = '#f6fcff'
    g.lineWidth = 6
    g.strokeRect(10, 10, 880, 290)
    g.textAlign = 'center'
    g.font = 'bold 95px "Microsoft YaHei", sans-serif'
    g.fillText(destination, 548, 157)
    g.font = 'bold 31px Arial, sans-serif'
    g.fillText(wharf ? 'HUIMINQIAO WHARF' : 'ZJU SOUTH GATE', 548, 213)
    g.font = 'bold 42px "Microsoft YaHei", sans-serif'
    g.fillText(next, 548, 272)
    g.translate(144, 148)
    g.rotate((arrow * PI) / 2)
    g.beginPath()
    g.moveTo(0, -94)
    g.lineTo(86, -2)
    g.lineTo(26, -2)
    g.lineTo(26, 89)
    g.lineTo(-26, 89)
    g.lineTo(-26, -2)
    g.lineTo(-86, -2)
    g.fill()
  })
}

function shelter(kit, bench, road, along, stop) {
  const [x, z] = road.at(-road.width / 2 - 2.64, along)
  const rot = road.angle + PI / 2
  const pos = (u, v) => local(x, z, rot, u, v)
  function block(u, y, v, w, h, d, color) {
    const [a, b] = pos(u, v)
    kit.box(a, y, b, w, h, d, color, rot)
  }
  const frame = 0x244b53
  block(0, 0.09, 0, 8.6, 0.12, 2.8, 0xc7c5be)
  block(0, 2.89, 0, 8.8, 0.26, 2.93, frame)
  block(0, 2.64, 0.98, 8.52, 0.07, 0.18, 0xf2ecd0)
  block(0, 1.53, -0.85, 7.9, 2.02, 0.065, 0x7897a6)
  for (const u of [-3.9, -1.3, 1.3, 3.9]) block(u, 1.46, -0.75, 0.13, 2.84, 0.19, frame)
  kit.obstacle(...pos(0, -0.79), 8, 0.29, rot, 2.95)
  bench(...pos(-2.6, -0.05), rot)
  bench(...pos(0, -0.05), rot)
  const [a, b] = pos(2.6, -0.68)
  kit.poster(a, 1.59, b, 2.39, 1.68, rot, (g, w, h) => {
    g.fillStyle = '#f5f7e8'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#146563'
    g.fillRect(0, 0, w, 100)
    g.textAlign = 'center'
    g.font = 'bold 52px "Microsoft YaHei", sans-serif'
    g.fillStyle = 'white'
    g.fillText(stop, w / 2, 67)
    g.font = 'bold 25px "Microsoft YaHei", sans-serif'
    g.fillStyle = '#21555b'
    g.fillText('沿线导览', w / 2, 153)
    const stops = ['浙大南门', '浙大路', '惠飞路', '惠民桥码头']
    g.fillRect(62, 205, w - 124, 6)
    stops.forEach((label, i) => {
      const u = 62 + (i * (w - 124)) / 3
      g.fillStyle = stop === label ? '#cc542f' : '#21555b'
      g.beginPath()
      g.arc(u, 208, 11, 0, PI * 2)
      g.fill()
      g.fillText(label, u, i % 2 ? 298 : 258)
    })
  })
}

export function buildPortRoad({
  kit,
  plane,
  strip,
  tree,
  lamp,
  bench,
  flora,
  asphalt,
  paving,
  sidewalk,
  stripe,
  curb,
}) {
  const rand = random(7287)
  const yellow = new MeshLambertMaterial({ color: 0xf0b546 })
  const routes = portRoads.map(sections)
  const [avenue, university, huifei, huading, dock, west] = routes
  const reserved = []
  function sign(road, along, reverse, turn, name, dest = '惠民桥码头') {
    reserved.push(road.at((reverse ? 1 : -1) * (road.width / 2 + 1.2), along))
    wayfinding(kit, road, along, reverse, turn, name, dest)
  }
  function stop(road, along, label) {
    reserved.push(road.at(-road.width / 2 - 2.64, along))
    shelter(kit, bench, road, along, label)
  }
  const home = '浙大南门'
  const gate = { angle: 0, width: 12, at: (u, v) => [-3 + u, 300 + v] }
  sign(gate, 30, false, -1, '海天大道')
  sign(avenue[0], 216, false, 0, '海天大道')
  sign(avenue[0], 570, false, 1, '浙大路')
  sign(university[1], 36, false, 1, '惠飞路')
  sign(huifei[1], 193, false, 0, '惠飞路')
  sign(huifei[3], 35, false, -1, '华定路')
  sign(avenue[0], 37, true, -1, '西侧支路')
  sign(west[5], 11, false, 1, '惠飞路')
  sign(huading[4], 8, false, -1, '码头引道')
  sign(huading[0], 39, true, 1, '惠飞路', home)
  sign(huifei[2], 42, true, -1, '西侧支路', home)
  sign(west[0], 36, true, 1, '海天大道', home)
  sign(university[0], 39, true, -1, '海天大道', home)
  sign(avenue[0], 246, true, 1, '南门', home)
  stop(avenue[0], 284, '浙大南门')
  stop(university[0], 47, '浙大路')
  stop(huifei[1], 76, '惠飞路')

  function crossing({ at, angle, width }, atMetre) {
    for (let x = 0.51 - width / 2; x < width / 2 - 0.27; x += 0.87)
      plane(...at(x, atMetre), 0.44, 3.6, 0.085, stripe, angle)
  }
  for (const [i, { points, width }] of portRoads.entries()) {
    const road = routes[i]
    strip(points, width + 7.8, 0.045, i < 3 ? sidewalk : paving)
    strip(points, width + 0.56, 0.059, curb)
    strip(points, width, 0.073, asphalt)
    // Fill the corners where two different centreline strips meet.
    const [x, z] = points[0]
    plane(x, z, width + 5.8, width + 5.8, 0.043, paving)
    plane(x, z, width, width, 0.072, asphalt)
    crossing(road[0], 11.5)
    if (road !== dock && road !== west) crossing(road.at(-1), road.at(-1).length - 10.5)
    for (const part of road) {
      const { at, angle, length } = part
      const first = part === road[0]
      const last = part === road.at(-1)
      const start = first ? 15 : road === huifei && part === huifei[2] ? 12 : 0
      const end = length - (last ? 14 : part === huifei[1] ? 12 : 0)
      const spans =
        road === avenue
          ? [
              [start, 108],
              [173, end],
            ]
          : [[start, end]]
      for (const [a, b] of spans) {
        if (b <= a) continue
        const full = (n, w, material) => plane(...at(n, (a + b) / 2), w, b - a, 0.082, material, angle)
        for (const s of [-1, 1]) {
          full(s * (width / 2 - 0.22), 0.11, stripe)
          if (width < 12) continue
          full(s * 0.176, 0.124, yellow)
          for (let m = a + 2.5; m < b - 1.7; m += 8)
            plane(...at((s * width) / 4, m), 0.14, 3.45, 0.082, stripe, angle)
        }
        if (width < 12) full(0, 0.15, yellow)
      }
      for (const s of [-1, 1]) {
        for (let m = s === 1 ? 12 : 18; m < length - 7; m += 14) {
          const [u, v] = at(s * (width / 2 + 2.86), m)
          if (u + v > 1042 || (u > -74 && u < 121 && v > 347 && v < 495)) continue
          if (road === avenue && Math.abs(u + 3) < 42) continue
          if (road === avenue && u > 147 && u < 218 && v > 347) continue
          if (reserved.some(([a, b]) => Math.hypot(a - u, b - v) < 7.3)) continue
          if (Math.round(m / 14) % 3 === 0) lamp(u, v, angle - (s * PI) / 2)
          else {
            tree(u, v, 5.9 + rand() * 2.5, rand() < 0.12 ? 'autumn' : 'camphor')
            if (rand() < 0.52) flora.shrub(u, v, 1.47)
          }
        }
      }
    }
  }
  crossing(avenue[0], 111.5)
  crossing(avenue[0], 169.5)
  crossing(huifei[1], huifei[1].length - 9)
  // Continue the pedestrian axis from the south gate through both carriageways.
  for (let j = -7; j <= 7; j++) plane(-3, 341 + j * 0.89, 5.2, 0.47, 0.085, stripe)
  // Set the gates behind the footway. Each driveway stops at the gate, so
  // the private industrial lots read separately from the two public routes.
  const yards = [
    [avenue[0], -1, 377, 28],
    [avenue[0], -1, 438, 36],
    [avenue[0], -1, 533, 53],
    [huifei[0], -1, 120, 38],
    [huifei[1], 1, 63, 47],
    [huifei[1], -1, 113, 26],
    [huifei[1], 1, 201, 39],
    [west[1], -1, 45, 30],
    [west[1], -1, 112, 32],
    [huading[0], 1, 39, 49],
    [huading[1], -1, 23, 40],
    [huading[5], -1, 31, 37],
  ]
  for (const [road, s, m, depth] of yards) {
    const rot = road.angle + (s * PI) / 2
    const offset = road.width / 2 + 4.75
    const [u, v] = road.at(s * offset, m)
    const pad = (side, k, w, h, d, color) => {
      const [a, b] = local(u, v, rot, side, 0)
      kit.box(a, k, b, w, h, d, color, rot)
    }
    plane(...local(u, v, rot, 0, depth / 2), 10.4, depth + 1, 0.033, paving, rot)
    for (const t of [-1, 1]) {
      pad(5.4 * t, 1.26, 0.74, 2.52, 0.74, 0x777b7a)
      pad(5.4 * t, 2.57, 0.87, 0.18, 0.87, 0xe9debf)
      pad(10.7 * t, 0.45, 10, 0.9, 0.39, 0x979f9f)
      pad(10.7 * t, 1.25, 10, 0.89, 0.1, 0x3b575e)
      for (let i = 0; i < 4; i++) flora.shrub(...local(u, v, rot, (7 + i * 2.1) * t, 1.1), 2.5)
      for (let i = 0; i < 3; i++)
        flora.tree(...local(u, v, rot, t * 8.4, 6 + i * 6), 5 + rand() * 4, 'camphor')
    }
    pad(0, 1.01, 10.25, 0.18, 0.14, 0xf3f2eb)
    for (let i = -4; i <= 4; i++) pad(i, 1.01, 0.44, 0.19, 0.16, 0xb44534)
  }
  buildStreets(kit, plane, paving, flora, rand)
  westYards(kit, strip, asphalt, paving, stripe, flora, rand)
}

// Main blocks follow the industrial plots on either side of Huading Rd.
// The small frontage buildings and service yards are representative infill.
function buildStreets(kit, plane, paving, flora, rand) {
  const { box, cylinder } = kit
  const slate = 0x495964
  const steel = 0x708a9a
  const cream = 0xede7da
  const paints = [0xcfd9df, 0xe2dbce, 0xd9dbd7, 0xe8e2d5]
  function property(x, z, angle) {
    return (u, y, v, w, h, d, color) => {
      const [a, b] = local(x, z, angle, u, v)
      box(a, y, b, w, h, d, color, angle)
    }
  }
  // Facades point toward the street. Keep the glazing and facade bands
  // in the existing neighbourhood batches, even on the distant shore.
  const blocks = [
    [184, 396, 82, 39, 5, PI],
    [293, 404, 91, 43, 4, PI],
    [385, 422, 64, 44, 6, PI + 0.18],
    [184, 497, 64, 29, 3, 0.35],
    [87, 548, 56, 37, 4, 0.35],
    [-76, 597, 34, 29, 5, 0.64],
    [-151, 448, 54, 32, 4, 1.49],
    [-131, 523, 48, 34, 3, 1.27],
    [-169, 724, 33, 23, 3, 1.65],
    [-160, 778, 45, 36, 4, 1.65],
    [-94, 864, 39, 26, 3, 1.05],
    [-48, 904, 29, 23, 2, 1.79],
    [47, 744, 67, 28, 3, 3.49],
    [23, 800, 28, 24, 2, -1.47],
    [75, 849, 77, 30, 3, -1.46],
    [278, 716, 52, 27, 4, 3.41],
  ]
  for (const [x, z, w, d, floors, angle] of blocks) {
    const B = property(x, z, angle)
    const h = floors * 3.56
    const wall = paints[Math.floor(rand() * paints.length)]
    plane(x, z, w + 11, d + 14, 0.024, paving, angle)
    B(0, h / 2, 0, w, h, d, wall)
    B(0, h, 0, w + 0.94, 0.45, d + 0.94, slate)
    B(-w * 0.24, h + 1.38, -1, 9.2, 2.7, 6.8, wall)
    B(-w * 0.24, h + 2.78, -1, 9.5, 0.2, 7.1, slate)
    for (let i = 0; i < floors; i++) {
      const y = i * 3.56 + 2.03
      const glass = i % 2 ? 0x425b68 : 0x385566
      B(0, y, 0, w - 2.8, 1.75, d + 0.13, glass)
      B(0, y, 0, w + 0.13, 1.75, d - 4.5, glass)
      B(0, y - 1, 0, w + 0.34, 0.21, d + 0.34, 0xaaaea9)
    }
    const bays = Math.round(w / 5)
    for (let i = 1; i < bays; i++) B((i / bays - 0.5) * w, h / 2, 0, 0.45, h, d + 0.28, wall)
    for (let i = 4; i < d - 3; i += 4.2) B(0, h / 2, i - d / 2, w + 0.29, h, 0.42, wall)
    B(0, 1.54, d / 2, 5.8, 3.08, 0.32, slate)
    B(0, 3.3, d / 2 + 1.1, 7.5, 0.31, 2.8, 0x365b6a)
    for (const s of [-1, 1]) {
      B(s * 3.2, 1.56, d / 2 + 2, 0.21, 3.12, 0.21, cream)
      for (let j = 0; j < 3; j++)
        flora.shrub(...local(x, z, angle, s * (w / 2 - 3 - j * 1.56), d / 2 + 1.4), 2.2)
    }
  }

  const sheds = [
    [...worldPoint(-73, -113), 46, 28, 9, quayAngle, 0x985344],
    [...worldPoint(-160, -125), 57, 31, 10, quayAngle, 0x728fa3],
    [...worldPoint(-314, -179), 84, 41, 11, quayAngle, 0x7a9eb6],
    [...worldPoint(-408, -211), 71, 34, 9, quayAngle, 0x566f80],
    [-173, 982, 107, 48, 13, 2.64, 0x7a9eb6],
    [-231, 1032, 94, 38, 10, 2.64, 0x607f98],
    [-235, 897, 71, 41, 10, -0.46, 0x995f53],
    [-130, 886, 47, 28, 9, 1.65, 0x7f9295],
    [138, 780, 69, 42, 11, -1.42, 0x5a7d8d],
    [267, 641, 75, 45, 11, 3.48, 0x44647a],
    [353, 583, 83, 34, 12, 3.48, 0x9e5848],
    [416, 546, 48, 24, 9, 3.48, 0x7a9eb6],
  ]
  for (const [x, z, w, d, h, angle, roof] of sheds) {
    const B = property(x, z, angle)
    plane(x, z, w + 8, d + 17, 0.026, paving, angle)
    B(0, h / 2, 0, w, h, d, 0xced1c9)
    B(0, 0.8, 0, w + 0.24, 1.6, d + 0.24, steel)
    B(0, h - 2.5, 0, w + 0.12, 1.5, d + 0.12, 0x476575)
    B(0, h, 0, w + 1.55, 0.55, d + 1.55, roof)
    for (let u = -w / 2 + 3; u < w / 2 - 2; u += 6) {
      B(u, h / 2, 0, 0.29, h, d + 0.44, cream)
      B(u, h + 0.31, 0, 0.17, 0.17, d + 1.4, steel)
    }
    for (const s of [-1, 1]) {
      B(0, h + 0.53, (s * d) / 4, w - 5, 0.53, 2.4, 0xc3dbe1)
      const u = s * w * 0.24
      B(u, 2.89, d / 2, 7.3, 5.78, 0.63, slate)
      B(u, 2.68, d / 2 + 0.35, 6.54, 5.36, 0.12, 0x8e9ca4)
      B(u, 5.95, d / 2 + 1.48, 8.32, 0.28, 3.74, roof)
      for (let j = 1; j < 8; j++) B(u, 0.65 * j, d / 2 + 0.44, 6.52, 0.045, 0.06, steel)
    }
  }
  // Corrugated freight boxes and storage tanks beside the approach road.
  const colors = [0xb95336, 0x335e81, 0x568582, 0xb18939, 0x974337]
  for (const [x, z, angle] of [
    [-66, 957, 2.84],
    [51, 893, -1.53],
    [190, 684, 0.36],
    [...worldPoint(-228, -139), quayAngle],
    [...worldPoint(-389, -156), quayAngle],
  ]) {
    const B = property(x, z, angle)
    plane(x, z, 39, 23, 0.026, paving, angle)
    for (let i = 0; i < 4; i++) {
      const v = i * 3.6 - 5.4
      for (let j = 0; j < (i === 3 ? 1 : 2); j++) {
        const y = 1.32 + j * 2.6
        B(7, y, v, 12.1, 2.56, 2.46, colors[Math.floor(rand() * colors.length)])
        B(7, y + 1.18, v, 12.2, 0.11, 2.53, slate)
        for (const s of [-1, 1]) B(13.1, y, v + s * 0.66, 0.08, 2.41, 0.09, cream)
      }
    }
    for (const s of [-1, 1]) {
      const [u, v] = local(x, z, angle, -10, s * 5.1)
      cylinder(u, 4.65, v, 4, 4, 9.3, 0xd6dadd, 20)
      cylinder(u, 9.83, v, 1.24, 4.03, 1.08, 0xa6b1b6, 20)
      cylinder(u, 6.8, v, 4.035, 4.035, 0.66, 0x3d778b, 20)
    }
  }
  // The dark stand between the curve in Huifei Rd and the dock buildings.
  for (const [x, z, w, d] of [
    [85, 680, 78, 33],
    [-190, 622, 83, 120],
    [168, 726, 53, 42],
  ]) {
    for (let i = 0; i < 35; i++) {
      const u = x + (rand() - 0.5) * w
      const v = z + (rand() - 0.5) * d
      flora.tree(u, v, 6 + rand() * 8.5, i % 3 ? 'camphor' : 'pine')
    }
  }
}

// Service road and handling apron follow the seawall behind the west berth.
// Coordinates here are in the wharf's frame, with negative v inland.
function westYards(kit, strip, asphalt, paving, stripe, flora, rand) {
  const steel = 0x364854
  const yellow = 0xe6a133
  const white = 0xeae6db
  const brace = new MeshLambertMaterial({ color: yellow })
  const at = (u, inset) => worldPoint(u, coastlineAt(u) - inset)
  const line = [-451, -375, -247, -102, -42]
  // Offset the wider apron a little more on the oblique western stretch:
  // a strip's edges are perpendicular to its tangent, not to the v axis.
  strip(
    line.map((u) => at(u, u <= -375 ? 44 : 42)),
    79,
    0.029,
    paving,
  )
  strip(
    line.map((u) => at(u, 8)),
    8.4,
    0.038,
    asphalt,
  )
  for (const d of [4.45, 11.55])
    strip(
      line.map((u) => at(u, d)),
      0.13,
      0.042,
      stripe,
    )

  function B(u, y, v, w, h, d, color) {
    const [x, z] = worldPoint(u, v)
    kit.box(x, y, z, w, h, d, color, quayAngle)
  }
  for (let u = -447; u < -45; u += 8) {
    const v = coastlineAt(u)
    B(u, 0.047, v - 8, 3.7, 0.01, 0.14, white)
    // Keep the access from the second pontoon clear.
    if (Math.abs(u + 141) < 7) continue
    B(u, 0.44, v - 2.42, 1.86, 0.83, 0.62, steel)
    for (const s of [-1, 1]) B(u + 0.56 * s, 0.47, v - 2.42, 0.37, 0.85, 0.65, yellow)
  }
  const freight = [0xb44d39, 0x2a5278, 0x3e756d, 0xcc9537, 0x924036, 0xb8c2be]
  function container(u, y, v) {
    B(u, y, v, 12.1, 2.54, 2.45, freight[Math.floor(rand() * freight.length)])
    B(u, y + 1.19, v, 12.18, 0.13, 2.49, steel)
    B(u + 4.48, y + 0.5, v + 1.24, 1.82, 0.43, 0.04, white)
    for (const s of [-1, 1]) B(u + 6.08, y, v + s * 0.51, 0.075, 2.32, 0.085, white)
  }
  function gantry(u, v) {
    for (const s of [-1, 1]) {
      const foot = u + 14 * s
      B(foot, 0.13, v, 0.36, 0.19, 38, steel)
      B(foot, 1.1, v, 1.68, 1.19, 12, yellow)
      for (const side of [-1, 1]) {
        B(foot, 0.56, v + side * 4.9, 1.92, 0.77, 2.41, steel)
        const [x, z] = worldPoint(foot, v + side * 2.94)
        const leg = new BoxGeometry(1.17, 13.93, 1.07)
          .rotateX(-side * 0.279)
          .rotateY(quayAngle)
          .translate(x, 7.86, z)
        kit.grouped(leg, brace)
      }
      B(u, 14.96, v + s * 1.05, 34, 1.42, 1.11, yellow)
      B(u, 16.37, v + s * 1.59, 34, 0.09, 0.11, white)
      for (let i = -16; i <= 16; i += 4) B(u + i, 16, v + s * 1.59, 0.08, 0.79, 0.08, white)
    }
    B(u + 10, 13.1, v + 1.47, 2.4, 2.58, 2.43, white)
    B(u + 10, 13.36, v + 1.47, 2.46, 1.59, 2.49, steel)
    B(u, 16.3, v, 4.32, 1.25, 3.12, steel)
    for (const s of [-1, 1]) B(u + s * 1.7, 13, v, 0.075, 5.8, 0.075, steel)
    B(u, 10, v, 11.8, 0.48, 2.06, yellow)
    container(u, 8.46, v)
  }
  for (const u of [-91, -195, -311]) {
    const v = coastlineAt(u) - 39
    gantry(u, v)
    for (const side of [-1, 1])
      for (const n of [7, 20])
        for (const row of [-1, 0, 1]) {
          const levels = 1 + Math.floor(rand() * 3)
          for (let j = 0; j < levels; j++)
            container(u + side * n, 1.34 + j * 2.6, v + row * 3.1 + (n === 7 ? -10 : 3))
        }
  }
  // Parked yard tractors and skeleton trailers on the inland side of the road.
  for (const u of [-84, -119, -161, -229, -277, -348, -425]) {
    const v = coastlineAt(u) - 19
    B(u, 0.93, v, 16, 0.42, 2.5, steel)
    B(u + 6.58, 2.05, v, 2.9, 2.83, 2.55, white)
    B(u + 6.63, 2.63, v, 2.95, 0.98, 2.59, 0x2a424e)
    for (const d of [-6.6, -5, 3.5, 6.7]) B(u + d, 0.6, v, 1, 1.06, 2.7, 0x222429)
    if (rand() > 0.25) container(u - 1.55, 2.42, v)
  }
  // Open-cab forklifts, with paired tines lowered between the stacks.
  for (const u of [-54, -129, -150, -243, -362, -399]) {
    const v = coastlineAt(u) - 33
    B(u, 1.12, v, 3.4, 1.44, 2.18, yellow)
    B(u, 3.23, v, 2.47, 0.18, 2.21, steel)
    for (const s of [-1, 1]) {
      B(u + s * 1.1, 0.61, v, 0.99, 1.04, 2.44, 0x252a2c)
      B(u + s * 0.97, 2.43, v + 0.93, 0.13, 1.56, 0.14, steel)
      B(u + 1.92, 2.38, v + s * 0.65, 0.19, 4.45, 0.15, steel)
      B(u + 2.92, 0.35, v + s * 0.65, 2.16, 0.16, 0.18, steel)
    }
  }
  for (const u of [-50, -137, -257, -366, -439]) {
    const v = coastlineAt(u) - 49
    const [x, z] = worldPoint(u, v)
    kit.cylinder(x, 7.2, z, 0.13, 0.26, 14.4, 0xa6b1b6, 8)
    B(u, 14.31, v, 4.6, 0.24, 0.35, steel)
    for (let i = -2; i <= 2; i++) B(u + i, 14.75, v, 0.78, 0.71, 0.45, white)
  }
  for (let v = -132; v < -39; v += 7) {
    flora.tree(...worldPoint(-43, v), 5.8 + rand() * 2.6, 'camphor')
    flora.shrub(...worldPoint(-41.5, v + 3), 2.4)
  }
  for (let u = -447; u < -47; u += 9.2) {
    if (Math.abs(u + 141) < 7) continue
    for (const d of [14.1, 61, 66]) {
      const [x, z] = at(u, d + rand() * 1.7)
      if (d === 14.1 && u > -310) flora.shrub(x, z, 1.75)
      else flora.tree(x, z, 5.6 + rand() * 5.8, rand() < 0.33 ? 'pine' : 'camphor')
    }
  }
}
