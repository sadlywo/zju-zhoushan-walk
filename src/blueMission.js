import { quayAngle, worldPoint } from './harbor.js'

const { cos, sin, hypot, atan2 } = Math
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const fieldKey = 'zhoushan.coast.1'
export const surveys = {
  tide: {
    name: '赶海',
    area: '潮间带',
    tool: '防滑靴 · 观察筐',
    title: '退潮后的沙滩',
    hint: '靠近标记，翻找沙面。深色区域会被海水覆盖，可以切到低潮模拟。',
    fee: 3,
    seconds: 0.86,
  },
  dive: {
    name: '潜水',
    area: '浅海藻林',
    tool: '气瓶 · 面镜 · 脚蹼',
    title: '岩礁生境调查',
    hint: '靠近海底生物拍照，Q 下潜、R 上浮。上浮到水面可恢复游戏气量。',
    fee: 5,
    seconds: 1.15,
  },
  rov: {
    name: '驾驶 ROV',
    area: '沉船礁区',
    tool: '水下机器人 · 机械臂',
    title: '深水样线巡检',
    hint: '跟随声呐，Q 下潜、R 上浮。靠近目标可操作机械臂采样。L 切换探照灯。',
    fee: 7,
    seconds: 1.62,
  },
}

export const blueStations = Object.fromEntries(
  Object.keys(surveys).map((id, i) => {
    const [x, z] = worldPoint(9.4 + i * 4.4, -1.76)
    return [id, { id, x, z, yaw: -quayAngle, name: id === 'rov' ? '驾驶 ROV · 六项探索' : surveys[id].name + ' · ' + surveys[id].area }]
  }),
)
export function nearStation(p) {
  if (!p || p.z < 950) return
  let closest,
    limit = 2.85
  for (const point of Object.values(blueStations)) {
    const d = hypot(p.x - point.x, p.z - point.z)
    if (d < limit) {
      limit = d
      closest = point
    }
  }
  return closest
}
export const models = [
  // Coordinates are in metres in each activity's local frame.
  [
    'tide',
    'scallop',
    '扇贝壳',
    0.9,
    4.68,
    0.23,
    '拾取空壳',
    '扇形壳上的放射肋由壳顶向边缘展开，壳面还能找到横向生长纹。',
  ],
  [
    'tide',
    'crab',
    '招潮蟹',
    -5.7,
    2.48,
    0.21,
    '记录后放归',
    '雄蟹的一只鳌特别大，挥动大鳌可以向同类传递信号。观察眼柄和步足。',
  ],
  ['tide', 'whelk', '螺壳', 5.6, 0.41, 0.17, '拾取空壳', '壳体绕着中轴逐圈长大。观察壳口朝向，可以判断旋向。'],
  ['tide', 'star', '海星', 1.44, -2.32, 0.36, '记录后放归', '腕的下方有成排管足，海星借助水管系统移动和取食。'],
  ['dive', 'urchin', '海胆', 0.59, 7.59, 0.23, '水下摄影', '海胆的硬壳外有许多活动的棘。棘可以防御，管足负责附着。'],
  ['dive', 'anemone', '海葵', -6.3, 0.77, 0.35, '水下摄影', '海葵是刺胞动物。它们用带刺细胞的触手捕获经过的小动物。'],
  [
    'dive',
    'octopus',
    '章鱼',
    6.28,
    -6.48,
    0.46,
    '水下摄影',
    '八条腕的内侧布满吸盘。章鱼能通过皮肤里的色素细胞迅速改变体色。',
  ],
  [
    'dive',
    'cucumber',
    '刺参',
    -4.61,
    -12.54,
    0.27,
    '水下摄影',
    '刺参吞食表层沉积物，摄取其中的有机质，参与海底物质循环。',
  ],
  [
    'rov',
    'bottle',
    '海底水样',
    0.54,
    7.45,
    0.46,
    '闭合采水器',
    '在指定深度封闭采水器，记录采水深度。水样可用于后续理化分析。',
  ],
  ['rov', 'net', '遗失渔具', 5.4, 1.54, 0.49, '夹取废弃网绳', '遗失渔网可能继续缠住海洋生物。观察渔网状态并记录位置。'],
  [
    'rov',
    'core',
    '沉积柱',
    -5.84,
    -5.4,
    0.54,
    '回收柱状样',
    '取样时保留沉积物的垂向层序，便于比较不同深度的颗粒颜色和粒度。',
  ],
  [
    'rov',
    'logger',
    '温盐记录仪',
    3.6,
    -14.8,
    0.47,
    '回收记录仪',
    '系泊记录仪定时测量温度和电导率等参数，长期序列可用来研究水团变化。',
  ],
].map(([mode, id, title, x, z, size, method, text], i) => ({
  mode,
  id,
  title,
  x,
  z,
  size,
  method,
  text,
  number: i + 1,
}))

export function terrainHeight(mode, x, z) {
  if (mode === 'wreck' && Math.abs(x) < 4.1 && z < 4.5 && z > -12.4) return -24.56
  if (mode === 'tide')
    return 0.193 * z + 0.087 * sin(x * 1.2 + z * 0.17) + 0.052 * cos(x * 0.6 - z * 1.72) + 0.021 * sin(z * 3.66)
  const base = mode === 'dive' || mode === 'photo' || mode === 'farm' ? -5.43 : mode === 'sub' ? -108.8 : -22.75
  return (
    base +
    0.197 * (z - 8) +
    0.62 * sin(x * 0.348 + z * 0.31) +
    0.24 * cos(x * 0.428 - z * 0.68) +
    0.092 * sin(x * 0.92 + z * 0.71)
  )
}
// Illustrative semidiurnal cycle. The campus clock can be paused by the
// player, so an independent low-water preview never advances a school day.
export function tideAt(hour, preview = false) {
  const phase = ((hour - 2) * Math.PI * 2) / 12.42
  return preview
    ? { height: -0.64, label: '低潮模拟' }
    : {
        height: 0.64 * cos(phase),
        label: cos(phase) > 0.965 ? '高潮' : cos(phase) < -0.965 ? '低潮' : sin(phase) > 0 ? '退潮' : '涨潮',
      }
}
export function readNotes(storage) {
  const entries = {}
  try {
    const raw = JSON.parse(storage.getItem(fieldKey))
    for (const { id } of models) {
      const s = raw?.[id]
      if (
        s &&
        Number.isFinite(s.depth) &&
        Number.isFinite(s.hour) &&
        s.hour >= 0 &&
        s.hour < 24 &&
        s.depth >= 0 &&
        s.depth <= 48
      )
        entries[id] = { depth: s.depth, hour: s.hour, preview: !!s.preview }
    }
  } catch {}
  return entries
}

export function startSurvey(mode, notes = {}, hour = 9.5) {
  if (!Object.hasOwn(surveys, mode)) throw new Error('未知调查区域')
  const s = {
    mode,
    notes,
    sceneTime: 0,
    preview: false,
    first: false,
    light: true,
    view: false,
    resource: 100,
    x: 0,
    z: 9,
    y: 0,
    yaw: 0,
    pitch: 0.14,
    vx: 0,
    vz: 0,
    vy: 0,
    effort: 0,
    scan: 0,
    speed: 0,
    hour,
    tide: tideAt(hour),
    target: null,
    opened: null,
    paused: false,
    forced: false,
  }
  const land = mode === 'tide',
    robot = mode === 'rov'
  const samples = models.filter((m) => m.mode === mode).map((m) => ({ ...m, y: terrainHeight(mode, m.x, m.z) }))
  const goal = surveys[mode]
  s.samples = samples
  function spawn() {
    Object.assign(s, {
      x: 0,
      z: land ? 6.31 : 9,
      yaw: 0,
      pitch: 0.14,
      vx: 0,
      vy: 0,
      vz: 0,
      effort: 0,
      speed: 0,
      scan: 0,
      resource: 100,
    })
    s.y = terrainHeight(mode, s.x, s.z) + (land ? 0 : 1.38)
    if (!land) s.pitch = 0.31
  }
  const exposed = (p) => !land || p.y >= s.tide.height - 0.06
  const range = (p) => hypot(s.x - p.x, s.z - p.z, land ? 0 : s.y - p.y - p.size * 0.34)
  function track(target) {
    s.target = target
    s.scan = 0
  }
  function suggest() {
    const free = samples.filter((p) => !notes[p.id] && exposed(p))
    const pool = free.length ? free : samples.filter((p) => !notes[p.id])
    track(pool[0] || samples[0])
  }
  function look() {
    const p = s.target
    s.yaw = atan2(p.x - s.x, s.z - p.z)
    s.pitch = land ? 0.19 : clamp(atan2(s.y - p.y, hypot(p.x - s.x, p.z - s.z)), 0.12, 0.75)
  }
  function select(id) {
    track(samples.find((p) => p.id === id) || samples[(samples.indexOf(s.target) + 1) % samples.length])
    look()
  }
  function setHour(h) {
    s.hour = h
    s.tide = tideAt(h, land && s.preview)
  }
  function drawPreview() {
    s.preview = !s.preview
    setHour(s.hour)
  }
  function tick(dt, input, h = hour) {
    dt = clamp(dt, 0, 0.12)
    s.sceneTime += dt
    setHour(h)
    if (s.paused || s.opened) return
    if (s.forced) {
      spawn()
      s.forced = false
      suggest()
      look()
      return
    }
    s.yaw += dt * input.turn * 1.86
    const f = input.forward,
      r = input.side
    const top = land ? 3.36 : robot ? 4.24 : 3.42
    const scale = top / Math.max(1, hypot(f, r, input.lift))
    const damp = 1 - Math.exp(-dt * (land ? 13 : robot ? 4.8 : 7.5))
    const co = cos(s.yaw),
      si = sin(s.yaw)
    s.vx += ((f * si + r * co) * scale - s.vx) * damp
    s.vz += ((r * si - f * co) * scale - s.vz) * damp
    s.vy += (input.lift * scale * 0.66 - s.vy) * damp
    s.speed = hypot(s.vx, s.vz, land ? 0 : s.vy)
    s.effort = (robot ? 0.07 : land ? 0.27 : 0.55) * Math.min(2, s.speed)
    s.x = clamp(s.x + s.vx * dt, -14, 14)
    s.z = clamp(s.z + s.vz * dt, land ? -6 : -18, land ? 12 : 14)
    if (land) {
      // Waders can only advance a short distance into the swash zone.
      s.z = Math.max(s.z, (s.tide.height - 0.31) / 0.193)
      s.y = terrainHeight(mode, s.x, s.z)
    } else {
      const bed = terrainHeight(mode, s.x, s.z)
      s.y = clamp(s.y + s.vy * dt, bed + 0.62, robot ? -12 : -0.27)
      if (!robot && s.y > -0.72) s.resource = Math.min(100, s.resource + dt * 24)
      else
        s.resource = Math.max(
          0,
          s.resource -
            dt * (robot ? 0.19 + (s.light ? 0.19 : 0) + s.speed * 0.13 : 0.29 + s.speed * 0.114 - s.y * 0.012),
        )
      if (s.resource <= 0) {
        s.forced = true
        s.scan = 0
        return 'empty'
      }
    }
    if (s.scan <= 0) {
      const close = samples
        .filter((p) => range(p) < 2.45 && exposed(p) && !notes[p.id])
        .sort((a, b) => range(a) - range(b))[0]
      if (close && range(s.target) > 2.45) track(close)
    } else {
      if (!exposed(s.target) || range(s.target) > 2.93) {
        s.scan = 0
        return 'lost'
      }
      s.scan = Math.min(1, s.scan + dt / goal.seconds)
      if (s.scan >= 1) {
        s.scan = 0
        s.opened = s.target
        s.first = !notes[s.target.id]
        if (s.first) {
          notes[s.target.id] = { depth: land ? 0 : Math.round(-s.target.y * 10) / 10, hour: s.hour, preview: s.preview }
          return 'sample'
        }
        return 'repeat'
      }
    }
  }
  function scan() {
    if (s.paused || s.opened || s.scan > 0 || s.forced) return
    if (!exposed(s.target)) return 'covered'
    if (range(s.target) > 2.7) return 'far'
    look()
    s.scan = 0.001
  }
  function resume() {
    s.paused = false
    s.opened = null
    s.first = false
    suggest()
    look()
  }
  spawn()
  suggest()
  return { s, range, exposed, select, tick, look, spawn, drawPreview, scan, resume }
}
