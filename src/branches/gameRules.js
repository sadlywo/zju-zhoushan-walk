// Stop indices point at the same safe positions as the map and start picker.
export const stories = {
  zhijiang: {
    name: '之江手记',
    title: '听见山里的钟',
    intro: '钟声越过草坪，穿过香樟，一直传到桥下。记住钟盘亮起的顺序，收集三处回响。',
    game: '钟楼回响',
    rules: '记住钟盘亮起的顺序，等提示后按方向键或点钟面复现。按错可重试，每次扣 5 分。',
    route: [1, 2, 3],
    pieces: ['钟声', '樟影', '水纹'],
    notes: [
      '钟楼的长影移过草坪。第一声钟响，惊起一群飞鸟。',
      '慎思堂前，斑驳的樟影从石狮的脚边爬上了台阶。',
      '站在桥心往下看，层层水纹把最后一声回响送进树林。',
    ],
    finish: '三枚印章已集齐。把钟楼和山林的暮色一起寄走吧。',
  },
  xixi: {
    name: '西溪手记',
    title: '拾遗 · 三张诗笺',
    intro: '有人把一首写给西溪的短诗夹进了还书箱。风一吹，三张诗笺散落在校园里。循着字迹找回它们吧。',
    game: '连字成诗',
    rules: '按顺序点亮相邻的字，补全诗句。只能横走或竖走。',
    route: [1, 2, 9],
    pieces: ['晨光', '檐雨', '秋信'],
    notes: ['晨光斜照小书窗', '细雨敲檐墨未干', '一页秋风寄远山'],
    finish: '诗笺已归还。翻到最后一页，那里还留着一枚银杏叶。',
  },
  huajiachi: {
    name: '华家池手记',
    title: '寻荷 · 湖畔观察簿',
    intro: '自然社要办湖畔画展，画册里还缺三张蜻蜓速写。沿着花香出发，帮忙捕捉它们点水的瞬间。',
    game: '蜻蜓点水',
    rules: '等蜻蜓飞进金圈，按空格或轻点水面，拍下点水瞬间。',
    route: [1, 2, 5],
    pieces: ['嫩荷', '花影', '涟漪'],
    notes: [
      '一枚新叶卷着露珠，蜻蜓把它当成了停机坪。',
      '廊架下落了一串紫花，一双透明的翅膀从花间穿过。',
      '池中小岛倒映在水里，蜻蜓一点，荡出一圈圈波纹。',
    ],
    finish: '三张速写赶上了画展。自然社把湖边的故事做成了明信片，送给你留念。',
  },
}

export function createPassport(campus, read, write) {
  const story = stories[campus.id]
  const route = story.route.map((index) => {
    const [label, x, z] = campus.stops[index]
    return { label, x, z, index }
  })
  const state = { next: -1, best: route.map(() => 0), practice: 0 }
  const score = (n) => (Number.isInteger(n) && n >= 1 && n <= 100 ? n : 0)
  try {
    const raw = JSON.parse(read())
    state.best = state.best.map((_, i) => score(raw?.best?.[i]))
    if (Number.isInteger(raw?.next) && route[raw.next] && state.best.slice(0, raw.next).every(Boolean)) {
      state.next = raw.next
    }
    state.practice = score(raw?.practice)
  } catch {}
  function save() {
    try {
      write(JSON.stringify(state))
      return true
    } catch {
      return false
    }
  }
  return {
    state,
    route,
    story,
    get goal() {
      return route[state.next] ?? null
    },
    guide(enabled) {
      state.next = enabled ? 0 : -1
      return save()
    },
    win(points, practice) {
      if (!score(points)) return false
      if (practice) state.practice = Math.max(state.practice, points)
      else {
        if (state.next < 0) return false
        state.best[state.next] = Math.max(state.best[state.next], points)
        if (++state.next === route.length) state.next = -1
      }
      return save()
    },
  }
}

// Carve a self-avoiding path through the nine type blocks. The spare glyphs
// never duplicate a solution character, so a correct prefix cannot dead-end.
export function poemGrid(line, random = Math.random) {
  const order = []
  function extend() {
    if (order.length === line.length) return true
    const last = order.at(-1)
    const choices = Array.from({ length: 9 }, (_, i) => i).filter(
      (i) =>
        !order.includes(i) &&
        (last === undefined ||
          Math.abs((i % 3) - (last % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(last / 3)) === 1),
    )
    while (choices.length) {
      order.push(choices.splice(Math.floor(random() * choices.length), 1)[0])
      if (extend()) return true
      order.pop()
    }
    return false
  }
  extend()
  const spare = [...'声叶江柳云月花春夜竹'].filter((g) => !line.includes(g))
  const tiles = Array.from({ length: 9 }, (_, i) => line[order.indexOf(i)] ?? spare.pop())
  return { order, tiles }
}

// One stroke of the flight traces the same curve as the row of blossoms.
export function flight(t) {
  return { x: 42 + t * 476, y: 126 + Math.sin(t * Math.PI * 2) * 42 }
}

export function pondGame(level, random = Math.random) {
  const targets = [[0.5], [0.8, 0.2], [0.2, 0.5, 0.8]][level].slice()
  if (random() > 0.5) targets.reverse()
  const radius = 43 - 5 * level
  let time = 0,
    hits = 0,
    misses = 0,
    quality = 0,
    delay = 0
  const game = {
    targets,
    radius,
    get hits() {
      return hits
    },
    get target() {
      return flight(targets[hits])
    },
    get position() {
      return flight(0.5 - 0.5 * Math.cos(time * (1.22 + level * 0.28)))
    },
    get error() {
      const { x, y } = game.position
      return Math.hypot(x - game.target.x, y - game.target.y) / radius
    },
    advance(dt) {
      time += dt
      delay = Math.max(0, delay - dt)
    },
    snap() {
      if (delay || hits === targets.length) return
      delay = 0.28
      const error = game.error
      if (error > 1) {
        misses++
        return { hint: '差一点！等它飞回来' }
      }
      quality += 100 - 40 * error
      hits++
      const hint = error < 0.25 ? '正中花心！' : '拍到了！'
      return {
        hint,
        points: hits < targets.length ? 0 : Math.max(1, Math.round(quality / hits) - 4 * misses),
      }
    },
  }
  return game
}
