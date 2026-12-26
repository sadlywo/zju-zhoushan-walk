import * as T from 'three'
import { local, PI, random } from './kit.js'

export function architecture(kit, data, ground) {
  const { box, obstacle, sign, cylinder, roof, brick, stone, glass } = kit
  const rand = random(102)
  const white = 0xe2ded4,
    trim = 0xc2bdb5,
    frame = 0x393433,
    shadow = 0x493c38
  function block(x, z, w, d, floors = 4, rot = 0, hip = true, name = '', mode = 'academic') {
    const dorm = mode === 'dorm',
      lib = mode === 'library',
      floor = lib ? 4.85 : dorm ? 3.34 : 4.05
    const h = floors * floor + 0.48
    function part(u, y, v, W, H, D, m, tint) {
      const [X, Z] = local(x, z, rot, u, v)
      box(X, y, Z, W, H, D, m, rot, tint)
    }
    const passage = (lib && w > 50) || ['海工楼', '港工楼', '教学楼', '海科楼'].includes(name)
    const color = lib ? 0xe9b0a6 : 0xfff7f2
    if (passage) {
      const gap = lib ? 7.8 : 6.8
      for (const s of [-1, 1]) {
        const u = ((w + gap) * s) / 4,
          span = (w - gap) / 2
        const [cx, cz] = local(x, z, rot, u, 0)
        obstacle(cx, cz, span + 0.4, d + 0.4, rot, h + 4)
        part(u, 2, 0, span, 4, d, brick, color)
        if (!lib) {
          part(u, 2, 0, span + 0.22, 4, d + 0.22, stone)
          part(u, 0.28, 0, span + 0.54, 0.56, d + 0.54, 0x968e81)
        }
        part((s * gap) / 2, 1.96, 0, 0.17, 3.91, d + 0.22, stone)
      }
      part(0, 2 + h / 2, 0, w, h - 4, d, brick, color)
      part(0, 0.022, 0, gap, 0.046, d + 8, 0xa9a599)
      part(0, 3.94, 0, gap, 0.12, d, white)
      for (let j = -1; j <= 1; j++) part(0, 3.85, j * d * 0.33, 0.76, 0.07, 0.56, 0xfff7d5)
    } else {
      obstacle(x, z, w + 0.4, d + 0.4, rot, h + 4)
      part(0, h / 2, 0, w, h, d, brick, color)
      if (!lib) {
        part(0, 2, 0, w + 0.22, 4, d + 0.22, stone)
        part(0, 0.28, 0, w + 0.54, 0.56, d + 0.54, 0x968e81)
      }
    }
    if (!lib) {
      part(0, 4.12, 0, w + 0.72, 0.33, d + 0.72, white)
      part(0, 4.42, 0, w + 0.45, 0.18, d + 0.45, trim)
      part(0, h - 0.28, 0, w + 0.65, 0.28, d + 0.65, trim)
    }
    for (let side = 0; side < 4; side++) {
      const a = rot + (PI * side) / 2,
        width = side % 2 ? d : w,
        depth = side % 2 ? w : d
      const [x0, z0] = local(x, z, a, 0, depth / 2)
      function front(u, y, v, W, H, D, m, tint, cast = true) {
        const [xx, zz] = local(x0, z0, a, u, v)
        box(xx, y, zz, W, H, D, m, a, tint, cast)
      }
      const n = lib
        ? Math.max(2, Math.round((width - 9) / 4.67))
        : Math.max(2, Math.round((width - 3) / (dorm ? 3.45 : 4.45)))
      const bay = (width - (lib ? 9 : 3)) / n
      for (let i = 0; i < n; i++) {
        const u = bay * (i - (n - 1) / 2),
          ww = bay * (lib ? 0.62 : dorm ? 0.71 : 0.68)
        if (!lib && !dorm) {
          front(u, (h + 3.3) / 2, 0.064, ww + 0.38, h - 5.4, 0.16, 0xc9beb3)
          front(u - ww / 2 - 0.31, (h + 3.4) / 2, 0.19, 0.38, h - 5.2, 0.4, brick)
        }
        for (let j = 0; j < floors; j++) {
          if (passage && side % 2 === 0 && j === 0 && Math.abs(u) < 5) continue
          const lobby = j === 0,
            hh = lib ? (lobby ? 4.75 : 2.99) : lobby ? 2.62 : dorm ? 2.05 : 2.55
          const y = lobby ? (lib ? 2.42 : 2.13) : j * floor + floor * 0.5 + 0.22
          const v = lobby ? 0.16 : lib ? 0.032 : 0.176
          front(u, y, v, ww + 0.24, hh + 0.24, 0.136, lib ? 0x5d3736 : frame)
          front(u, y, v + 0.084, ww, hh, 0.07, glass, rand() > 0.65 ? 0xb6bbc0 : 0xfefefe, false)
          front(u, y, v + 0.14, 0.075, hh, 0.07, frame, undefined, false)
          front(u, y + hh * 0.235, v + 0.14, ww, 0.065, 0.07, frame, undefined, false)
          if (!lib) front(u, y - hh / 2 - 0.13, v + 0.06, ww + 0.43, 0.145, 0.51, trim)
          if (dorm && j > 0 && side % 2 === 0) {
            front(u, y - hh / 2 - 0.33, 0.66, bay - 0.23, 0.18, 1.23, white)
            front(u, y - hh / 2 + 0.05, 1.24, bay - 0.23, 0.76, 0.09, 0x687477)
            front(u, y - hh / 2 + 0.46, 1.24, bay - 0.16, 0.06, 0.11, 0x323638)
          }
        }
      }
      if (lib) {
        for (let i = 0; i <= n; i++) {
          const lift = passage && side % 2 === 0 && i === n / 2 ? 4 : 0
          front(
            (i - n / 2) * bay,
            h / 2 - 0.29 + lift * 0.5,
            0.54,
            bay * 0.3,
            h - 0.6 - lift,
            1.15,
            brick,
            0xe1aaa6,
          )
        }
        for (let j = 1; j <= floors; j++)
          front(0, j * floor + 0.03, 0.58, width - 0.18, 1.3, 1.16, brick, 0xe3aaa2)
        for (const s of [-1, 1])
          front(s * (width / 2 - 1.54), h * 0.5, 0.58, 3.08, h + 0.3, 1.18, brick, 0xe1aaa6)
      }
      if (hip) {
        for (let i = 0; i <= n; i++) front((i - n / 2) * bay, h + 1.02, 0.42, 0.34, 2.02, 1.43, trim)
      }
      if (name && (side === 0 || side === 2) && width > 15) {
        const canopy = Math.min(width * 0.48, lib ? 19 : 13)
        if (!passage) front(0, 2.2, 0.46, canopy * 0.72, 4.38, 0.62, glass)
        if (!passage)
          for (let i = -2; i <= 2; i++) front(i * canopy * 0.175, 2.18, 0.82, 0.104, 4.3, 0.12, 0x372f2d)
        front(0, 4.6, 1.82, canopy, 1, 3.82, lib ? 0x734643 : shadow)
        front(0, 5.18, 1.82, canopy + 0.5, 0.2, 4.15, trim)
        for (const s of [-1, 1]) {
          front(s * (canopy / 2 - 0.48), 2.08, 3, 0.54, 4.16, 0.54, stone)
          const [cx, cz] = local(x0, z0, a, s * (canopy / 2 - 0.48), 3)
          obstacle(cx, cz, 0.54, 0.54, a, 4.2)
        }
        const [sx, sz] = local(x0, z0, a, 0, 3.745)
        sign(name, sx, 4.62, sz, Math.min(canopy - 0.4, name.length * 1.12), 0.92, a, 'white')
        front(0, 0.026, 2.3, canopy + 0.4, 0.052, 4.6, trim)
      }
    }
    if (hip) {
      part(0, h + 0.94, 0, w - 0.05, 1.93, d - 0.05, glass)
      part(0, h + 0.2, 0, w + 1.3, 0.22, d + 1.3, white)
      part(0, h + 1.8, 0, w + 2, 0.3, d + 2, 0x655e59)
      roof(x, h + 2.22, z, w + 4, d + 4, Math.min(6.1, Math.min(w, d) * 0.24), rot)
    } else {
      part(0, h + 0.12, 0, w + 0.43, 0.32, d + 0.43, lib ? 0x783e38 : 0x797575)
      part(0, h + 0.31, 0, w - 1.08, 0.16, d - 1.08, 0xaaa6a1)
      part(w * 0.24, h + 1.3, 0, 5, 2.45, 6, 0xb4aea3)
    }
  }
  for (const b of data.buildings) {
    const { x, z, w, d, name, angle: a } = b
    switch (b.id % 100000) {
      case 84013:
        // Four wings form the open central court of the library.
        block(0, 24, 65, 20, 7, 0, false, '图书馆', 'library')
        for (let s of [-1, 1]) block(s * 24, -1, 16, 29.9, 7, 0, false, '', 'library')
        block(0, -25, 65, 18, 7, 0, false, '学生活动中心', 'library')
        cylinder(4, 0.18, -5, 5.3, 5.45, 0.36, trim, 8)
        for (let i = 0; i < 8; i++)
          cylinder(
            4 + 3.6 * Math.sin((i * PI) / 4),
            2,
            -5 + 3.6 * Math.cos((i * PI) / 4),
            0.15,
            0.2,
            4,
            0x693d28,
          )
        cylinder(4, 5, -5, 0.05, 5.3, 2.6, 0x373b41, 8)
        break
      case 96215:
        block(51.4, 237.7, 21, 63, 4, 0, true, '行政楼')
        block(84.2, 258, 44.5, 22.6, 4, 0, true)
        break
      case 96216:
      case 98182:
      case 99774:
      case 96210: {
        const width = b.id % 100000 === 96210 ? 16 : 19
        block(x, z + d / 2 - width / 2, w, width, 4, 0, true, name)
        block(x, z - d / 2 + width / 2, w, width, 4, 0, true)
        for (let s of [-1, 1]) block(x + s * (w / 2 - width / 2), z, width, d - 2 * width - 0.1, 4, 0, true)
        if (b.id % 100000 === 96210) {
          box(x, 10.3, z + d / 2 + 1, 23, 9.2, 2.6, stone)
          for (let i = -2; i < 3; i++) box(x, 10 + i * 1.7, z + d / 2 + 2.36, 23, 0.052, 0.12, 0x999690)
          for (let i of [-1, 1]) box(x + 7 * i, 10, z + d / 2 + 2.45, 0.36, 10, 0.35, frame)
        }
        break
      }
      case 96212:
        block(x, z, w, d, 3, a, false, '体育馆')
        roof(x, 13.4, z, w + 1.6, d + 1.5, 4.4, a)
        break
      case 96213:
        block(x, z, w, d, 5, a, true, '海际酒店')
        break
      case 96214:
        block(x, z, w, d, 1, a, true, '县工委旧址')
        break
      case 39016:
      case 39017:
        block(x, z, w, d, 2, a, false)
        break
      case 94008:
      case 94010:
      case 94013:
      case 94015:
        block(x, z, w, d, 6, a, false, name, 'dorm')
        break
      default:
        block(x, z, w, d, /馆|医务/.test(name) ? 3 : 4, a, !/馆|实验/.test(name), name)
    }
  }
  // South gate and the inscribed limestone wall.
  for (let side of [-1, 1]) {
    let x = -3 + side * 14
    box(x, 3.25, 288, 2.25, 6.5, 2.25, brick)
    obstacle(x, 288, 2.6, 2.6, 0, 7)
    for (const [y, W, H] of [
      [0.48, 2.88, 0.96],
      [1.11, 2.63, 0.23],
      [6.25, 2.48, 0.26],
      [6.57, 2.75, 0.38],
      [6.89, 2.46, 0.25],
    ])
      box(x, y, 288, W, H, W, stone)
    x = -3 + side * 24.6
    box(x, 1.91, 288, 6.8, 3.82, 5.5, brick)
    obstacle(x, 288, 6.8, 5.5, 0, 5)
    box(x, 1.97, 290.78, 4.65, 2.03, 0.1, glass)
    box(x, 1.97, 290.86, 0.11, 2.08, 0.11, frame)
    box(x, 3.76, 288, 7.4, 0.22, 6.1, white)
    box(x, 2.04, 291, 0.14, 2.13, 0.08, 0x383639)
    box(x - side * 3.48, 2, 288, 0.18, 2.4, 4, glass)
    roof(x, 4.26, 288, 8.45, 7.5, 1.7)
    for (let i of [-1, 1]) box(x + i * 2.61, 1.93, 290.88, 0.36, 3.82, 0.54, white)
    for (let i = 0; i < 14; i++) {
      box(x - side * (3.53 + 0.105 * i), 1, 288, 0.052, 1.88, 0.29, 0x7c858c)
    }
    box(x - side * 4.2, 1.86, 288, 1.7, 0.08, 0.37, trim)
  }
  box(-3, 0.13, 289.35, 27, 0.26, 6.5, trim)
  box(-3, 0.25, 291, 26, 0.23, 2.35, 0x5a743d)
  box(-3, 0.97, 288, 26, 1.93, 1.02, stone)
  box(-3, 1.32, 288.59, 20.4, 2.06, 0.76, stone)
  for (let i of [-1, 1]) box(-3 + 10.49 * i, 1.25, 288.34, 0.52, 2.21, 1.11, trim)
  for (let i = -3; i <= 3; i++) box(-3 + i * 2.92, 1.32, 288.993, 2.9, 2.04, 0.095, stone, 0, 0xfffdf9)
  box(-3, 2.39, 288.64, 20.6, 0.13, 0.94, white)
  sign('浙江大学', -3, 1.36, 289.06, 15.4, 1.7)
  obstacle(-3, 289.78, 26.6, 4.94, 0, 2.45)
  // Retractable gate, bollards and information signs along the main axis.
  for (let s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -3 + s * (15.5 + i * 1.55)
      cylinder(x, 0.43, 292.8, 0.094, 0.107, 0.84, 0x545f63, 12)
      cylinder(x, 0.75, 292.8, 0.105, 0.106, 0.09, 0xf1d476, 12)
      obstacle(x, 292.8, 0.21, 0.21, 0, 0.84)
    }
    for (let i = 0; i < 6; i++) {
      const x = -3 + s * (13.4 - i * 0.42)
      box(x, 0.48, 292.62, 0.065, 0.91, 0.07, 0x6a7779)
    }
    for (const z of [290.98, 292.62]) box(-3 + s * 12.35, 0.91, z, 2.24, 0.057, 0.077, 0x939798)
    box(-3 + s * 24.64, 2.08, 290.93, 4.76, 0.08, 0.09, frame)
    for (let i of [-1, 1]) box(-3 + s * 24.64 + 1.47 * i, 1.94, 290.955, 0.075, 2.03, 0.09, frame)
  }
  for (const [x, z, here, there] of [
    [-28, 265, '图书馆 ↑', '海工楼 ←'],
    [21, 178, '图书馆 ↑', '启真塔 →'],
    [36, 46, '教学楼 →', '图书馆 ←'],
    [68, -67, '知味馆 ↑', '体育馆 →'],
    [286, 31, '海科楼 →', '教学楼 ←'],
  ]) {
    box(x, 1.36, z, 0.14, 2.72, 0.14, 0x2b3843)
    for (const [j, name] of [here, there].entries()) {
      box(x, 2.4 - 0.51 * j, z, 2.55, 0.47, 0.13, 0x153957)
      sign(name, x, 2.4 - 0.51 * j, z + 0.075, 1.89, 0.31, 0, 'white')
    }
    obstacle(x, z, 0.16, 0.16, 0, 2.72)
  }
  // Axial memorial, flagstaff and pedestrian paving.
  for (let s of [-1, 1]) {
    for (let z of [214, 216]) {
      box(-4 + s * 5.65, 4.2, z, 0.81, 8.4, 0.87, white)
      obstacle(-4 + s * 5.65, z, 0.81, 0.87, 0, 8.4)
    }
    box(-4 + s * 5.65, 8.09, 215, 1, 0.86, 4, white)
  }
  box(-4, 8.36, 215, 15, 0.65, 3.9, white)
  box(-4, 7.55, 216.1, 11.2, 1.02, 0.72, 0xada49a)
  sign('求是创新', -4, 7.56, 216.48, 5.75, 0.92)
  box(-4, 0.13, 126, 13, 0.26, 9, stone)
  box(-4, 0.28, 126, 10, 0.15, 7, white)
  cylinder(-4, 9.6, 126, 0.087, 0.15, 19, 0xbcbfc3)
  obstacle(-4, 126, 0.27, 0.27, 0, 19)
  // Qizhen Tower, tapered brick shaft, iron gallery and lantern.
  const tx = 128.27,
    tz = 144.76,
    y = ground(tx, tz)
  const tube = (h, t, b, len, c, n) => cylinder(tx, y + h, tz, t, b, len, c, n)
  tube(0.29, 5.24, 5.52, 0.6, trim, 24)
  tube(1.2, 4.1, 4.52, 1.42, white, 24)
  const shaft = new T.CylinderGeometry(3.19, 4.05, 21.6, 48, 1, true)
  const uv = shaft.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 22.6, uv.getY(i) * 21.6)
  shaft.translate(tx, y + 12.55, tz)
  kit.mesh(shaft, brick)
  tube(23.66, 3.9, 3.13, 1.15, 0x864632, 48)
  tube(24.37, 4.07, 4.07, 0.51, 0xd9c5ad, 48)
  tube(25.9, 2.89, 2.89, 2.87, 0xa85f44)
  tube(27.45, 3.37, 3.4, 0.34, 0xcdbea5)
  tube(28.9, 2.27, 2.27, 2.8, 0x7595a0)
  tube(30.45, 0.61, 2.78, 0.97, 0x28363f)
  tube(31.4, 0.095, 0.21, 1.25, 0x27303c)
  for (let i = 0; i < 36; i++) {
    const a = (i * PI) / 18
    for (let [r, h] of [
      [3.94, 25.2],
      [3.2, 28.2],
    ])
      box(tx + r * Math.sin(a), y + h, tz + r * Math.cos(a), 0.073, 1.25, 0.073, frame, a)
    if (i % 3 === 0)
      box(tx + 2.27 * Math.sin(a), y + 28.9, tz + 2.27 * Math.cos(a), 0.13, 2.8, 0.12, frame, a)
    if (i % 9 === 0)
      for (let j = 0; j < 4; j++) {
        const r = 3.98 - j * 0.18
        box(tx + r * Math.sin(a), y + 5 + j * 4.74, tz + r * Math.cos(a), 0.49, 1.54, 0.19, 0x2b3641, a)
      }
  }
  tube(25.81, 3.98, 3.98, 0.074, frame, 40)
  tube(28.78, 3.22, 3.22, 0.066, frame, 40)
  obstacle(tx, tz, 8.42, 8.42, 0, 31 + y)
}
