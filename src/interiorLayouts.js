import * as T from 'three'
import { furnitureTools, furnish } from './furniture.js'
import { furnishLab } from './labRooms.js'
import { local, PI } from './kit.js'

const sides = [-1, 1]
const ink = 0x243b46,
  walnut = 0x714531,
  brass = 0xc2964b,
  oak = 0xcd995e
const white = 0xf8f4e6,
  jade = 0x377872,
  mint = 0xa6cbc0,
  blue = 0x204d6b,
  red = 0xac4b36
const steel = 0x9babb2,
  ash = 0xe1bd8b,
  navy = 0x182c43

// Author in the same room coordinates as the furniture. Callers use entry
// coordinates (including the 17 mm floor finish), never an absolute map pin.
function discovery(target, side, x, y, z, sx, sz) {
  return {
    target,
    side,
    x: side * 6.4 + x,
    y: y + 0.017,
    z: z - 10.125,
    stand: [side * 6.4 + sx, sz - 10.125],
  }
}

export const roomDiscoveries = {
  library: discovery('翻开的海图', -1, -1.39, 0.86, -1.25, -1.39, -0.1),
  teaching: discovery('演示波槽', -1, 0, 1.22, -3.126, 0, -2.24),
  student: discovery('话筒', -1, 0, 1.57, -3.35, 0, -2.36),
  canteen: discovery('竹蒸笼', 1, -1.52, 1.35, -2.8, -1.52, -1.66),
  office: discovery('取号机', -1, 1.59, 1.29, 2.575, 1.59, 3.2),
  medical: discovery('身高尺', -1, -2.05, 1.51, -1.47, -2.05, -0.47),
  hotel: discovery('前台铜铃', -1, 0.33, 1.22, -2.54, 0.33, -1.65),
  history: discovery('科考船模型', 1, 0, 1.34, -3.02, 0, -1.9),
  engineering: discovery('压力筒观察窗', 1, -2.08, 1.26, 1.47, -2.08, 2.5),
  science: discovery('岩芯盒', -1, 1.23, 1.04, -0.44, 0.2, -0.44),
  robot: discovery('水下机器人摄像头', -1, 2.045, 1.3, 0.42, 2.045, 1.47),
  harbor: discovery('红色航标', -1, -1.045, 1.23, -1.938, -1.045, -0.86),
}

const spaces = {
  library: { names: ['海洋文献阅览室', '开架书库'], color: 0x27625f, ceiling: walnut },
  office: { names: ['服务大厅', '综合办公室'], color: blue, ceiling: 0x688398 },
  canteen: { names: ['家常风味', '面点小食'], color: 0x855133, ceiling: oak },
}

export function isOpenPlan(kind) {
  return Object.hasOwn(spaces, kind)
}

export function drawOpenPlan(g, kind, depth, roomPrograms) {
  const library = kind === 'library'
  for (const side of sides) {
    g.fillStyle = '#72acb4'
    g.fillRect(side * 6.4 - 4, -15, 8, 10)
    if (library) {
      g.fillStyle = '#284457'
      g.fillRect(side * 6.4 - 4.19, -depth, 8.38, depth - 15)
      for (const z of [-5.32, -9.81, -14.22]) g.fillRect(side * 2.51 - 0.26, z - 0.26, 0.52, 0.52)
    }
    g.fillStyle = '#102f41'
    g.fillText(roomPrograms[+(side > 0)], side * 6.4, -9.5, 7.55)
  }
  if (kind === 'office') {
    g.fillRect(2.32, -15, 0.16, 9.9)
    g.fillRect(2.32, -5.18, 2.99, 0.16)
    g.fillRect(7.5, -5.18, 2.95, 0.16)
  }
}

// A small amount of lettering per venue, sharing the materials on the actual
// timber / aluminium surrounds. Draw in canvas coordinates for sharp glyphs.
function plaque(k, x, y, z, w, h, title, legend, color, angle = 0) {
  k.box(x, y, z, w + 0.065, h + 0.061, 0.067, ink, angle)
  k.poster(x + Math.sin(angle) * 0.036, y, z + Math.cos(angle) * 0.036, w, h, angle, (g, W, H) => {
    g.fillStyle = '#' + color.toString(16).padStart(6, '0')
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#d1ad77'
    g.fillRect(0, H * 0.923, W, H * 0.077)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#fff7e8'
    g.font = 'bold ' + H * 0.44 + 'px "Microsoft YaHei",sans-serif'
    g.fillText(title, W / 2, H * 0.324, W * 0.93)
    g.fillStyle = '#e7d2aa'
    g.font = '600 ' + H * 0.192 + 'px sans-serif'
    g.fillText(legend, W / 2, H * 0.727, W * 0.9)
  })
}

// Reuse a complete piece of furniture at a new orientation. Collision boxes
// receive exactly the same transform as the visible joinery.
function at(k, side, x, z, angle) {
  const point = (u, v) => local(x, z, angle, u, v)
  return furnitureTools(
    {
      box(u, y, v, w, h, d, c, a = 0) {
        const [X, Z] = point(u, v)
        k.box(X, y, Z, w, h, d, c, a + angle)
      },
      cylinder(u, y, v, ...rest) {
        const [X, Z] = point(u, v)
        k.cylinder(X, y, Z, ...rest)
      },
      obstacle(u, v, w, d, a, h) {
        k.obstacle(...point(u, v), w, d, a + angle, h)
      },
    },
    side,
  )
}

function pendant(k, m, x, z, y, color, r = 0.28) {
  const C = k.cylinder
  C(x, (y + 3.82) / 2, z, 0.013, 0.013, 3.82 - y, ink, 7)
  C(x, 3.805, z, 0.108, 0.108, 0.085, color, 12)
  C(x, y + 0.18, z, 0.068, 0.068, 0.124, brass, 12)
  C(x, y, z, r * 0.32, r, 0.271, color, 24)
  C(x, y - 0.146, z, r * 0.95, r * 0.95, 0.021, brass, 24)
  C(x, y - 0.165, z, r * 0.84, r * 0.74, 0.031, m.lit ?? white, 24)
}

function screen(k, m, x, z, w, a, high, color, frosted = false) {
  const B = k.box
  k.obstacle(x, z, w, 0.127, a, high)
  B(x, 0.098, z, w, 0.196, 0.134, color, a)
  B(x, high - 0.039, z, w, 0.078, 0.127, color, a)
  const bays = Math.ceil(w / (frosted ? 1.13 : 0.148))
  for (let i = 0; i <= bays; i++) {
    const [u, v] = local(x, z, a, -w / 2 + (i * w) / bays, 0)
    B(u, high / 2, v, frosted ? 0.059 : 0.074, high, 0.113, color, a)
  }
  if (frosted) {
    B(x, high / 2, z, w, high - 0.16, 0.033, m.window ?? 0xb7d2db, a)
    for (let j = 0; j < 4; j++) B(x, 1.1 + j * 0.12, z, w, 0.078, 0.042, m.frost ?? white, a)
  }
}

// The shell, sliding doors and threshold already exist in fitRoom. Replace
// the two identical booths and corridor here, before they generate colliders.
export function fitSpecial(k, e, m) {
  if (!isOpenPlan(e.kind) || e.half !== 10.6 || e.hall || e.gym) return false
  e.openPlan = true
  const { box: B, cylinder: C, obstacle: hit } = k
  const { names, color, ceiling } = spaces[e.kind]
  const depth = e.passage ? e.d : 15.25
  const library = e.kind === 'library'
  const food = e.kind === 'canteen'
  const finish = m.plaster ?? white
  const light = m.lit ?? white
  const back = -15.163
  const signText = library
    ? ['MARINE COLLECTIONS', 'OPEN STACKS']
    : food
      ? ['01   /   LOCAL KITCHEN', '02   /   NOODLES & DIM SUM']
      : ['CAMPUS SERVICES', 'STAFF OFFICES']
  for (const s of sides) {
    const side = +(s > 0)
    const edge = e.passage ? 2.19 : 0
    const center = (s * (10.45 + edge)) / 2
    const width = 10.45 - edge
    B(center, 1.93, back, width, 3.86, 0.165, finish)
    hit(center, back, width, 0.165, 0, 3.86)
    B(center, 0.424, back + 0.113, width, 0.848, 0.064, ceiling)
    B(center, 0.874, back + 0.114, width, 0.053, 0.085, color)
    B(s * 10.377, 0.27, -7.65, 0.061, 0.54, 14.83, color)
    if (e.passage) {
      const run = depth - 15.22
      B(s * 2.27, 1.93, -15.22 - run / 2, 0.16, 3.86, run, m.wood ?? walnut)
      hit(s * 2.27, -15.22 - run / 2, 0.16, run, 0, 3.86)
      B(s * 2.154, 0.18, -15.22 - run / 2, 0.085, 0.36, run, brass)
    }
    // Long suspended signboards are readable from the main entrance.
    const u = s * 6.4
    const z = library ? -5.35 : food ? -4.94 : -5.064
    plaque(k, u, 3.03, z, 3.34, 0.638, names[side], signText[side], color)
    if (!(e.kind === 'office' && s > 0))
      for (const a of sides) B(u + a * 1.19, 3.59, z, 0.028, 0.55, 0.028, brass)
    for (let j = 0; j < 3; j++) {
      const x = s * (2.895 + j * 3.228)
      B(x, 3.717, -7.64, 0.132, 0.254, 14.865, ceiling)
      B(x, 3.574, -7.64, 0.063, 0.038, 14.806, light)
    }
    for (const u of [2.16, 10.26]) B(s * u, 0.01, -7.65, 0.048, 0.014, 14.83, brass)
  }
  if (library) {
    // The return cart sits against the first pier, outside the main walkway.
    plaque(k, 2.51, 2.21, -4.97, 1.51, 0.49, '勤工助学 · 图书归架', 'BOOK RETURNS', color)
    for(const x of [2.08,2.94]){
      for(const z of [-4.88,-4.52]){
        C(x,.077,z,.052,.052,.138,ink,10)
        B(x,.632,z,.032,1.011,.032,brass)
      }
      B(x,1.135,-4.7,.044,.032,.424,brass)
    }
    hit(2.51,-4.7,.97,.5,0,1.15)
    for(let j=0;j<3;j++){
      const y=.162+.335*j
      B(2.51,y,-4.7,.934,.047,.467,color)
      B(2.51,y+.082,-4.892,.91,.161,.038,oak)
      for(let i=0;i<13-j*2;i++){
        const h=.198+.02*((i+j)%4)
        const x=2.128+i*.061
        B(x,y+.027+h/2,-4.69,.058,h,.316,[walnut,brass,ink,oak,0xb54931,color][(i+2*j)%6])
        B(x,y+.099,-4.528,.051,.031,.009,white)
      }
    }
    // A central colonnade runs through to the rear court. Readers can enter
    // the reading floor or stacks between any two piers, not only from front.
    for (const s of sides) {
      B(s * 6.38, 0.007, -9.78, 7.989, 0.016, 10.55, m.wood ?? ash)
      for (const z of [-5.32, -9.81, -14.22]) {
        const x = s * 2.51
        hit(x, z, 0.542, 0.542, 0, 3.86)
        B(x, 1.93, z, 0.5, 3.86, 0.5, walnut)
        for (const t of sides) {
          for (let i = -2; i <= 2; i++) B(x + i * 0.096, 1.874, z + t * 0.255, 0.052, 3.11, 0.038, oak)
          B(x + t * 0.25, 1.951, z, 0.042, 3.15, 0.091, brass)
        }
        for (const y of [0.202, 3.554]) {
          B(x, y, z, 0.595, 0.397, 0.595, color)
          B(x, y + 0.189, z, 0.617, 0.033, 0.617, brass)
        }
      }
      B(s * 2.51, 3.627, -9.66, 0.53, 0.44, 10.49, walnut)
      for (let i = 0; i < 14; i++) B(s * 6.427, 3.649, -7.64 + i * 0.974 - 6.26, 7.237, 0.198, 0.107, oak)
      const t = furnitureTools(k, s)
      t.lounge(s * 8.44, -1.135, -1, 2.79)
      t.desk(s * 8.39, -2.185, 1.424, 0.527, walnut, 0.439)
      t.notebook(s * 8.5, -2.185, 0.439, true)
      if (s > 0) t.plant(s * 9.735, -3.507, 0, 1.24)
    }
    for (let i = 0; i < 7; i++) {
      const z = -2.29 - 2.116 * i
      B(0, 3.677, z, 4.55, 0.245, 0.184, walnut)
      B(0, 3.538, z, 3.787, 0.033, 0.065, light)
    }
    B(0, 3.491, -depth + 0.18, 4.413, 0.73, 0.236, walnut)
    plaque(k, 0, 3.437, -depth + 0.316, 3.58, 0.586, '凝思亭   ↑', 'COURTYARD', color)
    B(0, 3.49, -16.982, 3.25, 0.063, 0.379, light)
  } else if (food) {
    // A central island seats diners facing either counter, with room to get
    // around both ends. Leave a clear cross-aisle behind the entrance.
    for (let j = 0; j < 7; j++) {
      const z = -1.4 - j * 2.081
      B(0, 3.744, z, 20.74, 0.212, 0.091, walnut)
      for (const s of sides) {
        B(5.609 * s, 3.592, z, 3.872, 0.086, 0.18, ceiling)
        B(5.609 * s, 3.539, z, 3.701, 0.025, 0.138, light)
      }
    }
    for (let j = 0; j < 2; j++) {
      const z = -6.8 - 4.966 * j
      const t = furnitureTools(k, 1)
      t.desk(0, z, 1.21, 3.44, walnut, 0.94)
      B(0, 1.123, z, 0.043, 0.37, 3.347, color)
      for (let i = -1; i <= 1; i++) {
        pendant(k, m, 0, z + i * 1.156, 2.57, i === 0 ? red : color)
        for (const s of sides) {
          const x = s * 0.946
          C(x, 0.308, z + i, 0.036, 0.056, 0.61, ink, 14)
          C(x, 0.053, z + i, 0.145, 0.215, 0.106, ink, 16)
          C(x, 0.611, z + i, 0.23, 0.223, 0.082, ash, 24)
          hit(x, z + i, 0.456, 0.456, 0, 0.659)
        }
      }
    }
    plaque(k, 0, 2.366, -15.031, 3.707, 0.882, '光盘行动', 'ENJOY EVERY BITE', color)
    for (const s of sides) {
      const t = furnitureTools(k, s)
      const x = s * 8.74
      t.cabinet(x, -1.063, 2.512, 1.12, mint, 4)
      for (let i = -1; i <= 1; i++)
        for (let j = 0; j < 6; j++)
          B(x + i * 0.625, 1.137 + j * 0.045, -1.063, 0.481, 0.034, 0.352, i ? steel : jade)
      plaque(
        k,
        x,
        1.806,
        -0.726,
        2.194,
        0.513,
        s === -1 ? '餐盘领取' : '餐具回收',
        s === -1 ? 'TRAY PICKUP' : 'TRAY RETURN',
        color,
        PI,
      )
    }
  } else {
    // Only the staff half is enclosed. Visitors can reach service desks and
    // the number dispenser directly from the main waiting room.
    screen(k, m, 2.311, -10.072, 10.072, PI / 2, 3.814, ink, true)
    for (const s of sides) screen(k, m, 6.4 + s * 2.589, -5.06, 2.842, 0, 3.814, ink, true)
    B(6.4, 3.327, -5.06, 2.38, 1.049, 0.136, ink)
    for (const s of sides) B(6.4 + s * 1.159, 1.404, -5.06, 0.116, 2.805, 0.151, ink)
    plaque(k, 0, 2.207, -15.03, 3.796, 1.034, '办事指南', '01   /   02   /   03', color)
    for (const s of sides) {
      const x = 8.634 * s
      B(x, 3.617, -2.215, 2.892, 0.174, 3.026, ceiling)
      B(x, 3.51, -2.215, 2.594, 0.056, 2.82, light)
      const t = furnitureTools(k, s)
      t.lounge(x, -1.085, -1, 2.678)
      t.plant(9.609 * s, -3.735, 0, 1.2)
    }
    for (let j = 0; j < 5; j++) {
      B(-2.881, 3.568, -4.054 - 2.167 * j, 9.983, 0.06, 0.45, white)
      B(-2.881, 3.527, -4.054 - 2.167 * j, 9.75, 0.034, 0.25, light)
    }
  }
  return true
}

// The special rooms are still instanced and culled by the normal interior
// renderer. Return false for programs retaining their own furnishing code.
export function furnishLayout(k, kind, side, m = {}) {
  const layouts = {
    library: reading,
    canteen: dining,
    office: officeFloor,
    teaching: learning,
    medical: clinic,
    hotel,
    history: museum,
    student: studio,
  }
  const build = layouts[kind]
  if (build) {
    build(k, side, m, furnitureTools(k, side))
    return true
  }
  if (['engineering', 'harbor', 'robot', 'science', 'fluid', 'workshop'].includes(kind)) {
    furnishLab(k, kind, side)
    labZone(k, kind, side, m)
    return true
  }
  return false
}

function reading(k, side, m, t) {
  const { box: B, cylinder: C } = k
  if (side < 0) {
    t.panel('海洋文献阅览室', 'CHARTS   /   OCEANOGRAPHY', 'sea', 0, 0, 2.51, 4.45, 1.51)
    // Chart table and brass plotting dividers. The islands follow the
    // fold of the map, on two leaves with different angles.
    const x = -1.39,
      z = -1.25
    t.desk(x, z, 1.915, 1.43, walnut, 0.791)
    B(x, 0.817, z, 1.36, 0.051, 0.998, 0x517875)
    for (const s of sides) {
      const i = x + s * 0.321
      B(i, 0.847, z, 0.634, 0.023, 0.935, 0xdbd5b9)
      B(i, 0.862, z, 0.553, 0.008, 0.859, 0x93c2bd)
      for (let j = -2; j <= 2; j++) {
        B(i + j * 0.111, 0.868, z, 0.005, 0.003, 0.858, white)
        B(i, 0.868, z + j * 0.165, 0.551, 0.003, 0.005, white)
      }
      for (let j = 0; j < 9; j++) {
        C(
          i + 0.18 * Math.cos(j * 1.47),
          0.874,
          z + 0.31 * Math.sin(j * 0.416 + s),
          0.026 + j * 0.004,
          0.025 + j * 0.004,
          0.009,
          0xc7a970,
          7,
        )
      }
      B(x + 0.004 + s * 0.059, 0.892, z + 0.066, 0.013, 0.014, 0.312, brass, s * 0.379)
    }
    C(x, 0.903, z - 0.074, 0.028, 0.028, 0.026, brass, 12)
    pendant(k, m, x, z, 2.5, jade, 0.343)
    t.bookshelf(-1.36, -4.449, 4.313, 3)
    for (let j = 0; j < 3; j++) {
      const v = -3.087 + j * 2.878
      const x = 2.116
      t.desk(x, v, 1.949, 0.88, ash)
      t.chair(x, v + 0.808)
      t.notebook(x - 0.43, v + 0.122, 0.76, true)
      // Individual carrels with a low end panel, lamp and power strip.
      B(x, 0.728, v - 0.482, 2.112, 1.456, 0.081, jade)
      B(x, 1.462, v - 0.482, 2.136, 0.032, 0.103, brass)
      for (const dir of sides) B(x + dir * 1.023, 0.613, v, 0.059, 1.22, 0.942, oak)
      B(x + 0.31, 0.921, v - 0.409, 0.424, 0.094, 0.075, white)
      for (let i = -2; i <= 2; i++) B(x + 0.31 + i * 0.066, 0.92, v - 0.37, 0.021, 0.029, 0.009, ink)
      C(x + 0.562, 0.792, v, 0.091, 0.103, 0.064, brass, 14)
      C(x + 0.562, 0.975, v, 0.023, 0.023, 0.327, brass, 10)
      B(x + 0.562, 1.16, v, 0.433, 0.093, 0.187, jade)
      B(x + 0.562, 1.108, v, 0.378, 0.023, 0.141, m.lit ?? white)
    }
    t.lounge(-2.221, 1.218, 1, 2.715)
    t.desk(-2.218, 2.468, 1.51, 0.677, walnut, 0.463)
    t.notebook(-2.291, 2.42, 0.463)
    t.plant(-3.491, 3.98, 0, 1.22)
  } else {
    // Three aisles of tall angled shelves and a lower catalogue bench.
    t.panel('海洋科学与技术', 'P7    /    OCEANOGRAPHY', 'sea', 0, 0, 2.932, 3.462, 0.973)
    for (const s of sides) {
      for (const z of [-3.419, -1.16, 1.099]) {
        const x = s * 2.094
        at(k, side, x, z, -s * 0.231).bookshelf(0, 0, 2.59, 6)
        B(x, 2.623, z, 2.686, 0.08, 0.603, walnut, -s * 0.231)
        B(x, 2.624, z + 0.025, 2.361, 0.052, 0.596, brass, -s * 0.231)
      }
      const x = s * 2.121
      t.cabinet(x, 3.366, 2.236, 0.942, oak, 5)
      for (let i = -2; i <= 2; i++)
        for (let j = 0; j < 4; j++) {
          B(x + i * 0.431, 0.233 + j * 0.166, 3.71, 0.411, 0.152, 0.056, walnut)
          B(x + i * 0.431, 0.233 + j * 0.166, 3.743, 0.134, 0.047, 0.014, brass)
        }
      t.display(x, 3.287, 0.942)
    }
  }
}

// These two exhibits share their materials with the cloned room. Updating
// on draw lets the existing distance and room culling pause the effects.
function steam(k, x, y, z) {
  const vapour = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { phase: { value: 0 } },
    vertexShader: `
      varying vec2 coords;
      void main() {
        coords = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 coords;
      uniform float phase;
      void main() {
        float y = coords.y, x = coords.x-.5;
        float front = 8.*y-phase;
        x += (.026+.061*y)*sin(front) + .035*sin(front*2.4);
        float w = .034 + .078*y;
        vec2 strand = vec2(x+.085+.03*sin(4.*y-phase), x-.098-.045*cos(front))/w;
        float shape = dot(exp(-strand*strand), vec2(.38,.31));
        float opacity = shape * smoothstep(0., .128, y) * (1.-smoothstep(.12, .95, y));
        gl_FragColor = vec4(.97,.94,.88,opacity);
        #include <colorspace_fragment>
      }`,
  })
  vapour.onBeforeRender = () => {
    vapour.uniforms.phase.value = performance.now() * 0.0024
  }
  k.mesh(new T.PlaneGeometry(0.644, 0.776).translate(x, y + 0.386, z), vapour, false)
}

function waveTank(k) {
  const water = new T.BoxGeometry(2.355, 0.205, 0.533, 56, 1, 1).translate(0, 0.978, -3.42)
  const vertices = water.attributes.position
  const surface = []
  for (let i = 0; i < vertices.count; i++) if (vertices.getY(i) > 1) surface.push(i)
  const material = new T.MeshPhongMaterial({ color: 0x3794ad, specular: 0x8ddce0, shininess: 23 })
  material.onBeforeRender = () => {
    const phase = performance.now() * 0.00316
    for (const i of surface) vertices.setY(i, 1.081 + 0.095 * Math.sin(8.14 * vertices.getX(i) - phase))
    vertices.needsUpdate = true
    water.computeVertexNormals()
  }
  k.mesh(water, material, false)
}

function dining(k, side, m, t) {
  const { box: B, cylinder: C } = k
  if (side < 0) {
    // Hot food line with a right-angle return to the salad coolers.
    t.panel('家常风味', '红烧带鱼/时蔬小炒/番茄炒蛋/紫菜汤', 'menu', 0, 0, 2.736, 4.97, 1.14)
    t.cabinet(-0.157, -3.351, 6.423, 0.937, jade, 9)
    B(-0.157, 0.991, -3.351, 6.499, 0.107, 0.98, steel)
    B(-0.157, 1.304, -2.921, 6.369, 0.456, 0.024, m.window ?? mint)
    B(-0.157, 1.574, -3.151, 6.469, 0.082, 0.553, jade)
    for (let i = 0; i < 4; i++) B(-3.31 + i * 2.1, 1.291, -2.921, 0.058, 0.574, 0.056, steel)
    B(-0.157, 1.521, -3.243, 6.254, 0.033, 0.089, m.lit ?? white)
    for (let i = 0; i < 10; i++) {
      const x = -2.848 + i * 0.599
      B(x, 1.081, -3.305, 0.533, 0.071, 0.729, white)
      B(x, 1.12, -3.305, 0.489, 0.024, 0.671, [0x789543, 0xc28c4c, 0xac5939, 0xc37f46][i % 4])
      for (let j = 0; j < 14; j++)
        B(
          x + 0.164 * Math.sin(j * 2.49),
          1.137 + (j % 3) * 0.012,
          -3.305 + 0.249 * Math.cos(j * 3.52),
          0.076,
          0.051,
          0.11,
          [0x819548, 0xf4c646, 0xae533b, 0xe0b68b][(i + Math.floor(j / 6)) % 4],
          j,
        )
    }
    at(k, side, -3.168, -1.987, PI / 2).cabinet(0, 0, 2.225, 0.989, jade, 3)
    for (let i = -2; i <= 2; i++) {
      C(-3.168, 1.109, -1.99 + i * 0.377, 0.147, 0.103, 0.238, white, 18)
      C(-3.168, 1.234, -1.99 + i * 0.377, 0.127, 0.127, 0.021, i % 2 ? red : jade, 18)
    }
    for (const s of sides) {
      const x = s * 2.082
      t.desk(x, 1.57, 2.585, 1.022, ash)
      for (const i of [-1, 0, 1]) {
        for (const j of sides) t.chair(x + i * 0.786, 1.57 + j * 0.893, j, jade)
        C(x + i * 0.776, 0.836, 1.568 + i * 0.239, 0.149, 0.083, 0.152, white, 18)
        C(x + i * 0.776, 0.923, 1.568 + i * 0.239, 0.134, 0.134, 0.027, i ? red : 0xdb9b36, 18)
      }
      pendant(k, m, x, 1.57, 2.446, jade, 0.401)
    }
  } else {
    t.panel('面点小食', '鲜肉馄饨/海鲜面/小笼包/葱油拌面', 'menu', 0, -0.338, 2.782, 4.816, 1.26)
    t.cabinet(-0.731, -2.91, 5.219, 0.981, walnut, 8)
    B(-0.731, 0.997, -2.91, 5.304, 0.101, 0.884, ash)
    // Bamboo steamers, brass bands, slatted lids and individual buns.
    for (let j = -1; j <= 2; j++) {
      const x = -1.52 + j * 0.739
      const n = [2, 2, 1, 3][j + 1]
      for (let i = 0; i < n; i++) {
        const y = 1.113 + i * 0.137
        C(x, y, -2.8, 0.31, 0.305, 0.134, oak, 32)
        for (const a of sides) C(x, y + a * 0.054, -2.8, 0.313, 0.313, 0.017, walnut, 32)
      }
      const y = 1.049 + n * 0.137
      if (j === 1) {
        for (let i = 0; i < 6; i++) {
          const a = (PI * i) / 3
          const u = x + Math.sin(a) * 0.168
          const v = -2.8 + Math.cos(a) * 0.168
          C(u, y + 0.043, v, 0.067, 0.08, 0.086, white, 12)
          C(u, y + 0.095, v, 0.023, 0.068, 0.04, white, 12)
        }
      } else {
        for (let i = -5; i <= 5; i++)
          B(x + i * 0.047, y + 0.017, -2.8, 0.043, 0.027, 2 * Math.sqrt(0.084 - (i * 0.047) ** 2), ash)
        B(x, y + 0.056, -2.8, 0.173, 0.051, 0.042, walnut)
      }
    }
    t.display(1.196, -2.924, 1.048, -1)
    steam(k, -1.52, 1.357, -2.8)
    for (const z of [-0.23, 2.846]) {
      t.desk(1.861, z, 2.007, 0.796)
      for (const s of sides) {
        t.lounge(1.873, z + s * 0.989, -s, 2.29)
        for (let i = 0; i < 2; i++) B(1.896 + s * 0.479 + i * 0.037, 0.786, z, 0.023, 0.022, 0.334, walnut)
      }
      pendant(k, m, 1.88, z, 2.377, red, 0.213)
    }
    // Wall-side noodle bar with an uninterrupted serving shelf.
    t.desk(-3.369, 1.53, 0.751, 5.749, ash, 0.939)
    for (let j = 0; j < 5; j++) {
      const z = -0.589 + j * 1.018
      C(-2.604, 0.306, z, 0.041, 0.087, 0.612, ink, 12)
      C(-2.604, 0.614, z, 0.219, 0.203, 0.063, red, 24)
      k.obstacle(-2.604, z, 0.447, 0.447, 0, 0.641)
      C(-3.399, 0.997, z, 0.103, 0.061, 0.117, white, 15)
    }
    for (let j = -2; j <= 2; j++) pendant(k, m, -0.733 + j * 1.048, -2.645, 2.297, j % 2 ? ink : red, 0.189)
  }
}

function officeFloor(k, side, m, t) {
  const { box: B } = k
  if (side < 0) {
    t.panel('综合服务', 'CAMPUS SERVICES', 'sea', 0, -0.39, 2.508, 4.136, 1.162)
    const steps = ['学籍事务', '校园卡', '综合咨询']
    for (let i = -1; i <= 1; i++) {
      const angle = -i * 0.27
      const x = i * 2.183,
        z = -3.061 + Math.abs(i) * 0.302
      const f = at(k, side, x, z, angle)
      f.desk(0, 0, 2.125, 0.989, white, 0.929)
      f.solid(0, 0.351, 2.01, 0.069, 0.873, blue)
      f.display(0.348, 0.056, 0.929, -1)
      f.chair(0.146, -0.938, -1)
      f.chair(-0.437, 0.877, 1, mint)
      f.notebook(-0.416, 0.198, 0.929, true)
      plaque(
        k,
        x,
        2.06,
        z,
        1.381,
        0.468,
        '0' + (i + 2) + '    ' + steps[i + 1],
        'A  0' + (i + 2) + '8',
        blue,
        angle,
      )
      B(x, 2.967, z, 0.034, 1.486, 0.034, steel)
    }
    for (let i = 0; i < 3; i++) {
      const z = 0.243 + i * 1.271
      t.lounge(-2.194, z, -1, 2.53)
    }
    // Distinct yellow ticket slot under a touch display.
    t.solid(1.59, 2.22, 0.624, 0.64, 1.444, white)
    B(1.59, 1.172, 2.549, 0.551, 0.461, 0.06, ink)
    k.poster(1.59, 1.172, 2.582, 0.496, 0.406, 0, (g, w, h) => {
      g.fillStyle = '#1d5475'
      g.fillRect(0, 0, w, h)
      g.textAlign = 'center'
      g.fillStyle = '#d6f4ee'
      g.font = 'bold ' + h * 0.138 + 'px Microsoft YaHei'
      g.fillText('自助取号', w / 2, 0.249 * h)
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i === 1 ? '#58b692' : '#26809e'
        g.fillRect(0.12 * w, (0.345 + 0.204 * i) * h, 0.76 * w, 0.181 * h)
        g.fillStyle = '#ffffff'
        g.font = h * 0.103 + 'px Microsoft YaHei'
        g.fillText(steps[i], 0.5 * w, (0.478 + 0.204 * i) * h)
      }
    })
    B(1.59, 0.824, 2.551, 0.409, 0.158, 0.092, brass)
    B(1.59, 0.822, 2.602, 0.308, 0.054, 0.021, ink)
    B(1.59, 0.791, 2.643, 0.191, 0.012, 0.139, white)
    B(1.59, 0.152, 2.22, 0.705, 0.304, 0.71, blue)
    t.plant(2.97, 3.81, 0, 1.21)
  } else {
    // Enclosed director's desk behind a timber screen. Two parallel runs
    // of desks face the side walls, freeing a continuous filing aisle.
    t.panel('综合办公室', 'ADMINISTRATION', 'sea', 0, 0.88, 2.31, 3.796, 1.31)
    screen(k, m, 1.226, -1.636, 5.267, 0, 2.367, walnut)
    t.desk(1.26, -3.135, 2.444, 0.924, walnut)
    t.display(1.511, -3.056, 0.76, -1)
    t.notebook(0.576, -3.013, 0.76)
    t.chair(1.338, -3.973, -1)
    t.cabinet(-1.816, -4.467, 2.499, 1.65)
    for (const s of sides) {
      const a = (-s * PI) / 2
      const f = at(k, side, 2.883 * s, 1.634, a)
      f.desk(0, 0, 4.019, 0.814, white)
      for (const i of sides) {
        f.display(0.97 * i, -0.107, 0.76)
        f.chair(0.981 * i, 0.823, 1)
        f.notebook(0.97 * i + 0.533, 0.112, 0.76, i < 0)
      }
      B(2.883 * s, 0.962, 1.634, 0.771, 0.429, 0.056, jade)
      t.cabinet(s * 2.418, 4.271, 2.456, 1.349, white, 4)
    }
  }
}

function learning(k, side, m, t) {
  const { box: B } = k
  if (side < 0) {
    t.panel('波动与海洋', '海洋物理学     /     线性波动', 'chalk', 0, 0, 2.18, 5.61, 1.887)
    B(0, 1.212, -4.836, 5.75, 0.057, 0.124, oak)
    // Seat banks rise away from the demonstration tank. The central aisle
    // remains at the room floor and the solid banks double as collision hulls.
    for (const s of sides) {
      for (let i = 0; i < 4; i++) {
        const x = s * 2.124,
          z = -1.35 + 1.467 * i,
          h = 0.073 + i * 0.184
        B(x, h / 2, z + 0.286, 2.702, h, 1.46, i % 2 ? walnut : oak)
        B(x, h + 0.014, z + 0.286, 2.716, 0.024, 1.462, 0x646c72)
        B(x - s * 1.365, h, z + 0.286, 0.029, 0.057, 1.393, brass)
        k.obstacle(x, z + 0.286, 2.731, 1.46, 0, h + 0.93)
        B(x, h + 0.697, z, 2.513, 0.072, 0.483, ash)
        B(x, h + 0.436, z - 0.176, 2.406, 0.416, 0.055, oak)
        for (let j = -1; j <= 1; j++) {
          const u = x + j * 0.793
          B(u, h + 0.41, z + 0.577, 0.535, 0.094, 0.433, blue)
          B(u, h + 0.662, z + 0.794, 0.539, 0.469, 0.068, blue)
          B(u, h + 0.207, z + 0.573, 0.13, 0.408, 0.146, ink)
          B(u, h + 0.339, z + 0.046, 0.09, 0.684, 0.152, ink)
          if ((j + i + s) % 3 === 0) t.notebook(u, z, h + 0.733, i % 2 === 0)
        }
      }
      t.cabinet(s * 2.913, -3.678, 1.385, 1.029, blue)
    }
    t.desk(0, -3.42, 2.65, 0.819, white, 0.87)
    for (const s of sides) {
      B(s * 1.231, 1.096, -3.42, 0.056, 0.45, 0.673, steel)
      B(0, 1.084, -3.42 + s * 0.294, 2.4, 0.399, 0.019, m.window ?? mint)
      B(0, 1.286, -3.42 + s * 0.297, 2.441, 0.026, 0.044, ink)
    }
    waveTank(k)
    for (let i = -22; i <= 22; i++) B(i * 0.05, 1.267, -3.091, 0.009, i % 5 ? 0.026 : 0.061, 0.011, ink)
    t.panel('潮汐与波浪', 'WAVE DYNAMICS', 'plot', 1, 0.46)
  } else {
    // Seminar table in a horseshoe, presentation wall visible from each seat.
    t.panel('教学研讨室', 'OCEAN SCIENCE SEMINAR', 'plot', 0, 0.013, 2.127, 4.315, 1.733)
    t.desk(0, -2.998, 4.903, 0.883, oak)
    t.display(0.95, -2.934, 0.76, -1)
    t.notebook(-0.719, -2.996, 0.76, true)
    for (const s of sides) {
      t.chair(s * 0.914, -3.778, -1)
      const f = at(k, side, s * 2.034, 0.278, (s * PI) / 2)
      f.desk(0, 0, 5.581, 0.861, oak)
      for (let i = -2; i <= 2; i++) {
        f.chair(i, 0.833, 1)
        if ((i + s) % 2) f.notebook(i, 0, 0.76, i < 0)
      }
      screen(k, m, s * 2.693, 3.714, 2.186, 0, 1.47, walnut)
      t.plant(s * 1.374, 3.68)
    }
    B(0, 3.147, 0.236, 2.546, 0.09, 3.404, ink)
    B(0, 3.098, 0.236, 2.431, 0.019, 3.296, m.lit ?? white)
    for (const s of sides)
      for (const j of sides) B(s * 1.04, 3.434, 0.236 + j * 1.342, 0.026, 0.559, 0.026, ink)
  }
}

function clinic(k, side, m, t) {
  const { box: B, cylinder: C } = k
  if (side < 0) {
    t.panel('门诊接待', 'OUTPATIENT SERVICES', 'sea', 0, 0, 2.318, 3.332, 1.394)
    t.cabinet(0.601, -2.932, 5.126, 1.128, white, 8)
    B(0.601, 0.743, -2.603, 5.161, 0.187, 0.059, jade)
    B(0.601, 1.154, -2.932, 5.237, 0.064, 0.863, mint)
    for (const x of [-0.754, 1.756]) {
      t.display(x, -2.815, 1.188, -1)
      t.chair(x, -3.937, -1)
    }
    at(k, side, 2.893, -1.381, -PI / 2).cabinet(0, 0, 2.286, 1.128, white, 4)
    for (const i of [-1, 0, 1]) B(0.601 + i * 2.51, 1.65, -2.526, 0.051, 0.943, 0.077, steel)
    B(0.601, 2.124, -2.526, 5.07, 0.067, 0.088, steel)
    B(0.601, 1.779, -2.526, 5.07, 0.641, 0.026, m.window ?? mint)
    B(0.601, 1.478, -2.526, 5.07, 0.041, 0.046, steel)
    t.panel('门诊指引', '登记/候诊/问诊/取药', 'menu', -1, 0.195, 2.081, 2.61, 1.117)
    // Height scale with graduated rail, movable headpiece and foot pad.
    const x = -2.05,
      z = -1.47
    t.solid(x, z, 0.632, 0.714, 0.087, ink)
    B(x, 1.092, z, 0.129, 2.169, 0.072, white)
    for (let i = 0; i <= 84; i++) B(x, 0.143 + i * 0.024, z + 0.042, i % 4 ? 0.039 : 0.097, 0.006, 0.015, ink)
    B(x, 1.791, z + 0.108, 0.222, 0.094, 0.38, jade)
    B(x, 0.951, z + 0.072, 0.342, 0.201, 0.127, jade)
    B(x, 0.963, z + 0.141, 0.291, 0.118, 0.016, navy)
    k.obstacle(x, z, 0.17, 0.091, 0, 2.168)
    for (let i = 0; i < 3; i++) {
      const v = 0.763 + i * 1.272
      B(-2.15, 0.334, v, 2.583, 0.077, 0.096, steel)
      for (let j = -1; j <= 1; j++) t.chair(-2.15 + j * 0.79, v, 1, i % 2 ? mint : jade)
    }
    t.plant(3.268, 3.861, 0, 0.984)
    t.lounge(2.331, 2.331, -1, 2.253)
    plaque(k, 2.121, 2.209, -2.39, 2.141, 0.654, '候诊区', 'WAITING AREA', jade)
    for (const s of sides) B(2.121 + s * 0.82, 2.939, -2.39, 0.027, 1.459, 0.027, steel)
  } else {
    t.panel('校区医务室', 'CAMPUS CLINIC', 'sea', 0, 0.802, 2.616, 2.776, 1.115)
    // A consultation bay by the door and a screened observation area.
    t.desk(2.224, 2.146, 2.21, 0.89, white)
    t.display(2.626, 2.076, 0.76)
    t.notebook(1.831, 2.123, 0.76, true)
    for (const s of sides) t.chair(2.04, 2.146 + s * 0.888, s, jade)
    screen(k, m, 2.218, 0.42, 3.286, 0, 2.145, jade, true)
    t.cabinet(2.436, -4.39, 2.491, 1.25, white, 5)
    t.cabinet(-2.364, 4.34, 2.376, 1.143, white, 3)
    // Folded privacy curtain on a suspended track.
    for (const s of sides) {
      const x = s * 2.338
      B(x, 2.811, -0.345, 3.058, 0.063, 0.088, steel)
      for (const j of sides) B(x + j * 1.238, 3.25, -0.345, 0.034, 0.9, 0.035, steel)
      for (let i = 0; i < 12; i++) {
        const u = s * (3.806 - i * 0.082)
        B(u, 1.429, -0.345, 0.137, 2.635, 0.033, i % 2 ? mint : 0x8cb7af, i % 2 ? 0.832 : -0.832)
      }
      k.obstacle(s * 3.346, -0.345, 1.054, 0.119, 0, 2.811)
      t.solid(x, -2.069, 1.269, 2.19, 0.44, steel)
      B(x, 0.561, -2.069, 1.304, 0.201, 2.197, white)
      B(x, 0.692, -1.664, 1.314, 0.082, 1.364, mint)
      B(x, 0.743, -2.768, 0.834, 0.159, 0.434, white)
      for (const j of sides) {
        B(x + j * 0.623, 0.887, -2.061, 0.042, 0.042, 1.847, steel)
        for (let i = -2; i <= 2; i++) B(x + j * 0.623, 0.727, -2.061 + i * 0.439, 0.023, 0.32, 0.023, steel)
      }
      C(x + s * 0.833, 1.023, -2.675, 0.022, 0.023, 2.045, steel, 10)
      B(x + s * 0.833, 2.049, -2.675, 0.462, 0.028, 0.028, steel)
      B(x + s * 0.703, 1.88, -2.675, 0.155, 0.312, 0.083, 0xc0e1de)
      B(x + s * 0.703, 1.88, -2.632, 0.105, 0.117, 0.01, jade)
      k.obstacle(x + s * 0.833, -2.675, 0.225, 0.242, 0, 2.052)
    }
  }
}

function hotel(k, side, m, t) {
  const { box: B, cylinder: C } = k
  if (side < 0) {
    t.panel('海际酒店', 'OCEAN VIEW HOTEL', 'sea', 0, 0.212, 2.498, 3.96, 1.484)
    t.panel('东海日出', 'MORNING LIGHT', 'sea', -1, 0.861, 2.19, 2.984, 1.535)
    // Concierge with fluted walnut face and a polished brass desk bell.
    t.solid(0, -2.878, 4.732, 0.864, 0.981, walnut)
    B(0, 1.023, -2.878, 4.848, 0.097, 0.937, white)
    B(0, 0.924, -2.429, 4.711, 0.074, 0.087, brass)
    for (let i = -23; i <= 23; i++) B(i * 0.098, 0.468, -2.439, 0.06, 0.807, 0.059, oak)
    for (const s of sides) {
      t.display(s * 1.179, -2.873, 1.074, -1)
      t.chair(s * 1.179, -3.911, -1, walnut)
      pendant(k, m, s * 1.377, -2.878, 2.566, brass)
      t.plant(s * 3.263, -3.799, 0, 1.26)
    }
    for (const [y, upper, lower, h, tone] of [
      [1.095, 0.152, 0.17, 0.044, ink],
      [1.142, 0.112, 0.139, 0.062, brass],
      [1.195, 0.057, 0.115, 0.059, brass],
      [1.245, 0.021, 0.021, 0.047, ink],
      [1.273, 0.049, 0.049, 0.018, brass],
    ])
      C(0.33, y, -2.54, upper, lower, h, tone, 28)
    t.lounge(-2.211, -0.484, 1, 2.44)
    t.lounge(-2.211, 2.108, -1, 2.44)
    C(-2.211, 0.43, 0.812, 0.633, 0.651, 0.078, walnut, 28)
    C(-2.211, 0.207, 0.812, 0.131, 0.287, 0.411, brass, 20)
    k.obstacle(-2.211, 0.812, 1.189, 1.189, 0, 0.468)
    t.notebook(-2.304, 0.812, 0.476, true)
    // Brass luggage trolley with hanging handles.
    B(2.276, 0.185, 1.531, 1.613, 0.115, 0.808, red)
    for (const s of sides) {
      C(2.276 + s * 0.705, 0.929, 1.531, 0.031, 0.031, 1.484, brass, 12)
      for (const j of sides) C(2.276 + s * 0.664, 0.069, 1.531 + j * 0.322, 0.072, 0.072, 0.138, ink, 12)
      B(2.276 + s * 0.299, 0.618, 1.532, 0.491, 0.753, 0.361, s === 1 ? blue : walnut)
      B(2.276 + s * 0.299, 1.048, 1.532, 0.219, 0.083, 0.055, ink)
    }
    B(2.276, 1.67, 1.531, 1.474, 0.069, 0.069, brass)
    k.obstacle(2.276, 1.531, 1.613, 0.808, 0, 1.699)
  } else {
    // A sleeping area, writing nook and screened vanity by the door.
    t.panel('海上明月', 'EVENING ON THE EAST CHINA SEA', 'sea', 0, -0.53, 2.473, 3.813, 1.21)
    for (const s of sides) {
      const x = -0.374 + s * 1.498
      t.solid(x, -2.855, 1.999, 2.329, 0.423, walnut)
      B(x, 0.532, -2.855, 2.028, 0.249, 2.332, white)
      B(x, 0.674, -2.675, 2.046, 0.066, 1.907, 0xebe6d8)
      B(x, 0.729, -2.191, 2.049, 0.046, 0.571, jade)
      B(x, 0.849, -4.034, 2.411, 1.453, 0.113, oak)
      for (const j of sides) B(x + 0.408 * j, 0.778, -3.574, 0.743, 0.171, 0.451, white)
      pendant(k, m, x + s * 1.106, -3.589, 1.738, walnut, 0.175)
    }
    t.cabinet(-0.374, -3.64, 0.892, 0.584, walnut, 1)
    t.desk(-2.539, 0.681, 2.205, 0.773)
    t.chair(-2.539, 1.488, 1)
    t.notebook(-2.732, 0.692, 0.76, true)
    t.cabinet(-2.649, 4.267, 2.174, 2.461, walnut, 3)
    screen(k, m, 2.638, 0.449, 2.55, 0, 2.512, walnut, true)
    screen(k, m, 1.384, 1.293, 1.606, PI / 2, 2.512, walnut, true)
    at(k, side, 3.386, 2.302, -PI / 2).cabinet(0, 0, 2.927, 0.787, oak, 5)
    C(3.385, 0.857, 2.307, 0.276, 0.19, 0.142, white, 20)
    C(3.603, 0.949, 2.307, 0.025, 0.025, 0.311, steel, 12)
    B(3.51, 1.099, 2.307, 0.187, 0.031, 0.032, steel)
    B(3.843, 1.809, 2.307, 0.076, 1.167, 1.739, brass)
    B(3.797, 1.809, 2.307, 0.024, 1.083, 1.643, 0xb9ced4)
  }
}

function museum(k, side, m, t) {
  const { box: B, cylinder: C } = k
  if (side < 0) {
    furnish(k, 'history', side)
    t.cabinet(0, -4.386, 4.206, 0.926, walnut, 7)
    for (let j = -2; j <= 2; j++) t.notebook(j * 0.757, -4.386, 0.926, true)
    for (const s of sides) {
      screen(k, m, s * 2.413, -0.207, 2.477, s * 0.214, 2.766, walnut)
      for (const z of [-1.967, 1.561]) pendant(k, m, s * 2.254, z, 2.754, brass, 0.21)
    }
    return
  }
  t.panel('海洋学科展厅', 'ZHEJIANG UNIVERSITY   /   MARINE SCIENCE', 'archive', 0, 0, 2.411, 4.635, 1.493)
  for (const s of sides) {
    t.panel(s < 0 ? '逐浪东海' : '深海探测', 'MARINE EXPEDITIONS', 'sea', s, -0.142, 2.222, 3.118, 1.527)
    const x = s * 2.697
    at(k, side, x, 0.106, (-s * PI) / 2).cabinet(0, 0, 4.953, 0.889, walnut, 7)
    for (let j = -2; j <= 2; j++) {
      const z = j * 0.921
      C(x, 1.193, z, 0.19, 0.21, 0.607, steel, 14)
      C(x, 1.526, z, 0.224, 0.224, 0.059, brass, 14)
      for (let i = 0; i < 4; i++)
        C(
          x,
          0.998 + i * 0.133,
          z,
          0.205,
          0.204,
          0.096,
          [0xa97b50, 0xe2c179, 0x695549, 0x93755a][(i + j + 2) % 4],
          14,
        )
    }
    pendant(k, m, x, 0.116, 2.662, ink)
  }
  t.solid(0, -3.02, 3.474, 1.456, 0.716, walnut)
  B(0, 0.754, -3.02, 3.519, 0.084, 1.492, brass)
  B(0, 0.803, -3.02, 3.458, 0.024, 1.431, 0x224e67)
  // Tapered research vessel on its cradle with a glazed wheelhouse,
  // stern sampling gantry, deck winch, radome and railings.
  for (let j = 0; j < 26; j++) {
    const x = -1.4 + j * 0.112
    const w = 0.694 * Math.min(1, 0.22 + j * 0.121, 0.63 + (25 - j) * 0.155)
    B(x, 0.972, -3.02, 0.111, 0.304, w, red)
    B(x, 1.123, -3.02, 0.111, 0.184, w + 0.035, blue)
    B(x, 1.237, -3.02, 0.112, 0.044, w + 0.061, white)
    if (j % 2 === 0) for (const s of sides) C(x, 1.307, -3.02 + (s * w) / 2, 0.009, 0.009, 0.095, steel, 6)
  }
  B(-0.438, 1.372, -3.02, 0.851, 0.226, 0.568, white)
  B(-0.55, 1.554, -3.02, 0.606, 0.142, 0.61, navy)
  B(-0.552, 1.638, -3.02, 0.691, 0.041, 0.627, white)
  for (let j = -2; j <= 2; j++) B(-0.55 + j * 0.116, 1.555, -3.02, 0.012, 0.143, 0.62, white)
  C(-0.555, 1.84, -3.02, 0.014, 0.019, 0.389, steel, 12)
  B(-0.555, 1.977, -3.02, 0.371, 0.024, 0.021, steel)
  C(-0.345, 1.713, -3.02, 0.058, 0.069, 0.117, white, 14)
  for (const s of sides) {
    B(0.995, 1.455, -3.02 + s * 0.224, 0.061, 0.394, 0.061, brass)
    B(0.144, 1.35, -3.02 + s * 0.346, 1.655, 0.022, 0.019, steel)
  }
  B(0.995, 1.66, -3.02, 0.064, 0.062, 0.523, brass)
  C(0.493, 1.369, -3.02, 0.147, 0.147, 0.219, steel, 16)
  k.obstacle(0, -3.02, 3.474, 1.456, 0, 1.999)
  for (const s of sides) pendant(k, m, s * 0.962, -3.02, 2.817, brass)
}

function studio(k, side, m) {
  furnish(k, 'student', side)
  const B = k.box
  if (side < 0) {
    // Overhead stage truss, pleated wings, acoustic baffles and speakers.
    for (const s of sides) {
      B(0, 3.029 + s * 0.119, -2.034, 7.442, 0.071, 0.104, ink)
      for (let i = 0; i < 12; i++) {
        const u = s * (3.839 - i * 0.051)
        B(u, 1.643, -4.499, 0.113, 3.237, 0.065, i % 2 ? 0x783432 : 0x913e43, i % 2 ? 0.951 : -0.951)
      }
      B(s * 3.404, 2.531, -1.878, 0.414, 0.765, 0.469, ink)
      for (let j = 0; j < 8; j++) B(s * 3.404, 2.303 + j * 0.059, -1.637, 0.352, 0.031, 0.035, steel)
    }
    for (let i = -5; i <= 5; i++) {
      B(i * 0.64, 3.029, -2.034, 0.036, 0.244, 0.12, steel)
      if (i % 2 === 0) pendant(k, m, i * 0.64, -2.035, 2.787, ink, 0.154)
    }
  } else {
    for (const s of sides) {
      screen(k, m, s * 2.616, 3.367, 2.432, 0, 2.089, oak)
      for (let i = -2; i <= 2; i++)
        B(
          s * 2.616 + i * 0.433,
          1.337 + i * 0.066,
          3.439,
          0.347,
          0.497,
          0.027,
          [red, ash, mint, blue, white][i + 2],
          0.04 * i,
        )
      pendant(k, m, s * 2.073, 0.807, 2.478, jade)
    }
  }
}

function labZone(k, kind, side, m) {
  const B = k.box
  const color = {
    engineering: blue,
    science: jade,
    robot: 0xc28335,
    harbor: 0x347480,
    workshop: 0x985832,
    fluid: 0x235970,
  }[kind]
  // Service spines follow the instrument axis. The work area and the
  // observation / control side have distinct finishes and clearances.
  const onLeft = kind === 'workshop' || (side > 0 && ['engineering', 'science', 'fluid'].includes(kind))
  const x = onLeft ? -2.134 : 2.134
  const cross = kind === 'harbor' && side < 0
  const rails = kind === 'science' && side < 0 ? [-2.16, 2.16] : [x]
  for (const u of rails) {
    for (const s of sides) {
      const v = cross ? -3.154 + s * 0.529 : -0.038
      const a = cross ? 0 : u + s * 0.545
      B(a, 3.129, v, cross ? 6.911 : 0.096, 0.089, cross ? 0.096 : 8.274, color)
      for (let j = -2; j <= 2; j++) {
        B(cross ? 1.594 * j : a, 3.421, cross ? v : 1.861 * j, 0.035, 0.561, 0.043, steel)
        B(
          cross ? 1.594 * j : a,
          3.061,
          cross ? v : 1.861 * j,
          cross ? 0.934 : 0.084,
          0.044,
          cross ? 0.084 : 0.934,
          m.lit ?? white,
        )
      }
    }
    for (let j = -5; j <= 5; j++)
      B(
        cross ? 0.635 * j : u,
        3.102,
        cross ? -3.154 : j * 0.731,
        cross ? 0.037 : 1.19,
        0.049,
        cross ? 1.13 : 0.037,
        steel,
      )
  }
  if (kind === 'engineering' && side > 0) {
    screen(k, m, 2.309, -0.244, 2.746, 0, 2.406, blue, true)
    plaque(k, 2.309, 2.159, -0.154, 1.713, 0.423, '控制区', 'CONTROL', blue)
  } else if (kind === 'robot' || (kind === 'engineering' && side < 0)) {
    // Screens separate the console from the wet lab. Leave the lens,
    // forward camera and main walk-up clear.
    screen(k, m, -2.42, -0.406, 2.629, 0, 1.924, color, true)
    plaque(k, -2.42, 1.702, -0.306, 1.826, 0.364, '数据采集区', 'DATA LOGGING', blue)
  } else if (kind === 'workshop') {
    screen(k, m, 2.181, -0.612, 2.738, 0, 2.237, color, true)
    plaque(k, 2.181, 2.011, -0.498, 1.955, 0.386, '仪器操作间', 'INSTRUMENTS', color)
  } else if (kind === 'fluid') {
    screen(k, m, side < 0 ? -2.068 : 2.132, -0.645, 2.79, 0, 1.974, color, true)
  } else if (kind === 'science' && side < 0) {
    for (const s of sides) screen(k, m, 2.119 * s, 0.803, 2.429, 0, 1.459, color, true)
  }
}
