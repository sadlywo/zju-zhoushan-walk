import * as T from 'three'

const cocoa = 0x512e29,
  milk = 0xffecd1,
  oak = 0xab6943,
  ink = 0x21343b,
  teal = 0x155761,
  gold = 0xd49b54
export const menu = [
  ['榛果拿铁', 14, 5, '浓缩咖啡 · 榛果 · 绵密奶泡'],
  ['经典拿铁', 12, 5, '双份浓缩 · 鲜牛乳'],
  ['海盐拿铁', 16, 6, '咸奶盖 · 海盐焦糖'],
  ['草莓千层', 15, 29, '鲜草莓 · 奶油 · 薄饼'],
  ['抹茶芝士', 13, 26, '抹茶粉 · 奶酪 · 饼干底'],
  ['提拉米苏', 16, 28, '可可粉 · 咖啡 · 奶油奶酪'],
]

function label(k, x, y, z, w, h, title, sub, bg = '#542e2b', a = 0) {
  k.poster(x, y, z, w, h, a, (g, W, H) => {
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.strokeStyle = '#d1a16d'
    g.lineWidth = H * 0.02
    g.strokeRect(H * 0.067, H * 0.067, W - H * 0.134, H * 0.866)
    g.fillStyle = '#fff3d6'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold ' + H * 0.403 + 'px Microsoft YaHei'
    g.fillText(title, W / 2, H * 0.387, W * 0.9)
    g.fillStyle = '#ffd699'
    g.font = 'bold ' + H * 0.176 + 'px Arial'
    g.fillText(sub, W / 2, H * 0.742, W * 0.9)
  })
}
function displayCase(k, x, z, n) {
  const B = k.box,
    C = k.cylinder
  C(x, 1.083, z, 0.129, 0.119, 0.015, milk)
  const colors = [0xd6815f, 0x86a85e, 0x4b2b22]
  for (let j = 0; j < 5; j++) B(x, 1.105 + j * 0.029, z, 0.144, 0.03, 0.131, j % 2 ? milk : colors[n])
  for (let j = 0; j < 3; j++) C(x + 0.039 * (j - 1), 1.24, z, 0.008, 0.021, 0.041, n === 0 ? 0xc23639 : milk, 12)
}
export function fitEastWing(k, m, e) {
  const B = k.box,
    C = k.cylinder,
    hit = k.obstacle
  const cafe = e.kind === 'maxwell',
    theme = cafe ? cocoa : teal,
    light = m.lit ?? milk
  for (const s of [-1, 1]) {
    B(5.92 * s, 3.51, -7.1, 0.36, 0.64, 13.87, theme)
    B(5.719 * s, 3.24, -7.1, 0.099, 0.053, 13.82, light)
    B(6.17 * s, 0.522, -7.1, 0.095, 1.035, 13.954, m.wood ?? oak)
    B(6.125 * s, 1.043, -7.1, 0.129, 0.047, 13.954, gold)
    for (let i = 0; i < 42; i++) B(6.092 * s, 0.541, -0.37 - i * 0.329, 0.034, 0.957, 0.046, oak)
  }
  for (let i = -7; i <= 7; i++) B(i * 0.739, 3.766, -7.05, 0.093, 0.177, 13.92, cafe ? oak : ink)
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1]) {
      const x = s * 3.966,
        z = -2.72 - i * 3.62
      C(x, 3.249, z, 0.015, 0.015, 1.129, ink)
      C(x, 2.667, z, 0.076, 0.328, 0.243, theme, 28)
      C(x, 2.539, z, 0.3, 0.31, 0.028, light, 28)
      C(x, 2.573, z, 0.317, 0.33, 0.044, gold, 28)
    }
  if (!cafe) {
    label(k, 0, 2.68, -14.128, 6.84, 1.23, '智海楼  ·  水下机器人', 'ZHIHAI    /    UNDERWATER ROBOTICS', '#114856')
    for (const s of [-1, 1]) {
      const x = 3.27 * s
      B(x, 0.42, -8, 3.51, 0.84, 3.41, ink)
      hit(x, -8, 3.51, 3.41, 0, 1.8)
      B(x, 0.862, -8, 3.548, 0.066, 3.47, 0x9fa9a9)
      B(x, 0.76, -6.272, 3.46, 0.054, 0.026, gold)
      label(
        k,
        x,
        0.453,
        -6.278,
        2.616,
        0.451,
        s < 0 ? '01   自主潜航器' : '02   遥控探测器',
        s < 0 ? 'AUV   /   SURVEY' : 'ROV   /   INSPECTION',
        '#114856',
      )
      for (let i = 0; i < 4; i++) {
        const z = -2.27 - i * 3.18
        label(
          k,
          s * 6.112,
          2.058,
          z,
          2.283,
          1.41,
          ['深度感知', '海底测绘', '自主导航', '机械采样'][i],
          ['PRESSURE SENSOR', 'MAPPING SONAR', 'NAVIGATION', 'SAMPLING'][i],
          '#1c5363',
          (-s * Math.PI) / 2,
        )
      }
      if (s < 0) {
        for (let i = -14; i <= 14; i++) {
          const r = 0.354 * Math.sqrt(1 - (i / 15) ** 2)
          const u = x + i * 0.094
          if (k.grouped) {
            k.grouped(
              new T.CylinderGeometry(r, r, 0.096, 24).rotateZ(Math.PI / 2).translate(u, 1.458, -8),
              paint(Math.abs(i) > 12 || i % 9 === 0 ? ink : 0xee9932),
            )
          } else B(u, 1.458, -8, 0.096, 2 * r, 2 * r, gold)
        }
        for (const a of [-1, 1]) {
          B(x + a * 0.645, 1.052, -8, 0.137, 0.305, 0.565, teal)
          B(x - 0.973, 1.447, -8 + a * 0.356, 0.48, 0.071, 0.615, ink)
        }
        B(x - 1.061, 1.852, -8, 0.364, 0.495, 0.057, ink)
        C(x + 0.426, 1.842, -8, 0.037, 0.038, 0.563, ink)
      } else {
        for (const a of [-1, 1]) {
          for (const b of [-1, 1]) {
            B(x + 0.92 * a, 1.551, -8 + 0.707 * b, 0.119, 1.174, 0.105, gold)
            B(x + 0.92 * a, 1.541 + b * 0.55, -8, 0.111, 0.102, 1.486, ink)
            B(x, 1.541 + a * 0.55, -8 + b * 0.707, 1.968, 0.102, 0.101, ink)
            C(x + 0.663 * a, 1.557, -8 + 0.435 * b, 0.237, 0.232, 0.451, ink)
            C(x + 0.663 * a, 1.791, -8 + 0.435 * b, 0.116, 0.161, 0.067, 0x657884)
          }
          B(x + 0.482 * a, 2.078, -8, 0.591, 0.325, 1.35, 0xe6b443)
          B(x + 0.436 * a, 1.55, -7.363, 0.218, 0.225, 0.244, light)
        }
        B(x, 1.497, -8, 0.521, 0.528, 1.3, teal)
        B(x, 1.502, -7.3, 0.255, 0.254, 0.345, ink)
      }
    }
    return
  }
  // Ribbed oak bar and a brass-framed pastry case.
  B(0, 0.49, -10.126, 10.28, 0.98, 1.54, cocoa)
  hit(0, -10.126, 10.34, 1.63, 0, 1.42)
  B(0, 1.013, -10.126, 10.431, 0.092, 1.626, m.wood ?? oak)
  for (let i = -44; i <= 44; i++) B(i * 0.115, 0.515, -9.354, 0.071, 0.858, 0.064, oak)
  for (const y of [0.102, 0.926]) B(0, y, -9.309, 10.16, 0.025, 0.026, gold)
  B(0, 1.82, -14.07, 11.81, 3.64, 0.141, cocoa)
  label(k, 0, 2.776, -13.986, 4.13, 1.089, '麦 斯 威', 'M A X W E L L    /    Z H O U S H A N')
  for (const side of [-1, 1]) {
    const x = side * 3.887
    k.poster(x, 2.622, -13.981, 3.215, 1.584, 0, (g, W, H) => {
      g.fillStyle = '#183d38'
      g.fillRect(0, 0, W, H)
      g.fillStyle = '#f4d692'
      g.font = 'bold ' + H * 0.157 + 'px Georgia'
      g.fillText(side < 0 ? 'COFFEE' : 'DESSERT', 0.082 * W, H * 0.231)
      g.fillStyle = '#fff4da'
      g.font = H * 0.111 + 'px Microsoft YaHei'
      menu.slice(side < 0 ? 0 : 3, side < 0 ? 3 : 6).forEach(([n, p], i) => {
        g.fillText(n, 0.085 * W, H * (0.483 + 0.195 * i))
        g.fillText('¥' + p, W * 0.784, H * (0.483 + 0.195 * i))
      })
    })
  }
  B(0, 0.45, -13.399, 11.6, 0.9, 1.17, 0x513531)
  hit(0, -13.399, 11.6, 1.17, 0, 0.98)
  B(0, 0.937, -13.39, 11.66, 0.082, 1.22, milk)
  for (let i = 0; i < 15; i++) {
    const x = -5.12 + i * 0.732
    C(x, 1.177, -13.179, 0.135, 0.123, 0.381, [milk, oak, teal][i % 3])
    C(x, 1.384, -13.179, 0.146, 0.146, 0.048, gold)
    B(x, 1.164, -13.039, 0.153, 0.128, 0.014, cocoa)
  }
  for (let i = 0; i < 3; i++) {
    const x = 2.99 + i * 0.67
    B(x, 1.395, -10.167, 0.65, 0.663, 0.817, ink)
    B(x, 1.592, -9.711, 0.646, 0.201, 0.29, 0xb7bdba)
    B(x, 1.696, -9.557, 0.441, 0.039, 0.085, cocoa)
    C(x, 1.455, -9.629, 0.058, 0.043, 0.159, 0x787576)
    for (let j = 0; j < 5; j++) C(x, 1.76 + j * 0.058, -10.087, 0.093, 0.069, 0.135, milk)
    B(x, 1.111, -9.635, 0.613, 0.044, 0.389, 0xa5afae)
    C(x, 1.209, -9.61, 0.093, 0.06, 0.158, teal)
  }
  for (let side of [-1, 1]) B(-3.119 + 1.771 * side, 1.379, -9.724, 0.033, 0.638, 0.845, gold)
  B(-3.119, 1.709, -9.724, 3.639, 0.044, 0.914, gold)
  B(-3.119, 1.365, -9.298, 3.565, 0.624, 0.024, m.window ?? k.glass)
  B(-3.119, 1.671, -9.507, 3.421, 0.022, 0.091, light)
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) displayCase(k, -4.671 + i * 0.383, -9.546 - j * 0.329, i % 3)
  B(1.106, 1.245, -9.908, 0.093, 0.422, 0.109, ink)
  B(1.106, 1.477, -9.84, 0.552, 0.342, 0.061, ink)
  label(k, 1.106, 1.477, -9.804, 0.517, 0.305, '点单', 'ORDER', '#345850')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * 4.53,
        z = -1.89 - i * 2.575
      C(x, 0.389, z, 0.071, 0.091, 0.688, ink)
      C(x, 0.041, z, 0.359, 0.397, 0.06, ink)
      C(x, 0.759, z, 0.676, 0.665, 0.08, oak, 36)
      C(x, 0.811, z, 0.133, 0.122, 0.022, milk)
      C(x, 0.867, z, 0.073, 0.042, 0.109, teal)
      hit(x, z, 1.459, 1.191, 0, 0.84)
      for (const a of [-1, 1]) {
        const u = x + a * 1.029
        B(u, 0.471, z, 0.579, 0.113, 0.56, 0x557b6e)
        B(u + a * 0.243, 0.771, z, 0.093, 0.592, 0.574, 0x42685b)
        for (const j of [-1, 1])
          for (const q of [-1, 1]) B(u + j * 0.212, 0.223, z + q * 0.205, 0.046, 0.447, 0.047, cocoa)
        hit(u, z, 0.613, 0.624, 0, 1.064)
      }
    }
    for (let i = 0; i < 3; i++) {
      const z = -1.84 - 2.536 * i
      label(
        k,
        s * 6.101,
        2.011,
        z,
        1.494,
        1.39,
        ['海风', '岛屿', '热咖啡'][i],
        ['SALTY BREEZE', 'ISLAND', 'ESPRESSO'][i],
        ['#176967', '#bc7847', '#75483a'][i],
        (-s * Math.PI) / 2,
      )
    }
  }
}
const materials = new Map()
function paint(color) {
  if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({ color }))
  return materials.get(color)
}
