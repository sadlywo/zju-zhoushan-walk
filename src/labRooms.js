import * as T from 'three'

// The two layouts per subject use independent floor plans within the 8 × 10 m
// visitor rooms. Displays are illustrative and do not contain measured data.
const signs = {
  fluid: [
    ['地球物理流体转台', '旋转水槽与流体运动', 'ROTATING PLATFORM'],
    ['流场观测室', '示踪粒子与速度矢量', 'FLOW VISUALISATION'],
  ],
  engineering: [
    ['自循环水槽', '变坡自循环多功能水槽', 'RECIRCULATING FLUME'],
    ['深海压力筒', '耐压舱体与端盖', 'PRESSURE CHAMBER'],
  ],
  harbor: [
    ['港口沙盘', '防波堤与港池布置', 'HARBOUR MODEL'],
    ['海岸波浪水槽', '波浪传播与岸滩剖面', 'WAVE FLUME'],
  ],
  science: [
    ['海洋地质', '沉积物岩芯与矿物标本', 'MARINE GEOLOGY'],
    ['海洋观测仪器', '采水器与观测浮标', 'OCEAN OBSERVATION'],
  ],
  robot: [
    ['水下机器人', '推进器与水下摄像系统', 'UNDERWATER ROBOTICS'],
    ['无人艇工坊', '双体船与环境感知', 'AUTONOMOUS VESSELS'],
  ],
  workshop: [
    ['模型加工', '模型制造与装配', 'MODEL FABRICATION'],
    ['仪器标定', '光学平台与标定靶', 'INSTRUMENT CALIBRATION'],
  ],
}
const PI = Math.PI,
  both = [-1, 1]
const shell = 0xe8eceb,
  metal = 0xa2b2bd,
  dark = 0x263648,
  ink = 0x152330
const orange = 0xe8722e,
  gold = 0xf5b937,
  blue = 0x266293,
  teal = 0x1d8582
const water = 0x3e9bb2,
  pale = 0x9cdae0,
  red = 0xb13d37

function chart(label, type, accent) {
  return (g, w, h) => {
    const a = '#' + accent.toString(16)
    g.save()
    g.scale(w / 700, h / 354)
    g.fillStyle = '#0b2136'
    g.fillRect(0, 0, 700, 354)
    g.fillStyle = '#f4f9ff'
    g.font = 'bold 27px "Microsoft YaHei", sans-serif'
    g.fillText(label, 29, 43)
    g.font = '16px "Microsoft YaHei", sans-serif'
    g.fillStyle = '#94b8d0'
    g.fillText('示意图', 617, 39)
    g.fillStyle = '#284358'
    for (let i = 0; i < 21; i++) g.fillRect(30 + i * 32, 69, 1, 250)
    for (let i = 0; i < 9; i++) g.fillRect(30, 72 + i * 30, 640, 1)
    if (type === 'fluid') {
      for (let j = 0; j <= 10; j++)
        for (let i = 0; i <= 28; i++) {
          const x = 40 + i * 22,
            y = 81 + j * 22
          const angle = Math.atan2(y - 188, (x - 355) / 2) + PI / 2
          g.save()
          g.translate(x, y)
          g.rotate(angle)
          g.fillStyle = Math.sin(angle) < 0 ? '#79dede' : '#ffc358'
          g.fillRect(-8, -1, 15, 2)
          g.beginPath()
          g.moveTo(4, -4)
          g.lineTo(11, 0)
          g.lineTo(4, 4)
          g.fill()
          g.restore()
        }
    } else {
      const geology = type === 'science'
      for (let i = 0; i < (geology ? 9 : 3); i++) {
        g.beginPath()
        for (let x = 30; x <= 670; x++) {
          const y = geology
            ? 108 + i * 22 + 15 * Math.sin(x / 68 + i / 9) + 8 * Math.cos(x / 22 + i / 3)
            : 196 + Math.sin(x / (35 + i * 9) + i * 2.61) * (98 - i * 23) * (0.69 + 0.27 * Math.cos(x / 55))
          g.lineTo(x, y)
        }
        g.lineWidth = geology ? 9 : 3.3
        g.strokeStyle = ['#5fd2d9', '#f1b554', '#84b6ee', a][i % 4]
        g.stroke()
      }
    }
    g.restore()
  }
}

export function furnishLab(k, kind, s) {
  const { box: B, cylinder: C, obstacle: hit, poster } = k
  const [title, description, english] = signs[kind][s < 0 ? 0 : 1]
  const accent = { workshop: orange, harbor: teal, science: gold, robot: orange }[kind] ?? blue
  const materials = new Map()
  // Rounded underwater housings, cable reels, ducts and pressure gauges.
  function part(geo, color, x, y, z) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          metalness: color === metal ? 0.31 : 0.08,
          roughness: 0.46,
        }),
      )
    k.grouped(geo.translate(x, y, z), materials.get(color))
  }
  function tube(x, y, z, r, length, color, across = false) {
    if (!k.grouped) return B(x, y, z, 2 * r, 2 * r, length, color, across ? PI / 2 : 0)
    const g = new T.CylinderGeometry(r, r, length, 22).rotateX(PI / 2)
    if (across) g.rotateY(PI / 2)
    part(g, color, x, y, z)
  }
  function rim(x, y, z, radius, size, color = metal, upright = false) {
    if (!k.grouped) return
    const g = new T.TorusGeometry(radius, size, 6, 48)
    if (!upright) g.rotateX(PI / 2)
    part(g, color, x, y, z)
  }
  function orb(x, y, z, r, color) {
    if (!k.grouped) return C(x, y, z, r, r, 2 * r, color)
    part(new T.SphereGeometry(r, 20, 12), color, x, y, z)
  }
  function stripe(x, y, z, w, d) {
    for (const sign of both) {
      B(x, y, z + (sign * d) / 2, w, 0.008, 0.049, gold)
      B(x + (sign * w) / 2, y, z, 0.049, 0.008, d, gold)
    }
  }
  function worktop(x, z, w, d, h = 0.83, color = metal) {
    B(x, h - 0.045, z, w, 0.09, d, color)
    B(x, h - 0.116, z, w - 0.06, 0.058, d - 0.06, dark)
    for (const a of both)
      for (const b of both) {
        const u = x + a * (w / 2 - 0.09),
          v = z + b * (d / 2 - 0.09)
        B(u, (h - 0.12) / 2, v, 0.079, h - 0.12, 0.079, dark)
        B(u, 0.031, v, 0.119, 0.062, 0.119, ink)
      }
    hit(x, z, w, d, 0, h)
  }
  function station(x, z) {
    worktop(x, z, 1.74, 0.87, 0.84, shell)
    B(x, 0.896, z - 0.125, 0.49, 0.048, 0.275, dark)
    B(x, 1.09, z - 0.125, 0.102, 0.41, 0.102, dark)
    B(x, 1.37, z - 0.125, 1.102, 0.611, 0.076, ink)
    poster(x, 1.37, z - 0.082, 1.031, 0.537, 0, chart('观测记录', kind, accent))
    B(x, 0.859, z + 0.209, 0.61, 0.038, 0.186, dark)
    for (let i = 0; i < 4; i++) B(x, 0.88, z + 0.142 + 0.04 * i, 0.574, 0.004, 0.018, metal)
    B(x + 0.49, 0.864, z + 0.215, 0.073, 0.048, 0.12, dark)
    B(x - 0.592, 0.374, z, 0.344, 0.742, 0.636, shell)
    for (let j = 0; j < 7; j++) B(x - 0.592, 0.11 + j * 0.036, z + 0.32, 0.252, 0.017, 0.009, dark)
    B(x - 0.594, 0.636, z + 0.32, 0.149, 0.027, 0.009, accent)
  }
  function control(x, z, h = 1.67) {
    B(x, h / 2, z, 0.741, h, 0.646, shell)
    B(x, 0.072, z, 0.782, 0.144, 0.692, dark)
    B(x, h - 0.18, z + 0.331, 0.629, 0.256, 0.027, dark)
    B(x - 0.066, h - 0.182, z + 0.348, 0.372, 0.128, 0.015, teal)
    for (let i = 0; i < 4; i++)
      tube(x - 0.225 + 0.147 * i, h - 0.433, z + 0.347, 0.04, 0.055, [teal, gold, blue, red][i])
    for (let i = 0; i < 9; i++) B(x, 0.25 + 0.041 * i, z + 0.33, 0.517, 0.017, 0.013, metal)
    hit(x, z, 0.77, 0.692, 0, h)
  }

  // The same typography ties the different instruments and exhibits together.
  B(0, 2.822, -4.915, 4.26, 0.902, 0.064, dark)
  poster(0, 2.822, -4.877, 4.19, 0.835, 0, (g, w, h) => {
    g.fillStyle = '#133b52'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#f1b656'
    g.fillRect(0, 0, 0.012 * w, h)
    g.fillRect(w * 0.977, 0, 0.023 * w, h)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.font = 'bold ' + h * 0.4 + 'px "Microsoft YaHei", sans-serif'
    g.fillText(title, w / 2, h * 0.51)
    g.fillStyle = '#94cadf'
    g.font = 'bold ' + h * 0.141 + 'px Arial'
    g.fillText(english, w / 2, h * 0.799)
  })
  const wall = s < 0 ? -1 : 1
  B(wall * 3.908, 2.036, 0.515, 2.548, 1.376, 0.056, dark, (-wall * PI) / 2)
  poster(wall * 3.871, 2.036, 0.515, 2.46, 1.279, (-wall * PI) / 2, chart(description, kind, accent))

  function flume(coastal) {
    const x = 2.08,
      h = 1.19,
      w = 1.61
    worktop(x, -0.21, w, 7.128, 0.602)
    stripe(x, 0.012, -0.21, 1.96, 7.45)
    B(x, 0.882, -0.21, w - 0.1, 0.547, 7.003, 0x508fa7)
    B(x, h - 0.03, -0.21, w - 0.105, 0.057, 6.991, water)
    for (const dir of both) {
      const u = x + (dir * w) / 2
      B(u, 1.33, -0.21, 0.085, 0.087, 7.15, metal)
      B(x, 0.993, -0.21 + dir * 3.536, w, 0.76, 0.059, metal)
      for (let i = 0; i < 8; i++) {
        const z = -3.72 + i
        B(u, 0.967, z, 0.066, 0.782, 0.066, shell)
        if (i % 2 === 1) B(u, 0.29, z, 0.117, 0.58, 0.114, dark)
      }
    }
    for (let i = 0; i < 37; i++) {
      const z = -3.31 + 0.172 * i
      const wave = Math.sin(i * 0.762)
      if (coastal && i > 25) {
        B(x, 1.19 + (i - 26) * 0.011, z, 1.49, 0.067, 0.182, 0xd7b88d)
        for (const j of both) {
          if (i > 30) B(x + j * 0.36, 1.229 + (i - 26) * 0.011, z, 0.191, 0.086, 0.161, metal, i)
        }
      } else {
        B(
          x,
          1.19,
          z,
          1.49,
          coastal ? 0.107 + wave * 0.093 : 0.014,
          coastal ? 0.179 : 0.026,
          coastal && wave > 0.76 ? pale : i % 3 ? water : 0x62b0bd,
        )
      }
    }
    for (const sign of both) B(x + sign * 0.8, 1.587, -0.8, 0.084, 0.513, 0.241, accent)
    B(x, 1.856, -0.8, 1.863, 0.083, 0.216, dark)
    for (const u of [-0.39, 0, 0.39]) C(x + u, 1.539, -0.8, 0.028, 0.028, 0.593, gold)
    if (coastal) {
      for (let i = -2; i <= 2; i++) {
        B(x + i * 0.284, 1.18, -3.211, 0.262, 0.53, 0.102, orange)
        B(x + i * 0.284, 1.486, -3.497, 0.062, 0.074, 0.66, metal)
      }
    } else {
      tube(x, 0.282, -0.21, 0.186, 6.93, blue)
      for (let i = -3; i <= 3; i++) tube(x, 0.282, i, 0.215, 0.081, metal)
      B(x, 0.572, 3.51, 0.723, 1.144, 0.443, blue)
      tube(x, 0.57, 3.765, 0.274, 0.153, dark)
      tube(x, 0.57, 3.86, 0.189, 0.074, metal)
      hit(x, 3.59, 0.755, 0.629, 0, 1.18)
    }
    station(-2.129, -2.431)
    control(-3.202, 2.731)
  }

  function fluid() {
    if (s < 0) {
      // ZJU instrument 17028935: 3.8 m diameter turntable, 3 × 3 × 0.5 m tank.
      const x = 1.936,
        z = -3.078
      C(x, 0.244, z, 1.51, 1.6, 0.488, dark, 56)
      C(x, 0.57, z, 1.897, 1.897, 0.176, metal, 64)
      rim(x, 0.581, z, 1.897, 0.019, gold)
      B(x, 0.881, z, 2.95, 0.455, 2.95, water)
      for (const sign of both) {
        B(x + 1.478 * sign, 0.906, z, 0.044, 0.5, 3, shell)
        B(x, 0.906, z + 1.478 * sign, 3, 0.5, 0.044, shell)
        B(x + 1.55 * sign, 1.552, z, 0.083, 1.811, 0.091, dark)
      }
      for (let i = 0; i < 64; i++) {
        const a = i * 2.4,
          r = 0.15 + 1.19 * Math.sqrt(i / 64)
        B(x + r * Math.sin(a), 1.113, z + r * Math.cos(a), 0.181, 0.009, 0.037, i % 2 ? pale : gold, a)
      }
      B(x, 2.471, z, 3.238, 0.106, 0.107, dark)
      B(x, 2.338, z, 0.299, 0.187, 0.234, shell)
      C(x, 2.183, z, 0.08, 0.092, 0.16, ink)
      hit(x, z, 3.01, 3.01, 0, 1.16)
      hit(x, z, 3.77, 1.17, 0, 0.66)
      hit(x, z, 1.17, 3.77, 0, 0.66)
      station(-2.103, -2.514)
      control(2.963, 1.895)
    } else {
      worktop(-2.177, -0.803, 2.304, 4.89)
      B(-2.177, 1.049, -0.803, 2.182, 0.433, 4.71, water)
      for (const sign of both) {
        B(-2.177 + sign * 1.081, 1.31, -0.803, 0.066, 0.096, 4.814, metal)
        B(-2.177, 1.114, -0.803 + sign * 2.367, 2.201, 0.571, 0.068, dark)
        B(-2.177 + sign * 1.098, 1.91, -1.23, 0.09, 1.27, 0.09, dark)
      }
      B(-2.177, 2.532, -1.23, 2.329, 0.133, 0.153, metal)
      for (const sign of both) {
        B(-2.177 + 0.476 * sign, 2.35, -1.23, 0.346, 0.229, 0.243, dark)
        C(-2.177 + 0.476 * sign, 2.173, -1.23, 0.096, 0.086, 0.152, ink)
      }
      for (let i = 0; i < 110; i++) {
        const z = -3.01 + i * 0.04,
          x = -2.178 + Math.sin(i * 1.297) * 0.921
        B(x, 1.274, z, 0.045, 0.012, 0.106, i % 4 ? pale : gold, 0.38 * Math.cos(3 * z))
      }
      station(2.193, -2.734)
      station(2.193, 1.184)
    }
  }

  function pressure() {
    const x = -2.08,
      z = -1.068
    stripe(x, 0.012, z, 2.545, 5.904)
    // Thick machined shell with a dogged end closure and a small viewport.
    for (const end of both) {
      const dz = z + end * 1.54
      B(x, 0.341, dz, 1.856, 0.682, 0.51, blue)
      B(x, 0.067, dz, 2.186, 0.134, 0.761, dark)
      tube(x, 1.261, dz, 0.918, 0.224, metal)
    }
    tube(x, 1.261, z, 0.844, 4.52, blue)
    for (const dz of [-2.234, -1.99, -0.61, 0.61, 1.99, 2.234]) {
      tube(x, 1.261, z + dz, 0.927, 0.122, metal)
    }
    tube(x, 1.261, z + 2.318, 0.812, 0.144, dark)
    tube(x, 1.261, z + 2.421, 0.663, 0.081, shell)
    tube(x, 1.261, z + 2.49, 0.266, 0.083, ink)
    rim(x, 1.261, z + 2.538, 0.265, 0.041, orange, true)
    for (let i = 0; i < 20; i++) {
      const a = (i * PI) / 10
      tube(x + Math.sin(a) * 0.747, 1.261 + Math.cos(a) * 0.747, z + 2.394, 0.045, 0.093, metal)
    }
    for (let i = -1; i <= 1; i++) {
      C(x, 2.242, z + i * 0.825, 0.064, 0.064, 0.334, metal)
      rim(x, 2.425, z + i * 0.825, 0.179, 0.025, red)
      B(x, 2.425, z + i * 0.825, 0.349, 0.029, 0.029, red)
    }
    hit(x, z + 0.1, 2.192, 4.948, 0, 2.42)
    station(2.19, -2.9)
    control(2.721, 1.777, 2.11)
    control(1.875, 1.777, 2.11)
  }

  function harbour() {
    // Three quays, breakwaters, container stacks and rail-mounted gantries.
    worktop(0, -3.126, 6.61, 2.903, 0.81, shell)
    B(0, 0.852, -3.126, 6.57, 0.084, 2.846, water)
    B(0, 0.929, -4.06, 6.57, 0.077, 0.977, 0xc9b99d)
    for (const sign of both) {
      B(sign * 2.964, 0.934, -3.34, 0.637, 0.092, 1.86, 0x9dad88)
      B(sign * 2.8, 0.936, -2.756, 0.587, 0.084, 1.312, 0x9dad88, -sign * 0.454)
      B(sign * 1.883, 0.946, -2.093, 1.862, 0.082, 0.183, metal, sign * 0.177)
      C(sign * 1.045, 1.078, -1.938, 0.044, 0.074, 0.239, shell)
      C(sign * 1.045, 1.227, -1.938, 0.053, 0.051, 0.066, sign > 0 ? teal : red)
    }
    for (const x of [-1.84, -0.54, 1.113]) {
      B(x, 0.93, -3.2, 0.501, 0.113, 1.31, metal)
      for (const z of [-3.47, -2.977]) {
        for (const i of both) B(x + 0.188 * i, 1.115, z, 0.033, 0.336, 0.035, orange)
        B(x + 0.179, 1.289, z, 0.829, 0.033, 0.039, orange)
        B(x + 0.511, 1.218, z, 0.014, 0.135, 0.014, dark)
      }
      B(x + 0.561, 0.93, -3.046, 0.22, 0.088, 0.92, ink)
      B(x + 0.561, 1.003, -3.346, 0.191, 0.069, 0.128, shell)
      for (let i = 0; i < 4; i++)
        B(x + 0.561, 0.994, -3.166 + 0.143 * i, 0.179, 0.041, 0.124, i % 2 ? red : gold)
    }
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 3; j++) {
        B(
          -2.376 + 0.249 * i,
          1.022,
          -4.327 + j * 0.163,
          0.222,
          0.106,
          0.109,
          [orange, teal, blue, red][(i * 7 + j) % 4],
        )
      }
    station(2.219, 1.582)
    control(-2.964, 2.362)
  }

  function geology() {
    for (const side of both) {
      const x = side * 2.16
      worktop(x, -1.944, 2.342, 3.504)
      // Rows of geological cores, individually banded by sediment layer.
      for (let j = -3; j <= 3; j++) {
        const pos = x + j * 0.31
        B(pos, 0.868, -1.944, 0.292, 0.082, 3.381, shell)
        for (let i = 0; i < 11; i++) {
          tube(
            pos,
            0.999,
            -3.414 + 0.293 * i,
            0.091,
            0.289,
            [0x97614a, 0xcfb08a, 0x766659, 0xb9a688, 0xa0876d, 0x636061][Math.abs(i + j * 5 + side) % 6],
          )
        }
        for (const dir of both) tube(pos, 0.999, -1.945 + dir * 1.614, 0.102, 0.029, dark)
      }
    }
    worktop(-2.229, 2.24, 2.271, 1.333, 0.759)
    for (let i = 0; i < 12; i++) {
      const x = -3.041 + (i % 4) * 0.54,
        z = 1.829 + Math.floor(i / 4) * 0.4
      B(x, 0.795, z, 0.451, 0.074, 0.336, shell)
      const color = [0x6f5c51, 0x98857b, 0x47484c, 0xaf8967][i % 4]
      if (k.grouped)
        part(new T.DodecahedronGeometry(0.145).rotateZ(i * 0.37).scale(1.14, 0.69, 0.956), color, x, 0.929, z)
    }
    station(2.25, 2.468)
  }

  function observation() {
    const x = -1.959,
      z = -0.606
    // Water sampling rosette, with individual bottles and protective rings.
    C(x, 0.146, z, 1.028, 1.072, 0.291, dark, 42)
    for (const y of [0.323, 0.532, 1.778, 2.08]) rim(x, y, z, 1.034, 0.047)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6,
        u = Math.sin(a),
        v = Math.cos(a)
      C(x + u, 1.206, z + v, 0.027, 0.027, 1.762, metal)
      C(x + u * 0.749, 1.132, z + v * 0.749, 0.127, 0.127, 1.261, shell)
      for (const y of [0.543, 1.75]) C(x + u * 0.749, y, z + v * 0.749, 0.147, 0.147, 0.116, ink)
      B(x + u * 0.745, 2.076, z + v * 0.745, 0.047, 0.049, 0.56, metal, a)
    }
    C(x, 2.117, z, 0.473, 0.521, 0.12, gold)
    rim(x, 2.339, z, 0.196, 0.047, dark, true)
    hit(x, z, 2.18, 2.18, 0, 2.51)
    const b = 2.061,
      d = 0.298
    C(b, 0.33, d, 0.201, 0.669, 0.66, dark)
    C(b, 0.62, d, 0.952, 0.536, 0.319, gold, 36)
    C(b, 0.946, d, 0.777, 0.955, 0.384, orange, 36)
    rim(b, 0.795, d, 0.931, 0.047, dark)
    for (const i of both)
      for (const j of both) C(b + i * 0.29, 1.626, d + j * 0.29, 0.033, 0.033, 1.137, gold)
    B(b, 2.166, d, 0.807, 0.073, 0.807, gold)
    C(b, 2.476, d, 0.047, 0.047, 0.579, metal)
    orb(b, 2.796, d, 0.133, shell)
    hit(b, d, 1.937, 1.937, 0, 2.93)
    station(2.21, -2.917)
  }

  function robotics() {
    const x = 2.045,
      z = -0.788
    if (s < 0) {
      worktop(x, z, 2.217, 2.486, 0.659)
      // Open frame ROV with four ducted thrusters and a forward camera.
      for (const i of both) {
        for (const y of [0.786, 1.781]) {
          B(x + i * 0.881, y, z, 0.107, 0.112, 2.163, gold)
          B(x, y, z + i * 1.021, 1.823, 0.112, 0.104, gold)
        }
        for (const j of both) {
          B(x + i * 0.88, 1.286, z + j * 1.024, 0.106, 1.1, 0.106, gold)
          const ax = x + i * 0.571,
            az = z + j * 0.93
          tube(ax, 1.275, az, 0.243, 0.375, dark)
          rim(ax, 1.275, az + j * 0.192, 0.226, 0.023, metal, true)
          tube(ax, 1.275, az + j * 0.204, 0.048, 0.047, gold)
          for (let k = 0; k < 5; k++) {
            const a = (k * 2 * PI) / 5
            tube(ax + 0.124 * Math.sin(a), 1.275 + 0.124 * Math.cos(a), az + j * 0.199, 0.067, 0.021, metal)
          }
        }
        tube(x + 0.48 * i, 1.906, z, 0.171, 1.779, gold)
      }
      tube(x, 1.302, z, 0.223, 1.97, metal)
      tube(x, 1.298, z + 1.045, 0.162, 0.153, ink)
      orb(x, 1.298, z + 1.102, 0.117, blue)
      worktop(-2.133, 1.76, 1.94, 1.184)
      for (let i = 0; i < 9; i++) rim(-2.133, 0.962 + 0.05 * i, 1.76, 0.335, 0.028, orange)
    } else {
      worktop(x, z, 2.172, 4.735, 0.629)
      for (const i of both) {
        const u = x + i * 0.642
        tube(u, 0.957, z - 0.365, 0.282, 3.537, orange)
        if (k.grouped) part(new T.ConeGeometry(0.281, 0.847, 26).rotateX(PI / 2), orange, u, 0.957, z + 1.817)
        for (const t of both) B(u, 0.713, z + 1.22 * t, 0.775, 0.166, 0.244, dark)
        tube(u, 0.832, z - 2.202, 0.155, 0.238, ink)
      }
      B(x, 1.24, z - 0.304, 1.708, 0.17, 2.426, shell)
      B(x, 1.427, z, 0.671, 0.247, 0.807, dark)
      C(x, 1.97, z, 0.049, 0.049, 0.942, metal)
      B(x, 2.205, z, 1.281, 0.045, 0.082, dark)
      for (const i of both) orb(x + i * 0.587, 2.294, z, 0.1, i > 0 ? red : teal)
      C(x, 2.461, z, 0.227, 0.23, 0.166, shell)
      control(-2.622, 1.893)
    }
    station(-2.176, -2.131)
  }

  function workshop() {
    const x = -2.061
    if (s < 0) {
      // Gantry mill and model blank on a T-slot bed.
      worktop(x, -0.611, 2.428, 3.81, 0.683, blue)
      for (let i = -6; i <= 6; i++) B(x + i * 0.153, 0.73, -0.611, 0.131, 0.093, 3.519, metal)
      for (const dir of both) {
        B(x + dir * 1.076, 0.826, -0.611, 0.132, 0.17, 3.717, dark)
        B(x + dir * 1.076, 1.39, -0.774, 0.161, 1.102, 0.463, orange)
      }
      B(x, 1.921, -0.774, 2.354, 0.349, 0.319, blue)
      B(x, 1.921, -0.569, 2.304, 0.112, 0.093, metal)
      B(x + 0.18, 1.693, -0.42, 0.344, 0.673, 0.225, orange)
      C(x + 0.18, 1.321, -0.42, 0.131, 0.055, 0.273, metal)
      C(x + 0.18, 1.117, -0.42, 0.019, 0.019, 0.149, dark)
      for (let i = 0; i < 26; i++) {
        const t = i / 25
        B(x, 0.89, -1.946 + i * 0.107, 1.05 - 0.835 * t ** 3, 0.231, 0.108, 0xd7ae7c)
      }
      hit(x, -0.611, 2.428, 3.81, 0, 2.089)
      control(2.399, 1.096, 1.713)
    } else {
      worktop(x, -0.49, 2.506, 5.474)
      // Optical axis, target, linear slide and two lens holders.
      for (let i = -5; i <= 5; i++)
        for (let j = 0; j < 23; j++) {
          B(x + i * 0.213, 0.834, -2.926 + j * 0.222, 0.026, 0.009, 0.026, dark)
        }
      B(x, 0.895, -0.4, 0.186, 0.101, 4.942, dark)
      B(x, 1.654, -2.682, 1.761, 1.659, 0.087, shell)
      for (let i = -4; i <= 4; i++)
        for (let j = 0; j < 9; j++) {
          if ((i + j) % 2 === 0) B(x + i * 0.171, 0.961 + 0.171 * j, -2.633, 0.171, 0.171, 0.01, ink)
        }
      for (const z of [-1.579, -0.311, 1.311]) {
        B(x, 0.987, z, 0.357, 0.112, 0.354, blue)
        C(x, 1.219, z, 0.046, 0.046, 0.421, metal)
        rim(x, 1.653, z, 0.218, 0.041, dark, true)
        tube(x, 1.653, z, 0.196, 0.019, blue)
      }
      B(x, 1.181, 1.572, 0.103, 0.508, 0.145, metal)
      B(x, 1.653, 1.572, 0.586, 0.462, 0.434, ink)
      tube(x, 1.653, 1.811, 0.116, 0.096, metal)
      B(x, 1.653, 1.864, 0.081, 0.041, 0.012, teal)
      control(2.371, 1.657)
    }
    station(2.046, -2.284)
  }

  if (kind === 'fluid') fluid()
  if (kind === 'engineering') s < 0 ? flume(false) : pressure()
  if (kind === 'harbor') s < 0 ? harbour() : flume(true)
  if (kind === 'science') s < 0 ? geology() : observation()
  if (kind === 'robot') robotics()
  if (kind === 'workshop') workshop()
}
