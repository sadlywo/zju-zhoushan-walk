// All dimensions are metres, with the room entrance centred on the +Z wall.
const PI = Math.PI
const BOTH = [-1, 1]
const OAK = 0xc59360,
  ASH = 0xe3be8b,
  WALNUT = 0x865438,
  SLATE = 0x354758
const WHITE = 0xf0eee6,
  PORCELAIN = 0xdce2df,
  STEEL = 0x93a6af,
  INK = 0x263139
const BLUE = 0x36668d,
  JADE = 0x468b87,
  GOLD = 0xc59247,
  CLAY = 0xc45d41
const BOOKS = [BLUE, 0x45615c, CLAY, 0xe9dcc6, GOLD, 0x923f37, JADE, 0x556a85]
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

// Draw at a common scale so the same artwork can be used on a frame, a
// chalkboard or a display. The coastline and plots are original illustrations.
function artwork(title, subtitle, mode = 'sea') {
  return (g, width, height) => {
    const w = 1000,
      h = (height / width) * w
    g.save()
    g.scale(width / w, width / w)
    const text = (str, x, y, px, fill, bold = true) => {
      g.font = (bold ? 'bold ' : '') + px + 'px ' + FONT
      g.fillStyle = fill
      g.fillText(str, x, y)
    }
    const rect = (x, y, a, b, color) => {
      g.fillStyle = color
      g.fillRect(x, y, a, b)
    }
    const curve = (start, end, fn, color, line = 3, fill = false) => {
      g.beginPath()
      g.moveTo(start, fn(start))
      for (let x = start + 1; x <= end; x++) g.lineTo(x, fn(x))
      if (fill) {
        g.lineTo(end, h)
        g.lineTo(start, h)
        g.fillStyle = color
        g.fill()
      } else {
        g.lineWidth = line
        g.strokeStyle = color
        g.stroke()
      }
    }

    if (mode === 'chalk' || mode === 'plot') {
      const board = mode === 'chalk'
      const fg = board ? '#f4f4e3' : '#1b495e',
        accent = board ? '#ffdb85' : '#cb5e44'
      rect(0, 0, w, h, board ? '#214b42' : '#f1f1e8')
      text(title, 48, h * 0.18, 43, fg)
      text(subtitle, 48, h * 0.29, 20, accent)
      rect(48, h * 0.34, 905, 2, fg)
      const mid = h * 0.62
      for (let i = 0; i <= 10; i++) rect(451 + i * 49, h * 0.4, 1, h * 0.43, fg + '42')
      for (let i = -3; i <= 3; i++) rect(451, mid + (i * h) / 14, 490, 1, fg + '42')
      rect(450, h * 0.4, 2, h * 0.43, fg)
      rect(450, mid, 503, 2, fg)
      for (const phase of [0, PI / 2]) {
        curve(451, 940, (x) => mid - Math.sin((x - 451) * 0.031 + phase) * h * 0.16, phase ? accent : fg)
      }
      text('η(x,t) = A cos(kx − ωt)', 48, h * 0.54, 30, fg, false)
      text('k = 2π / λ', 48, h * 0.68, 28, fg, false)
      text('T = 2π / ω', 48, h * 0.81, 28, fg, false)
      text('x', 952, mid + 12, 22, fg, false)
    } else if (mode === 'menu') {
      rect(0, 0, w, h, '#254541')
      text(title, 44, h * 0.27, 44, '#ffe8b6')
      rect(44, h * 0.36, 910, 3, '#d3b36c')
      subtitle.split('/').forEach((meal, i) => {
        const x = 46 + 230 * i
        text('0' + (i + 1), x, h * 0.57, 21, '#f7cd85')
        text(meal, x, h * 0.81, 31, '#ffffff')
      })
    } else {
      const historic = mode === 'archive'
      const sunset = /月|酒店|海岛印象|听潮/.test(title)
      const lighthouse = /日出|听潮|晨光|东海/.test(title)
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, historic ? '#f4e5c3' : sunset ? '#544b76' : '#f6eee0')
      sky.addColorStop(1, historic ? '#dbc090' : sunset ? '#f2997d' : '#91cdce')
      rect(0, 0, w, h, sky)
      const ink = historic ? '#763e28' : sunset ? '#fff4db' : '#143e54'
      const palette = historic
        ? ['#b99d72', '#ad8459', '#865735', '#683823', '#452d21']
        : sunset
          ? ['#bd8284', '#93627a', '#61456d', '#41365c', '#292e47']
          : ['#91b7b6', '#4b959c', '#23798b', '#195971', '#113b52']
      g.fillStyle = historic ? '#b35232' : sunset ? '#ffeac5' : '#ec9558'
      g.beginPath()
      g.arc(824, h * 0.34, Math.min(76, h * 0.16), 0, 2 * PI)
      g.fill()
      text(title, 50, h * 0.225, Math.min(65, h * 0.135), ink)
      text(subtitle, 52, h * 0.335, Math.min(23, h * 0.055), ink, false)
      palette.forEach((tone, i) => {
        const base = h * (0.55 + i * 0.09)
        const wave = (x) =>
          base +
          h *
            (0.065 * Math.sin(x * 0.007 + 2.2 * i) +
              0.028 * Math.sin(x * 0.021 - i * 1.9) +
              0.007 * Math.cos(x * 0.057 + i))
        curve(0, w, wave, tone, 0, true)
        curve(0, w, (x) => wave(x) + h * 0.014, '#ffffff82', 1.5)
      })
      if (historic) {
        for (const x of [300, 487, 674]) {
          const y = x === 487 ? 0.46 * h : 0.53 * h
          rect(x - 93, y, 187, 0.74 * h - y, '#e6cc9b')
          g.fillStyle = '#643c2a'
          g.beginPath()
          g.moveTo(x - 108, y)
          g.lineTo(x - 60, y - 0.055 * h)
          g.lineTo(x + 60, y - 0.055 * h)
          g.lineTo(x + 108, y)
          g.fill()
          for (let i = -3; i <= 3; i++) rect(x + i * 24 - 6, y + 0.025 * h, 12, 0.14 * h, ink)
        }
      } else {
        if (lighthouse) {
          rect(329, h * 0.42, 39, h * 0.24, '#fff9df')
          rect(329, h * 0.51, 39, h * 0.077, '#d66842')
          rect(323, h * 0.407, 51, h * 0.023, '#23334d')
          rect(332, h * 0.357, 33, h * 0.05, '#d66842')
          rect(338, h * 0.363, 21, h * 0.037, '#fff9df')
          rect(326, h * 0.344, 45, h * 0.013, '#23334d')
        } else if (sunset) {
          g.beginPath()
          g.moveTo(608, h * 0.68)
          g.lineTo(686, h * 0.452)
          g.lineTo(686, h * 0.68)
          g.fillStyle = '#fff0d7'
          g.fill()
          rect(598, h * 0.692, 130, h * 0.024, '#f9ddaa')
        }
        for (let i = 0; i < 5; i++) {
          const x = 585 + i * 34,
            y = h * (0.34 + Math.sin(i) * 0.05)
          g.beginPath()
          g.moveTo(x - 9, y)
          g.quadraticCurveTo(x - 3, y - 3, x, y + 3)
          g.quadraticCurveTo(x + 3, y - 3, x + 9, y)
          g.strokeStyle = ink
          g.lineWidth = 2
          g.stroke()
        }
      }
    }
    g.restore()
  }
}

export function furnitureTools(kit, side) {
  const { box, cylinder, obstacle, poster } = kit
  const left = side < 0
  const wood = left ? ASH : OAK
  const accent = left ? BLUE : JADE
  function solid(x, z, w, d, h, color) {
    box(x, h / 2, z, w, h, d, color)
    obstacle(x, z, w, d, 0, h)
  }
  function panel(title, sub, mode, wall = 0, offset = 0, y = 2.13, w = 3.25, h = 1.62) {
    const x = wall ? wall * 3.9 : offset
    const z = wall ? offset : -4.9
    const rot = (-wall * PI) / 2
    box(x, y, z, w + 0.09, h + 0.09, 0.052, mode === 'archive' ? WALNUT : SLATE, rot)
    poster(x - wall * 0.033, y, z + (wall ? 0 : 0.033), w, h, rot, artwork(title, sub, mode))
  }
  function cabinet(x, z, w, h, tone = wood, count = 3) {
    solid(x, z, w - 0.08, 0.53, h - 0.07, WALNUT)
    box(x, h - 0.035, z, w, 0.07, 0.6, tone)
    const span = (w - 0.08) / count
    for (let i = 0; i < count; i++) {
      const sx = x + span * (i - (count - 1) / 2)
      box(sx, h / 2 + 0.01, z + 0.276, span - 0.012, h - 0.15, 0.035, tone)
      box(sx + span * 0.31, h * 0.65, z + 0.31, 0.026, 0.14, 0.043, SLATE)
    }
  }
  function desk(x, z, w, d, top = wood, h = 0.76) {
    box(x, h - 0.035, z, w, 0.07, d, top)
    box(x, h - 0.112, z, w - 0.1, 0.095, d - 0.15, SLATE)
    for (const s of BOTH) {
      for (const t of BOTH) {
        box(x + s * (w / 2 - 0.09), (h - 0.1) / 2, z + t * (d / 2 - 0.09), 0.054, h - 0.1, 0.054, STEEL)
      }
    }
    obstacle(x, z, w, d, 0, h)
  }
  function chair(x, z, dir = 1, color = accent) {
    box(x, 0.454, z, 0.475, 0.071, 0.473, color)
    box(x, 0.765, z + dir * 0.214, 0.47, 0.293, 0.061, color)
    for (const s of BOTH) {
      box(x + s * 0.185, 0.364, z + dir * 0.195, 0.034, 0.728, 0.034, SLATE)
      box(x + s * 0.185, 0.218, z - dir * 0.181, 0.034, 0.436, 0.034, SLATE)
    }
    obstacle(x, z, 0.48, 0.48, 0, 0.92)
  }
  function display(x, z, base, dir = 1) {
    box(x, base + 0.014, z, 0.29, 0.028, 0.19, INK)
    box(x, base + 0.13, z, 0.064, 0.25, 0.049, SLATE)
    box(x, base + 0.328, z, 0.57, 0.34, 0.05, INK)
    box(x, base + 0.328, z + dir * 0.028, 0.536, 0.3, 0.009, 0x356180)
    for (let i = 0; i < 6; i++) {
      box(
        x - 0.129,
        base + 0.24 + i * 0.034,
        z + dir * 0.035,
        0.19 - (i % 3) * 0.03,
        0.009,
        0.003,
        i % 2 ? 0xb1dce1 : 0x88b1cc,
      )
      box(x + 0.04 + i * 0.035, base + 0.26, z + dir * 0.035, 0.025, 0.05 + (i % 4) * 0.025, 0.003, 0x89c6c7)
    }
    box(x, base + 0.013, z + dir * 0.258, 0.39, 0.026, 0.135, 0x424d54)
    box(x + 0.265, base + 0.018, z + dir * 0.258, 0.054, 0.036, 0.09, INK)
  }
  function notebook(x, z, base, open = false) {
    const w = open ? 0.36 : 0.19
    box(x, base + 0.009, z, w + 0.014, 0.018, 0.27, CLAY)
    box(x, base + 0.026, z, w, 0.022, 0.253, WHITE)
    if (open) {
      box(x, base + 0.038, z, 0.007, 0.004, 0.252, 0xa09784)
      for (let i = 0; i < 6; i++)
        box(x - 0.09, base + 0.038, z - 0.085 + 0.021 * i, 0.132, 0.003, 0.003, STEEL)
    } else {
      box(x, base + 0.042, z, 0.2, 0.01, 0.27, accent)
      box(x, base + 0.048, z - 0.06, 0.125, 0.004, 0.026, WHITE)
    }
    box(x + w / 2 + 0.048, base + 0.007, z, 0.011, 0.014, 0.155, INK, -0.22)
  }
  function plant(x, z, y = 0, k = 1) {
    cylinder(x, y + 0.205 * k, z, 0.215 * k, 0.157 * k, 0.41 * k, WHITE, 12)
    cylinder(x, y + 0.41 * k, z, 0.2 * k, 0.2 * k, 0.01 * k, WALNUT, 12)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        height = (0.42 + (i % 4) * 0.16) * k
      box(
        x + 0.125 * k * Math.sin(a),
        y + 0.41 * k + height / 2,
        z + 0.125 * k * Math.cos(a),
        0.103 * k,
        height,
        0.029 * k,
        [0x3a694e, 0x558554, 0x7c9a5a][i % 3],
        a,
      )
    }
    if (y === 0) obstacle(x, z, 0.42 * k, 0.42 * k, 0, 1.1 * k)
  }
  function bookshelf(x, z, w, rows = 5) {
    const h = 0.17 + rows * 0.405
    obstacle(x, z, w, 0.53, 0, h)
    box(x, 0.062, z, w, 0.124, 0.48, WALNUT)
    for (let row = 0; row <= rows; row++) {
      const y = 0.115 + 0.405 * row
      box(x, y, z, w + 0.022, 0.044, 0.526, OAK)
      if (row === rows) break
      let p = -w / 2 + 0.055
      for (let i = 0; p < w / 2 - 0.13; i++) {
        const index = Math.abs(Math.round(x * 35) + row * 11 + i * 5)
        const bookW = 0.057 + (index % 7) * 0.012
        const bookH = 0.254 + ((index + row * 5) % 6) * 0.018
        // One through-volume represents two books with matching spines.
        box(
          x + p + bookW / 2,
          y + 0.022 + bookH / 2,
          z,
          bookW - 0.005,
          bookH,
          0.468,
          BOOKS[index % BOOKS.length],
        )
        if (index % 6 === 0) box(x + p + bookW / 2, y + 0.092, z, bookW - 0.016, 0.03, 0.472, WHITE)
        p += bookW + (index % 10 === 0 ? 0.075 : 0)
      }
    }
    for (const s of BOTH) box(x + s * (w / 2 - 0.021), h / 2, z, 0.046, h, 0.529, OAK)
  }
  function lounge(x, z, dir, w = 2.3) {
    solid(x, z, w, 0.81, 0.34, SLATE)
    const color = dir === 1 ? accent : 0x889d9e
    box(x, 0.65, z - dir * 0.335, w, 0.636, 0.196, color)
    for (const s of BOTH) {
      box(x + s * (w / 2 - 0.087), 0.475, z, 0.174, 0.32, 0.81, color)
      box(x + (s * (w - 0.36)) / 4, 0.397, z + dir * 0.046, (w - 0.38) / 2, 0.145, 0.622, color)
    }
  }

  return { solid, panel, cabinet, desk, chair, display, notebook, plant, bookshelf, lounge, wood, accent }
}

export function furnish(kit, kind, side) {
  const { box, cylinder, obstacle, poster } = kit
  const left = side < 0
  const { solid, panel, cabinet, desk, chair, display, notebook, plant, bookshelf, lounge, wood, accent } =
    furnitureTools(kit, side)

  function readingRoom() {
    panel(kind === 'reading' ? '期刊阅览室' : '海洋文献阅览室', kind === 'reading' ? 'PERIODICALS' : 'MARINE SCIENCES    /    READING ROOM', 'sea', 0, 0, 2.27, 4.2, 1.62)
    panel(kind === 'reading' ? '书香满园' : '逐浪东海', kind === 'reading' ? 'ZHEJIANG UNIVERSITY' : 'ZHOU SHAN    /    ISLANDS', 'sea', -1, -0.05)
    for (const s of BOTH) {
      bookshelf(s * 1.69, -4.48, 2.97, 2)
      for (const z of [-2.1, 1.55]) {
        const x = s * 2.18
        desk(x, z, 2.34, 1.22)
        for (const a of BOTH) {
          for (const b of BOTH) {
            chair(x + a * 0.56, z + b * 0.94, b)
            if (a * b > 0) notebook(x + 0.56 * a, z + 0.37 * b, 0.76, a > 0)
          }
        }
        box(x, 0.91, z, 2.2, 0.3, 0.045, 0x658f88)
        box(x, 1.069, z, 2.28, 0.026, 0.065, GOLD)
      }
    }
    plant(3.28, 3.98)
  }
  function stacks() {
    panel(kind === 'reading' ? '文学与艺术' : '海洋科学与技术', kind === 'reading' ? 'I    /    LITERATURE' : 'P7    /    OCEANOGRAPHY', 'sea', 0, 0, 2.77, 3.7, 1.08)
    for (const s of BOTH) {
      for (const z of [-4.54, -2.44, -0.34, 1.76]) {
        bookshelf(s * 2.17, z, 2.35, 4)
      }
      panel(
        s < 0 ? '东海日出' : '海上明月',
        'ISLANDS    /    EAST CHINA SEA',
        'sea',
        s,
        1.81,
        2.37,
        1.87,
        1.193,
      )
    }
    plant(-3.24, 3.9)
  }
  function classroom() {
    const course = {
      humanities: ['诗与江南', '杜牧     /     江南春'],
      agriculture: ['植物与光', '植物生理学     /     光合作用'],
    }[kind]
    panel(...(course ?? ['波动与海洋', '海洋物理学     /     线性波动']), 'chalk', 0, 0, 2.12, 5.52, 1.94)
    box(0, 1.092, -4.802, 5.7, 0.048, 0.153, STEEL)
    box(-0.78, 1.144, -4.783, 0.165, 0.056, 0.087, WALNUT)
    box(-0.39, 1.126, -4.773, 0.085, 0.02, 0.02, WHITE)
    cabinet(-1.94, -3.26, 1.61, 1.02, OAK, 2)
    display(-2.26, -3.16, 1.02, -1)
    for (const s of BOTH) {
      for (let i = 0; i < 4; i++) {
        const x = s * 2.19,
          z = -1.83 + 1.43 * i
        desk(x, z, 2.37, 0.59)
        box(x, 0.5, z - 0.232, 2.24, 0.31, 0.042, OAK)
        for (const t of BOTH) chair(x + t * 0.59, z + 0.573, 1, WALNUT)
        if (i % 2 === 0) notebook(x + 0.62, z, 0.76, i === 0)
      }
    }
    panel(course ? '求是创新' : '海洋科学', course ? 'ZHEJIANG UNIVERSITY' : 'EXPLORING OUR OCEANS', 'sea', 1, 0.38)
  }
  function office() {
    panel(({ teaching: '教学研讨室', humanities: '读书会', agriculture: '课程研讨室' })[kind] || '求是创新', 'ZHEJIANG UNIVERSITY', 'sea')
    for (const s of BOTH) {
      const x = 2.13 * s
      cabinet(x, -4.44, 2.45, 1.05, OAK)
      plant(x + 0.4, -4.44, 1.05, 0.44)
      for (const z of [-2.36, 0.71]) {
        desk(x, z, 2.26, 0.88)
        chair(x, z + 0.81)
        display(x, z - 0.164, 0.76)
        notebook(x + 0.66, z + 0.12, 0.76, z > 0)
        cabinet(x - 0.784, z + 0.041, 0.49, 0.597, PORCELAIN, 1)
      }
      lounge(x, 3.51, -1)
    }
    panel('潮汐与波浪', 'WAVE DYNAMICS', 'plot', -1, 0.42)
  }
  function laboratory() {
    panel(
      left ? '海洋观测实验室' : '海洋工程实验室',
      'OCEAN RESEARCH    /    WAVE DYNAMICS',
      'plot',
      0,
      0,
      2.19,
      4.1,
      1.84,
    )
    for (const s of BOTH) {
      const x = 2.16 * s
      panel(
        s < 0 ? '海洋观测' : '潮汐与波浪',
        'OCEAN OBSERVATION',
        s < 0 ? 'sea' : 'plot',
        s,
        0.06,
        2.27,
        2.953,
        1.397,
      )
      cabinet(x, -4.42, 2.4, 0.93, PORCELAIN)
      for (const r of [-1, 1]) {
        const z = r * 1.86,
          k = x + 0.46
        cabinet(x, z - 0.235, 2.33, 0.883, PORCELAIN)
        cabinet(x, z + 0.235, 2.33, 0.883, PORCELAIN)
        box(x, 0.905, z, 2.43, 0.07, 1.17, 0x38525b)
        obstacle(x, z, 2.43, 1.17, 0, 0.94)
        display(x - 0.52, z - 0.17, 0.94)
        if (left) {
          // Microscope, specimen stage, eyepieces and sample rack.
          box(k, 0.979, z, 0.285, 0.078, 0.348, PORCELAIN)
          box(k, 1.208, z - 0.124, 0.077, 0.4, 0.084, PORCELAIN)
          box(k, 1.135, z, 0.236, 0.038, 0.221, INK)
          box(k, 1.36, z - 0.01, 0.144, 0.126, 0.28, PORCELAIN)
          cylinder(k, 1.244, z + 0.041, 0.044, 0.031, 0.104, INK)
          for (const t of BOTH) cylinder(k + t * 0.044, 1.47, z + 0.059, 0.031, 0.031, 0.112, INK)
          box(k + 0.359, 1.006, z, 0.242, 0.132, 0.167, STEEL)
          for (let i = 0; i < 4; i++) {
            cylinder(k + 0.27 + 0.06 * i, 1.116, z, 0.023, 0.023, 0.089, i % 2 ? JADE : GOLD)
          }
        } else {
          box(k, 1.18, z - 0.12, 0.839, 0.48, 0.505, PORCELAIN)
          box(k - 0.109, 1.18, z + 0.144, 0.501, 0.362, 0.034, INK)
          for (let i = 0; i < 27; i++) {
            box(
              k - 0.33 + i * 0.017,
              1.179 + 0.109 * Math.sin(i * 0.48),
              z + 0.165,
              0.016,
              0.026,
              0.009,
              0x73ddb2,
            )
          }
          for (const t of BOTH)
            box(k + 0.28, 1.18 + 0.087 * t, z + 0.16, 0.068, 0.068, 0.057, t < 0 ? BLUE : CLAY)
          notebook(k, z + 0.367, 0.94)
        }
        const stoolZ = z + 0.94
        cylinder(x - 0.54, 0.55, stoolZ, 0.208, 0.208, 0.078, JADE)
        cylinder(x - 0.54, 0.257, stoolZ, 0.039, 0.04, 0.514, STEEL)
        cylinder(x - 0.54, 0.026, stoolZ, 0.224, 0.224, 0.05, SLATE)
        obstacle(x - 0.54, stoolZ, 0.42, 0.42, 0, 0.59)
      }
    }
  }
  function bed(x, z, color, bunk) {
    const h = bunk ? 2.12 : 0.8
    for (const s of BOTH)
      for (const t of BOTH) {
        box(x + s * 0.474, h / 2, z + t * 0.973, 0.064, h, 0.064, STEEL)
      }
    for (const y of bunk ? [0.3, 1.65] : [0.4]) {
      box(x, y, z, 0.94, 0.085, 1.955, STEEL)
      box(x, y + 0.117, z, 0.927, 0.149, 1.951, WHITE)
      box(x, y + 0.226, z - 0.69, 0.673, 0.111, 0.398, 0xfbf9f0)
      box(x, y + 0.235, z + 0.246, 0.949, 0.101, 1.389, color)
      box(x, y + 0.294, z - 0.351, 0.957, 0.045, 0.171, PORCELAIN)
    }
    if (bunk) {
      const edge = x - Math.sign(x) * 0.477
      box(edge, 2.06, z - 0.24, 0.039, 0.047, 1.49, STEEL)
      for (const t of BOTH) box(edge, 1.074, z + 0.724 + t * 0.19, 0.039, 2.08, 0.041, STEEL)
      for (let i = 0; i < 6; i++) box(edge, 0.26 + i * 0.267, z + 0.724, 0.045, 0.04, 0.371, STEEL)
    }
    obstacle(x, z, 1.01, 2.01, 0, h)
  }
  function dorm() {
    panel(left ? '听潮' : '追风', 'ISLAND DAYS    /    ZHOUSHAN', 'sea', 0, 0, 2.21, 2.08, 1.35)
    for (const s of BOTH) {
      const x = s * 2.091
      cabinet(s * 2.65, -4.41, 1.874, 2.25, wood)
      bed(s * 3.16, -1.81, s < 0 ? BLUE : JADE, left)
      desk(x, 0.46, 2.275, 0.762)
      display(x, 0.333, 0.76)
      chair(x, 1.172)
      notebook(x - 0.587, 0.62, 0.76, true)
      plant(x + 0.778, 0.302, 0.76, 0.371)
      if (left) {
        desk(x, 2.681, 2.275, 0.762)
        notebook(x, 2.75, 0.76)
        chair(x, 3.35)
      } else lounge(x, 3.11, -1)
      panel(s > 0 ? '东海日出' : '海岛印象', 'OCEAN COLLEGE', 'sea', s, 1.186, 2.079, 1.73, 1.22)
    }
  }
  function dining() {
    panel(
      left ? '知味馆  ·  家常风味' : '知味馆  ·  面点小食',
      left ? '红烧带鱼/时蔬小炒/番茄炒蛋/紫菜汤' : '海鲜面/小笼包/鲜肉馄饨/葱油拌面',
      'menu',
      0,
      0,
      2.75,
      4.93,
      1.12,
    )
    for (const s of BOTH) {
      panel(
        s < 0 ? '珍惜粮食' : '海岛印象',
        'ZHEJIANG UNIVERSITY    /    ZHOUSHAN',
        'sea',
        s,
        0.746,
        2.026,
        2.316,
        1.227,
      )
      const x = 1.46 * s
      cabinet(x, -3.18, 2.87, 1.04, JADE, 4)
      box(x, 1.037, -3.18, 2.89, 0.066, 0.85, STEEL)
      obstacle(x, -3.18, 2.89, 0.85, 0, 1.1)
      for (const end of BOTH) box(x + end * 1.33, 1.509, -3.26, 0.048, 0.878, 0.048, STEEL)
      box(x, 1.92, -3.25, 2.84, 0.111, 0.48, WHITE)
      for (let i = 0; i < 5; i++) {
        const pos = x - 0.98 + 0.49 * i
        box(pos, 1.1, -3.18, 0.459, 0.065, 0.521, PORCELAIN)
        box(pos, 1.137, -3.18, 0.399, 0.023, 0.462, [0x739540, 0xbb7734, 0xb66139, 0x859537, 0xeec05e][i])
        for (let n = 0; n < 8; n++) {
          box(
            pos + ((n % 4) - 1.5) * 0.08,
            1.159,
            -3.18 + (n < 4 ? 0.091 : -0.1),
            0.065,
            0.033,
            0.081,
            i % 2 ? GOLD : 0xb2bd6c,
            n,
          )
        }
      }
      for (const z of [-0.663, 2.48]) {
        const center = s * 2.134
        desk(center, z, 2.31, 0.96)
        if (!left) {
          for (const k of BOTH) desk(center, z + 0.808 * k, 2.18, 0.395, OAK, 0.454)
        }
        for (const t of BOTH) {
          for (const k of BOTH) {
            const pos = center + t * 0.546
            if (left) chair(pos, z + 0.797 * k, k, JADE)
            if (s === t) {
              box(pos, 0.78, z + 0.26 * k, 0.489, 0.04, 0.336, STEEL)
              cylinder(pos - 0.08, 0.853, z + 0.26 * k, 0.105, 0.058, 0.113, WHITE)
              cylinder(pos + 0.126, 0.88, z + 0.26 * k, 0.044, 0.038, 0.158, JADE)
            }
          }
        }
      }
    }
  }
  function reception() {
    const title = { hotel: '海际酒店', office: '综合服务', medical: '校区医务室' }[kind]
    const hotel = kind === 'hotel'
    panel(
      title,
      hotel ? 'WELCOME    /    ZHOUSHAN' : 'ZHEJIANG UNIVERSITY    /    ZHOUSHAN',
      'sea',
      0,
      0,
      2.301,
      3.6,
      1.496,
    )
    for (const s of BOTH) {
      const center = s * 1.03,
        tone = hotel ? WALNUT : JADE
      solid(center, -2.5, 2.052, 0.837, 1.013, tone)
      box(center, 1.043, -2.5, 2.071, 0.06, 0.948, WHITE)
      box(center, 0.852, -2.072, 2.047, 0.036, 0.026, hotel ? GOLD : WHITE)
      for (let i = 0; i < 19; i++)
        box(center + (i - 9) * 0.103, 0.46, -2.069, 0.052, 0.695, 0.047, hotel ? OAK : 0x539e99)
      display(center, -2.434, 1.073, -1)
      chair(center, -3.55, -1)
      plant(3.122 * s, -3.86, 0, 1.166)
      lounge(2.19 * s, -0.251, 1)
      lounge(2.19 * s, 2.64, -1)
      desk(2.19 * s, 1.18, 1.57, 0.72, ASH, 0.468)
      notebook(2.19 * s - 0.3, 1.18, 0.468)
      plant(2.19 * s + 0.43, 1.18, 0.468, 0.341)
    }
  }
  function clinic() {
    panel('校区医务室', 'HEALTH SERVICES    /    ZHOUSHAN', 'sea')
    for (const s of BOTH) {
      cabinet(2.21 * s, -4.46, 2.46, 0.951, WHITE)
      bed(s * 2.471, -1.59, 0xbcdad6, false)
      cabinet(s * 1.487, -2.21, 0.723, 0.75, PORCELAIN, 1)
      cylinder(1.535 * s, 0.892, -2.21, 0.057, 0.057, 0.281, WHITE)
      desk(2.186 * s, 1.512, 2.14, 0.878, WHITE)
      display(2.186 * s, 1.385, 0.76)
      chair(2.186 * s, 2.31)
      notebook(2.186 * s - 0.582, 1.667, 0.76)
    }
  }
  function guestRoom() {
    panel('海上明月', 'EVENING ON THE EAST CHINA SEA', 'sea', 0, 0, 2.138, 3.525, 1.337)
    for (const s of BOTH) {
      const x = 1.878 * s
      solid(x, -2.945, 1.72, 2.112, 0.414, WALNUT)
      box(x, 0.531, -2.945, 1.74, 0.234, 2.111, WHITE)
      box(x, 0.75, -3.968, 1.863, 1.407, 0.146, OAK)
      box(x, 0.676, -2.245, 1.754, 0.055, 0.527, JADE)
      for (const k of BOTH) box(x + 0.384 * k, 0.717, -3.57, 0.657, 0.141, 0.431, PORCELAIN)
      cabinet(3.187 * s, -3.579, 0.555, 0.541, wood, 1)
      lounge(s * 2.23, 1.083, 1)
      desk(s * 2.23, 2.571, 1.75, 0.758, ASH, 0.461)
      notebook(s * 2.23, 2.623, 0.461, true)
    }
  }
  function gym() {
    panel(left ? '体能训练' : '乒乓球', 'SPORTS    /    ZHEJIANG UNIVERSITY', 'sea')
    for (const s of BOTH) {
      const x = 2.13 * s
      if (left) {
        desk(x, -4.383, 2.15, 0.596, SLATE, 0.58)
        for (let n = 0; n < 4; n++) {
          const pos = x + (n - 1.5) * 0.508
          box(pos, 0.694, -4.383, 0.378, 0.034, 0.034, STEEL)
          for (const t of BOTH) {
            box(pos + 0.15 * t, 0.69, -4.383, 0.105, 0.22, 0.194, INK)
            box(pos + 0.15 * t, 0.69, -4.28, 0.068, 0.057, 0.013, BOOKS[n])
          }
        }
      }
      panel(s < 0 ? '运动与健康' : '海岛晨光', 'OCEAN COLLEGE', 'sea', s, 0.216, 2.16, 2.76, 1.411)
      for (const z of [-2.008, 1.964]) {
        if (left) {
          solid(x, z, 0.891, 1.925, 0.195, SLATE)
          box(x, 0.196, z, 0.71, 0.037, 1.736, INK)
          for (const t of BOTH) {
            const px = x + t * 0.408
            box(px, 0.708, z - 0.691, 0.062, 1.084, 0.073, STEEL)
            box(px, 1.139, z - 0.377, 0.066, 0.07, 0.706, SLATE)
          }
          box(x, 1.227, z - 0.674, 0.91, 0.217, 0.232, SLATE)
          box(x, 1.238, z - 0.546, 0.286, 0.119, 0.031, BLUE)
          box(x, 1.236, z - 0.526, 0.119, 0.023, 0.015, JADE)
        } else {
          desk(x, z, 1.525, 2.74, BLUE)
          for (const t of BOTH) {
            box(x + t * 0.749, 0.762, z, 0.018, 0.005, 2.732, WHITE)
            box(x, 0.762, z + t * 1.358, 1.519, 0.005, 0.019, WHITE)
          }
          box(x, 0.762, z, 0.008, 0.005, 2.739, WHITE)
          box(x, 0.837, z, 1.84, 0.154, 0.012, SLATE)
          box(x, 0.912, z, 1.847, 0.009, 0.012, WHITE)
          for (const t of BOTH) {
            cylinder(x + 0.305 * t, 0.775, z + 0.965 * t, 0.084, 0.084, 0.014, t < 0 ? INK : CLAY)
            box(x + 0.305 * t, 0.775, z + 1.093 * t, 0.029, 0.024, 0.125, ASH)
          }
        }
      }
    }
  }
  function exhibition() {
    panel(
      left ? '求是书院' : '海洋学科',
      'ZHEJIANG UNIVERSITY    /    ZHOUSHAN',
      'archive',
      0,
      0,
      2.145,
      4.12,
      1.826,
    )
    for (const s of BOTH) {
      panel(s < 0 ? '文军西迁' : '求是创新', 'ZHEJIANG UNIVERSITY', 'archive', s, -1.179, 2.13, 2.726, 1.763)
      panel(
        s < 0 ? '逐浪东海' : '山海之间',
        'ZHOU SHAN    /    OCEAN COLLEGE',
        'sea',
        s,
        2.335,
        2.13,
        2.726,
        1.763,
      )
      for (const z of [-1.97, 1.561]) {
        const x = 2.256 * s
        solid(x, z, 1.75, 0.993, 0.91, WALNUT)
        box(x, 0.941, z, 1.828, 0.064, 1.048, ASH)
        if (s < 0) {
          for (let i = 0; i < 3; i++) notebook(x - 0.58 + i * 0.548, z, 0.973, i < 2)
        } else if (!left) {
          // Research vessel with a wheelhouse, radio mast and sampling winch.
          box(x, 1.008, z, 1.213, 0.076, 0.276, CLAY)
          box(x, 1.105, z, 1.388, 0.127, 0.296, BLUE)
          box(x, 1.171, z, 1.371, 0.024, 0.304, WHITE)
          box(x - 0.216, 1.242, z, 0.449, 0.119, 0.236, WHITE)
          box(x - 0.296, 1.337, z, 0.268, 0.075, 0.241, SLATE)
          box(x - 0.296, 1.388, z, 0.305, 0.027, 0.247, WHITE)
          box(x - 0.235, 1.467, z, 0.012, 0.148, 0.012, STEEL)
          box(x - 0.235, 1.519, z, 0.11, 0.013, 0.019, STEEL)
          for (const t of BOTH) box(x + 0.472, 1.266, z + t * 0.11, 0.035, 0.175, 0.024, GOLD)
          box(x + 0.472, 1.365, z, 0.035, 0.024, 0.248, GOLD)
        } else {
          // Small architectural maquette on a display plinth.
          for (const n of [-1, 0, 1]) {
            const pos = x + n * 0.463,
              h = n === 0 ? 0.415 : 0.285
            box(pos, 0.973 + h / 2, z, 0.447, h, 0.381, CLAY)
            box(pos, 0.998 + h, z, 0.467, 0.05, 0.425, SLATE)
            for (let j = -2; j <= 2; j++) box(pos + j * 0.081, 1.096, z + 0.191, 0.033, 0.183, 0.02, WHITE)
          }
        }
        for (const a of BOTH)
          for (const b of BOTH) box(x + a * 0.884, 1.264, z + b * 0.483, 0.029, 0.594, 0.029, GOLD)
        box(x, 1.575, z, 1.826, 0.03, 1.038, WALNUT)
      }
    }
  }

  function club() {
    panel('社团活动室', 'OCEAN COLLEGE    /    LIVE STAGE', 'sea', 0, 0, 2.38, 3.64, 1.38)
    panel('社团日历', '乐队排练/读书分享/影像放映/海岛采风', 'menu', 1, 0.7, 2.1, 2.8, 1)
    // Rehearsal corner, with an electronic piano, drum kit and microphone.
    desk(-2.12, -3.19, 2.17, 0.51, INK)
    for (let i = 0; i < 35; i++) {
      const x = -3.112 + i * 0.058
      box(x, 0.79, -3.136, 0.055, 0.058, 0.335, WHITE)
      if (![2, 6].includes(i % 7)) box(x + 0.029, 0.841, -3.209, 0.032, 0.066, 0.201, INK)
    }
    chair(-2.13, -2.458, 1, INK)
    cylinder(0, 0.035, -3.35, 0.173, 0.191, 0.07, INK)
    cylinder(0, 0.796, -3.35, 0.019, 0.019, 1.512, STEEL)
    box(0, 1.567, -3.35, 0.074, 0.066, 0.239, INK)
    obstacle(0, -3.35, 0.32, 0.32, 0, 1.61)
    for (let i = 0; i < 3; i++) {
      const x = 1.98 + 0.522 * i,
        y = 0.828 - (i % 2) * 0.178
      cylinder(x, y / 2, -3.61, 0.027, 0.027, y, STEEL)
      cylinder(x, y, -3.61, 0.239, 0.239, 0.296, CLAY)
      cylinder(x, y + 0.157, -3.61, 0.25, 0.25, 0.024, WHITE)
      if (i !== 1) {
        cylinder(x, 0.641, -4.015, 0.018, 0.022, 1.282, STEEL)
        cylinder(x, 1.308, -4.015, 0.045, 0.291, 0.058, GOLD)
      }
    }
    obstacle(2.5, -3.803, 1.659, 0.948, 0, 1.36)
    for (const s of BOTH) {
      lounge(s * 2.15, 0.46, -1)
      lounge(s * 2.15, 2.65, -1)
      plant(s * 3.36, -1.33)
    }
  }
  function creativeStudio() {
    panel('文创工坊', 'ISLAND PRINT STUDIO', 'sea', 0, 0, 2.54, 3.67, 1.21)
    for (const s of BOTH) {
      const x = s * 2.072
      cabinet(x, -4.41, 2.74, 0.812, OAK)
      for (let i = 0; i < 7; i++) {
        const u = x - 0.938 + i * 0.309
        cylinder(u, 0.935, -4.41, 0.094, 0.094, 0.244, BOOKS[i])
        cylinder(u, 1.066, -4.41, 0.099, 0.099, 0.024, WHITE)
      }
      // Freestanding easels with two original island prints.
      for (const t of BOTH) box(x + t * 0.411, 1.157, -2.35, 0.079, 2.314, 0.088, OAK)
      box(x, 0.982, -2.32, 1.51, 0.081, 0.471, OAK)
      box(x, 1.56, -2.274, 1.343, 1.072, 0.063, WALNUT)
      const print = artwork(s < 0 ? '东海日出' : '海上明月', 'ZHOU SHAN    /    ART CLUB')
      poster(x, 1.56, -2.236, 1.272, 1.008, 0, print)
      obstacle(x, -2.32, 1.51, 0.471, 0, 2.32)
      desk(x, 0.783, 2.171, 1.31, ASH)
      for (const t of BOTH) {
        chair(x + t * 0.52, 1.774, 1, OAK)
        box(x + t * 0.52, 0.772, 0.991, 0.631, 0.021, 0.43, WHITE, 0.12 * t)
        cylinder(x + t * 0.754, 0.846, 0.388, 0.062, 0.058, 0.17, CLAY)
        for (let i = 0; i < 5; i++) {
          cylinder(x + t * 0.754 - 0.037 + i * 0.018, 0.961 + i * 0.013, 0.388, 0.008, 0.009, 0.25, BOOKS[i])
        }
      }
      for (let i = 0; i < 7; i++) cylinder(x - 0.366 + i * 0.122, 0.796, 0.457, 0.046, 0.046, 0.072, BOOKS[i])
    }
  }
  function residence() {
    const variant = Number(kind.slice(-1))
    const [title, tone] = {
      2: ['晨曦寝室', 0xcf9254],
      3: ['拾光寝室', 0x7c97b5],
      4: ['望海寝室', 0x45937f],
    }[variant]
    panel(title, 'ZHOU SHAN    /    STUDENT RESIDENCE', 'sea', 0, 0, 2.39, 2.51, 1.275)
    for (const s of BOTH) {
      const x = 2.142 * s
      const bedZ = variant === 2 ? -3.144 : variant === 3 ? (s < 0 ? -2.97 : 2.86) : 2.39
      const tableZ = variant === 2 ? -0.78 : variant === 3 ? -0.38 : -2.327
      bed(s * (variant === 4 ? 2.975 : 2.69), bedZ, tone, variant === 3)
      cabinet(s * 1.397, bedZ - 0.427, 0.86, variant === 2 ? 0.67 : 1.923, variant === 4 ? WHITE : OAK, 2)
      desk(x, tableZ, 2.17, 0.817, variant === 3 ? OAK : ASH)
      chair(x, tableZ + 0.718, 1, tone)
      display(x, tableZ - 0.113, 0.76)
      plant(x + 0.764, tableZ - 0.148, 0.76, 0.346)
      notebook(x - 0.602, tableZ + 0.13, 0.76, variant === 2)
      if (variant === 2) cabinet(x, 2.867, 1.814, 1.924, PORCELAIN)
      if (variant === 3) bookshelf(x, s < 0 ? 3.281 : -4.36, 1.891, 3)
      if (variant === 4) lounge(x, 0.183, 1, 1.789)
      panel(s < 0 ? '海岛印象' : '东海晨光', 'ZHOUSHAN', 'sea', s, 0, 2.185, 1.641, 1.137)
    }
  }
  function study() {
    panel('宿舍自习室', 'QUIET STUDY    /    ZHOUSHAN', 'sea')
    for (const s of BOTH) {
      const x = 2.182 * s
      bookshelf(x, -4.52, 2.584, 2)
      for (const z of [-2.6, -0.389, 1.817]) {
        desk(x, z, 2.571, 0.815)
        box(x, 0.988, z - 0.389, 2.567, 0.457, 0.043, JADE)
        box(x, 0.988, z, 0.052, 0.457, 0.791, JADE)
        for (const t of BOTH) {
          const u = x + t * 0.643
          chair(u, z + 0.726)
          notebook(u, z + 0.163, 0.76, t === s)
          cylinder(u - 0.42, 1.02, z - 0.25, 0.019, 0.019, 0.52, STEEL)
          box(u - 0.273, 1.277, z - 0.25, 0.394, 0.048, 0.107, WHITE)
        }
      }
    }
  }
  function commonRoom() {
    panel('交流休闲室', 'TEA    /    BOARD GAMES', 'sea')
    for (const s of BOTH) {
      const x = 2.19 * s
      bookshelf(x, -4.413, 2.448, 2)
      lounge(x, -2.42, 1)
      lounge(x, 0.927, -1)
      desk(x, -0.745, 1.874, 0.998, OAK, 0.496)
      for (let u = 0; u < 8; u++)
        for (let v = 0; v < 8; v++) {
          const a = x + (u - 3.5) * 0.084,
            b = -0.745 + (v - 3.5) * 0.084
          box(a, 0.51, b, 0.084, 0.028, 0.084, (u + v) % 2 ? WALNUT : ASH)
          if ((u + v) % 2 && (v < 2 || v > 5)) cylinder(a, 0.541, b, 0.031, 0.031, 0.034, v < 2 ? INK : CLAY)
        }
      cabinet(x, 3.27, 1.891, 0.864)
      plant(x - 0.573, 3.27, 0.864, 0.457)
      for (let i = 0; i < 4; i++) cylinder(x - 0.071 + i * 0.157, 0.925, 3.269, 0.048, 0.044, 0.122, WHITE)
    }
  }
  function laundry() {
    panel('自助洗衣房', 'LAUNDRY    /    WASH & DRY', 'sea', 0, 0, 2.714, 3.136, 0.973)
    for (const s of BOTH) {
      const x = 2.111 * s
      solid(x, -3.965, 2.594, 0.931, 2.059, STEEL)
      poster(x, 1.032, -3.492, 2.576, 2.044, 0, (g, w, h) => {
        g.save()
        g.scale(w / 900, h / 720)
        for (let i = 0; i < 6; i++) {
          g.save()
          g.translate((i % 3) * 300, Math.floor(i / 3) * 360)
          g.fillStyle = '#eef1ed'
          g.fillRect(3, 3, 294, 354)
          g.fillStyle = '#233c4d'
          g.fillRect(13, 15, 274, 49)
          g.font = 'bold 22px Arial'
          g.fillStyle = '#7edadb'
          g.fillText((s < 0 ? 'A' : 'B') + '0' + (i + 1), 30, 47)
          g.fillText(i % 2 ? '00:00' : '18:42', 187, 47)
          for (const [r, color] of [
            [119, '#9aaab2'],
            [111, '#fefefe'],
            [96, '#344452'],
            [81, '#203446'],
          ]) {
            g.fillStyle = color
            g.beginPath()
            g.arc(149, 208, r, 0, PI * 2)
            g.fill()
          }
          g.strokeStyle = '#8bb6ce'
          g.lineWidth = 9
          g.beginPath()
          g.arc(149, 208, 65, 3.51, 4.91)
          g.stroke()
          g.restore()
        }
        g.restore()
      })
      desk(x, -0.482, 2.181, 1.137, WHITE, 0.873)
      for (let i = 0; i < 4; i++) {
        box(x - 0.436, 0.917 + i * 0.086, -0.468, 0.574, 0.086, 0.417, [JADE, WHITE, BLUE, WHITE][i])
        cylinder(x + 0.191 + i * 0.185, 1.003, -0.59, 0.064, 0.077, 0.26, BOOKS[i])
        cylinder(x + 0.191 + i * 0.185, 1.168, -0.59, 0.041, 0.041, 0.07, WHITE)
      }
      lounge(x, 2.713, -1)
    }
  }

  const layout = {
    reading: left ? readingRoom : stacks,
    humanities: left ? classroom : office,
    agriculture: left ? classroom : office,
    library: left ? readingRoom : stacks,
    student: left ? club : creativeStudio,
    dorm2: left ? residence : study,
    dorm3: left ? residence : commonRoom,
    dorm4: left ? residence : laundry,
    teaching: left ? classroom : office,
    lab: laboratory,
    dorm,
    canteen: dining,
    office: left ? reception : office,
    medical: left ? reception : clinic,
    hotel: left ? reception : guestRoom,
    sport: gym,
    history: exhibition,
  }
  const arrange = layout[kind] || office
  arrange()
}
