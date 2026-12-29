import { parkingTypes } from './cars.js'
import { local, random } from '../kit.js'
import { clearPath } from '../encounters.js'
import { inside } from '../grounds.js'

const tourers = [
  ['郭少的宝马 · M4', 'm4', 0x1268d9],
  ['绯红 · Veloce GT', 'veloce', 0xe81424],
  ['流金 · Fulmine R', 'fulmine', 0xffb600],
  ['冰蓝 · Brezza S', 'brezza', 0x37d7ff],
  ['紫曜 · Ombra X', 'ombra', 0x8034ed],
  ['珠白 · Lunga LT', 'lunga', 0xf3f1eb],
]

// Player vehicles face along the adjacent road. Bike meshes, unlike cars,
// take their chassis rotation directly, measured from local +Z.
export function branchTraffic({ id, data, vehiclePlan }, models = null) {
  const xixi = id === 'xixi'
  const bays =
    vehiclePlan?.bays ??
    (xixi
      ? [
          [20.6, 368, 0.025],
          [72.5, 369, 0],
          [80, 356, 0.03],
          [88.6, 270, -0.07],
          [182.3, 44, -0.07],
          [82, -22, 0],
        ]
      : [
          [-392, -167.9, 1.258],
          [-378, -168.5, 1.095],
          [-364, -173, 1.116],
          [-141, -240, 1.54],
          [100, 16, 3.11],
          [219.2, -13, 0],
        ])
  const parked = models ? parkingTypes(id) : tourers
  const parking = bays.map((bay, i) => [...parked[i], ...bay])
  const bikes =
    vehiclePlan?.bikes ??
    (xixi
      ? [
          ['南门', 36, 375, 0],
          ['慎思路', -10, 248, -0.07],
          ['阳明路', 81, 155, -0.07],
          ['图书馆北楼', 24, -62, 1.5],
          ['北园', -318, -279, 0],
        ]
      : [
          ['西门', -391, -177, 1.258],
          ['紫藤长廊', -316, -190, 1.258],
          ['西大楼', -112, -250, 1.54],
          ['华池东路', 70, -167, 3],
          ['东南广场', 172, -17, 0],
        ])
  const path =
    vehiclePlan?.path ??
    (xixi
      ? data.roads.find((r) => r.id === 29724361).points.slice(0, -1)
      : [
          [50.6, -250.7],
          [131.6, -254.2],
          [135.3, -192.5],
          [144.7, -181.6],
          [145.5, -67.4],
          [91.4, -66.4],
          [85.9, -82.7],
          [77.8, -163.3],
          [65.5, -188.4],
          [55.3, -216.2],
        ])
  const boosts = []
  for (const road of data.roads) {
    if (road.role !== 'main') continue
    for (let i = 1; i < road.points.length; i++) {
      const [x, z] = road.points[i - 1],
        [u, v] = road.points[i]
      if (Math.hypot(x - u, z - v) < 45) continue
      const p = [(u + x) / 2, (z + v) / 2]
      if (data.drivable(...p)) boosts.push(p)
    }
  }
  const fleet = models
    ? [
        [0.02, 'su7', 0xedeae6],
        [0.29, 'g63', 0x1a3647],
        [0.58, 'mini', 0xf2bc39],
        [0.81, 'carrera', 0x96263c],
      ]
    : [
        [0.02, 'sedan', 0xefecea],
        [0.29, 'suv', 0x215575],
        [0.58, 'sedan', 0xb0b8bc],
        [0.81, 'sedan', 0xa03438],
      ]
  return {
    parking,
    models,
    boosts: vehiclePlan?.boosts ?? boosts,
    bikes: bikes.map(([name, x, z, yaw], i) => [
      name + (i ? ' · 青蓝单车' : ' · 明黄单车'),
      x,
      z,
      Math.PI - yaw,
      i ? 0x13acba : 0xf3b21a,
    ]),
    lines: [{ name: vehiclePlan?.name ?? (xixi ? '南园环线' : '华池东路'), speed: 4.2, radius: 5, path, fleet }],
  }
}

export function campusWalks({ stops, data, permitted }, walls) {
  const rng = random(104)
  const paths = []
  const [, gx, gz, heading] = stops[0]
  const [hx, hz] = local(gx, gz, -heading, 3.04, -1.34)
  const host = [hx, hz, Math.atan2(gx - hx, gz - hz)]
  const point = ([x, z]) => ({ x, y: 0, z })
  const allowed = ([x, z]) => permitted(x, z) && !data.buildings.some((b) => inside(x, z, b.points))
  for (const r of data.roads) {
    if (r.role === 'city') continue
    for (let i = 1; i < r.points.length; i++) {
      const [x, z] = r.points[i - 1],
        [u, v] = r.points[i]
      const length = Math.hypot(x - u, z - v)
      if (length < 18) continue
      const rot = Math.atan2(u - x, v - z)
      const side = (rng() < 0.5 ? 1 : -1) * (r.width * 0.5 - 0.6)
      for (let start = 3; start + 10 < length; start += 58) {
        const a = local(x, z, rot, side, start),
          b = local(x, z, rot, side, Math.min(length - 3, start + 53))
        if (allowed(a) && allowed(b) && clearPath(point(a), point(b), walls))
          paths.push({ points: [a, b], speed: 1.08 + rng() * 0.52 })
      }
    }
  }
  return { host, paths, permitted }
}
