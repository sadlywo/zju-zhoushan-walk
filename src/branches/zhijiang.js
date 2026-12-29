import { local, PI } from '../kit.js'
import { courtFor } from '../court.js'
import plan from './zhijiang.json' with { type: 'json' }

// X east, Z south, metres from 120.119° E, 30.196° N. In the quadrangle
// work in the clock tower's frame. +v looks down the steps to the river.
export const angle = 0.68
export const axis = (u, v) => local(255, 123, angle, u, v)
export const uv = (x, z) => local(0, 0, -angle, x - 255, z - 123)
export const terrace = 12
export const bridge = { x: 289, z: -30, angle: 1.03 }
export const atBridge = (u, v) => local(bridge.x, bridge.z, bridge.angle, u, v)
export const bridgeUV = (x, z) => local(0, 0, -bridge.angle, x - bridge.x, z - bridge.z)
export function onBridge(x, z) {
  const [u, v] = bridgeUV(x, z)
  return Math.abs(u) <= 10.55 && Math.abs(v) < 1.12
}

const roads = [...plan.roads]
const buildings = [],
  green = [],
  parking = [],
  sports = []
let id = -1
function block(list, name, kind, x, z, w, d, angle, extra) {
  const points = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => local(x, z, angle, (a * w) / 2, (b * d) / 2))
  const site = { id: id--, name, kind, x, z, w, d, angle, points, ...extra }
  list.push(site)
  return site
}
function house(name, u, v, width, depth, floors, turn = 0, style = 'brick') {
  return block(buildings, name, 'university', ...axis(u, v), width, depth, angle + turn, {
    floors,
    custom: style !== 'rooms',
    style,
  })
}
const clock = house('钟楼 · 同怀堂', 0, 0, 55, 11, 3, 0, 'clock')
const hall = house('主楼 · 慎思堂', 0, -87, 44.4, 14.4, 3, 0, 'hall')
const chapel = house('小礼堂 · 都克堂', 50, -77, 14, 30, 1, -1.02, 'chapel')
const library = house('之江图书馆', -59, -65, 40, 18, 2, 0.86, 'library')
house('一号楼 · 东斋', 73, -39, 43, 14, 3, 0.17)
house('二号楼 · 西斋', -93, -12, 42, 14, 3)
house('三号楼', 83, -69, 32, 19, 3, 0.1 - PI / 2)
house('四号楼', 30, -127, 23, 12, 2, -0.86)
house('五号楼', -9, -165, 29, 13, 2, -0.74)
house('北斋', 116, -176, 38, 14, 3, -0.08)
house('校区医院', -81, -150, 22, 11, 2, -0.91)
house('下红房', -113, -168, 19, 11, 2, -0.57, 'villa')
house('上红房', -104, -192, 18, 11, 2, -0.54, 'villa')
house('白房', -59, -231, 31, 11, 2, -0.02, 'white')
house('七号楼', -192, -186, 33, 14, 3, 0.42)
house('八号楼', -209, -113, 37, 13, 3, 0.41)
house('风雨操场', -150, -68, 27, 21, 1, 0.61, 'white')
house('曾宪梓教学楼', -109, 32, 43, 17, 4, 0, 'modern')
house('', -130, -4, 28, 14, 3, PI / 2)
house('九号楼', -291, -98, 38, 15, 3, -0.29)
house('十号楼', -309, -56, 39, 13, 3, -0.53)
house('十一号楼', -346, -16, 40, 14, 4, -0.49)
house('十二号楼', -359, 3, 38, 13, 4, -0.49)
house('学生食堂', -435, 20, 48, 21, 3, -0.46, 'rooms')
house('十三号楼', -465, -13, 35, 12, 4, -0.6)
house('十五号楼', 102, -47, 22, 10, 2, 1.45)
house('十六号楼', -484, 25, 31, 15, 3, -0.37)
for (const [u, v, w, d, r] of [
  [168, -131, 39, 14, -0.09],
  [174, -98, 40, 14, -0.09],
  [173, -172, 32, 13, -0.15],
  [240, -106, 34, 15, -0.55],
  [268, -86, 22, 12, 0.18],
  [272, -35, 33, 13, 0.23],
  [236, -27, 18, 10, -0.44],
  [214, -51, 19, 12, 0.08],
  [150, -17, 20, 11, -0.22],
  [-278, -182, 24, 11, 0.36],
  [-245, -152, 20, 11, 0.04],
  [-399, -63, 32, 12, -0.23],
])
  house('', u, v, w, d, 2, r, 'villa')

// An irregular impoundment between the two wooded banks. Keep an opening
// at both landings in the same frame as the bridge decking and railings.
const bank = [
  [-9, 0],
  [-8, -6],
  [-11, -15],
  [-9, -26],
  [-6, -34],
  [6, -34],
  [10, -25],
  [8, -13],
  [10, -8],
  [9, 0],
  [9, 6],
  [8, 12],
  [5, 18],
  [5, 29],
  [1, 36],
  [-8, 33],
  [-8, 25],
  [-6, 16],
  [-7, 8],
]
const water = [{ id: id--, name: '情人湖', kind: 'reservoir', points: bank.map((p) => atBridge(...p)) }]
block(green, '中心大草坪', 'grass', ...axis(0, -38), 63, 54, angle)
block(parking, '钟楼东坪', 'parking', ...axis(42, 0), 21, 19, angle)
block(parking, '之江路停车坪', 'parking', ...axis(-143, 62), 31, 15, angle)

function road(name, role, width, points) {
  roads.push({ id: id--, name, role, kind: role === 'walk' ? 'footway' : 'service', width, points })
  return points
}
const line = (name, role, width, ...pts) =>
  road(
    name,
    role,
    width,
    pts.map((p) => axis(...p)),
  )
const walk = (width, ...pts) => line('', 'walk', width, ...pts)
const loop = line(
  '红楼环线',
  'main',
  6.6,
  [-35, -67],
  [31, -67],
  [36, -27],
  [36, 0],
  [33, 10],
  [-56, 10],
  [-64, -17],
  [-54, -32],
  [-34, -42],
  [-35, -67],
)
line('之江路入口', 'main', 7.4, [-139, 98], [-98, 75], [-54, 48], [-51, 38], [-56, 10])
line('西斋路', 'local', 6.5, [-64, -17], [-71, -32], [-108, -38], [-144, -41])
line(
  '运动场路',
  'local',
  6.5,
  [-56, 15],
  [-83, 7],
  [-116, 7],
  [-151, 21],
  [-179, 30],
  [-191, 61],
  [-232, 60],
  [-275, 26],
  [-295, 33],
  [-351, 31],
)
line(
  '后山路',
  'local',
  5,
  [138, -98],
  [146, -71],
  [190, -73],
  [204, -75],
  [207, -94],
  [204, -140],
  [139, -143],
  [96, -145],
  [98, -165],
  [140, -164],
  [203, -163],
)
line('东斋路', 'local', 5, [36, -27], [71, -19], [104, -30], [114, -49], [106, -82], [101, -114])
walk(2.65, [0, 58], [0, -74])
walk(2.35, [-34, -32], [36, -32])
walk(4.2, [-36, -10], [36, -10])
walk(3.3, [-36, -67], [-37, -85], [-22, -105], [44, -105])
walk(3.2, [31, -67], [34, -60], [56, -57], [70, -55])
road('礼堂前庭', 'walk', 3.7, [axis(31, -67), local(chapel.x, chapel.z, chapel.angle, 0, 15.5)])
road('图书馆前坪', 'walk', 4.3, [axis(-34, -42), local(library.x, library.z, library.angle, 0, 10)])
walk(3.3, [0, 58], [-18, 61], [-54, 48])
walk(3, [-98, 75], [-143, 62], [-191, 61])
walk(2.6, [-151, 21], [-155, -20], [-168, -46])
walk(3.2, [-71, -32], [-78, -42], [-109, -53])
walk(3, [-419, 49], [-445, 56], [-472, 59], [-516, 51], [-538, 35], [-569, 28])
road('情人桥', 'walk', 2.45, [
  axis(86, -104),
  atBridge(-16, 0),
  atBridge(-10.5, 0),
  atBridge(10.5, 0),
  axis(138, -98),
])
road('湖畔小径', 'walk', 2.1, [
  atBridge(-16, 0),
  atBridge(-13, 10),
  atBridge(-10, 22),
  atBridge(-12, 37),
  axis(104, -30),
])
road('北岸步道', 'walk', 2.2, [
  atBridge(-16, 0),
  atBridge(-14, -22),
  atBridge(-10, -38),
  atBridge(11, -38),
  axis(156, -115),
])

// Split the mapped multi-court enclosure into three basketball courts and
// two practice courts. Their markings, gameplay and stop coordinates agree.
for (let i = 0; i < 3; i++)
  block(sports, '篮球场', 'basketball', ...local(88, 282, -0.062, (i - 1) * 16.25, 0), 15.7, 30, -0.062)
for (let i = 0; i < 2; i++)
  block(sports, '网球场', 'tennis', ...local(90, 246, -0.062, (i - 0.5) * 18, 0), 16.4, 29, -0.062)
block(sports, '田径场', 'soccer', ...axis(-577, 25), 150, 78, angle + 0.36)
const court = courtFor(sports[1])
const [gateX, gateZ] = axis(-110, 81)
const gate = { x: gateX, z: gateZ, angle: angle - 1.04 }
const atGate = (u, v) => local(gate.x, gate.z, gate.angle, u, v)
for (const landmark of [clock, hall, bridge, chapel]) landmark.base = terrace
const stops = [
  ['之江正门', ...atGate(0, 11), -gate.angle, undefined, 0.035, 'south'],
  ['钟楼', ...axis(12, -43), PI - angle + 0.158, undefined, 0.196, 'clock'],
  ['慎思堂', ...axis(-5, -50), -angle + 0.232, undefined, 0.126, 'main'],
  ['情人桥', ...atBridge(-14.1, 0.32), PI / 2 - bridge.angle - 0.022, undefined, -0.096, 'bridge'],
  ['小礼堂', ...local(chapel.x, chapel.z, chapel.angle, -4, 39), -chapel.angle + 0.13, undefined, 0.17, 'chapel'],
  [
    '图书馆',
    ...local(library.x, library.z, library.angle, -6, 30),
    -library.angle + 0.23,
    undefined,
    0.135,
    'library',
  ],
  ['钟楼石阶', ...axis(0, 46), -angle, undefined, 0.27, 'steps'],
  ['红房山径', ...axis(-105, -144), -angle - 0.31, undefined, 0.075, 'villas'],
  ['篮球场', ...court.start, undefined, -0.08, 'basketball'],
  ['田径场', ...axis(-518, 3), -angle - PI / 2 - 0.36, undefined, -0.14, 'track'],
  ['情人湖畔', ...atBridge(-10.2, 19), -bridge.angle + 0.57, undefined, -0.15, 'reservoir'],
]
const riverBank = plan.roads
  .find((r) => r.id === 582232108)
  .points.map((p) => {
    const [u, v] = uv(...p)
    return axis(u, v + 17)
  })
const river = [
  axis(-1400, 104),
  ...riverBank,
  axis(580, 133),
  axis(1400, 133),
  axis(1400, 1600),
  axis(-1400, 1600),
]
const data = { ...plan, roads, buildings, sports, parking, green, water, river, hillside: true }
export const zhijiang = {
  id: 'zhijiang',
  name: '之江校区',
  data,
  stops,
  onBridge,
  gate,
  atGate,
  gateway: [atGate(-8, 0), atGate(8, 0)],
  landmarks: { clock, hall, bridge, chapel, gate },
  pedestrianOnly(x, z) {
    const [u, v] = uv(x, z)
    return (
      onBridge(x, z) || (Math.abs(u) < 5 && v > -9 && v < 8) || (Math.abs(u) < 4 && v > 12 && v < 59) || v < -210
    )
  },
  vehiclePlan: {
    name: '红楼环线',
    path: loop.slice(0, -1),
    bays: [
      ...[-154, -146, -138, -130].map((u) => [...axis(u, 62), -angle - PI / 2]),
      [...axis(44, -6), PI - angle],
      [...axis(49, -6), PI - angle],
    ],
    boosts: [axis(-68, 57), axis(35, -18), axis(-46, 10), axis(-212, 61), axis(-318, -5)],
    bikes: [
      ['正门', ...atGate(7.8, 6), -gate.angle],
      ['草坪', ...axis(-29, -16), -angle],
      ['图书馆', ...axis(-44, -35), -angle],
      ['湖畔', ...atBridge(-17, 7), -angle],
      ['球场', 60, 266, 0],
    ],
  },
}
