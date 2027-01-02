import { buildDonghai } from './donghai.js'
import { LIBRARY_RISE } from './librarySteps.js'
import { eastDoors, libraryBase, pavilionRadii, pavilionX, zhihaiDoor } from './libraryBase.js'
import { southGate, memorial } from './centralAxis.js'
import { eaves, lakeScreen, libraryFace } from './facades.js'
import * as T from 'three'
import { local, PI, random } from './kit.js'
import { northGate } from './northGate.js'
import { towerSite } from './lighthouse.js'
import { gym as gymDimensions, gymShell } from './gym.js'

export function architecture(kit, data, ground, towerModel = null, landmark = null) {
  const fittedRails = !!landmark?.getObjectByName('living')
  const { box, obstacle, sign, cylinder, roof, brick, stone, glass } = kit
  const rand = random(102)
  const entries = []
  kit.entryLights = []
  kit.streetFronts = []
  let footprint
  function register(name, x, z, a, d, kind, passage = false, half = 10.6, base = 0.064) {
    const [X, Z] = local(x, z, a, 0, d / 2)
    entries.push({ id: footprint?.id ?? name, name, x: X, z: Z, rot: a, d, half, kind, passage, base })
  }
  const white = 0xe2ded4,
    trim = 0xc2bdb5,
    frame = 0x393433,
    shadow = 0x493c38
  function block(x, z, w, d, floors = 4, rot = 0, hip = true, name = '', mode = 'academic') {
    const eastPass = mode === 'library' && x>0 && w===16
    const dorm = mode === 'dorm',
      lib = mode === 'library',
      floor = lib ? 4.85 : dorm ? 3.34 : 4.05
    const h = floors * floor + 0.48
    const level = lib ? LIBRARY_RISE : 0
    const detailed = hip && floors > 1 && mode === 'academic' && (x > -150 && x < 270 && z > 28)
    function part(u, y, v, W, H, D, m, tint) {
      const [X, Z] = local(x, z, rot, u, v)
      box(X, y + level, Z, W, H, D, m, rot, tint)
    }
    const passage = (lib && w > 50) || ['海工楼', '港工楼', '教学楼', '海科楼'].includes(name)
    const color = lib ? 0xe9b0a6 : 0xfff7f2
    // The first storey has physical door openings. Each wing remains solid
    // beyond the visitor rooms, with a clear route into the courtyard where present.
    const link = mode === 'link' || mode === 'engineeringSide'
    // Ground-floor shopfronts open on the pedestrian paths between residences.
    const units = name === '龙泉南楼'
      ? [['教育超市', 'market', 20.48, 8.91, 19.96]]
      : name === '遵义南楼'
        ? [['菜鸟驿站', 'parcel', -20.5, 8.6, 12.6], ['自助洗衣房', 'laundry', 20.5, 8.6, 12.6]]
        : []
    const hall = { 圆池馆: 'round', 近海馆: 'coastal', 水声馆: 'acoustic' }[name]
    const gym = name === '体育馆'
    if (hall) {
      // The three test halls occupy the entire footprint up to the roof trusses.
      register(name, x, z, rot, d, hall, false, w / 2 - 0.55)
      entries.at(-1).hall = true
      const skin = (u, v, W, D, base = 0) => {
        part(u, (base + h) / 2, v, W, h - base, D, brick)
        if (!base) {
          const [X, Z] = local(x, z, rot, u, v)
          obstacle(X, Z, W, D, rot, h)
          part(u, 1.96, v, W + 0.07, 3.92, D + 0.07, stone)
        }
      }
      const jaw = w / 2 - 10.6
      for (const s of [-1, 1]) {
        skin(s * (w / 2 - 0.25), 0, 0.5, d)
        skin(s * (10.6 + jaw / 2), d / 2 - 0.25, jaw, 0.5)
      }
      skin(0, -d / 2 + 0.25, w, 0.5)
      skin(0, d / 2 - 0.25, 21.2, 0.5, 3.9)
    } else if (name) {
      const kind = link
        ? mode
        : dorm
          ? { 龙泉北楼: 'dorm2', 遵义南楼: 'dorm3', 遵义北楼: 'dorm4' }[name] || 'dorm'
          : lib
            ? name === '图书馆'
              ? 'library'
              : 'student'
            : {
                教学楼: 'teaching',
                智海楼: 'robot',
                海工楼: 'engineering',
                港工楼: 'harbor',
                海科楼: 'science',
                实验附楼: 'workshop',
                海研楼: 'fluid',
                行政楼: 'office',
                医务楼: 'medical',
                知味馆: 'canteen',
                体育馆: 'sport',
                海际酒店: 'hotel',
                县工委旧址: 'history',
              }[name] || 'lab'
      const dining = kind === 'canteen'
      const twinDepth = kind === 'dorm3' || kind === 'dorm4' ? 18.32 : 0
      const half = gym ? gymDimensions.half : link ? 4.8 : dining ? 14 : 10.6
      register(name, x, z, rot, d, kind, passage || link, half, level + 0.064)
      if (dining) Object.assign(entries.at(-1), { d: 23, openPlan: true })
      if (twinDepth) entries.at(-1).twinDepth = twinDepth
      const fill = (lo, hi, near, far) => {
        const W = hi - lo,
          D = far - near,
          u = (lo + hi) / 2,
          v = d / 2 - (near + far) / 2
        if (W < 0.001 || D < 0.001) return
        const [cx, cz] = local(x, z, rot, u, v)
        // The ground floor under the west wing has its own walls and entrance.
        if (kind !== 'library')
          obstacle(cx, cz, W + 0.08, D + 0.08, rot, h + level + 3)
        part(u, 2, v, W, 4, D, lib ? brick : stone, lib ? color : undefined)
        if (!lib) part(u, 0.23, v, W + 0.045, 0.46, D + 0.13, 0x958e84)
      }
      if (gym) {
        entries.at(-1).gym = true
        gymShell(w, d, h, half, fill, part, brick)
      } else {
        for (const side of [-1,1]) {
          const unit = units.find(([, , u]) => Math.sign(u) === side)
          const lo = side < 0 ? -w/2 : half, hi = side < 0 ? -half : w/2
          if (!unit) {
            fill(lo, hi, 0, d)
            continue
          }
          const [label, type, offset, radius, depth] = unit
          fill(lo, offset - radius, 0, d)
          fill(offset + radius, hi, 0, d)
          fill(offset - radius, offset + radius, depth, d)
          const [cx, cz] = local(x, z, rot, offset, (d - depth) / 2)
          register(label, cx, cz, rot, depth, type, false, radius)
        }
        if (!link) {
          if (passage) {
            fill(-half, -2.22, 15.25, d)
            fill(2.22, half, 15.25, d)
          } else fill(-half, half, dining ? 23 : twinDepth || 15.25, d)
        }
        part(0, (h + 4) / 2, 0, w, h - 4, d, brick, color)
      }
    } else if (eastPass) {
      part(0,(h+4)/2,0,w,h-4,d,brick,color)
      for(const [lo,hi] of [[-15.95,.12],[8.88,13.95]]){
        part(0,2,(lo+hi)/2-z,w,4,hi-lo,brick,color)
        // The north portion has a separate ground-level café beneath it.
        obstacle(16.91,(lo+hi)/2,2.13,hi-lo,0,h+level)
        if(lo>0) obstacle(25,(lo+hi)/2,14,hi-lo,0,h+level)
      }
    } else {
      obstacle(x, z, w + 0.4, d + 0.4, rot, h + level + 4)
      part(0, h / 2, 0, w, h, d, brick, color)
      if (!lib) {
        part(0, 2, 0, w + 0.22, 4, d + 0.22, stone)
        part(0, 0.28, 0, w + 0.54, 0.56, d + 0.54, 0x968e81)
      }
    }
    if (hall || gym) {
      for (const s of [-1, 1]) {
        part((s * w) / 2, 4.12, 0, 0.76, 0.33, d + 0.72, white)
        part(0, 4.12, (s * d) / 2, w + 0.72, 0.33, 0.76, white)
      }
    } else if (!lib) {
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
        box(xx, y + level, zz, W, H, D, m, a, tint, cast)
      }
      const n = lib
        ? Math.max(2, Math.round((width - 9) / 4.67))
        : Math.max(2, Math.round((width - 3) / (dorm ? 3.45 : 4.45)))
      const bay = (width - (lib ? 9 : 3)) / n
      // Use the actual bay grid and door exclusions for close-range details.
      const windows = []
      kit.streetFronts.push({
        x: x0, z: z0, a, width, h, level, side, floors, floor, mode,
        name: name || footprint?.name, entrance: !!name && (!side || (side === 2 && (passage || link))),
        windows,
      })
      for (let i = 0; i < n; i++) {
        const u = bay * (i - (n - 1) / 2),
          ww = bay * (lib ? 0.62 : dorm ? 0.71 : 0.68)
        if (!lib && !dorm && floors > 1) {
          front(u, (h + 3.3) / 2, 0.064, ww + 0.38, h - 5.4, 0.16, 0xc9beb3)
          front(u - ww / 2 - 0.31, (h + 3.4) / 2, 0.19, 0.38, h - 5.2, 0.4, brick)
        }
        for (let j = 0; j < floors; j++) {
          if (eastPass && !j && side%2===1 && Math.abs(z0-Math.sin(a)*u-4.5)<6.45) {rand();continue}
          if (!side && !j && units.some(([, , shift, size]) => Math.abs(u - shift) < size + ww / 2)) continue
          if (
            j === 0 &&
            name &&
            (side === 0 || (side === 2 && (passage || link))) &&
            Math.abs(u) < (gym ? gymDimensions.half + ww / 2 : link ? 6.45 : name === '知味馆' ? 14 + ww / 2 : 12.15)
          )
            continue
          const lobby = j === 0,
            hh = lib ? (lobby ? 4.75 : 2.99) : lobby ? 2.62 : dorm ? 2.05 : 2.55
          const y = lobby ? (lib ? 2.42 : 2.13) : j * floor + floor * 0.5 + 0.22
          const v = lobby ? 0.16 : lib ? 0.032 : 0.176
          if (lobby) windows.push([u, ww, y, hh, v])
          front(u, y, v, ww + 0.24, hh + 0.24, 0.136, lib ? 0x5d3736 : frame)
          front(u, y, v + 0.084, ww, hh, 0.07, glass, rand() > 0.65 ? 0xb6bbc0 : 0xfefefe, false)
          front(u, y, v + 0.14, 0.075, hh, 0.07, frame, undefined, false)
          front(u, y + hh * 0.235, v + 0.14, ww, 0.065, 0.07, frame, undefined, false)
          if (!lib) front(u, y - hh / 2 - 0.13, v + 0.06, ww + 0.43, 0.145, 0.51, trim)
          if (dorm && j > 0 && side % 2 === 0) {
            // The lobby soffit occupies these bays in the Blender front.
            if (fittedRails && side === 0 && j === 1 && Math.abs(u) < 6.26 + bay / 2) continue
            front(u, y - hh / 2 - 0.33, 0.66, bay - 0.23, 0.18, 1.23, white)
            if (!fittedRails) {
              front(u, y - hh / 2 + 0.05, 1.24, bay - 0.23, 0.76, 0.09, 0x687477)
              front(u, y - hh / 2 + 0.46, 1.24, bay - 0.16, 0.06, 0.11, 0x323638)
            }
          }
        }
      }
      if (lib) {
        if (side === 0 && name)
          libraryFace(front, width, h, n, bay, floor, floors, passage)
        for (let i = 0; i <= n; i++) {
          const lift = eastPass && side%2===1 && Math.abs(z0-Math.sin(a)*(i-n/2)*bay-4.5)<5.25 ? 4 : name && side % 2 === 0 && Math.abs((i - n / 2) * bay) < 11.7 ? 4 : 0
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
        if (detailed) eaves(front, width, h, n, bay, brick)
        for (let i = 0; i <= n; i++) front((i - n / 2) * bay, h + 1.02, 0.42, 0.34, 2.02, 1.43, trim)
      }
      // Extruded mullions, floor bands and lintels give depth at eye level.
      if (!lib && !link) {
        for (const s of [-1, 1]) {
          const u = s * (width / 2 - 0.5)
          front(u, 2, 0.11, 0.71, 4, 0.34, stone)
          for (let r = 0; r < 8; r++) front(u, 0.53 + r * 0.45, 0.288, 0.71, 0.024, 0.036, 0x8f877f)
          if (floors > 1) front(u, h / 2 + 1.91, 0.14, 0.58, h - 4.47, 0.37, brick)
        }
        for (let i = 0; i < n; i++) {
          const u = bay * (i - (n - 1) / 2)
          if (!side && units.some(([, , shift, size]) => Math.abs(u - shift) < size + bay / 2)) continue
          if (name && (side === 0 || (side === 2 && passage)) && Math.abs(u) < (name==='知味馆'?15.5:12.15)) continue
          const span = bay * 0.68 + 0.45
          front(u, 3.64, 0.29, span, 0.16, 0.36, white)
          for (const s of [-1, 1]) front(u + span * 0.48 * s, 2.18, 0.28, 0.12, 2.8, 0.16, trim)
        }
        if (hip)
          for (let i = 0; i < n * 2; i++)
            front((i + 0.5 - n) * bay * 0.5, h + 1.97, 1.09, 0.15, 0.24, 1.6, 0x4f413d)
      }
      if (name && (side === 0 || (side === 2 && (passage || link)))) {
        const canopy = link ? 6.8 : Math.min(width * 0.6, lib ? 18.6 : 12.3)
        front(0, 4.6, 1.82, canopy, 1, 3.82, lib ? 0x734643 : shadow)
        front(0, 5.18, 1.82, canopy + 0.5, 0.2, 4.15, trim)
        for (const s of [-1, 1]) {
          front(s * (canopy / 2 - 0.48), 2.08, 3, 0.54, 4.16, 0.54, stone)
          const [cx, cz] = local(x0, z0, a, s * (canopy / 2 - 0.48), 3)
          obstacle(cx, cz, 0.54, 0.54, a, level + 4.2)
          const [lx, lz] = local(cx, cz, a, 0, .396)
          kit.entryLights.push({ x: lx, z: lz, y: level + 2.46, base: level + .066, cx, cz })
        }
        const clinic = name === '医务楼'
        const [sx, sz] = local(x0, z0, a, 0, clinic ? 3.766 : 3.745)
        const title = clinic ? '校医院·医务楼' : name
        const textWidth = Math.min(canopy - 0.4, title.length * 1.12)
        if (clinic) {
          front(0, 4.6, 3.737, canopy, 0.97, 0.012, 0x13706d)
          for (const s of [-1, 1]) {
            front(s * 4.71, 4.6, 3.761, 0.64, 0.21, 0.035, 0xfafffa)
            front(s * 4.71, 4.6, 3.762, 0.21, 0.64, 0.036, 0xfafffa)
          }
        }
        sign(title, sx, level + 4.62, sz, textWidth, 0.92, a, 'white')
        front(0, 0.026, 2.3, canopy + 0.4, 0.052, 4.6, trim)
        front(0, 4.06, 1.82, canopy + 0.03, 0.11, 3.84, 0x92765b)
        for (let j = -3; j <= 3; j++) front((j * canopy) / 8, 3.99, 2.08, 0.31, 0.06, 0.31, 0xffefc8)
        const finish = lib ? 0xa07a46 : dorm ? 0x935a47 : mode === 'link' ? 0x475f64 : 0x475667
        for (const s of [-1, 1]) {
          const post = s * (canopy / 2 - 0.48)
          front(post, 0.31, 3, 0.77, 0.61, 0.79, 0x8b837a)
          front(post, 0.61, 3, 0.834, 0.081, 0.84, finish)
          front(post, 3.82, 3, 0.79, 0.24, 0.78, finish)
          front(post, 2.46, 3.304, 0.241, 0.726, 0.088, frame)
          front(post, 2.46, 3.361, 0.179, 0.603, 0.061, 0xffdeb0)
          for (let j of [-1, 0, 1]) front(post, 2.46 + j * 0.256, 3.402, 0.216, 0.031, 0.046, finish)
          if (lib) {
            // Layered brick pilasters and a recessed bronze reveal at the library.
            for (let i = 0; i < 8; i++) front(post, 0.83 + 0.36 * i, 3, 0.596, 0.043, 0.591, 0x9a8675)
            front(post + s * 0.85, 2, 3, 0.61, 4, 0.59, brick)
            front(post + s * 0.85, 0.31, 3, 0.76, 0.61, 0.76, stone)
            obstacle(...local(x0, z0, a, post + s * 0.85, 3), 0.7, 0.7, a, 4)
          } else if (dorm || name === '县工委旧址') {
            for (let j = 0; j < 8; j++)
              front(post - s * (0.25 + j * 0.16), 3.84 + j * 0.019, 3, 0.17, 0.26 - j * 0.015, 0.36, 0x794736)
          }
        }
        front(0, 4.135, 3.758, canopy + 0.12, 0.074, 0.093, finish)
        front(0, 5.052, 3.756, canopy + 0.12, 0.069, 0.089, finish)
        if (!link) {
          const margin = canopy / 2 - textWidth / 2 - (clinic ? 1.4 : 0)
          for (const s of [-1, 1])
            for (let i = 0; i < Math.floor((margin - 0.35) / 0.259); i++) {
              front(s * (canopy / 2 - 0.18 - i * 0.259), 4.581, 3.765, 0.088, 0.76, 0.122, finish)
            }
        }
      }
    }
    if (hip) {
      part(0, h + 0.94, 0, w - 0.05, 1.93, d - 0.05, glass)
      part(0, h + 0.2, 0, w + 1.3, 0.22, d + 1.3, white)
      part(0, h + 1.8, 0, w + 2, 0.3, d + 2, 0x655e59)
      roof(x, h + 2.22, z, w + 4, d + 4, Math.min(6.1, Math.min(w, d) * 0.24), rot, detailed)
    } else {
      part(0, h + 0.12, 0, w + 0.43, 0.32, d + 0.43, lib ? 0x783e38 : 0x797575)
      part(0, h + 0.31, 0, w - 1.08, 0.16, d - 1.08, 0xaaa6a1)
      part(w * 0.24, h + 1.3, 0, 5, 2.45, 6, 0xb4aea3)
    }
  }
  for (const b of data.buildings) {
    footprint = b
    const { x, z, w, d, name, angle: a } = b
    switch (b.id % 100000) {
      case 84013:
        // Four wings form the open central court of the library.
        libraryBase(kit)
        block(0, 24, 65, 20, 7, 0, false, '图书馆', 'library')
        for (let s of [-1, 1]) block(s * 24, -1, 16, 29.9, 7, 0, false, '', 'library')
        block(0, -25, 65, 18, 7, PI, false, '学生活动中心', 'library')
        pavilionRadii.forEach((r, i) => cylinder(pavilionX, LIBRARY_RISE + 0.06 + i * 0.12, -5, r, r, 0.12, trim, 8))
        for (let i = 0; i < 8; i++) {
          const x = pavilionX + 3.6 * Math.sin((i * PI) / 4)
          const z = -5 + 3.6 * Math.cos((i * PI) / 4)
          cylinder(x, LIBRARY_RISE + 2, z, 0.15, 0.2, 4, 0x693d28)
          obstacle(x, z, 0.4, 0.4, 0, LIBRARY_RISE + 4)
          const [lx, lz] = local(pavilionX, -5, i * PI / 4, 0, 4.18)
          if (landmark?.getObjectByName('library'))
            kit.entryLights.push({ x: lx, z: lz, y: LIBRARY_RISE + 2.932,
              base: LIBRARY_RISE + .371, cx: x, cz: z, lantern: true })
        }
        cylinder(pavilionX, LIBRARY_RISE + 5, -5, 0.05, 5.3, 2.6, 0x373b41, 8)
        for (const x of [-12.4, 12.4]) for (const z of [-8, 8]) {
          obstacle(x, z, 1.84, 4.1, 0, LIBRARY_RISE + 1.36)
          if (!landmark?.getObjectByName('library')) {
            box(x, LIBRARY_RISE + .22, z, 1.84, .44, 4.1, stone)
            box(x + Math.sign(x) * .24, LIBRARY_RISE + .68, z, 1.1, .57, 3.87, 0x466738)
          }
        }
        break
      case 96215:
        block(51.4, 237.7, 21, 63, 4, 0, true)
        block(84.2, 258, 44.5, 22.6, 4, 0, true, '行政楼')
        break
      case 96216:
      case 98182:
      case 99774:
      case 96210: {
        const width = b.id % 100000 === 96210 ? 16 : 19
        block(x, z + d / 2 - width / 2, w, width, 4, 0, true, name)
        block(x, z - d / 2 + width / 2, w, width, 4, 0, true)
        for (let s of [-1, 1]) {
          const cx = x + s * (w / 2 - width / 2)
          if (name === '海工楼') {
            // Orient the wing across the existing paved courtyard axis, and
            // let its walkable corridor occupy the entire depth of this wing.
            block(
              cx,
              z,
              d - 2 * width - 0.1,
              width,
              4,
              (s * PI) / 2,
              true,
              s > 0 ? '海工楼东侧门' : '海工楼西侧门',
              'engineeringSide',
            )
          } else block(cx, z, width, d - 2 * width - 0.1, 4, 0, true)
        }
        if (b.id % 100000 === 96210) lakeScreen(kit, x, z + d / 2)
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
        block(x, z, d, w, 2, a + PI / 2, false, name, 'link')
        break
      case 94008:
      case 94010:
      case 94013:
      case 94015:
        block(x, z, w, d, 6, a + (name.includes('北') ? PI : 0), false, name, 'dorm')
        break
      case 39021:
        block(x, z, d, w, 4, a + PI / 2, false, name)
        break
      default:
        block(
          x,
          z,
          w,
          d,
          /馆|医务/.test(name) ? 3 : 4,
          a + (name === '水声馆' || name === '海研楼' ? PI : 0),
          !/馆|实验/.test(name),
          name,
        )
    }
  }
  footprint = null
  northGate(kit)
  southGate(kit, register)
  for (const [x, z, here, there, rot = 0] of [
    [-28, 265, '图书馆 ↑', '海工楼 ←'],
    [21, 178, '图书馆 ↑', '启真塔 →'],
    [36, 46, '教学楼 →', '图书馆 ←'],
    [68, -67, '知味馆 ↑', '体育馆 →'],
    [286, 31, '海科楼 →', '教学楼 ←'],
    [0.84, -332.7, '遵义北楼 ↑', '校医院 ↑', 0.78],
    [-36, -369.69, '遵义北楼 →', '校医院 →', 0.78],
  ]) {
    box(x, 1.36, z, 0.14, 2.72, 0.14, 0x2b3843)
    for (const [j, name] of [here, there].entries()) {
      const [sx, sz] = local(x, z, rot, 0, 0.075)
      box(x, 2.4 - 0.51 * j, z, 2.55, 0.47, 0.13, name.startsWith('校医院') ? 0x13706d : 0x153957, rot)
      sign(name, sx, 2.4 - 0.51 * j, sz, 1.89, 0.31, rot, 'white')
    }
    obstacle(x, z, 0.16, 0.16, 0, 2.72)
  }
  memorial(kit)
  box(-4, 0.13, 126, 13, 0.26, 9, stone)
  box(-4, 0.28, 126, 10, 0.15, 7, white)
  cylinder(-4, 9.6, 126, 0.087, 0.15, 19, 0xbcbfc3)
  obstacle(-4, 126, 0.27, 0.27, 0, 19)
  // Qizhen Tower, tapered brick shaft, iron gallery and lantern.
  const { x: tx, z: tz } = towerSite
  const y = ground(tx, tz)
  register('启真塔', tx, tz, 0, 8, 'tower', false, 4, y + 0.1)
  if (!towerModel) simpleTower(kit, tx, tz, y, white, frame)
  buildDonghai(kit, entries, ground)
  entries.push({ ...zhihaiDoor },...eastDoors.map(door=>({...door})))
  return entries
}

function simpleTower(kit, tx, tz, y, white, frame) {
  const { cylinder, brick, box } = kit
  const tube = (h, t, b, len, c, n) => cylinder(tx, y + h, tz, t, b, len, c, n)
  tube(3.66, 4.02, 4.11, 0.45, white, 48)
  const shaft = new T.CylinderGeometry(3.19, 4.05, 19.48, 48, 1, true)
  const uv = shaft.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 22.6, uv.getY(i) * 21.6)
  shaft.translate(tx, y + 13.59, tz)
  kit.mesh(shaft, brick)
  tube(23.66, 3.9, 3.13, 1.15, 0x864632, 48)
  tube(24.37, 4.07, 4.07, 0.51, 0xd9c5ad, 48)
  tube(25.9, 1.18, 1.18, 2.87, 0xa85f44)
  tube(27.22, 2.49, 1.18, 0.27, 0x9b715a)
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
  // Rails are hollow so the viewing platform has an unobstructed sight line.
  const iron = new T.MeshStandardMaterial({ color: frame, roughness: 0.52, metalness: 0.26 })
  for (const [height, radius, thickness] of [
    [25.81, 3.94, 0.042],
    [25.18, 3.94, 0.023],
    [28.78, 3.2, 0.039],
  ]) {
    const rail = new T.TorusGeometry(radius, thickness, 8, 72).rotateX(PI / 2).translate(tx, y + height, tz)
    kit.mesh(rail, iron)
  }
}
