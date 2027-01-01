import { newVoyage, sail } from './voyageMotion.js'

// Training coordinates in the local chart, not an actual survey or nautical chart.
export const stations = [
  {
    id: 'sonar',
    name: '声呐与雷达',
    site: '港外测线',
    u: -107,
    v: 18,
    bottom: 18,
    steps: [
      ['扫描海面', 3, '先看船顶的雷达天线。无线电波遇到船只、浮标和岸线会反射，回波给出水面目标的方位与距离。'],
      ['发射声波', 3, '水下改用声波。船底换能器向海床发射一个短脉冲，同时启动计时。画面将传播过程放慢。'],
      ['接收回波', 3, '海底把部分声能散射回来。等换能器收到回波，记下发射到接收的总时长。这是来回两程。'],
      [
        '计算距离',
        3,
        '测距 = 声速 × 往返时间 ÷ 2。本次用 1500 m/s，24 ms 要先换成 0.024 秒。这里从换能器量起，未加吃水改正。',
      ],
    ],
    question: '回波往返用了 24 ms。换能器距海底多远？',
    choices: ['36 m', '18 m', '9 m'],
    answer: 1,
    explain: '声波往返 36 m，单程为 18 m。雷达探测水面目标，声呐测的是水下距离。',
    result: '回波 24 ms · 单程 18 m',
  },
  {
    id: 'ctd',
    name: 'CTD 布放',
    site: '混合水域',
    u: -185,
    v: 156,
    bottom: 26,
    steps: [
      ['起吊出舷', 4, '外圈是开着盖的采水瓶，底部是传感器。CTD 测量电导率、温度和压力，再据此计算实用盐度和深度。'],
      ['下放剖面', 5, '观察温盐剖面随深度变化的趋势。这里的模拟海床在 26 米，架体下到 24 米就停止，保留离底距离。'],
      [
        '八米采水',
        4,
        '回收至 8 米时触发闭瓶。两端瓶盖合上，锁住这一层的海水。剖面仪连续测量，采水瓶只保留选定水层的样品。',
      ],
      ['绞车回收', 4, '保持瓶盖闭合，回收后核对站号、瓶号和闭瓶深度。读数已回到表层，瓶中仍是 8 米处的海水。'],
    ],
    question: '回收至船上后，瓶内海水属于哪一层？',
    choices: ['海面', '最深的 24 m', '闭瓶时的 8 m'],
    answer: 2,
    explain: '闭瓶那一刻决定样品的水层。瓶样可与同一深度的传感器记录交叉核对。',
    result: '剖面 0–24 m · 8 m 闭瓶',
  },
  {
    id: 'current',
    name: '流速计测速',
    site: '潮流断面',
    u: -37,
    v: 231,
    bottom: 22,
    steps: [
      [
        '吊装流速计',
        4,
        '这是声学多普勒流速剖面仪，简称 ADCP。四个换能器向不同方向倾斜，每个波束只测沿自身方向的速度分量。',
      ],
      ['浸没调平', 3, '将探头浸至 1.5 米，稳定姿态。实际处理中需要校正航向、倾斜和船速，这里假定船已定点并完成修正。'],
      ['采集散射信号', 4, '声束遇到随水移动的悬浮颗粒后产生后向散射。频率偏移告诉我们径向速度，回波时延用来区分水层。'],
      [
        '合成流速剖面',
        4,
        '合并各束的速度分量。箭头长度表示流速，方向是水流去向，从正北顺时针量。近底受旁瓣干扰的区域不参与判读。',
      ],
    ],
    question: '取样层流向为 090°，水正流向哪里？',
    choices: ['正东', '正西', '正北'],
    answer: 0,
    explain: '流向记录水流去向。090° 是东，270° 才是西。测流依靠频移，区别于靠回波时间测距。',
    result: '8 m 层 · 0.62 m/s 向东',
  },
  {
    id: 'core',
    name: '垂直贯入取样',
    site: '湾内沉积区',
    u: 118,
    v: 158,
    bottom: 16,
    steps: [
      [
        '检查取样器',
        4,
        '观察顶部配重、取样管、内衬和下端的抓芯瓣。配重提供贯入力，内衬容纳沉积物，抓芯瓣减少提升时样品滑落。',
      ],
      ['下放至近底', 4, '保持取样管竖直，下放到离底 2 米。注意屏幕分别给出的水深和贯入量，管口到达海床前贯入量为零。'],
      [
        '释放贯入',
        3,
        '最后一段靠重力加速，管口切入软底，沉积物自下进入内衬。观察泥面以下的贯入量随阻力增加而趋于稳定。',
      ],
      [
        '提取柱样',
        4,
        '提起时抓芯瓣收拢。观察分层并标明顶底方向。沉积物可能压缩或流失，所以实际回收芯长不一定等于贯入量。',
      ],
    ],
    question: '记录贯入量 0.85 m，能否直接当作回收芯长？',
    choices: ['可以，两者必定相等', '不能，需单独量芯长'],
    answer: 1,
    explain: '贯入量描述取样管的运动。芯样受压缩和流失影响，回收后应单独量长、标注顶底。',
    result: '贯入 0.85 m · 柱样回收',
  },
]
export const oceanRoute = stations.map((s) => s.id)
export const stationRadius = 23
export const maxDrift = 0.35
export const stationRange = (boat, s) => Math.hypot(s.u - boat.u, s.v - boat.v)
export const canDeploy = (boat, s) => s && stationRange(boat, s) <= stationRadius && Math.abs(boat.speed) <= maxDrift
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n))
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export function waterProfile(depth) {
  const change = smooth((depth - 5) / 12)
  return {
    temperature: 23.8 - 0.08 * depth - 3.1 * change,
    salinity: 28.4 + 0.083 * depth + 1.4 * change,
    pressure: depth * 1.006,
  }
}
export function readLab(station, phase, t) {
  const { id, bottom } = station
  const progress = phase + clamp(t)
  const cast = smooth(progress - 1)
  const recovery = 1 - smooth(progress - 3)
  let depth = 0,
    penetration = 0
  if (id === 'ctd') depth = ((bottom - 2) * cast - (bottom - 10) * smooth((progress - 2) / 0.65)) * recovery
  if (id === 'current') depth = cast * 1.5
  if (id === 'core') {
    penetration = 0.85 * smooth((progress - 2.48) / 0.35)
    depth = (cast * (bottom - 2) + 2 * clamp((progress - 2) / 0.48) ** 2 + penetration) * recovery
  }
  const soundSpeed = 1500,
    delay = ((2000 * bottom) / soundSpeed) * clamp((progress - 1) / 2)
  return { bottom, depth, soundSpeed, delay, ...waterProfile(depth), speed: 0.62, bearing: 90, penetration }
}
export function newCruise() {
  return { boat: newVoyage(), index: -1, phase: -1, progress: 0, wrong: -1, revision: 0, auto: false, report: false }
}
export function transit(boat, s) {
  const diff = Math.atan2(boat.u - s.u, boat.v - s.v) - boat.yaw
  const angle = Math.atan2(Math.sin(diff), Math.cos(diff))
  const helm = clamp((angle - boat.rate * 0.48) * 4, -1, 1)
  const brake = Math.abs(angle) > 0.47 || stationRange(boat, s) < 10 + boat.speed ** 2 / 4.25 || boat.speed < 0
  return [brake ? 0 : 1, helm, brake]
}
export function tickCruise(run, dt, input) {
  const s = stations[run.index]
  if (run.phase >= 0) {
    run.progress = clamp(run.progress + dt / s.steps[run.phase][1])
    return
  }
  if (input.some(Boolean) || !s) run.auto = false
  if (run.auto && (run.boat.warning || canDeploy(run.boat, s))) run.auto = false
  const leaving = run.boat.log < 48 && run.index > 0 && run.boat.v < 34
  const departure = run.boat.log < 21 ? { u: -54, v: 17 } : { u: -65, v: 51 }
  const controls = run.auto ? transit(run.boat, leaving ? departure : s) : input
  sail(run.boat, dt, ...controls)
  if (run.auto && canDeploy(run.boat, s)) {
    run.boat.speed = 0
    run.boat.rate = 0
    run.auto = false
  }
}
// All cooperative changes go through the same station and phase guards. A tap
// arriving twice, or two crew members advancing at once, cannot skip a cast.
export function applyOrder(run, { type, value, revision }, captain = true) {
  if (revision !== run.revision) return false
  const s = stations[run.index]
  if (type === 'begin' && run.index === -1 && Number.isInteger(value) && stations[value]) {
    run.index = value
  } else if (type === 'assist' && captain && s && run.phase < 0 && !run.report) {
    run.auto = !run.auto
  } else if (type === 'deploy' && run.phase < 0 && !run.report && canDeploy(run.boat, s)) {
    run.phase = 0
    run.auto = false
    Object.assign(run.boat, { speed: 0, rate: 0, rudder: 0 })
  } else if (type === 'cancel' && run.phase >= 0) {
    run.phase = -1
  } else if (type === 'advance' && run.phase >= 0 && run.phase < 3 && run.progress === 1) {
    run.phase++
  } else if (type === 'replay' && run.phase >= 0 && run.progress === 1) {
    run.progress = 0
  } else if (
    type === 'answer' &&
    run.phase === 3 &&
    run.progress === 1 &&
    Number.isInteger(value) &&
    s.choices[value]
  ) {
    if (value !== s.answer) {
      run.wrong = value
      run.revision++
      return true
    }
    run.phase = -1
    run.index++
    run.report = true
  } else if (type === 'resume' && run.report) {
    run.report = false
  } else return false
  run.wrong = -1
  run.progress = 0
  run.revision++
  return true
}
