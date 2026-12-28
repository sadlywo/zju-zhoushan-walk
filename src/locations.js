import { garageSpawn } from './garage.js'
export const PIER = { x: 234.6, z: 229.82, yaw: 0, name: '皮划艇码头' }

// Display name, horizontal position in metres and heading in radians.
export const stops = [
  ['南门广场', -3, 319, 0],
  ['图书馆', -4, 104, 0.05],
  ['启真塔', 131, 153, -1.76],
  [PIER.name, PIER.x, PIER.z, PIER.yaw],
  ['教学楼', 257, 141, -0.63],
  ['体育场', 154.261, -104.783, 0.80685],
  ['学生宿舍', 52, -280, 0.49],
  ['知味馆', 43, -64, -0.18],
  ['海工楼', -72, 291, -0.57],
  ['东门', 433, 8, -1.57],
  ['篮球场', 260.591, -107.775, 0.00455],
  ['北门', 163.15, -321.43, -2.344],
  ['东海实验室', -3, 377, Math.PI],
  ['教育超市', 113.66, -298.04, -0.78598],
  garageSpawn,
]
