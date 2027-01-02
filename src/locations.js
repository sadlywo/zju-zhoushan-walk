import { garageSpawn } from './garage.js'
import { harbor } from './harbor.js'
import sites from './lakeSites.json' with { type: 'json' }
export const PIER = { x: 234.6, z: 229.82, yaw: 0, name: '皮划艇码头' }
export const CHOIR = { x: 209, z: 264.5, yaw: 0, name: '启真湖畔合唱' }
// Approximate site on the western lawn at the foot of the tower hill.
export const STONE = { x: 30.8, z: 150.8, name: '大学精神石' }

// Display name, horizontal position in metres and heading in radians.
export const stops = [
  ['南门广场', -3, 319, 0],
  ['图书馆', 0, 74, 0],
  ['启真塔', 131, 153, -0.57],
  [PIER.name, PIER.x, PIER.z, PIER.yaw],
  ['教学楼', 257, 141, -0.63],
  ['体育场', 154.261, -104.783, 0.80685],
  ['学生宿舍', 52, -280, 0.49],
  ['知味馆', 43, -64, -0.18],
  ['海工楼', -72, 291, -0.57],
  ['东门', 433, 4.5, -Math.PI/2],
  ['篮球场', 260.591, -107.775, 0.00455],
  ['北门', 163.15, -321.43, -2.344],
  ['东海实验室', -3, 377, Math.PI],
  ['教育超市', 113.66, -298.04, -0.78598],
  garageSpawn,
  ['遵义北楼', -14.887, -399.482, 2.371394],
  ['校医院', -10.966, -407.334, -0.794871],
  [STONE.name, STONE.x - 5.45, STONE.z, Math.PI / 2],
  [sites[0].name, sites[0].x, sites[0].z, sites[0].yaw],
  ['网球场', 243.242, -89.57, .013674],
  ['体育馆', 197.806, -19.862, -.006913],
  [CHOIR.name, CHOIR.x, CHOIR.z, CHOIR.yaw],
  harbor,
  ['菜鸟驿站', 22.53, -330.78, -.758694],
  ['自助洗衣房', 52.28, -358.99, -.758694],
  ['遵义南楼', 37.37, -344.94, -.758694],
]

// Keep saved numeric spawn IDs stable as new destinations are appended.
export const starts = {
  tower: '启真塔', kayak: PIER.name, fishing: sites[0].name, stone: STONE.name,
  hospital: '校医院', zunyi: '遵义北楼', library: '图书馆', tennis: '网球场',
  gym: '体育馆', hoops: '体育馆', east: '东门', north: '北门', basketball: '篮球场',
  teaching: '教学楼', engineering: '海工楼', residence: '学生宿舍', canteen: '知味馆',
  donghai: '东海实验室', market: '教育超市', stadium: '体育场', stroll: '体育场',
  pingpong: '体育馆', fitness: '体育馆', bench: '体育馆', deadlift: '体育馆', row: '体育馆',
  choir: CHOIR.name, snake: '启真湖钓台', pet: '教育超市',
  squat: '体育馆', harbor: harbor[0], zijin: harbor[0],
  semester:'南门广场',wardrobe:'南门广场',career:'南门广场',research:'东海实验室',events:'南门广场',cloudSave:'南门广场',tide:harbor[0],dive:harbor[0],rov:harbor[0],
  explore:'南门广场',feed:'南门广场',contracts:'南门广场',wreck:harbor[0],farm:harbor[0],photo:harbor[0],sub:harbor[0],pollution:harbor[0],rescue:harbor[0],
  expedition: harbor[0], crew: harbor[0],
  football: '体育场', race:'体育场', walk:'体育场', seafood:'知味馆', coffee:'教育超市',
  billiards:'体育馆', swim:'体育馆', lobby:'图书馆', study4:'图书馆', makers:'图书馆', maxwell:'图书馆', eastSteps:'图书馆', zhihaiEast:'图书馆',
  garageMod:'南门广场',delivery:'南门广场',myDorm:'学生宿舍', contacts:'南门广场',
  books:'图书馆', quiet:'东海实验室', shop:'教育超市', term:'南门广场',
  parcel:'菜鸟驿站', laundry:'自助洗衣房', study:'东海实验室', twin:'遵义南楼', twinNorth:'遵义北楼',
}
