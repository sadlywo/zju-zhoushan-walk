import * as T from 'three'
import { canvasMap, PI, random } from './kit.js'
import { labs, programs } from './rooms.js'

// Coordinates relative to the threshold, just like fitRoom. The room names,
// accent and door order come from the playable rooms, including side entries.
const sides = [-1, 1]
const schemes = {
  library: ['book', '开卷阅海', '轻声阅览', '借阅归还'],
  teaching: ['book', '海洋课堂', '课程交流', '课堂研讨'],
  student: ['social', '社团与创作', '社团招新', '作品交流'],
  history: ['heritage', '海岛记忆', '校园沿革', '海洋往事'],
  hotel: ['heritage', '海岛旅居', '宾客服务', '客房指引'],
  office: ['heritage', '校区服务', '访客接待', '办事咨询'],
  medical: ['clinic', '校区医务', '接待咨询', '安静候诊'],
  canteen: ['dining', '知味小馆', '光盘行动', '餐具回收'],
  dorm: ['social', '听潮生活', '宿舍公约', '休息时间'],
  dorm2: ['social', '晨曦生活', '阅读分享', '安静自习'],
  dorm3: ['social', '拾光生活', '楼层交流', '邻里互助'],
  dorm4: ['social', '望海生活', '洗衣空间', '文明晾晒'],
  robot: ['survey', '水下机器人', '留意机械臂', '勿碰推进器'],
  workshop: ['survey', '模型与标定', '佩戴护目镜', '注意飞屑'],
  harbor: ['survey', '港口与海岸', '水槽观测', '注意湿滑'],
  fluid: ['survey', '海洋流场', '转台观测', '勿碰转台'],
  science: ['survey', '海洋观测', '样品分类', '设备防潮'],
  engineering: ['survey', '深海工程', '注意高压', '勿触阀门'],
  lab: ['survey', '海洋实验', '实验防护', '仪器管理'],
  dhData: ['survey', '智慧海洋', '海况监测', '数据采集'],
  dhOptics: ['survey', '海洋光学', '光学实验', '勿直视光源'],
  dhRobots: ['survey', '深海潜航', '留意机械臂', '勿碰推进器'],
}

// One small atlas and one batch for the room directories, exhibition prints,
// mural and the return-facing side of the direction blade.
function artwork(kind, scheme, program) {
  const [theme, title] = scheme
  const [, , en, color] = program
  const marine = theme === 'survey'
  const paper = '#f3ebd8', gold = '#ebb76f', dark = '#' + color.toString(16).padStart(6, '0')
  const map = canvasMap(768, 384, g => {
    function bar(x, y, w, h, c) {
      g.fillStyle = c
      g.fillRect(x, y, w, h)
    }
    function label(str, x, y, size, c, max, align = 'left') {
      g.font = '600 ' + size + 'px Microsoft YaHei, sans-serif'
      g.fillStyle = c
      g.textBaseline = 'middle'
      g.textAlign = align
      g.fillText(str, x, y, max)
    }
    function line(points, width, c) {
      g.beginPath()
      points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y))
      g.strokeStyle = c
      g.lineWidth = width
      g.stroke()
    }
    function dot(x, y, r, c) {
      g.fillStyle = c
      g.beginPath()
      g.arc(x, y, r, 0, PI * 2)
      g.fill()
    }
    function emblem(i, c, ground) {
      if (marine && i === 2) {
        // Warning triangle, set in the blank frame beside the observation glass.
        line([[11, 84], [75, 3], [139, 84], [10, 84]], 7, gold)
        bar(70, 27, 10, 29, c)
        dot(75, 70, 6, c)
      } else if (marine && i === 1) {
        // Vehicle section with pressure vessel and inspection ports.
        dot(42, 53, 27, c)
        dot(101, 53, 27, c)
        bar(41, 26, 61, 54, c)
        bar(59, 13, 30, 13, c)
        bar(71, 4, 6, 11, c)
        for (const x of [43, 72, 101]) dot(x, 52, 9, gold)
        bar(127, 50, 11, 6, c)
        bar(137, 36, 6, 34, c)
      } else if (i === 2) {
        // Lantern, gallery and cliff silhouette of Qizhen Tower.
        line([[44, 85], [53, 32], [80, 32], [89, 85]], 5, c)
        bar(41, 28, 51, 5, c)
        bar(55, 12, 23, 14, gold)
        bar(48, 6, 37, 6, c)
        for (const y of [46, 60, 74]) bar(64, y, 6, 7, c)
        for (const s of sides) line([[84, 19], [143, 19 + s * 12]], 3, gold)
        line([[3, 90], [34, 83], [95, 83], [143, 90]], 4, c)
      } else if (i === 3 && !marine) {
        dot(88, 25, 23, gold)
        for (let j = 0; j < 5; j++)
          line([[4, 56 + j * 8], [49, 17 + j * 11], [98, 55 + j * 8],
            [126, 39 + j * 9], [149, 54 + j * 8]], 3, c)
      } else if (theme === 'book' && i === 1) {
        for (let j = 0; j < 7; j++) {
          const x = j * 15 + 4, h = 52 + j % 3 * 12
          bar(x, 81 - h, 12, h, c)
          bar(x + 2, 85 - h, 8, 7, gold)
        }
        line([[109, 8], [133, 79]], 12, c)
        bar(0, 83, 150, 6, c)
      } else if (theme === 'book') {
        for (const s of sides) {
          for (let n = 0; n < 6; n++) {
            const y = 18 + n * 10
            line([[75, y + 13], [75 + s * 26, y + 2], [75 + s * 59, y - 3]], 4, n === i ? gold : c)
          }
          line([[75 + s * 61, 17], [75 + s * 61, 74], [75, 89]], 3, c)
        }
        bar(99, 15, 10, 36, gold)
      } else if (theme === 'clinic') {
        bar(30, 32, 90, 30, c)
        bar(60, 2, 30, 90, c)
        line([[4, 48], [53, 48], [66, 28], [78, 65], [89, 48], [146, 48]], 4, gold)
      } else if (theme === 'dining') {
        dot(74, 48, 41, c)
        dot(74, 48, 33, ground)
        dot(74, 48, 21, gold)
        for (const x of [130, 141]) line([[x, 4], [x - 9, 88]], 4, c)
        dot(14, 23, 10, c)
        bar(12, 24, 5, 64, c)
      } else if (theme === 'heritage' && !i) {
        for (let j = 0; j < 7; j++) bar(18 + j * 18, 43, 5, 36, c)
        line([[3, 28], [41, 28], [73, 6], [104, 28], [147, 28]], 5, c)
        for (const y of [37, 80, 87]) bar(9, y, 132, 4, y === 37 ? gold : c)
      } else {
        dot(110, 21, 18, gold)
        for (let j = 0; j < 7; j++) {
          const points = []
          for (let n = 0; n <= 32; n++)
            points.push([n * 4.5, 30 + j * 8 + 9 * Math.sin(n * .27 + j * .33 + i + kind.length)])
          line(points, 2.7, c)
        }
        if (marine) {
          bar(45, 12, 3, 71, c)
          bar(24, 21, 45, 15, gold)
          dot(46, 11, 5, gold)
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const bg = i % 2 ? paper : dark, fg = i % 2 ? dark : paper
      g.save()
      g.translate(i * 192, 0)
      bar(0, 0, 192, 220, bg)
      label(i < 2 ? '1F    /    10' + (i + 1) : marine ? 'LAB    /    0' + (i - 1) : 'ZJU    /    0' + (i - 1),
        15, 20, 14, fg, 145)
      bar(154, 14, 22, 9, gold)
      bar(14, 35, 163, 2, fg)
      label(i < 2 ? program[i] : scheme[i], 15, 61, 22, fg, 164)
      g.translate(23, 83)
      emblem(i, fg, bg)
      g.translate(-23, -83)
      label(i < 2 ? en : marine ? 'LABORATORY' : 'ZHOUSHAN', 16, 199, 11, fg, 164)
      g.restore()
    }

    // A graphic island skyline over the bench and the programme title opposite.
    bar(0, 224, 332, 160, dark)
    dot(255, 291, 41, gold)
    for (let j = 0; j < 17; j++) {
      const points = []
      for (let x = 0; x <= 332; x += 4)
        points.push([x, 292 + j * 5 + 14 * Math.cos(x / 34) + 9 * Math.sin(j / 4 + x / 21)])
      line(points, 2, paper)
    }
    bar(336, 224, 432, 48, dark)
    label('←  ' + program[1], 350, 248, 20, paper, 175)
    label('1F', 552, 248, 17, gold, 36, 'center')
    label(program[0] + '  →', 753, 248, 20, paper, 175, 'right')
    bar(336, 276, 432, 108, paper)
    bar(349, 286, 7, 88, gold)
    label(title, 373, 314, 34, dark, 283)
    label(en, 374, 354, 16, dark, 300)
    label('1F', 743, 331, 47, dark, 75, 'right')
  })
  const surface = new T.MeshBasicMaterial({ map, toneMapped: false })
  surface.name = 'Foyer · ' + kind
  return surface
}

function gallery(kit, e, m, scheme, program) {
  const { box } = kit
  const face = artwork(e.kind, scheme, program)
  function panel(x, y, z, w, h, a, u, v, imageWidth, imageHeight) {
    const plane = new T.PlaneGeometry(w, h)
    const uv = plane.attributes.uv
    // Two-pixel gutters avoid sampling from another print in the mip chain.
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (u + 2 + uv.getX(i) * (imageWidth - 4)) / 768,
        1 - (v + 2 + (1 - uv.getY(i)) * (imageHeight - 4)) / 384)
    }
    kit.grouped(plane.rotateY(a).translate(x, y, z), face, false)
  }
  const framed = (x, y, z, w, h) => {
    box(x, y, z, w + .088, h + .088, .06, 0x413933)
    box(x, y, z + .031, w + .036, h + .036, .022, 0xb79569)
  }
  // Slatted walls beside the two side-room openings. Keep clear of plants
  // and the signs directly above the doors.
  for (const s of sides) {
    const index = s < 0 ? 0 : 1
    framed(s * 4.025, 2.146, -4.811, 1.233, 1.419)
    panel(s * 4.025, 2.146, -4.759, 1.233, 1.419, 0, index * 192, 0, 192, 220)
    const glazed = labs[e.kind] || ['student', 'teaching', 'lab', 'library', 'office', 'sport'].includes(e.kind)
    // fitRoom provides either two or four empty solid backboards per side.
    // Skip the vision panels in glazed laboratories.
    for (let i = glazed ? 1 : 0; i < (glazed ? 3 : 4); i++) {
      const z = -6.55 - i * 2.34
      const card = (index * 2 + i) % 4
      panel(s * 2.003, 1.372, z, 1.067, 1.25, -s * PI / 2, 192 * card, 0, 192, 220)
      box(s * 2.052, 2.195, z, .095, .055, 1.24, 0x373c3f)
      box(s * 2.038, 2.158, z, .047, .022, 1.156, m.lit)
    }
  }
  framed(-8.988, 2.066, -4.82, 2.396, 1.157)
  panel(-8.988, 2.066, -4.768, 2.396, 1.157, 0, 0, 224, 332, 160)
  framed(8.988, 2.034, -4.82, 2.411, .608)
  panel(8.988, 2.034, -4.768, 2.411, .608, 0, 336, 276, 432, 108)
  // On the return walk the two rooms appear in reverse order.
  panel(0, 3.112, -3.61, 5.23, .535, PI, 336, 224, 432, 48)
  for (const s of sides) {
    box(0, 3.112 + s * .302, -3.54, 5.362, .038, .145, 0xb79569)
    box(s * 2.667, 3.112, -3.54, .035, .575, .145, 0x383d41)
  }
}

function ceiling(kit, e, m, theme, accent) {
  const { box } = kit
  const bronze = 0xbc9660, edge = 0x303c44
  const science = theme === 'survey' || theme === 'clinic'
  const natural = ['heritage', 'book', 'dining'].includes(theme)
  const batten = natural ? m.wood : science ? 0xd6dfdf : 0x956e55
  const depth = e.passage ? e.d : 15.25
  const mid = -(depth + 5) / 2
  const length = depth - 5.58

  // Bridge the two existing lateral rafts, leaving their strip lights visible.
  // The ceiling over the first-person camera is intentionally at least 3.2 m.
  if (science) {
    for (let i = -3; i <= 3; i++) {
      const x = i * .602
      box(x, 3.769, -2.485, .558, .161, 4.708, 0xc5d1d3)
      box(x, 3.649, -2.5, .057, .119, 4.623, i % 2 ? accent : edge)
      if (i % 2) box(x, 3.581, -2.5, .034, .021, 4.618, m.lit)
    }
    for (const s of sides) {
      box(s * 2.27, 3.541, -2.5, .346, .441, 4.747, accent)
      box(s * 2.27, 3.306, -2.5, .266, .039, 4.712, 0xd7dfdf)
      // Open-faced air return on the side of the soffit.
      for (let i = 0; i < 4; i++)
        box(s * 2.093, 3.432 + i * .052, -2.498, .023, .026, 4.37, edge)
    }
  } else {
    const center = -2.157
    box(0, 3.805, -2.505, 4.91, .084, 4.828, 0x483b35)
    for (let i = -10; i <= 10; i++) {
      const x = i * .228
      const wave = natural ? .074 * Math.cos(i * .74) : .095 * Math.sin(i * .66)
      box(x, 3.664 + wave / 2, -2.512, .099, .229 + wave, 4.764, batten)
    }
    const rings = theme === 'heritage' ? 8 : 48
    const pendant = (x, z, r, height) => {
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2
        box(x + .91 * r * Math.cos(a), (height + 3.78) / 2, z + .91 * r * Math.sin(a),
          .019, 3.78 - height, .019, bronze)
      }
      // A single merged luminaire batch for the rings in every bay.
      const trim = new T.TorusGeometry(r, .038, 6, rings).rotateX(PI / 2)
      kit.grouped(trim.translate(x, height, z), m.lit, false)
    }
    pendant(0, center, .875, 3.321)
    pendant(0, center, .535, 3.258)
    if (!natural) for (const s of sides) pendant(s * 1.679, center, .37, 3.349)
  }

  // Paired continuous coves and repeated acoustic islands between the three
  // existing centre lights. The courtyard door at the far end stays clear.
  for (const s of sides) {
    box(s * 1.798, 3.695, mid, .827, .332, length, batten)
    box(s * 1.366, 3.552, mid, .079, .099, length, accent)
    box(s * 1.283, 3.611, mid, .122, .042, length, m.lit)
    box(s * 2.134, 3.381, mid, .147, .315, length, science ? edge : m.wood)
    for (let j = 0; j < 3; j++)
      box(s * (1.538 + j * .177), 3.526, mid, .025, .026, length, edge)
    // The acute angle facing the entrance reveals these returns, even before
    // the player has walked through the glass doors.
    box(s * 2.156, 1.786, -5.054, .128, 3.567, .18, accent)
    box(s * 2.076, 1.722, -5.054, .032, 3.425, .192, science ? 0xdde7df : bronze)
    box(s * 2.094, 3.251, mid, .072, .041, length, m.lit)
  }
  const spans = Math.max(3, Math.round(length / 3.55))
  for (let i = 0; i <= spans; i++) {
    const z = mid + length / 2 - .114 - (length - .228) * i / spans
    box(0, 3.647, z, 2.653, .297, .182, batten)
    if (science) {
      box(0, 3.474, z, 2.597, .049, .196, accent)
    } else {
      for (const s of sides)
        box(0, 3.684, z + s * .185, 2.641, .221, .063, 0x845c3e)
    }
  }
}

function inlay(kit, e, m, theme, color) {
  const { box } = kit
  const depth = e.passage ? e.d : 15.25
  const metal = theme === 'survey' || theme === 'clinic' ? 0xb7c6cf : 0xb58543
  // Flush floor inlays, below the 13 mm contact shadow layer. There are no
  // new obstacles or height changes in the walking surface.
  function strip(x, z, w, d, c, angle = 0) {
    box(x, .006, z, w, .007, d, c, angle)
  }
  for (const s of sides) {
    const len = depth - 5.53
    strip(s * 1.698, -4.966 - len / 2, .127, len, color)
    strip(s * 1.558, -4.966 - len / 2, .031, len, metal)
    for (const j of [-1, 1]) {
      strip(s * 5.276, -2.614 + j * .812, 8.38, .077, color)
      strip(s * 5.276, -2.614 + j * .926, 8.38, .026, metal)
    }
    for (let i = 0; i < 6; i++)
      strip(s * (5.782 + i * .246), -4.73, .115, .292, i % 2 ? metal : color, -.365 * s)
    if (theme === 'survey') {
      for (let i = 0; i < 6; i++)
        strip(s * 1.396, -5.343 - i * .245, .113, .076, 0xe8af4e, s * .53)
    }
    if (!e.passage) {
      box(s * 2.056, 1.978, -15.04, .139, 3.463, .101, color)
      box(s * 1.963, 2.038, -15.043, .045, 2.623, .083, m.lit)
    }
  }
  // A small tessellated medallion inside the entrance mat and door tracks.
  const sidesCount = theme === 'survey' ? 6 : theme === 'clinic' ? 4 : theme === 'heritage' ? 8 : 24
  for (let i = 0; i < sidesCount; i++) {
    const a = 2 * PI * (i + .5) / sidesCount
    for (const r of [.728, .838]) {
      const length = 2 * (r - .023) * Math.tan(PI / sidesCount)
      strip(r * Math.sin(a), -2.744 + r * Math.cos(a), length - .01, .041, r < .8 ? metal : color, a)
    }
  }
  if (theme === 'clinic') {
    strip(0, -2.744, .953, .239, color)
    for (const s of sides) strip(0, -2.744 + s * .305, .239, .36, color)
  } else {
    for (let j = 0; j < 8; j++) {
      const a = PI * j / 4
      strip(.376 * Math.sin(a), -2.744 + .376 * Math.cos(a), .075, j % 2 ? .239 : .487,
        j % 2 ? metal : color, a)
    }
  }
}

// Fine folded leaves for the four existing pots. Keep the original stems and
// pot footprints. A single, double-sided mesh holds all four crowns.
function planting(kit) {
  const rand = random(794)
  const coords = [], colors = [], indices = []
  const palette = [0x456a36, 0x62883e, 0x375937, 0x78964d].map(c => new T.Color(c))
  for (const side of sides) {
    for (const [cx, cz] of [[3.18, -4.218], [9.83, -1.51]]) {
      for (let i = 0; i < 42; i++) {
        const a = i * 2.4 + rand() * .16, x = Math.cos(a), z = Math.sin(a)
        const t = i / 42, start = .76 + .33 * t
        const height = .38 + .31 * t + .163 * rand()
        const span = .45 - .188 * t + .07 * rand()
        const width = .058 + .052 * rand()
        const n = coords.length / 3
        const color = palette[i % palette.length]
        function vertex(u, v, h, light) {
          coords.push(side * cx + u * x - v * z, start + h, cz + u * z + v * x)
          colors.push(color.r * light, color.g * light, color.b * light)
        }
        vertex(.088, 0, 0, .39)
        vertex(span * .65, width, height * .69, .83)
        vertex(span * .69, 0, height * .74, 1.33)
        vertex(span * .65, -width, height * .69, .95)
        vertex(span, 0, height - .373 * (1 - t), 1.27)
        indices.push(n, n + 1, n + 2, n, n + 2, n + 3, n + 1, n + 4, n + 2, n + 2, n + 4, n + 3)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  kit.mesh(geometry, material, false)
}

export function fitFoyer(kit, e, m) {
  // Exclude the pool halls, gym staircase, tower, gates, market and links.
  // These have their own layouts and do not share the standard 21.2 m lobby.
  const scheme = schemes[e.kind]
  if (!scheme || e.hall || e.gym || e.half !== 10.6 || (e.passage && e.d < 15.25)) return
  const program = programs[e.kind]
  gallery(kit, e, m, scheme, program)
  ceiling(kit, e, m, scheme[0], program[3])
  inlay(kit, e, m, scheme[0], program[3])
  planting(kit)
}
