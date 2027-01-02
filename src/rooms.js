import { donghaiPrograms, furnishDonghai } from './donghai.js'
import { PI, local } from './kit.js'
import { buildHall } from './halls.js'
import { furnishLab } from './labRooms.js'
import { furnish } from './furniture.js'
import { bridgeLift } from './oceanBridge.js'
import { fitEastWing } from './eastWing.js'
import { buildMarket } from './market.js'
import { buildCanteen } from './canteen.js'
import { fitService, fitStudy } from './serviceRooms.js'
import { gym, gymUpstairs } from './gym.js'
import { buildGym } from './gymInterior.js'
import { dormRoomAt, fitDorm, isDorm } from './dorms.js'
import { fitSpecial } from './interiorLayouts.js'

// Coordinates in each entry are relative to its threshold. Negative Z leads in.
export const labs = {
  engineering: ['自循环水槽', '深海压力筒', 'MARINE ENGINEERING', 0x264c69],
  harbor: ['港口沙盘', '海岸波浪水槽', 'COASTAL ENGINEERING', 0x2c6c74],
  science: ['海洋地质', '海洋观测仪器', 'OCEAN SCIENCE', 0x315c69],
  robot: ['水下机器人', '无人艇工坊', 'OCEAN ROBOTICS', 0x275678],
  workshop: ['模型加工', '仪器标定', 'MODEL WORKSHOP', 0x784e34],
  fluid: ['地球物理流体转台', '流场观测室', 'FLUID MECHANICS', 0x175958],
}
export const programs = {
  ...labs,
  ...donghaiPrograms,
  round: ['操纵性水池', '回转桥观测区', 'MANOEUVRING BASIN', 0x0e5177],
  acoustic: ['消声水池', '水听器测量区', 'ACOUSTIC TANK', 0x2d4364],
  coastal: ['大型断面水槽', '环形水槽', 'COASTAL FLUMES', 0x1b635e],
  oceanLab:['智海楼门厅','水下机器人','OCEAN ENGINEERING',0x215767],
  maxwell:['咖啡吧台','甜品与座席','MAXWELL COFFEE',0x663b32],
  makers:['图书馆','知味馆','OCEAN MAKERSPACE',0x115c61],
  library: ['海洋文献阅览室', '开架书库', 'LIBRARY', 0x235362],
  humanities: ['文学讲堂', '读书会', 'HUMANITIES', 0x284f6e],
  agriculture: ['植物学讲堂', '课程研讨室', 'BOTANY', 0x286751],
  reading: ['期刊阅览室', '开架书库', 'LIBRARY', 0x235362],
  teaching: ['海洋物理教室', '教学研讨室', 'LEARNING', 0x255877],
  lab: ['海洋观测实验室', '海洋工程实验室', 'RESEARCH', 0x21666b],
  student: ['社团活动室', '文创工坊', 'STUDENT CENTRE', 0x28676b],
  dorm2: ['晨曦寝室', '宿舍自习室', 'RESIDENCE', 0x6d5648],
  dorm3: ['拾光寝室', '交流休闲室', 'RESIDENCE', 0x31596b],
  dorm4: ['望海寝室', '自助洗衣房', 'RESIDENCE', 0x486456],
  dorm: ['听潮寝室', '追风寝室', 'RESIDENCE', 0x804b3f],
  canteen: ['海鲜小炒', '堂食区', 'CAMPUS CANTEEN', 0x106964],
  parcel: ['自助取件', '快递货架', 'CAINIAO  /  PARCELS', 0x1159b0],
  laundry: ['滚筒洗衣机', '烘干与整理', 'CAMPUS LAUNDRY', 0x176e76],
  office: ['服务大厅', '综合办公室', 'ADMINISTRATION', 0x305065],
  history: ['校史展厅', '海洋学科展厅', 'EXHIBITION', 0x7c4034],
  medical: ['接待处', '校区医务室', 'HEALTH SERVICES', 0x217476],
  hotel: ['酒店前台', '标准客房', 'HOSPITALITY', 0x77513e],
  sport: ['乒乓球馆', '健身房', 'SPORTS', 0x2e4e74],
  link: ['连廊休息区', '', 'LOUNGE', 0x255366],
  engineeringSide: ['海工楼庭院通道', '', 'MARINE ENGINEERING', 0x264c69],
  market: ['零食饮料', '文具日用', 'CAMPUS MARKET', 0x096553],
  gate: ['门房值班室', '', 'SOUTH GATE', 0x325269],
  tower: ['塔内门厅', '观景台', 'QIZHEN TOWER', 0x255366],
}
export function pointAt(entry, x, z) {
  return local(entry.x, entry.z, entry.rot, x, z)
}
export function relative(entry, x, z) {
  return local(0, 0, -entry.rot, x - entry.x, z - entry.z)
}
export function insideEntry(entry, x, z) {
  if (entry.kind==='makers'||entry.kind==='maxwell'||entry.kind==='oceanLab'||entry.libraryLevel) return z<=0&&z>=-entry.d&&Math.abs(x)<entry.half
  if (entry.gym && z <= -gym.front) return z > -gym.back && Math.abs(x) < gym.half
  if (entry.studyDepth || entry.twinDepth) return z <= 0 && z > -(entry.studyDepth || entry.twinDepth) && Math.abs(x) < entry.half
  if (['market','parcel','laundry','engineeringSide'].includes(entry.kind) || (entry.openPlan && entry.kind === 'canteen'))
    return z <= 0 && z >= -entry.d && Math.abs(x) < entry.half
  if (entry.hall) return z <= 0 && z >= -entry.d && Math.abs(x) < entry.half
  if (entry.kind === 'tower') return Math.hypot(x, z + 4) < 4.05
  if (z > 0 || z < -(entry.passage || entry.kind === 'gate' ? entry.d : 15.25)) return false
  return Math.abs(x) < (entry.kind !== 'link' && z < -15.25 ? 2.22 : entry.half)
}
export function roomName(e, x, z, deck = false) {
  if (e.zoneName) return e.zoneName(x, z)
  if (e.libraryLevel) return e.libraryLevel===4?'四楼自习室':'二楼共享大堂'
  if (e.kind==='makers')return Math.abs(z+e.d/2)<10?'海创空间':'空中连廊'
  if (e.kind==='maxwell')return z < -7?'咖啡吧台':'窗边座席'
  if (e.kind==='oceanLab')return z < -6?'水下机器人展厅':'智海楼门厅'
  if (e.residence) {
    const bedroom = dormRoomAt(e.kind, x, z)
    if (bedroom) return bedroom.name + ' · ' + bedroom.capacity + '人间'
    return z < -4.7 ? '宿舍走廊' : x < -7 ? '入住登记处' : '公共区'
  }
  if (e.gym) {
    if (Math.abs(x)>11 && z> -4.7) return x>0?'游泳馆入口':'台球室入口'
    if (gymUpstairs(x, z)) return '二楼篮球场'
    if (Math.abs(x) <= 2.22 && z < -gym.foot) return '通往二楼的楼梯'
  }
  if (e.kind === 'engineeringSide') return programs.engineeringSide[0]
  if (e.studyDepth && x < -6.6 && z < -17.98 && z > -23.19) return '单人静室'
  if (e.studyDepth && z < -15.2) return x < -5.2 ? '资料室' : x > 5.2 ? '茶歇区' : '学生休息交流室'
  if (e.kind === 'parcel' || e.kind === 'laundry') return programs[e.kind][Number(x>0)]
  if (e.kind === 'market') {
    if (z < -13.5 && x >= 0) return '库迪小站'
    if (z < -11.9) return '冷藏饮品'
    if (z > -4.75) return x < -1.5 ? '收银区' : x > 2 ? '鲜果面包' : '入口'
    return programs.market[Number(x > 0)]
  }
  if (e.hall)
    return programs[e.kind][
      +(e.kind === 'coastal' ? x > 8 && z > -11 : e.kind === 'round' ? z < -e.d * 0.54 : x > 14)
    ]
  if (e.kind === 'tower') return programs.tower[+deck]
  if (e.kind === 'gate' || e.kind === 'link') return programs[e.kind][0]
  if (z < -5 && Math.abs(x) > 2.3) return programs[e.kind][Number(x > 0)]
  return z < -5 ? '走廊' : '一层门厅'
}

// The same local coordinates drive the mesh and its walking boundaries.
export function fitRoom(k, e, m, zhoushan = false) {
  const { box: B, cylinder: C, obstacle: hit, poster: print } = k
  const { kind, half: H, d: D } = e
  const [left, right, en, accent] = programs[kind]
  const brass = 0xbd955d,
    edge = 0x27363d,
    ivory = m.plaster || 0xf1ede5,
    pane = 0xf9f7f2
  const oak = m.wood,
    lamp = m.lit
  const both = [-1, 1]
  function wall(x, z, w, d, color = ivory, h = 3.86) {
    B(x, h / 2, z, w, h, d, color)
    hit(x, z, w, d, 0, h)
  }
  function trim(x, z, w, d, rot = 0) {
    B(x, 0.078, z, w, 0.156, d, edge, rot)
    B(x, 0.17, z, w, 0.018, d, brass, rot)
  }
  function line(x, z, w, d) {
    B(x, 3.785, z, w + 0.095, 0.08, d + 0.1, edge)
    B(x, 3.733, z, w, 0.035, d, lamp)
  }
  function bench(x, z) {
    B(x, 0.42, z, 2.55, 0.14, 0.58, oak)
    B(x, 0.78, z - 0.235, 2.55, 0.58, 0.085, oak)
    B(x, 0.55, z + 0.035, 2.42, 0.14, 0.45, accent)
    for (const s of both) B(x + s * 1.02, 0.19, z, 0.13, 0.38, 0.48, edge)
    hit(x, z, 2.62, 0.66, 0, 1.07)
  }
  function plant(x, z) {
    C(x, 0.31, z, 0.285, 0.227, 0.62, 0xb5b2a4, 12)
    C(x, 0.63, z, 0.288, 0.295, 0.06, 0x655448, 12)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        h = 0.59 + 0.19 * Math.sin(i)
      C(x + Math.cos(a) * 0.13, 0.63 + h / 2, z + Math.sin(a) * 0.13, 0.046, 0.024, h, 0x425f34, 5)
      C(
        x + Math.cos(a) * 0.21,
        0.67 + h,
        z + Math.sin(a) * 0.21,
        0.019,
        0.125,
        0.43,
        0.5 < Math.sin(i * 3) ? 0x71934b : 0x476c39,
        6,
      )
    }
    hit(x, z, 0.51, 0.5, 0, 1.25)
  }
  function lightPanel(x, y, z, w, h, title, caption, rot = 0, color = accent) {
    print(x, y, z, w, h, rot, (g, W, L) => {
      g.fillStyle = '#' + color.toString(16).padStart(6, '0')
      g.fillRect(0, 0, W, L)
      g.fillStyle = '#edbf79'
      g.fillRect(0, 0, W * 0.018, L)
      g.textBaseline = 'middle'
      g.textAlign = 'center'
      g.fillStyle = '#fff'
      const size = Math.min(L * 0.49, (W * 0.83) / title.length)
      g.font = '600 ' + size + 'px Microsoft YaHei, sans-serif'
      g.fillText(title, W * 0.508, L * 0.365)
      g.fillStyle = '#e8dcc8'
      g.font = '500 ' + Math.min(L * 0.206, (1.48 * W) / caption.length) + 'px Arial'
      g.fillText(caption, W * 0.508, L * 0.77)
    })
  }
  // Glazed entry front. Moving glass leaves and frames use the separate door group.
  function entrance(half, opening, high, gate = false) {
    const span = half - opening,
      count = Math.max(1, Math.round(span / 1.66))
    for (let s of both) {
      const u = (half + opening) * 0.5 * s
      wall(u, -0.045, span, 0.15, m.window, high)
      B(u, 0.244, -0.046, span, 0.49, 0.242, gate ? k.brick : k.stone)
      B(u, 0.518, -0.045, span, 0.065, 0.28, edge)
      for (let j = 0; j <= count; j++)
        B(s * (opening + (j * span) / count), high / 2, -0.046, 0.095, high, 0.23, edge)
      for (let y of [1.08, 2.93, 3.52]) B(u, y, -0.047, span, 0.073, 0.21, edge)
      B(u, 1.215, -0.046, span, 0.078, 0.157, m.frost)
    }
    B(0, (high + 2.87) / 2, 0, 2 * opening + 0.22, high - 2.87, 0.22, edge)
    B(0, 2.91, 0.126, 2 * opening + 0.32, 0.063, 0.065, brass)
    B(0, 2.87, -0.04, 2 * opening, 0.055, 0.25, lamp)
    lightPanel(0, 3.24, 0.12, 2 * opening, 0.56, e.name, en)
    lightPanel(0, 3.24, -0.12, 2 * opening, 0.56, '出口', 'EXIT', PI, 0x256d58)
    B(0, 0.009, -0.87, opening * 2.1, 0.016, 1.49, 0x41535a)
    for (let i = 0; i < 14; i++) B(0, 0.022, -0.23 - i * 0.095, opening * 2.03, 0.006, 0.018, 0x56676a)
  }
  if (kind === 'tower') {
    const step = PI / 12
    for (let i = 1; i < 23; i++) {
      const a = (i + 0.5) * step
      const x = 3.94 * Math.sin(a),
        z = -4 + 3.94 * Math.cos(a)
      B(x, 1.8, z, 1.093, 3.6, 0.31, k.stone, a)
      for (const y of [0.34, 3.2]) B(x, y, z, 1.124, 0.22, 0.408, brass, a)
      hit(x, z, 1.1, 0.31, a, 3.6)
    }
    C(0, -0.067, -4, 4.13, 4.14, 0.134, 0xb7aca0, 48)
    C(0, 3.39, -4, 3.99, 3.99, 0.17, 0xdacdb6, 48)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      B(Math.sin(a) * 2.9, 3.27, -4 + Math.cos(a) * 2.9, 0.86, 0.09, 0.105, lamp, a)
    }
    wall(0, -6.66, 3.42, 0.7, oak, 3.3)
    for (const s of both) {
      B(s * 1.028, 1.33, -6.19, 0.145, 2.66, 0.31, edge)
      B(s * 0.486, 1.276, -6.185, 0.95, 2.55, 0.13, 0x8798a2)
      B(s * 1.045, 1.46, -0.164, 0.12, 2.92, 0.25, edge)
    }
    lightPanel(0, 2.83, -6.06, 2.25, 0.48, '观景台 ↑', 'OBSERVATION DECK')
    lightPanel(0, 3, 0.031, 2.36, 0.59, '启真塔', en)
    B(0, 3, -0.085, 2.39, 0.62, 0.217, edge)
    plant(-2.49, -4.74)
    plant(2.49, -4.74)
    return
  }
  if (e.hall) {
    entrance(10.6, 1.91, 3.86)
    return buildHall(k, e, m)
  }
  const gate = kind === 'gate',
    link = kind === 'link' || kind === 'engineeringSide'
  const full = ['market','parcel','laundry','maxwell','oceanLab'].includes(kind) || (kind === 'canteen' && zhoushan)
  const depth = e.studyDepth || e.twinDepth || (e.passage || gate || full ? D : 15.25)
  const high = gate ? 3.58 : 3.86
  B(0, -0.039, -depth / 2, 2 * H, 0.078, depth, m.tile)
  if (e.gym) {
    B(0, high + 0.059, -gym.foot / 2, 2 * H, 0.11, gym.foot, pane)
    for (const side of both)
      B(side * (H + 2.2) / 2, high + 0.059, -(depth + gym.foot) / 2, H - 2.2, 0.11, depth - gym.foot, pane)
  } else B(0, high + 0.059, -depth / 2, 2 * H, 0.11, depth, pane)
  entrance(H, gate ? 1.13 : 1.91, high, gate)
  for (let s of both) {
    const x = s * (H - 0.09)
    wall(x, -depth / 2, 0.18, depth, gate ? k.brick : ivory, high)
    trim(x - s * 0.113, -depth / 2, 0.09, depth)
  }
  if (full) {
    wall(0, -D + 0.09, H * 2, 0.18)
    if (kind==='maxwell'||kind==='oceanLab')return fitEastWing(k,m,e)
    if (kind === 'canteen') {
      e.openPlan = true
      bridgeLift(k,true)
      return buildCanteen(k, m, e)
    }
    if (kind === 'market') buildMarket(k, m, e)
    else return fitService(k, m, e)
    return
  }
  if (gate) {
    wall(0, -D + 0.1, H * 2, 0.22, k.brick, high)
    B(0, 3.48, -2.37, 2.4, 0.08, 0.39, lamp)
    B(0, 0.49, -3.55, 4.1, 0.98, 0.59, oak)
    B(0, 1.03, -3.55, 4.26, 0.111, 0.71, ivory)
    hit(0, -3.55, 4.2, 0.7, 0, 1.2)
    for (let s of both) {
      B(s * 0.97, 1.25, -3.56, 0.08, 0.41, 0.09, edge)
      B(s * 0.97, 1.46, -3.56, 0.81, 0.47, 0.115, edge)
      B(s * 0.97, 1.46, -3.491, 0.73, 0.4, 0.017, 0x5a969d)
    }
    lightPanel(0, 2.21, -D + 0.23, 3.51, 0.89, '浙江大学舟山校区', 'ZHEJIANG UNIVERSITY  /  ZHOUSHAN')
    plant(-2.62, -2.39)
    return
  }
  if (link) {
    for (let i = 0; i < 3; i++) {
      for (let s of both) {
        const z = -2.57 - i * 3.7
        B(s * 3.91, 0.426, z, 0.77, 0.184, 2.53, oak)
        B(s * 4.27, 0.7, z, 0.12, 0.61, 2.5, accent)
        for (let j of both) B(s * 3.95, 0.19, z + j * 0.95, 0.58, 0.38, 0.16, edge)
        hit(s * 4.06, z, 0.89, 2.55, 0, 0.98)
        B(s * 4.58, 2.14, z, 0.15, 1.7, 2.6, oak)
        const signs =
          kind === 'engineeringSide' ? ['海洋工程', '深海探测', '流体力学'] : ['山 海', '求 是', '逐 浪']
        lightPanel(s * 4.494, 2.14, z, 2.44, 1.5, signs[i], 'ZHOUSHAN', (-s * PI) / 2)
      }
      line(0, -2.57 - i * 3.7, 3.71, 0.18)
    }
    for (let s of both) wall(s * 3.37, -D + 0.12, 2.81, 0.19)
    if (kind === 'engineeringSide') {
      for (const z of [-13.8, -17.15]) line(0, z, 3.71, 0.18)
      B(0, 3.38, -D + 0.075, 4.2, 0.94, 0.18, accent)
      lightPanel(0, 3.38, -D + 0.189, 3.74, 0.73, '海工楼庭院 ↑', 'COURTYARD', 0, accent)
      lightPanel(0, 3.38, -D - 0.046, 3.74, 0.73, e.name, 'EXIT', PI, 0x256d58)
    } else lightPanel(0, 3.17, -D + 0.16, 2, 0.47, '出口', 'EXIT', 0, 0x256d58)
    return
  }
  if (e.gym) return buildGym(k, m, lightPanel)
  if (zhoushan && isDorm(kind)) {
    e.residence = true
    fitDorm(k, e, m)
    return
  }
  if (zhoushan && kind==='student')bridgeLift(k,false)
  if (zhoushan && fitSpecial(k, e, m)) return
  // Room modules use the wall planes at ±4 and ±5 m as their references.
  for (const s of both) {
    const x = 6.4 * s
    const clinic = !!labs[kind] || kind === 'lab' || kind === 'medical'
    const woodwork = kind.startsWith('dorm') || ['student', 'library', 'history', 'hotel'].includes(kind)
    const lining = woodwork ? oak : clinic ? 0xd0e2df : 0xe4e2da
    const rail = woodwork ? brass : accent
    // A pair of real windows into the corridor leaves room for display boards.
    const glazed =
      !!labs[kind] || ['student', 'teaching', 'lab', 'library', 'office', 'sport', 'canteen'].includes(kind)
    if (glazed) {
      const u = s * 2.31
      hit(u, -10.13, 0.18, 10.22, 0, 3.86)
      B(u, 0.51, -10.13, 0.18, 1.02, 10.22, ivory)
      B(u, 3.3, -10.13, 0.18, 1.12, 10.22, ivory)
      B(u, 1.88, -10.13, 0.18, 1.72, 4.93, ivory)
      for (let j of both) {
        const z = -10.13 + j * 3.79
        B(u, 1.88, z, 0.18, 1.72, 2.64, m.window)
        B(u, 1.44, z, 0.191, 0.108, 2.64, m.frost)
        for (let y of [1.05, 2.33, 2.71]) B(u, y, z, 0.235, 0.073, 2.64, edge)
        for (let col of [-1, 0, 1]) B(u, 1.88, z + col * 1.291, 0.218, 1.72, 0.072, edge)
        B(u, 1, z, 0.308, 0.062, 2.68, rail)
      }
    } else wall(s * 2.31, -10.13, 0.18, 10.22)
    wall(x, -15.195, 8.13, 0.146)
    for (const side of both) {
      const u = x + side * 2.598
      wall(u, -5.025, 2.795, 0.177, ivory)
      trim(u, -4.92, 2.795, 0.075)
      B(x + side * 1.22, 1.42, -5.025, 0.125, 2.85, 0.28, oak)
      for (let j = 0; j < 12; j++) B(u - 0.984 + j * 0.179, 1.52, -4.913, 0.115, 2.7, 0.052, oak)
      B(u, 2.98, -4.91, 2.66, 0.055, 0.075, brass)
    }
    B(x, 3.3, -5.025, 2.5, 1.132, 0.189, ivory)
    B(x, 2.762, -5.025, 2.58, 0.116, 0.297, oak)
    B(x, 3.21, -4.895, 3.85, 0.752, 0.087, edge)
    lightPanel(
      x,
      3.21,
      -4.839,
      3.79,
      0.68,
      s === -1 ? left : right,
      s === -1 ? '101   /   ' + en : '102   /   ' + en,
    )
    lightPanel(x, 3.144, -5.128, 2, 0.44, '门厅', 'LOBBY', PI, 0x256d58)
    for (let i = 0; i < 5; i++) {
      const a = x + s * (1.74 + i * 0.13)
      B(a, 1.42, -5.182, 0.105, 2.81, 0.048, oak)
    }
    // Dado panels and mouldings, including a continuous return on the back wall.
    B(x, 0.527, -15.112, 8.05, 0.768, 0.04, lining)
    B(x, 0.949, -15.079, 8.05, 0.066, 0.073, rail)
    B(x, 0.888, -15.081, 8.05, 0.021, 0.055, edge)
    for (let j of both) {
      B(x + j * 3.978, 0.528, -10.13, 0.04, 0.765, 9.98, lining)
      B(x + j * 3.946, 0.949, -10.13, 0.067, 0.066, 9.98, rail)
      B(x + j * 3.951, 0.888, -10.13, 0.053, 0.021, 9.98, edge)
      for (let col = 0; col < 9; col++)
        B(x + j * 3.95, 0.516, -5.65 - col * 1.11, 0.025, 0.731, 0.018, woodwork ? 0x684637 : 0xb4b8b1)
      trim(x + j * 3.99, -10.13, 0.05, 9.98)
      for (let i = 0; i < 3; i++) line(x + j * 1.91, -6.91 - i * 3.21, 1.78, 0.4)
      B(x + j * 3.65, 3.63, -10.13, 0.59, 0.43, 10.04, pane)
      B(x + j * 3.326, 3.469, -10.13, 0.08, 0.072, 9.92, lamp)
    }
    trim(x, -15.092, 8.02, 0.068)
    B(x, 0.008, -10.124, 8.02, 0.016, 10.005, clinic ? m.tile : oak)
    B(s * 2.191, 1.36, -10.13, 0.05, 2.72, glazed ? 4.93 : 10.13, accent)
    B(s * 2.13, 2.76, -10.11, 0.076, 0.058, 10.13, brass)
    for (let i = glazed ? 1 : 0; i < (glazed ? 3 : 4); i++) {
      B(s * 2.11, 1.372, -6.55 - i * 2.34, 0.11, 1.53, 1.32, ivory)
      B(s * 2.041, 1.372, -6.55 - i * 2.34, 0.055, 1.37, 1.16, oak)
    }
    // Recessed ventilation cassettes and pale ceiling joints.
    for (let i = 0; i < 9; i++) B(x, 3.855, -5.87 - i * 1.075, 6.73, 0.03, 0.012, 0xb6b0a7)
    for (let i = -2; i <= 2; i++) B(x + i * 1.25, 3.855, -10.13, 0.011, 0.03, 10, 0xb6b0a7)
    for (const z of [-8.26, -12.04]) {
      B(x, 3.794, z, 1.15, 0.117, 0.77, 0xe3dfd9)
      B(x, 3.73, z, 1.055, 0.018, 0.654, 0x747472)
      for (let j = -4; j <= 4; j++) B(x, 3.714, z + j * 0.071, 1.06, 0.032, 0.032, pane)
    }
    B(s * 1.98, 0.014, -depth / 2, 0.05, 0.025, depth, brass)
    line(s * 5.62, -2.53, 7.46, 0.105)
    for (let i = 0; i < 9; i++) B(s * (2.62 + i * 0.824), 3.53, -2.56, 0.116, 0.53, 4.96, oak)
    bench(s * 8.92, -4.254)
    plant(s * 9.83, -1.51)
    plant(s * 3.18, -4.218)
    if (e.passage) {
      const w = H - 2.16
      wall(s * (w / 2 + 2.16), -D + 0.06, w, 0.122, k.stone)
    }
  }
  for (let i = 0; i < 3; i++) line(0, -6.3 - i * 3.58, 0.69, 1.29)
  // Direction blades can be read from the open front door.
  const boardDepth = -3.54
  for (let s of both) B(s * 1.82, 3.61, boardDepth, 0.034, 0.52, 0.034, edge)
  B(0, 3.112, boardDepth, 5.3, 0.58, 0.113, accent)
  print(0, 3.112, boardDepth + 0.061, 5.3, 0.58, 0, (g, w, h) => {
    g.fillStyle = '#' + accent.toString(16).padStart(6, '0')
    g.fillRect(0, 0, w, h)
    g.font = 'bold ' + Math.floor(h * 0.37) + 'px Microsoft YaHei, sans-serif'
    g.textBaseline = 'middle'
    g.fillStyle = '#fff'
    g.fillText('←  ' + left, w * 0.05, h * 0.51)
    g.textAlign = 'right'
    g.fillText(right + '  →', w * 0.95, h * 0.51)
    g.fillStyle = '#cda969'
    g.fillRect(w * 0.5, h * 0.24, 2, h * 0.52)
  })
  if (e.studyDepth) {
    wall(0, -depth + .09, H * 2, .18)
    fitStudy(k,m,e)
  } else if (!e.passage) {
    wall(0, -15.16, 4.58, 0.14, oak)
    lightPanel(0, 2.07, -15.073, 3.49, 1.25, e.name, en)
    bench(0, -14.47)
  } else {
    for (const s of both) {
      trim(s * 2.16, -(D + 15.2) / 2, 0.122, D - 15.2)
      B(s * 1.92, 1.85, -D + 0.31, 0.21, 3.7, 0.46, k.stone)
    }
    B(0, 3.33, -D + 0.28, 3.99, 0.68, 0.32, accent)
    lightPanel(0, 3.33, -D + 0.456, 2.73, 0.6, '庭院 ↑', 'COURTYARD')
  }
}
export function furnishedRoom(k, kind, s) {
  if (donghaiPrograms[kind]) return furnishDonghai(k, kind, s)
  if (labs[kind]) return furnishLab(k, kind, s)
  furnish(k, kind, s)
}
