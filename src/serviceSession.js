import { chairs, machines } from './serviceRooms.js'

export const serviceStarts = {
  seafood: ['canteen', -3.6, -3.2, -1.19],
  coffee: ['market', 3.32, -15.24, 0],
  laundry: ['laundry', -2.88, -4.89, 0],
  parcel: ['parcel', -3.58, -3.12, -0.26],
  twin: ['dorm3'],
  twinNorth: ['dorm4'],
  shop: ['market', -5.93, -1.23, 0],
  maxwell: ['maxwell',0,-4.65,0],
  zhihaiEast: ['oceanLab',0,-2.9,0],
  books: ['library', 0, -3.15, 0],
  quiet: ['dhData', -8.55, -19.18, 0],
  study: ['dhData', 0, -17.94, 0],
}
export const drinks = [
  ['经典美式', 9.9, 0x573627],
  ['拿铁', 11.9, 0xb87749],
  ['生椰拿铁', 12.9, 0xdfb586],
]
export const programs = [
  ['快洗', 12],
  ['标准洗', 24],
  ['轻柔洗', 18],
]
function nearest(points, x, z) {
  const distance = ([a, b]) => Math.hypot(x - a, z - b)
  return points.reduce((a, p, i) => (distance(p) < distance(points[a]) ? i : a), 0)
}
export function serviceSpot(room) {
  if (!room) return
  const { e, x, z } = room
  const offer = (id, name, index = 0) => ({ id, service: true, name, index, e })
  const go = (id, name) => ({ id, name, point: serviceStarts[id].slice(1) })
  if (e.kind === 'library' && !e.libraryLevel && Math.abs(x) < 2.1 && z < -1.46 && z > -13.5) return offer('books', '勤工助学 · 图书归架')
  if (e.kind === 'market') {
    if (z > -3.96 && z < -0.65 && (x > 2 || x < -5.18)) return offer('shop', '购买食品')
    if (x > 0 && z < -13.45 && z >= -16.21) return offer('coffee', '库迪小站 · 点咖啡')
    if (Math.abs(x) < 1.95 && z >= -13.45) return go('coffee', '前往库迪小站')
  }
  if (e.kind === 'parcel') {
    return offer('parcel', '菜鸟驿站 · 自助取件')
  }
  if (e.kind === 'laundry' && z > -8.21) {
    return offer(
      'laundry',
      '洗衣和烘干',
      nearest(
        machines.map((u) => [u, -7]),
        x,
        z,
      ),
    )
  }
  if (e.studyDepth) {
    if (x < -6.6 && z < -17.98 && z > -23.19) return offer('study', '单人静室 · 自习', 5)
    if (z < -15.2 && Math.abs(x) < 5.3) return offer('study', '选座自习', nearest(chairs, x, z))
    if (Math.abs(x) < 2.12 || z < -15.2) return go('study', '前往学生交流室')
  }
}
export const packetCodes = ['A-2-04', 'B-1-07', 'D-3-08', 'C-2-05']
export function serviceData(storage) {
  const key = 'zhoushan.services.1'
  let saved = {}
  try {
    saved = JSON.parse(storage?.getItem(key)) || {}
  } catch {}
  let { wash } = saved
  if (
    !wash ||
    !Number.isSafeInteger(wash.ends) ||
    !Number.isSafeInteger(wash.seconds) ||
    wash.seconds < 1 ||
    wash.seconds > 30 ||
    !Number.isInteger(wash.index) ||
    !machines[wash.index]
  )
    wash = null
  const count = (k) => (Number.isSafeInteger(saved[k]) && saved[k] >= 0 ? saved[k] : 0)
  const record = {
    wash,
    coffee: count('coffee'),
    laundry: count('laundry'),
    parcel: count('parcel'),
    study: count('study'),
  }
  function save() {
    try {
      storage?.setItem(key, JSON.stringify(record))
    } catch {}
  }
  function start(index, program, now) {
    if (record.wash || !Number.isInteger(index) || !machines[index] || !Number.isInteger(program) || !programs[program])
      return false
    const seconds = index < 4 ? programs[program][1] : 10
    record.wash = { index, seconds, ends: now + seconds * 1000 }
    save()
    return true
  }
  function collect(now) {
    if (!record.wash || now < record.wash.ends) return false
    record.wash = null
    record.laundry++
    save()
    return true
  }
  return {
    record,
    save,
    start,
    collect,
    get code() {
      return packetCodes[record.parcel % packetCodes.length]
    },
  }
}
