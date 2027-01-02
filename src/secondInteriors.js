import * as T from 'three'
import { PI, local } from './kit.js'

const grey = 0x456170, steel = 0xafbdbe, paper = 0xefece0, ink = 0x202f37,
  teak = 0xa3754d, ash = 0xcea775, sea = 0x165961, blue = 0x39729a, gold = 0xe4b05c
const lit = new T.MeshBasicMaterial({ color: 0xfff3cd })
const windowPane = new T.MeshPhongMaterial({ color: 0xb5e5eb, opacity: .24, transparent: true, depthWrite: false })

export function plaque(k, x, y, z, w, h, line, sub = '', a = 0, bg = '#11515a') {
  k.poster(x, y, z, w, h, a, (g, W, H) => {
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#ecbd74'
    g.fillRect(W * .025, H * .12, W * .012, H * .76)
    const print = (size, dy, text) => {
      g.font = '600 ' + size * H + 'px "Microsoft YaHei", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(text, W * .52, dy * H, W * .886)
    }
    g.fillStyle = '#fffbed'
    print(sub ? .395 : .55, sub ? .336 : .51, line)
    if (sub) {
      g.fillStyle = '#a9e1d4'
      print(.22, .762, sub)
    }
  })
}

function wall(k, x, z, w, d, h = 4, material = paper) {
  k.box(x, h / 2, z, w, h, d, material)
  k.box(x, .084, z, w + .034, .168, d + .034, grey)
  k.obstacle(x, z, w, d, 0, h)
}

function envelope(k, name, line) {
  k.box(0, -.05, -9, 19.6, .1, 17, 0xd2cdc1)
  k.box(0, 4.09, -9, 19.6, .18, 17, paper)
  for (const s of [-1, 1]) {
    wall(k, 9.72 * s, -9, .16, 17)
    wall(k, 0, -9 + s * 8.42, 19.6, .16)
    for (let i = 0; i < 18; i++)
      k.box(s * (.56 + i * .519), .002, -9, .007, .003, 16.77, 0xb2aca1)
    for (let j = 0; j < 6; j++) {
      const z = -2.35 - 2.61 * j
      k.box(s * 4.73, 3.919, z, 9.48, .118, .138, grey)
      k.box(s * 4.73, 3.839, z, 8.86, .05, .103, lit)
      k.box(s * 9.606, 2.2, z, .062, 2.533, 2.232, teak)
      k.box(s * 9.563, 2.2, z, .027, 2.391, 2.104, 0xa0c5cc)
      for (let i = 0; i < 12; i++)
        k.box(s * 9.498, 1.2 + i * .188, z, .119, .071, 2.139, steel)
    }
  }
  for (let z = -1; z > -17.5; z -= 1.19)
    k.box(0, .002, z, 19.377, .003, .008, 0xb2aca1)
  plaque(k, 0, 2.35, -17.317, 3.91, 1.04, name, line)
  // Backlit relief chart above the bench opposite the entrance. Individual
  // contours share one canvas and are not geometry in the render loop.
  k.box(0,2.164,-.719,9.87,2.225,.112,teak)
  k.poster(0,2.164,-.781,9.772,2.117,PI,(g,w,h)=>{
    const gradient=g.createLinearGradient(0,0,w,h)
    gradient.addColorStop(0,'#0c394d')
    gradient.addColorStop(1,'#287c80')
    g.fillStyle=gradient
    g.fillRect(0,0,w,h)
    g.lineWidth=1.3
    for(let j=0;j<6;j++)for(let i=0;i<13;i++){
      g.beginPath()
      g.strokeStyle='rgba(165,236,225,'+(.64-.035*i)+')'
      const r=7+i*3.65
      for(let a=0;a<6.37;a+=.092) {
        const radius=r*(1+.126*Math.cos(3*a+j)+.081*Math.sin(5*a-j))
        g.lineTo(w*(.47+.113*j)+radius*Math.cos(a)*1.34,h*(.51+.225*Math.cos(1.96*j))+radius*Math.sin(a))
      }
      g.closePath()
      g.stroke()
    }
    g.fillStyle='#fff8de'
    g.font='600 '+h*.204+'px "Microsoft YaHei",sans-serif'
    g.fillText(name,39,h*.486,w*.366)
    g.fillStyle='#e5c085'
    g.font='600 '+h*.095+'px sans-serif'
    g.fillText(line,41,h*.717,w*.36)
  })
  for (const s of [-1,1]){
    const x=s*2.091
    k.box(x,.447,-1.087,3.387,.133,.644,teak)
    k.box(x,.803,-.85,3.387,.559,.134,ash)
    for(const n of [-1,1]) k.box(x+n*1.36,.197,-1.094,.175,.406,.592,grey)
    k.obstacle(x,-1.087,3.387,.644,0,1.08)
  }
}

export function table(k, x, z, w, chairs, display = false) {
  k.box(x, .754, z, w, .082, .825, ash)
  k.box(x, .677, z, w - .072, .112, .752, teak)
  for (const s of [-1, 1]) for (const t of [-1, 1])
    k.box(x + s * (w / 2 - .097), .336, z + t * .311, .067, .679, .061, grey)
  k.obstacle(x, z, w, .835, 0, .792)
  for (let i = 0; i < chairs; i++) {
    const u = x + w * ((i + .5) / chairs - .5)
    k.box(u, .445, z + .69, .482, .08, .475, sea)
    k.box(u, .744, z + .909, .488, .511, .061, sea)
    for (const s of [-1, 1]) for (const t of [-1, 1])
      k.box(u + s * .198, .214, z + .69 + t * .19, .033, .425, .035, grey)
    k.obstacle(u, z + .69, .48, .478, 0, 1)
    if (display) {
      k.box(u, .889, z - .232, .067, .32, .071, steel)
      k.box(u, 1.176, z - .232, .767, .466, .057, ink)
      k.box(u, 1.18, z - .2, .711, .405, .017, sea)
      for (let j = 0; j < 16; j++) {
        const h = .028 + .191 * Math.abs(Math.sin(j * .407+u*.22+z*.58))
        k.box(u - .32 + .042 * j, 1.016 + h * .5, z - .19, .024, h, .012, 0x8adec6)
      }
      k.box(u, .814, z + .17, .558, .03, .173, grey)
    } else {
      k.box(u, .812, z + .044, .339, .034, .235, paper, .117)
      k.box(u + .19, .829, z + .047, .016, .019, .158, blue, -.329)
    }
  }
}

export function libraryGallery(k, put) {
  envelope(k, '岛屿与海洋  ·  专题文献', 'ISLANDS   /   OCEANOGRAPHY')
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const z = -6.08 - 3.37 * j
      for (const x of [4.014, 6.632]) {
        put('Stacks', s * x, 0, z)
        k.obstacle(s * x, z, 2.58, .53, 0, 2.39)
      }
      plaque(k, s * 5.322, 2.674, z, 2.28, .399, (s < 0 ? 'P7  海洋科学' : 'U6  水路运输') + '  /  0' + (j + 1))
    }
    table(k, s * 5.08, -15.816, 4.162, 3)
    for (const x of [1.187, 1.301]) k.box(s * x, .007, -9.042, .046, .008, 16.611, gold)
  }
  table(k, 5.724, -2.884, 4.84, 3, true)
  liftFront(k, 3)
}

export function liftFront(k, n) {
  k.box(-9.243, 1.679, -3.45, .21, 3.358, 2.935, grey)
  for (const s of [-1, 1]) {
    k.box(-9.117, 1.347, -3.45 + s * .532, .09, 2.656, 1.024, steel)
    k.box(-9.08, 1.347, -3.45 + s * 1.172, .117, 2.722, .071, gold)
  }
  plaque(k, -9.097, 3.021, -3.45, 2.839, .572, n + 'F  /  电梯 · 楼梯', 'LIFT     +     STAIRS', PI / 2)
  k.obstacle(-9.224, -3.45, .437, 3, 0, 3.36)
}

function opticsBench(k, put, x, z) {
  table(k, x, z, 2.741, 0)
  put('Optics', x, .796, z)
  for (let i=0;i<3;i++) {
    k.cylinder(x+1.136,.944,z-.258+i*.215,.072,.075,.296,[0x79543c,0x4b9590,0x8e6934][i],12)
    k.cylinder(x+1.136,1.117,z-.258+i*.215,.058,.058,.071,paper,12)
  }
}

export function scienceFloor(k, put, n, optical) {
  const names = optical ? ['海洋光学平台', '光谱分析室', '反演工作站']
    : n === 2 ? ['智海楼  /  教学区', '201  数字教室', '202  教师办公室']
      : ['智海楼  /  科研区', '301  光电实验室', '302  仿真机房']
  envelope(k, names[0], n === 2 && !optical ? 'TEACHING    /    02' : 'RESEARCH   /   OPTICS')
  liftFront(k, n)
  for (const s of [-1, 1]) {
    wall(k, s * 5.94, -5.429, 7.482, .164)
    wall(k, s * 2.27, -12.68, .155, 9.36)
    k.box(s * 2.27, 3.358, -6.694, .163, 1.28, 2.584, paper)
    k.box(s * 2.27, 2.724, -6.694, .216, .095, 2.593, teak)
    plaque(k, s * 2.161, 3.223, -6.694, 2.369, .561, names[s < 0 ? 1 : 2], '', -s * PI / 2)
    for (let j = 0; j < 4; j++) {
      const z = -9.815 - 2.067 * j
      k.box(s * 2.27, 1.914, z, .227, 1.552, 1.82, teak)
      k.box(s * 2.27, 1.938, z, .236, 1.426, 1.67, 0x84a6b3)
    }
    for (const x of [1.69, 1.85]) k.box(s * x, .008, -10, .047, .007, 14.661, blue)
    if (s < 0 && n === 2 && !optical) {
      put('Lectern', -4.46, 0, -15.651, PI)
      k.obstacle(-4.46, -15.651, 1.46, .81, 0, 1.48)
      for (const x of [-7.71, -4.211])
        for (let j = 0; j < 3; j++) table(k, x, -8.011 - 2.327 * j, 2.192, 2)
      plaque(k, -6.035, 2.31, -17.313, 5.884, 2.397, '潮汐  /  周期与相位', 'T I D E S      ·      M₂   12.42 h')
    } else if (s < 0) {
      for (const x of [-7.78, -4.16]) {
        opticsBench(k, put, x, -9.146)
        opticsBench(k, put, x, -13.839)
        put('Stacks', x, 0, -16.991)
        k.obstacle(x, -16.991, 2.58, .535, 0, 2.39)
      }
    } else if (n === 2 && !optical) {
      for (const x of [4.18, 7.68]) {
        table(k, x, -10.376, 2.437, 1, true)
        put('Stacks', x, 0, -16.991)
        k.obstacle(x, -16.991, 2.58, .535, 0, 2.39)
      }
      table(k, 5.947, -13.806, 4.873, 3)
    } else {
      for (const x of [4.163, 7.672]) for (let j = 0; j < 3; j++)
        table(k, x, -8.571 - j * 3.161, 2.723, 2, true)
    }
  }
  plaque(k, 5.349, 2.106, -5.341, 4.832, 1.064, names[1] + '   /   ' + names[2], '前行后由中廊进入')
}

// A flight spans 14 treads. Floor plates and half-landings lie outside the
// change in elevation, so walking across the landing cannot skip a storey.
export const rise = 4.85
const run = 5.04
export function stairHeight(x, z, y, levels) {
  const t = T.MathUtils.clamp((-z - 2.5) / run, 0, 1)
  const offset = (x < 0 ? t : 2 - t) / 2
  const next = Math.round(y / rise - offset)
  return rise * T.MathUtils.clamp(next + offset, 0, levels - 1)
}

export function staircase(k, count) {
  const h = rise * (count - 1) + 4
  wall(k, 0, 0, 5, .138, h)
  wall(k, 0, -10, 5, .138, h)
  for (const s of [-1, 1]) wall(k, s * 2.442, -5, .15, 10.11, h)
  k.box(0, h, -5, 5, .184, 10, paper)
  k.box(0, -.112, -5, 5, .221, 10, 0xaebcc2)
  k.obstacle(0, -5.02, .148, run, 0, h)
  for(const x of [-1.189,1.189]){
    const y=x<0?(count-1)*rise:0
    k.box(x,y+.918,-2.555,2.231,.129,.132,teak)
    for(let j=-4;j<=4;j++)k.box(x+j*.246,y+.466,-2.555,.028,.938,.032,grey)
  }
  for (let i = 0; i < count; i++) {
    const y = i * rise
    k.box(0, y - .11, -1.25, 5, .221, 2.5, 0xada79b)
    k.box(0, y + 3.96, -1.25, 2.488, .091, .131, lit)
    k.box(0, y + 1.36, -.11, 1.991, 2.737, .093, sea)
    plaque(k, 0, y + 1.899, -.166, 1.808, .736, i+1 + 'F   进入楼层', 'FLOOR  /  ' + (i+1), PI)
    for (const s of [-1, 1]) {
      k.box(s * .046, y + 1.063, -.193, .035, .35, .058, gold)
      plaque(k, s * 2.357, y + 1.8, -1.481, 1.571, .828,
        i+1 + 'F', s < 0 ? (i+1 === count ? '顶层' : '上楼 ↑') : (i === 0 ? '底层' : '下楼 ↓'), -s * PI / 2)
    }
    if (i === count - 1) {
      k.box(-1.204, y - .11, -5.087, 2.394, .22, 5.18, steel)
      k.box(0, y - .11, -8.77, 5, .22, 2.46, steel)
      continue
    }
    k.box(0, y + rise/2 - .11, -8.77, 5, .22, 2.46, 0xada79b)
    k.box(0, y + rise/2 + 3.936, -8.77, 2.44, .095, .127, lit)
    plaque(k, 0, y + rise / 2 + 1.816, -9.918, 3.191, .852, '↓  ' + (i + 1) + 'F        /        ' + (i + 2) + 'F  ↑', '半层平台  ·  请沿扶手折返')
    for (const s of [-1, 1]) {
      const base = y + (s < 0 ? 0 : rise/2)
      for (let j = 0; j < 14; j++) {
        const v = (j + .5) * run / 14
        const z = s < 0 ? -2.5-v : -2.5-run+v
        const top = base + (j+1) * rise / 28
        k.box(s*1.22, top-.128, z, 2.288, .256, run / 14 + .008, 0xb8b4a8)
        k.box(s*1.22, top+.005, z-s*.135, 2.282, .008, .049, grey)
        k.box(s*.126, top+.484, z, .038, .968, .038, grey)
      }
      for (const d of [.125, 2.255]) {
        const rail = new T.BoxGeometry(.071, .085, Math.hypot(run, rise / 2))
        rail.rotateX(-s * Math.atan2(rise / 2, run)).translate(s*d, base + rise / 4 + 1.037, -5.02)
        k.grouped(rail, brassRail)
      }
    }
  }
}
const brassRail = new T.MeshLambertMaterial({color: teak})


export function ensuite(k, put, bedroom) {
  // Shower on the left of the foyer. A separate glazed door leads onto an
  // open balcony, with a continuous physical guard along its outer edge.
  k.box(0, -.071, -3.104, 8.02, .142, 6.324, 0xa2acaa)
  for (const s of [-1,1]) {
    wall(k, s*3.935, -3.128, .132, 6.314, 3.39)
    wall(k, s*2.527, -1.915, 2.806, .155, 3.39)
    k.box(s * 1.064, 1.691, -1.915, .092, 3.412, .18, teak)
  }
  k.box(0, 3.412, -3.103, 8.027, .112, 6.321, paper)
  k.box(0, 3.322, -4.213, 4.692, .061, .271, lit)
  wall(k, 0, -6.183, 8, .136, 3.39)
  for (let i = 0; i < 13; i++) k.box(i*.609-3.647,.004,-4.03,.009,.006,4.125,paper)
  for (let i = 0; i < 7; i++) k.box(0,.004,-2.156-i*.61,7.728,.006,.009,paper)
  k.box(0, 1.3, -6.076, 1.176, 2.601, .082, teak)
  k.box(-.433, 1.071, -5.99, .117, .033, .119, gold)
  plaque(k, 0, 1.879, -6.027, 1.029, .513, bedroom.name, '返回寝室')
  put('Vanity', -1.422, .008, -5.791)
  k.obstacle(-1.422, -5.791, 1.164, .611, 0, 2.3)
  // Rim, bowl, tank and flush button.
  k.box(-3.021, .566, -5.945, .617, 1.117, .273, paper)
  k.cylinder(-3.021, 1.134, -5.945, .044, .044, .027, steel, 16)
  k.cylinder(-3.021, .227, -5.466, .316, .206, .436, paper, 28)
  k.cylinder(-3.021, .468, -5.466, .318, .318, .055, steel, 28)
  k.cylinder(-3.021, .504, -5.466, .329, .329, .037, paper, 28)
  k.obstacle(-3.021, -5.698, .662, .981, 0, 1.13)
  k.box(-2.123, 1.231, -2.613, .064, 2.454, 1.233, windowPane)
  k.box(-2.123, 1.231, -3.234, .044, 2.454, .055, grey)
  k.obstacle(-2.123, -2.613, .064, 1.233, 0, 2.45)
  k.cylinder(-3.701, 1.318, -2.791, .023, .023, 1.835, steel)
  k.box(-3.384, 2.242, -2.791, .674, .043, .044, steel)
  k.cylinder(-3.09, 2.179, -2.791, .061,.188,.117, steel, 24)
  k.box(-3.722, 1.091, -2.791,.131,.147,.365, steel)
  for (const n of [-1,1]) k.box(-3.65, 1.091, -2.791+n*.111,.119,.079,.076,n<0?blue:0xb74539)
  for (let i=0;i<bedroom.capacity;i++) {
    const x=1.278+i*.843
    k.box(x,1.13,-5.792,.818,2.244,.591,teak)
    k.box(x,1.129,-5.477,.78,2.171,.042,ash)
    k.box(x-.287,1.142,-5.428,.036,.419,.066,grey)
    for(let j=0;j<4;j++)k.box(x,1.944-j*.053,-5.452,.413,.019,.015,teak)
    k.obstacle(x,-5.792,.835,.638,0,2.24)
  }
  k.box(2.601, 2.737, -2.147, 1.396, .475, .317, paper)
  k.box(2.601, 2.622, -2.315, 1.222, .096, .039, grey)
  k.box(3.117, 2.821, -2.308, .081, .043, .029, sea)
  k.box(0, 1.129, -.059, 7.921, .086, .13, grey)
  k.obstacle(0, -.059, 7.94,.126,0,1.16)
  for(let i=-19; i<=19; i++) k.box(i*.201,.561,-.059,.024,1.124,.024,steel)
  k.box(2.019, 2.642,-.864,3.384,.034,.036,steel)
  for(let j=0;j<4;j++) {
    const x=1.176+j*.656, c=[blue,sea,paper,0xa74934][j]
    k.box(x,2.516,-.864,.019,.254,.021,grey)
    k.box(x,2.053,-.864,.452,.761,.089,c)
    k.box(x,2.297,-.864,.63,.283,.079,c)
  }
}
