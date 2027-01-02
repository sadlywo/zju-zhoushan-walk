import { terrainHeight } from './blueMission.js'

const { sin, cos, hypot, atan2, abs } = Math
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const round = (x) => Math.round(x * 10) / 10
const site = (id, title, x, z, y, method, prompt, operation) => ({ id, title, x, z, y, method, prompt, operation })
const band = (low, high, unit = '%', max = 100) => ({ low, high, unit, max })
const choice = (right, ...wrong) => ({ right, options: [right, ...wrong] })

export const portraits = [
  { id: 'bream', title: '黑鲷', text: '银灰体侧有窄暗带。观察背鳍上连续排列的硬棘与软条。', size: 0.62 },
  { id: 'cuttle', title: '乌贼', text: '头部有一双眼，外套膜两边有一圈波动的鳍。它能借漏斗排水改变方向。', size: 0.54 },
  { id: 'puffer', title: '东方鲀', text: '短小的胸鳍快速摆动。观察腹部和体侧的斑点，拍摄时保持距离。', size: 0.51 },
  { id: 'bell', title: '海月水母', text: '伞部周期性收缩推动身体。中央有四个醒目的马蹄形结构。', size: 0.49 },
].map((p, i) => ({ ...p, mode: 'photo', method: '水下摄影', number: 13 + i }))

export const expeditions = {
  wreck: {
    name: '沉船探秘',
    platform: '水下机器人',
    fee: 14,
    hint: '打开探灯，沿沉船中线从船艉断口进入。读取两段铭牌，解开舱内记录箱，再从断口离开。',
    sites: [
      site('stern', '断艉 · 铭牌 27', 0, 4.1, -22.15, '除锈辨认', '轻扫铭牌，把清理力度控制在 30–58%。', band(30, 58)),
      site(
        'hold',
        '货舱 · 标号 46',
        0,
        -3.25,
        -22.8,
        '读取标号',
        '找到照明线缆后的第二组数字，调节侧光至 48–75%。',
        band(48, 75),
      ),
      site(
        'vault',
        '航行记录箱',
        0,
        -9.26,
        -23.35,
        '输入舱号',
        '依次拼接船艉和货舱铭牌上的数字。',
        choice('2746', '4627', '2764'),
      ),
      site('sternExit', '船艉断口外', 0, 6.9, -21.44, '上传测绘图', '沿中线返回断艉，确认记录箱数据完整。', 'confirm'),
    ],
  },
  farm: {
    name: '海洋牧场',
    platform: '轻装潜水',
    fee: 12,
    hint: '巡检浮球、鱼群和网衣，按模拟投喂区和水流信息调节设备。下潜或上浮时注意气量。',
    sites: [
      site(
        'probe',
        '浮标监测站',
        -2,
        5,
        -2.06,
        '读取探头',
        '左侧探头余电 14%，右侧余电 87%。应先换哪一块电池？',
        choice('左侧', '右侧', '无需更换'),
      ),
      site(
        'feed',
        '环形网箱',
        4.75,
        1.34,
        -2.43,
        '投放饵料',
        '观察盘内余料，按面板绿区给料，目标 4–7 格。',
        band(4, 7, ' 格', 12),
      ),
      site('repair', '网衣破损点', 5, -5.64, -4.46, '收紧补网绳', '橙色标记处有破口，张紧至 58–82%。', band(58, 82)),
      site(
        'kelp',
        '海藻绠绳',
        -5,
        -8.42,
        -3.3,
        '校正吊绳',
        '吊绳应随浮球变化。松开绞盘至 2–3 米。',
        band(2, 3, ' m', 5),
      ),
    ],
  },
  sub: {
    name: '深潜剖面',
    platform: '深海潜水器',
    fee: 18,
    hint: 'Q / R 控制压载升沉，松开自动悬停。在每盏信标旁减速，深度差小于 1.1 米时采集剖面。按 V 看舷窗。',
    sites: [
      site('beacon', '中层信标 · 40 m', 0, 7, -40, '校零深度计', '悬停并校准深度计。', 'profile'),
      site('middle', '测深线 · 66 m', -4, 0, -66, '读取水压', '记录深度与模拟压力。', 'profile'),
      site('deep', '近底流标 · 87 m', 3, -6, -87, '记录流向', '停稳后记录模拟流向。', 'profile'),
      site('chimney', '海底岩柱 · 108 m', 1, -9.58, -108, '绘制剖面', '悬停在岩柱旁，完成剖面测绘。', 'profile'),
    ],
  },
  photo: {
    name: '水下摄影赛',
    platform: '水下相机',
    fee: 15,
    seconds: 150,
    hint: '限时 150 秒拍四种生物。C 对准，靠近至 2–3 米，目标居中时按 F 快门。每张 25 分，清晰度和构图决定成绩。',
    sites: portraits.map(({ id, title, size }, i) => ({
      ...site(
        id,
        title,
        [0, -5, 6, 0][i],
        [5, 0.27, -5.3, -11][i],
        [-3.67, -3.24, -3.65, -4.25][i],
        '按快门',
        '让目标进入取景框中央，控制拍摄距离。',
        'shutter',
      ),
      size,
    })),
  },
  pollution: {
    name: '污染溯源',
    platform: '环保巡检 ROV',
    fee: 15,
    hint: '追踪海床上的遗失渔具与漂浮瓶，判断污染类型、循流找到源头。所有位置和数值都是游戏模拟。',
    sites: [
      site(
        'pet',
        '漂浮塑料瓶',
        4.32,
        3,
        -20.8,
        '识别并回收',
        '瓶身有 PET 三角标志。选择记录类别。',
        choice('塑料垃圾', '金属残片', '自然漂木'),
      ),
      site(
        'snare',
        '废弃网具',
        -3.2,
        0.25,
        -22.3,
        '解除缠绕',
        '标记可造成持续缠绕的渔业垃圾。',
        choice('幽灵渔具', '可溶颗粒', '浮游生物'),
      ),
      site(
        'trace',
        '异常荧光带',
        -5.2,
        -6,
        -24.05,
        '追踪源头',
        '模拟水流从东向西，污染物随流漂移。向哪一侧继续排查？',
        choice('向东', '向西', '原地等待'),
      ),
      site(
        'drum',
        '泄漏容器',
        5.02,
        -6,
        -24.8,
        '布设警戒标',
        '记录位置，远程布设模拟警戒标，信号 52–80%。',
        band(52, 80),
      ),
    ],
  },
  rescue: {
    name: '海上救援',
    platform: '救援艇',
    fee: 18,
    seconds: 120,
    hint: '两名落水者随浪漂移。松开油门减速至 1.5 m/s 以下，在 1.4–5 米外对准，按提示抛圈，接回后驶向码头。游戏模拟。',
    sites: [
      site('mayday', '遇险信标', 0, 4, 0, '接收呼救', '信标报告两人落水，确认位置并标记搜索区。', 'confirm'),
      site('first', '橙色救生衣', -8.41, -5.4, 0, '抛救生圈', '按绿区控制抛投距离。', 'throw'),
      site('second', '黄色救生衣', 8.28, -9.5, 0, '抛救生圈', '按绿区控制抛投距离。', 'throw'),
      site('home', '救援码头', 2, 10.6, 0, '靠泊移交', '回到码头，减速后移交两名获救者。', 'dock'),
    ],
  },
}

export const logKey = 'zhoushan.expeditions.1'
export function readExpeditions(storage) {
  const log = { projects: {}, albums: {} }
  try {
    const entries = JSON.parse(storage.getItem(logKey))
    for (const id of Object.keys(expeditions)) {
      const rec = entries?.projects?.[id]
      if (rec && Number.isInteger(rec.score) && rec.score >= 0 && rec.score <= 100 && rec.repeats > 0)
        log.projects[id] = { score: rec.score, repeats: clamp(Math.floor(rec.repeats), 1, 9999) }
    }
    for (const { id } of portraits) {
      const rec = entries?.albums?.[id]
      if (
        !rec ||
        !(
          Number.isFinite(rec.depth) &&
          rec.depth >= 0 &&
          rec.depth <= 12 &&
          Number.isFinite(rec.hour) &&
          rec.hour >= 0 &&
          rec.hour < 24
        )
      )
        continue
      const image =
        typeof rec.image === 'string' &&
        rec.image.length < 130000 &&
        /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(rec.image)
          ? rec.image
          : ''
      log.albums[id] = { depth: rec.depth, hour: rec.hour, score: clamp(parseInt(rec.score) || 0, 0, 25), image }
    }
  } catch {}
  return log
}
export function recordProject(s, log) {
  if (!s.finished || s.reported || s.records.length !== s.project.sites.length) return
  s.reported = true
  const id = s.mode,
    previous = log.projects[id]
  const score = s.records.reduce((n, p) => n + p.score, 0)
  log.projects[id] = { score: Math.max(score, previous?.score || 0), repeats: 1 + (previous?.repeats || 0) }
  return {
    id,
    mission: id,
    title: s.project.name,
    score,
    depth: Math.max(...s.records.map((p) => p.depth)),
    hour: s.hour,
    first: !previous,
    records: s.records.map((p) => ({ ...p })),
    elapsed: round(s.runtime),
  }
}

export function photoScore(frame, distance, speed) {
  if (!frame || !frame.front || distance < 0.9 || distance > 5.2 || hypot(frame.x, frame.y) > 0.59) return 0
  const composition = 1 - hypot(frame.x, frame.y) / 0.59
  const focus = clamp(1 - abs(distance - 2.52) / 2.28, 0, 1)
  const still = clamp(1 - speed / 3, 0, 1)
  return Math.round(4 + 8 * composition + 9 * focus + 4 * still)
}

export function startExpedition(mode, hour = 9.5) {
  if (!Object.hasOwn(expeditions, mode)) throw Error('未知探索任务')
  const project = expeditions[mode]
  const boat = mode === 'rescue',
    diver = mode === 'photo' || mode === 'farm',
    sub = mode === 'sub'
  const samples = project.sites.map((site, i) => ({
    ...site,
    number: i + 1,
    homeX: site.x,
    homeZ: site.z,
    homeY: site.y,
  }))
  const s = {
    project,
    mode,
    samples,
    target: samples[0],
    notes: {},
    records: [],
    sceneTime: 0,
    runtime: 0,
    hour,
    remaining: project.seconds,
    scan: 0,
    light: true,
    view: mode === 'photo',
    paused: false,
    resource: 100,
    effort: 0,
    attempts: 0,
    finished: false,
  }
  function spawn() {
    Object.assign(s, {
      x: 0,
      z: 10,
      y: boat ? 0 : sub ? -33 : diver ? -2.61 : -20.78,
      vx: 0,
      vy: 0,
      vz: 0,
      speed: 0,
      resource: 100,
      scan: 0,
      challenge: null,
      frame: null,
    })
    look()
  }
  const range = (p = s.target) => hypot(s.x - p.x, s.z - p.z, s.y - p.y)
  function look() {
    const p = s.target
    s.yaw = atan2(p.x - s.x, s.z - p.z)
    s.pitch = boat ? 0.13 : clamp(atan2(s.y - p.y, hypot(p.x - s.x, p.z - s.z)), -0.82, 1.23)
  }
  function pulse() {
    const op = s.challenge
    return op?.max ? op.max * (0.5 - 0.5 * cos(s.pulse * 2.48)) : 0
  }
  function launch(score = 25) {
    s.points = Math.max(4, score - 3 * s.attempts)
    s.scan = 0.001
    s.vx = s.vy = s.vz = 0
    s.challenge = null
    s.frame = null
    if (mode === 'photo') s.snap = s.target.id
    return 'scan'
  }
  function answer(value) {
    if (!s.challenge || s.paused) return
    const op = s.challenge
    const correct = op.options ? value === op.right : pulse() >= op.low && pulse() <= op.high
    if (!correct) {
      s.attempts++
      return op.options ? '再核对线索，选取合适的判断。' : '未落在绿色区间，请再试一次。'
    }
    return launch()
  }
  function scan() {
    if (s.scan > 0 || s.paused || s.finished) return
    const p = s.target,
      op = p.operation,
      d = range()
    if (s.challenge) return answer()
    if (op === 'shutter') {
      const score = photoScore(s.frame, d, s.speed)
      if (!score) return d < 0.9 ? '距离太近，请退后。' : '请靠近到 5 米以内，按对准让目标出现在取景框中央。'
      return launch(score)
    }
    const throwing = op === 'throw'
    if (d > (throwing ? 5 : sub ? 3.45 : 2.83)) return '先靠近目标，按对准查看方向。'
    if (mode === 'wreck' && !s.light) return '舱内光线不足，先打开探灯。'
    if (mode === 'wreck' && abs(s.x) > 2.68 && s.z < 3.6) return '请从船艉断口进入船舱内。'
    if (sub && (abs(s.y - p.y) > 1.1 || s.speed > 1.28)) return '松开升沉键，深度差小于 1.1 米且航速降低后再记录。'
    if (boat && s.speed > 1.5) return '先松开油门，减速至 1.5 m/s 以下。'
    if (throwing) {
      if (d < 1.4) return '请留出至少 1.4 米的抛投空间。'
      if ((sin(s.yaw) * (p.x - s.x) - cos(s.yaw) * (p.z - s.z)) / d < 0.86) return '船头偏离，请按对准。'
    }
    look()
    if (op === 'confirm' || op === 'profile' || op === 'dock') return launch()
    s.pulse = 0
    s.challenge = throwing ? band(d - 0.84, d + 0.84, ' m', 6) : op
    s.vx = s.vy = s.vz = 0
    return 'challenge'
  }

  function move(dt, input) {
    const forward = input.forward || 0,
      side = input.side || 0,
      lift = boat ? 0 : input.lift || 0
    s.yaw += dt * ((input.turn || 0) * (boat ? 1.57 : 1.83) + (boat ? 1.52 * side : 0))
    const lateral = boat ? 0 : side,
      thrust = (boat ? 7.65 : sub ? 5.15 : diver ? 3.35 : 4.46) / Math.max(1, hypot(forward, lateral, lift))
    const a = sin(s.yaw),
      b = cos(s.yaw)
    const damp = 1 - Math.exp(-dt * (boat ? 2.95 : sub ? 2.42 : diver ? 8 : 5.7))
    s.vx += ((forward * a + lateral * b) * thrust - s.vx) * damp
    s.vz += ((lateral * a - forward * b) * thrust - s.vz) * damp
    s.vy += ((sub ? 6.9 : thrust * 0.77) * lift - s.vy) * damp
    s.speed = hypot(s.vx, s.vy, s.vz)
    s.effort = (diver ? 0.44 : 0.077) * Math.min(2, s.speed)
    let x = clamp(s.x + s.vx * dt, -14.5, 14.5),
      z = clamp(s.z + s.vz * dt, -18, 14)
    if (mode === 'wreck') {
      // Hulk side frames and bow bulkhead. Players enter and leave through
      // the open aft end, with a clearance margin around the ROV.
      if (z < 3.63 && z > -11.8) {
        if (s.z >= 3.63 && abs(x) >= 2.61 && abs(x) < 3.78) z = 3.63
        else if (s.z <= -11.8 && abs(x) < 3.78) z = -11.8
        else if (abs(s.x) < 2.68 && abs(x) > 2.62) x = Math.sign(x) * 2.62
        else if (abs(s.x) > 3.1 && abs(x) < 3.78) x = Math.sign(x) * 3.78
        if (abs(x) < 2.68) z = Math.max(-10.31, z)
      }
    }
    s.x = x
    s.z = z
    if (!boat) {
      const inHold = mode === 'wreck' && z < 3.63 && z > -11.8 && abs(x) < 2.68
      const min = inHold ? -23.57 : terrainHeight(mode, x, z) + 0.64
      const max = inHold ? -20.83 : sub ? -28 : diver ? -0.39 : -13
      s.y = clamp(s.y + s.vy * dt, min, max)
    }
    s.resource =
      diver && s.y > -0.63
        ? Math.min(100, s.resource + dt * 24)
        : Math.max(0, s.resource - dt * (0.23 + s.speed * 0.094 + (s.light ? 0.12 : 0)))
  }
  function animate() {
    for (const p of samples) {
      if (boat && p.operation === 'throw') {
        p.x = p.homeX + 0.79 * sin(0.51 * s.runtime + p.number * 3)
        p.z = p.homeZ + 0.45 * cos(0.73 * s.runtime + p.number)
      }
      if (mode === 'photo') {
        p.x = p.homeX + 1.3 * sin(0.73 * s.runtime + p.number * 4)
        p.y = p.homeY + 0.33 * cos(1.06 * s.runtime + p.number)
        p.z = p.homeZ + 0.46 * cos(0.52 * s.runtime + p.number)
      }
    }
  }

  function tick(dt, input = {}, h = hour) {
    if (s.paused || s.opened || s.finished || s.timeout) return
    dt = clamp(dt, 0, 0.12)
    s.sceneTime += dt
    s.runtime += dt
    s.hour = h
    if (project.seconds) {
      s.remaining = Math.max(0, project.seconds - s.runtime)
      if (!s.remaining && !s.scan) {
        s.timeout = true
        s.challenge = null
        return 'timeout'
      }
    }
    if (s.challenge) {
      s.pulse += dt
      return
    }
    if (s.scan > 0) {
      s.scan = Math.min(1, s.scan + dt / (s.target.operation === 'throw' ? 2.41 : mode === 'photo' ? 0.53 : 1.35))
      if (s.scan < 1) return
      const p = s.target
      s.notes[p.id] = true
      s.records.push({
        id: p.id,
        title: p.title,
        score: s.points,
        depth: round(Math.max(0, -p.y)),
        hour: s.hour,
        method: p.method,
        ...(sub ? { pressure: round(0.101 + -s.y * 0.01005) } : {}),
      })
      s.scan = s.attempts = 0
      if (s.records.length === samples.length) {
        s.finished = true
        return 'complete'
      }
      s.target = samples[s.records.length]
      look()
      return 'record'
    }
    animate()
    move(dt, input)
    if (s.resource <= 0) {
      spawn()
      return 'empty'
    }
  }
  spawn()
  return { s, spawn, range, look, tick, scan, answer, pulse }
}
