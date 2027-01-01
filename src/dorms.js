import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { local, PI, canvasMap, random } from './kit.js'

// Coordinates in this file use the residence entrance as the origin. Bedrooms
// 101/102 open to the lobby. Follow the central corridor to the double rooms.
const sides = [-1, 1]
const wings = {
  dorm: ['听潮', '追风', '朝汐', '逐浪', '包裹自取', 0x8a4936],
  dorm2: ['晨曦', '映霞', '听雨', '云帆', '共享自习', 0x306973],
  dorm3: ['拾光', '星野', '云岬', '云海', '会客沙发', 0x365a83],
  dorm4: ['望海', '泊舟', '远屿', '晴川', '自助洗衣', 0x3a6356],
}
const annex = { dorm3: ['星港', '鹭汀'], dorm4: ['松岚', '潮生'] }
const objects = ['贝壳标本盒', '复古收音机', '胶片相机', '船模展示架']
const personal = ['书立与多肉', '保温壶与茶杯', '帆布旅行包']
const finishes = [0x356778, 0x98725d, 0x728272, 0x4f6699, 0xb36444, 0x537d89]
const birch = 0xdeb985,
  oak = 0xc3905c,
  dark = 0x744c34,
  cream = 0xf3efe5
const iron = 0x2e4149,
  gold = 0xcf9952,
  black = 0x232835,
  silver = 0xb8c1c7
export const dormDesk = { x: -8.65, z: -3.73, y: 1.08, stand: [-8.65, -2.77] }

function makeFloor(kind, wing) {
  const names = [...wings[kind].slice(0, 4), ...(annex[kind] ?? [])]
  return names.map((name, i) => {
    const side = sides[i % 2],
      pair = i > 1,
      extra = i > 3,
      variant = (wing + 2 * (i % 2) + Number(extra)) % 4
    const number = String(101 + i)
    const room = {
      name: number + ' ' + name,
      number,
      side,
      variant,
      x: side * (pair ? 4.12 : 6.4),
      z: extra ? -16.73 : pair ? -13.5 : -8.54,
      yaw: pair ? (side * PI) / 2 : 0,
      capacity: pair ? 2 : 3,
      beds: [],
    }
    // Front rooms have three loft beds with workspaces under them. One bay
    // is reserved for a reading alcove, in a different corner on each plan.
    const pods = []
    if (!pair) {
      for (let j = 0; j < 4; j++) {
        const hand = sides[j % 2]
        const x = room.x + hand * 3.407
        const z = j < 2 ? -6.875 : -9.47
        const angle = (-hand * PI) / 2
        if (j === variant) room.nook = { x, z, angle }
        else pods.push({ x, z, angle })
      }
    } else {
      for (let j = 0; j < 2; j++) {
        // Two single beds, each with its desk opposite. Reverse either or
        // both across the aisle to get facing, offset and parallel layouts.
        const high = (variant & (1 << j)) !== 0
        // The last bay is shallower, so leave the aisle at its centre
        // and pull the two desks in from the dividing walls.
        const offset = extra ? 0.925 : 1
        const z = room.z + (high ? offset : -offset) - (extra ? 0 : 0.01)
        pods.push({ x: side * (5.07 + j * 2.87), z, angle: high ? PI : 0 })
      }
    }
    room.beds = pods.map(({ x, z, angle }, j) => {
      const [px, pz] = local(x, z, angle, 0, extra ? 0.925 : pair ? 1.01 : 1.79)
      const [ax, az] = local(x, z, angle, -0.718, 0.549)
      return {
        number: j + 1,
        x: px,
        z: pz,
        yaw: -angle,
        anchor: [ax, pair ? 0.42 : 1.852, az],
        frame: { x, z, angle },
        deskOffset: extra ? 2 : 2.28,
        color: finishes[(wing + i + j) % finishes.length],
      }
    })
    // Do not repeat a treasure's distinctive prop in an unrelated room.
    const target = [0, 3, 2, 1][wing]
    const prop = i === target ? objects[wing] : personal[extra ? (i + wing) % personal.length : (i - target + 3) % 4]
    const x = pair ? side * 9.986 : room.x + sides[variant % 2] * 1.42
    room.object = {
      name: prop,
      x,
      y: 1.11,
      z: pair ? room.z : -11.432,
      angle: pair ? (-side * PI) / 2 : 0,
      stand: pair ? [side * 9.02, room.z] : [x, -10.46],
    }
    return room
  })
}

const floors = Object.fromEntries(Object.keys(wings).map((kind, i) => [kind, makeFloor(kind, i)]))
export const isDorm = (kind) => Object.hasOwn(floors, kind)
export const dormRooms = (kind) => floors[kind] ?? []
export function dormRoomAt(kind, x, z) {
  if (!isDorm(kind) || z > -4.7 || z < (annex[kind] ? -18.32 : -15.25) || Math.abs(x) <= 2.32 || Math.abs(x) > 10.6) return null
  const offset = annex[kind] && z < -15.19 ? 4 : z < -11.85 ? 2 : 0
  return floors[kind][offset + Number(x > 0)]
}

// Printed and illuminated surfaces share one atlas, including all twenty
// room plates, bed markers and desk screens. Pad cells against mip bleeding.
const tags = new Map()
let atlas
const matte = new T.MeshLambertMaterial({ vertexColors: true })

function makeAtlas() {
  const map = canvasMap(2048, 2048, (g) => {
    const fill = (x, y, w, h, c) => {
      g.fillStyle = c
      g.fillRect(x, y, w, h)
    }
    function tag(key, draw) {
      const x = tags.size % 4,
        y = Math.floor(tags.size / 4)
      tags.set(key, [x, y])
      g.save()
      g.translate(512 * x, 128 * y)
      g.beginPath()
      g.rect(0, 0, 512, 128)
      g.clip()
      draw()
      g.restore()
    }
    function label(x, y, text, size, color, width = 480) {
      g.fillStyle = color
      g.font = 'bold ' + size + 'px "Microsoft YaHei", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(text, x, y, width)
    }
    for (const [kind, title] of Object.entries(wings)) {
      const ink = '#' + title[5].toString(16)
      for (const room of dormRooms(kind)) {
        tag(kind + room.number, () => {
          fill(0, 0, 512, 128, ink)
          fill(9, 9, 138, 110, '#f4e9cc')
          label(78, 65, room.number, 62, ink)
          label(248, 64, room.name.slice(4), 67, '#f7f2e8')
          label(416, 65, room.capacity === 3 ? '三人间' : '双人间', 37, '#e7cea2')
        })
      }
      tag(kind, () => {
        fill(0, 0, 512, 128, ink)
        label(256, 64, title[4], 58, '#fff5da')
      })
    }
    for (const [key, text] of [
      ['desk', '入住登记'],
      ['exit', '↓   一楼门厅'],
      ['corridor', '103   ↑   104'],
      ['annex', '105   ↑   106'],
      ['front', '101    ←    →    102'],
    ]) {
      tag(key, () => {
        fill(0, 0, 512, 128, '#143f4a')
        label(256, 64, text, 64, '#fff3dc')
      })
    }
    for (let j = 1; j <= 3; j++)
      tag('bed' + j, () => {
        fill(0, 0, 512, 128, '#faebcd')
        label(256, 64, '0' + j + ' 号床', 84, '#273e48')
      })
    for (let j = 0; j < 4; j++)
      tag('sea' + j, () => {
        const c = [
          ['#d3e1df', '#eed9bc', '#36717a'],
          ['#d8c3b9', '#ffdfbe', '#88422c'],
          ['#cad4d6', '#fae6b6', '#2e526e'],
          ['#ccdcd2', '#fcf0ce', '#3a6356'],
        ][j]
        fill(0, 0, 512, 128, c[0])
        g.beginPath()
        g.arc(362, 46, 22, 0, 2 * PI)
        g.fillStyle = c[1]
        g.fill()
        for (let n = 0; n < 6; n++) {
          g.globalAlpha = 0.32 + n * 0.12
          g.beginPath()
          for (let x = 0; x <= 512; x += 4)
            g.lineTo(x, 53 + n * 10 + Math.sin(n + x * 0.022 + j) * 8 + Math.sin(x * 0.04) * 4)
          g.lineTo(512, 128)
          g.lineTo(0, 128)
          g.fillStyle = c[2]
          g.fill()
        }
        g.globalAlpha = 1
        label(98, 25, 'Z H O U S H A N', 19, c[2])
      })
    tag('monitor', () => {
      fill(0, 0, 512, 128, '#132333')
      fill(0, 0, 121, 128, '#1e3344')
      for (let j = 0; j < 8; j++) {
        fill(22, 9 + j * 14, 41 + ((j * 23) % 47), 3, '#62868e')
        fill(145 + (j % 3) * 18, 10 + j * 14, 83 + ((j * 43) % 87), 4, j % 3 === 1 ? '#d88c54' : '#8ddac9')
      }
      for (let j = 0; j < 25; j++) {
        const v = 47 + Math.sin(0.3 * j) * 20 + Math.sin(0.64 * j) * 15
        fill(365 + j * 5, 100 - v, 4, v, '#408596')
      }
    })
    tag('calendar', () => {
      fill(0, 0, 512, 128, '#f8f2e1')
      for (let d = 0; d < 7; d++)
        for (let r = 0; r < 5; r++) {
          fill(18 + 69 * d, 8 + 23 * r, 62, 19, '#d7ded7')
          if ((d + r * 3) % 5 < 2)
            fill(20 + 69 * d, 10 + 23 * r, 58, 15, ['#83a797', '#d69b6e', '#7290a7'][r % 3])
        }
    })
    tag('keys', () => {
      fill(0, 0, 512, 128, '#37414a')
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 15; i++)
          fill(9 + 33 * i, 8 + j * 23, 28, 19, i === 0 && !j ? '#a85837' : i > 11 ? '#7c919a' : '#daddda')
      fill(140, 100, 172, 19, '#c2d0d0')
    })
    // Reserve ten rows for the 39 labels. Views and rugs use the last six.
    const rnd = random(207)
    tags.set('view', [0, 10, 2, 6])
    g.save()
    g.translate(0, 10 * 128)
    g.beginPath()
    g.rect(0, 0, 1024, 768)
    g.clip()
    const sky = g.createLinearGradient(0, 0, 0, 670)
    sky.addColorStop(0, '#b3d6e5')
    sky.addColorStop(0.61, '#fbf1d8')
    sky.addColorStop(1, '#9ac7c8')
    fill(0, 0, 1024, 768, sky)
    for (let ridge = 0; ridge < 4; ridge++) {
      g.beginPath()
      for (let j = 0; j < 1025; j++) {
        const wave = 37 * Math.sin(0.008 * j + 2.6 * ridge) + 15 * Math.sin(0.016 * j + ridge) + 5 * rnd()
        g.lineTo(j, 363 + 27 * ridge + wave)
      }
      g.lineTo(1024, 524)
      g.lineTo(0, 524)
      g.fillStyle = ['#ced5cb', '#b6c8c4', '#98afab', '#7f9995'][ridge]
      g.fill()
    }
    fill(0, 505, 1024, 263, '#85afb1')
    for (let i = 0; i < 430; i++)
      fill(rnd() * 995, 510 + rnd() * 252, 5 + rnd() * 19, 1 + rnd() * 3, '#b4cacf')
    for (let i = 0; i < 3; i++) {
      const x = 348 + i * 133,
        y = 550 + i * 19
      fill(x - 28, y, 56, 7, '#485961')
      fill(x, y - 89, 3, 89, '#78665c')
      for (let j = 0; j < 80; j++)
        fill(x + 3, y - j - 6, (82 - j) * 0.41, 1.27, i === 0 ? '#bd6d52' : '#f5e9d1')
    }
    for (const s of sides) {
      for (let j = 0; j < 20; j++) {
        const x = (s === 1 ? 1056 : -32) - s * rnd() * 486
        const y = 459 + rnd() * 261 - 0.2 * s * (x - 512)
        fill(x, y, 13, 768 - y, '#706454')
        for (let i = 0; i < 95; i++) {
          const a = rnd() * 2 * PI,
            r = rnd() * 103
          g.beginPath()
          g.arc(x + Math.sin(a) * r, y + Math.cos(a) * r, 5 + rnd() * 19, 0, 2 * PI)
          g.fillStyle = ['#64826a', '#607568', '#90a86c', '#88985b', '#aac17c'][Math.floor(rnd() * 5)]
          g.fill()
        }
      }
    }
    g.restore()
    tags.set('rug', [2, 10, 1, 6])
    g.save()
    g.translate(1024, 10 * 128)
    fill(0, 0, 512, 768, '#c5ad8a')
    for (let j = 0; j < 61; j++)
      for (let i = 0; i < 41; i++) {
        g.beginPath()
        g.moveTo(12 * i, 12 * j + 12)
        g.lineTo(12 * i + 6, 12 * j + 18)
        g.lineTo(12 * i + 12, 12 * j + 12)
        g.strokeStyle = (i + j) % 2 ? '#bfa684' : '#cbb58d'
        g.lineWidth = 2
        g.stroke()
      }
    for (const r of [111, 121, 129]) {
      g.beginPath()
      g.arc(256, 384, r, 0, 2 * PI)
      g.strokeStyle = '#f1dfb7'
      g.lineWidth = 4
      g.stroke()
    }
    for (let j = 0; j < 8; j++) {
      g.save()
      g.translate(256, 384)
      g.rotate((j * PI) / 4)
      g.beginPath()
      g.moveTo(0, 13)
      g.lineTo(18, 32)
      g.lineTo(0, 101 - (j % 2) * 34)
      g.lineTo(-18, 32)
      g.fillStyle = j % 2 ? '#9a8b75' : '#e4cfa7'
      g.fill()
      g.restore()
    }
    g.restore()
  })
  return new T.MeshBasicMaterial({ map, toneMapped: false })
}

// All furniture is modelled with the usable side toward local +Z. Transform
// both the mesh and the walking envelope when a station faces another wall.
function frame(k, x = 0, z = 0, angle = 0) {
  const place = (u, v) => local(x, z, angle, u, v)
  function pose(geo, u, y, v, turn = 0) {
    const [X, Z] = place(u, v)
    return geo.rotateY(angle + turn).translate(X, y, Z)
  }
  function color(geo, tint) {
    const n = geo.attributes.position.count,
      rgb = new T.Color(tint)
    const colors = new T.BufferAttribute(new Float32Array(n * 3), 3)
    for (let i = 0; i < n; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
    geo.setAttribute('color', colors)
    k.grouped(geo, matte)
  }
  return {
    at(u, v, a = 0) {
      return frame(k, ...place(u, v), angle + a)
    },
    box(u, y, v, w, h, d, c, turn = 0) {
      const [X, Z] = place(u, v)
      k.box(X, y, Z, w, h, d, c, angle + turn)
    },
    hit(u, v, w, d, h) {
      k.obstacle(...place(u, v), w, d, angle, h)
    },
    round(u, y, v, w, h, d, c, r = 0.045, turn = 0) {
      if (!k.grouped) return
      color(pose(new RoundedBoxGeometry(w, h, d, 1, r), u, y, v, turn), c)
    },
    oval(u, y, v, w, h, d, c, turn = 0) {
      if (!k.grouped) return
      color(pose(new T.SphereGeometry(1, 10, 6).scale(w / 2, h / 2, d / 2), u, y, v, turn), c)
    },
    disc(u, y, v, r, d, c) {
      if (!k.grouped) return
      color(pose(new T.CylinderGeometry(r, r, d, 20).rotateX(PI / 2), u, y, v), c)
    },
    pot(u, y, v, top, bottom, h, c) {
      if (!k.grouped) return
      color(pose(new T.CylinderGeometry(top, bottom, h, 12), u, y, v), c)
    },
    rod(a, b, r, c) {
      if (!k.grouped) return
      const p = new T.Vector3(...a),
        q = new T.Vector3(...b),
        direction = q.clone().sub(p)
      const g = new T.CylinderGeometry(r, r, direction.length(), 8)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize()))
      g.translate(...p.lerp(q, 0.5).toArray())
      color(pose(g, 0, 0, 0), c)
    },
    label(key, u, y, v, w, h, turn = 0, flat = false) {
      if (!k.grouped || !globalThis.document) return
      atlas ??= makeAtlas()
      const [col, row, cols = 1, rows = 1] = tags.get(key)
      const g = new T.PlaneGeometry(w, h)
      const uv = g.attributes.uv
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          (col + 0.007 + uv.getX(i) * (cols - 0.014)) / 4,
          1 - (row + 0.026 + (1 - uv.getY(i)) * (rows - 0.052)) / 16,
        )
      if (flat) g.rotateX(-PI / 2)
      k.grouped(pose(g, u, y, v, turn), atlas, false)
    },
  }
}

function planter(p, y, color, size = 1) {
  p.pot(0, y + 0.099 * size, 0, 0.108 * size, 0.072 * size, 0.195 * size, color)
  p.pot(0, y + 0.19 * size, 0, 0.097 * size, 0.097 * size, 0.016 * size, 0x544139)
  for (let i = 0; i < 6; i++) {
    const h = (0.19 + 0.052 * Math.sin(i * 4.5)) * size,
      a = i * 2.4
    const x = Math.sin(a) * 0.074 * size,
      z = Math.cos(a) * 0.074 * size
    p.rod([0, y + 0.17 * size, 0], [x, y + 0.19 * size + h, z], size * 0.008, 0x3d673e)
    p.oval(
      x * 1.31,
      y + 0.195 * size + h,
      z * 1.31,
      0.134 * size,
      h * 0.71,
      0.046 * size,
      i % 2 ? 0x5f8443 : 0x365c3d,
      a,
    )
  }
}

function artwork(p, variant, y = 2.1, w = 2.05) {
  p.box(0, y, 0, w, 0.64 * w, 0.068, dark)
  p.box(0, y, 0.038, w - 0.07, 0.64 * w - 0.07, 0.016, cream)
  p.label('sea' + variant, 0, y, 0.049, w - 0.22, 0.64 * w - 0.198)
}

function checkIn(p, wood, accent) {
  p.hit(0, 0, 2.55, 0.82, 1.55)
  p.box(0, 0.5, 0, 2.42, 1, 0.725, accent)
  p.box(0, 0.99, 0, 2.55, 0.087, 0.82, wood)
  p.box(0, 0.117, 0.369, 2.422, 0.056, 0.062, gold)
  for (let i = -14; i <= 14; i++) p.box(i * 0.08, 0.536, 0.376, 0.045, 0.759, 0.056, birch)
  p.box(0, 0.572, 0.422, 1.51, 0.461, 0.062, iron)
  p.label('desk', 0, 0.572, 0.458, 1.47, 0.419)
  p.box(-0.697, 1.057, -0.033, 0.37, 0.047, 0.274, iron)
  p.box(-0.697, 1.219, -0.052, 0.052, 0.349, 0.079, iron)
  p.round(-0.697, 1.397, -0.019, 0.73, 0.433, 0.059, black, 0.019)
  p.label('calendar', -0.697, 1.397, 0.013, 0.683, 0.382)
  p.box(0.083, 1.048, 0.143, 0.47, 0.029, 0.312, 0x854b31)
  p.box(0.08, 1.071, 0.143, 0.428, 0.02, 0.284, cream)
  p.box(0.236, 1.091, 0.168, 0.016, 0.015, 0.21, iron, 0.13)
  p.pot(0.49, 1.133, 0.053, 0.077, 0.078, 0.203, accent)
  for (let i = -1; i <= 1; i++)
    p.rod([0.49, 1.15, 0.052], [0.49 + i * 0.098, 1.365, 0.052 + i * 0.03], 0.011, i ? oak : iron)
  planter(p.at(0.952, -0.055), 1.034, cream, 1.17)
  // Four individually numbered key slots and pegs behind reception.
  p.box(0, 2.045, -0.825, 2.02, 1.526, 0.074, accent)
  for (let i = 0; i < 4; i++) {
    const x = ((i % 2) - 0.5) * 0.95,
      y = i < 2 ? 2.383 : 1.705
    p.box(x, y, -0.758, 0.894, 0.611, 0.087, oak)
    p.box(x, y, -0.708, 0.797, 0.519, 0.025, dark)
    for (let j = -1; j <= 1; j++) {
      p.disc(x + 0.216 * j, y + 0.084, -0.666, 0.03, 0.088, gold)
      if (j === 1 && i > 1) continue
      p.rod([x + 0.216 * j, y + 0.084, -0.646], [x + 0.216 * j, y - 0.055, -0.647], 0.013, gold)
      p.round(x + 0.216 * j, y - 0.075, -0.64, 0.108, 0.139, 0.031, cream, 0.014)
    }
  }
}

function commonRoom(p, kind, accent) {
  p.box(0, 2.731, -0.66, 2.57, 0.698, 0.112, accent)
  p.label(kind, 0, 2.731, -0.598, 2.46, 0.643)
  if (kind === 'dorm') {
    p.hit(0, -0.29, 2.56, 0.85, 2.2)
    p.box(0, 1.124, -0.34, 2.56, 2.211, 0.744, iron)
    for (let i = -2; i <= 2; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 0.493,
          y = j * 0.524 + 0.335
        p.box(x, y, 0.058, 0.474, 0.505, 0.077, (i + j) % 4 === 0 ? accent : cream)
        p.box(x + 0.167, y, 0.102, 0.034, 0.13, 0.032, iron)
        p.box(x - 0.11, y + 0.137, 0.104, 0.141, 0.045, 0.018, gold)
      }
  } else if (kind === 'dorm4') {
    p.hit(0, -0.16, 2.594, 1.071, 1.55)
    p.box(0, 1.391, -0.157, 2.675, 0.102, 1.106, oak)
    for (let i = -1; i <= 1; i++) {
      const x = 0.855 * i
      p.round(x, 0.691, -0.204, 0.822, 1.282, 0.947, cream)
      p.box(x, 1.154, 0.279, 0.735, 0.181, 0.041, iron)
      p.disc(x - 0.234, 1.154, 0.329, 0.061, 0.069, silver)
      p.box(x + 0.133, 1.159, 0.302, 0.19, 0.062, 0.007, 0x70cfcf)
      p.disc(x, 0.643, 0.291, 0.34, 0.091, silver)
      p.disc(x, 0.643, 0.347, 0.292, 0.055, black)
      p.disc(x, 0.643, 0.378, 0.241, 0.018, 0x3b5668)
      p.round(x, 1.508, -0.056, 0.611, 0.141, 0.46, i ? accent : cream)
    }
  } else if (kind === 'dorm2') {
    p.hit(0, 0, 2.58, 1.29, 1.44)
    p.box(0, 0.766, -0.286, 2.527, 0.084, 0.859, birch)
    for (const s of sides) {
      p.box(s * 1.17, 0.376, -0.286, 0.089, 0.755, 0.775, oak)
      const x = 0.63 * s
      p.box(x, 0.811, -0.08, 0.434, 0.022, 0.313, cream)
      p.round(x, 0.445, 0.305, 0.471, 0.092, 0.455, accent)
      p.round(x, 0.723, 0.525, 0.471, 0.555, 0.062, accent)
      for (const a of sides) p.box(x + s * a * 0.193, 0.223, 0.305, 0.045, 0.446, 0.391, iron)
    }
    artwork(p.at(0, -0.649), 1, 1.714, 1.638)
  } else {
    p.hit(0, -0.159, 2.625, 1.128, 1.076)
    p.round(0, 0.229, -0.19, 2.51, 0.376, 0.97, oak)
    p.round(0, 0.802, -0.548, 2.449, 0.75, 0.213, accent, 0.086)
    for (const s of sides) {
      p.round(0.571 * s, 0.489, -0.025, 1.091, 0.206, 0.793, accent, 0.078)
      p.round(s * 1.174, 0.517, -0.095, 0.202, 0.722, 1.036, accent, 0.061)
      p.round(s * 0.789, 0.794, -0.27, 0.482, 0.449, 0.244, s === 1 ? gold : cream, 0.088, 0.23 * s)
    }
    artwork(p.at(0, -0.65), 2, 1.806, 1.46)
  }
}

// fitRoom supplies slab, ceiling, outer walls and the automatic glass front.
export function fitDorm(k, e, m) {
  const kind = e.kind,
    color = wings[kind][5],
    p = frame(k)
  const plaster = m.plaster ?? cream,
    light = m.lit ?? 0xfff2d3,
    wood = m.wood ?? birch
  function partition(q, w, door = false) {
    const h = door ? 1.322 : 3.86,
      y = 3.86 - h / 2
    q.box(0, y, 0, w, h, 0.153, plaster)
    if (door) return
    q.hit(0, 0, w, 0.153, h)
    q.box(0, 0.48, 0, w, 0.935, 0.166, 0xe0ded1)
    q.box(0, 0.96, 0, w, 0.05, 0.196, wood)
    q.box(0, 0.071, 0, w, 0.141, 0.181, color)
  }
  function jamb(q, span, key) {
    partition(q, span, true)
    for (const s of sides) {
      q.box(s * (span / 2 - 0.047), 1.252, 0, 0.119, 2.506, 0.26, wood)
      q.box(s * (span / 2 - 0.047), 0.154, 0, 0.128, 0.304, 0.275, iron)
      q.box(s * (span / 2 - 0.047), 1.255, 0.135, 0.047, 2.49, 0.023, oak)
    }
    q.box(0, 2.491, 0, span + 0.044, 0.115, 0.281, wood)
    q.box(0, 2.991, 0.124, span + 0.303, 0.634, 0.102, iron)
    q.label(key, 0, 2.991, 0.181, span + 0.244, 0.591)
    q.label('exit', 0, 2.934, -0.107, 1.36, 0.347, PI)
    q.box(0, 0.019, 0, span, 0.019, 0.242, gold)
  }
  const rooms = dormRooms(kind)
  const extended = rooms.length > 4
  const extension = extended ? 3.07 : 0
  for (const s of sides) {
    const x = s * 6.4
    const front = rooms[Number(s > 0)],
      rear = rooms[2 + Number(s > 0)],
      extra = rooms[4 + Number(s > 0)]
    jamb(p.at(x, -4.7), 2.176, kind + front.number)
    for (const j of sides) {
      partition(p.at(x + j * 2.543, -4.7), 2.91)
      for (let i = -6; i <= 6; i++) p.box(x + j * 2.543 + i * 0.208, 1.934, -4.59, 0.109, 3.769, 0.067, wood)
    }
    partition(p.at(x, -11.85), 8.047)
    partition(p.at(2.319 * s, -8.69, (-s * PI) / 2), 8.111)
    partition(p.at(2.319 * s, -14.756, (-s * PI) / 2), 0.868)
    jamb(p.at(2.319 * s, -13.5, (-s * PI) / 2), 1.644, kind + rear.number)
    p.box(x, 0.008, -8.282, 8, 0.016, 6.963, wood)
    p.box(x, 0.008, -13.502, 8, 0.016, 3.126, wood)
    if (extra) {
      // Close off only the bedrooms at the old back wall. Keep the middle
      // 4.48 m clear all the way down the corridor to the new doorways.
      partition(p.at(x, -15.189), 8.047)
      const turn = (-s * PI) / 2
      partition(p.at(2.319 * s, -15.549, turn), 0.719)
      jamb(p.at(2.319 * s, extra.z, turn), 1.644, kind + extra.number)
      partition(p.at(2.319 * s, -17.9055, turn), 0.707)
      p.box(x, 0.008, extra.z, 8, 0.016, 2.907, wood)
      for (const j of sides) {
        p.box(x + j * 1.633, 3.73, extra.z, 2.339, 0.118, 0.364, cream)
        p.box(x + j * 1.633, 3.66, extra.z, 2.245, 0.032, 0.297, light)
      }
    }
    // Front room has a ceiling fan and a linear light at each desk bay.
    for (const j of sides) {
      p.box(x + j * 1.956, 3.765, -8.225, 0.395, 0.136, 5.919, iron)
      p.box(x + j * 1.956, 3.694, -8.225, 0.328, 0.017, 5.756, light)
      p.box(x + j * 1.633, 3.73, -13.508, 2.339, 0.118, 0.364, cream)
      p.box(x + j * 1.633, 3.66, -13.508, 2.245, 0.032, 0.297, light)
      for (let n = 0; n < 4; n++) p.box(x + j * 1.397, 3.84, -5.7 - n * 1.676, 2.684, 0.041, 0.021, 0xb5ada2)
    }
    p.pot(x, 3.581, -8.224, 0.057, 0.057, 0.555, iron)
    p.pot(x, 3.282, -8.224, 0.197, 0.129, 0.188, iron)
    for (let j = 0; j < 4; j++) {
      const blade = p.at(x, -8.224, (j * PI) / 2 + 0.144)
      blade.round(0.548, 3.281, 0, 0.847, 0.048, 0.179, birch, 0.021)
    }
    p.box(x, 3.748, -2.47, 7.63, 0.206, 3.626, wood)
    for (let j = -13; j <= 13; j++) p.box(x + j * 0.284, 3.557, -2.47, 0.088, 0.213, 3.566, oak)
    p.box(x, 3.417, -2.47, 6.74, 0.091, 0.316, light)
    for (let i = 0; i < 2; i++) {
      const panel = p.at(s * 2.115, -6.61 - i * 3.836, (-s * PI) / 2)
      artwork(panel, (i + (s < 0 ? 1 : 3)) % 4, 1.916, 2.418)
      panel.box(0, 2.823, 0.011, 2.507, 0.064, 0.105, light)
    }
    p.box(s * 1.789, 0.013, -8.428 - extension / 2, 0.094, 0.025, 13.042 + extension, color)
    p.box(s * 1.654, 0.015, -8.428 - extension / 2, 0.036, 0.027, 13.042 + extension, gold)
  }
  partition(p.at(0, -15.189 - extension), 20.945)
  for (let j = 0; j < (extended ? 5 : 4); j++) {
    p.box(0, 3.761, -2.122 - j * 3.481, 3.929, 0.124, 0.392, iron)
    p.box(0, 3.687, -2.122 - j * 3.481, 3.818, 0.026, 0.327, light)
  }
  for (const [z, text] of [
    [-3.782, 'front'],
    [-7.671, 'corridor'],
    ...(extended ? [[-13.92, 'annex']] : []),
  ]) {
    p.box(0, 3.104, z, 3.657, 0.639, 0.093, color)
    p.label(text, 0, 3.104, z + 0.049, 3.608, 0.606)
    for (const s of sides) p.box(s * 1.66, 3.662, z, 0.046, 0.488, 0.046, iron)
  }
  artwork(p.at(0, -15.056 - extension), Object.keys(wings).indexOf(kind), 2.481, 2.179)
  for (const s of sides) {
    const dir = p.at(s * 1.572, -15.048 - extension)
    dir.box(0, 1.209, 0, 0.131, 2.375, 0.172, wood)
    p.label(kind + rooms.at(s < 0 ? -2 : -1).number, s * 0.779, 1.364, -15.052 - extension, 1.305, 0.402)
    planter(p.at(3.358 * s, -4.031), 0.02, cream, 2.838)
    planter(p.at(1.567 * s, -14.512 - extension), 0.02, color, 2.25)
  }
  checkIn(p.at(dormDesk.x, dormDesk.z), wood, color)
  commonRoom(p.at(8.941, -3.897), kind, color)
}

// Two desk layouts share a keyboard, task lamp, monitor and adjustable chair.
function desk(p, color, compact, variant) {
  const offset = compact ? 0 : -0.217
  p = p.at(offset, 0)
  const w = compact ? 1.704 : 1.338
  const d = compact ? 0.542 : 0.681
  p.box(0, 0.75, 0, w, 0.054, d, birch)
  p.box(0, 0.724, d / 2, 0.99 * w, 0.042, 0.027, oak)
  for (const s of sides) p.box(s * (w / 2 - 0.044), 0.358, 0, 0.056, 0.716, d - 0.08, oak)
  for (let j = 0; j < 3; j++) {
    const x = w / 2 - 0.244
    p.box(x, 0.167 + j * 0.212, 0, 0.34, 0.202, d - 0.063, cream)
    p.box(x, 0.198 + j * 0.212, d / 2 - 0.023, 0.137, 0.02, 0.025, dark)
  }
  const screen = p.at(-0.089, -d / 2 + 0.12)
  screen.box(0, 0.789, 0, 0.194, 0.021, 0.15, black)
  screen.box(0, 0.941, 0, 0.055, 0.304, 0.046, iron)
  screen.round(0, 1.102, 0.034, 0.645, 0.374, 0.046, black, 0.018)
  screen.label(variant % 3 ? 'sea' + (variant % 4) : 'monitor', 0, 1.102, 0.059, 0.613, 0.341)
  screen.box(0.264, 0.93, 0.06, 0.014, 0.005, 0.003, 0x9bc7ae)
  p.box(-0.11, 0.792, 0.124, 0.426, 0.027, 0.139, iron)
  p.label('keys', -0.11, 0.807, 0.124, 0.413, 0.129, 0, true)
  p.round(0.226, 0.79, 0.113, 0.172, 0.016, 0.212, color, 0.007)
  p.oval(0.232, 0.81, 0.108, 0.072, 0.049, 0.104, cream)
  const x = w / 2 - 0.128
  p.pot(x, 0.793, -0.092, 0.091, 0.099, 0.032, silver)
  p.rod([x, 0.802, -0.092], [x - 0.038, 1.141, -0.079], 0.012, iron)
  p.rod([x - 0.038, 1.141, -0.079], [x - 0.143, 1.328, 0.107], 0.011, iron)
  p.pot(x - 0.143, 1.274, 0.107, 0.041, 0.119, 0.145, color)
  p.oval(x - 0.143, 1.197, 0.107, 0.118, 0.055, 0.118, 0xffedba)
  p.pot(0.462, 0.856, 0.164, 0.058, 0.047, 0.142, cream)
  p.pot(0.462, 0.926, 0.164, 0.048, 0.049, 0.004, dark)
  p.box(0.523, 0.869, 0.164, 0.036, 0.053, 0.024, cream)
  for (let j = 0; j < 3; j++)
    p.box(-w / 2 + 0.084 + j * 0.061, 0.92, -0.066, 0.056, 0.29, 0.217, finishes[(j + variant) % 6])
  // Stow seats closer to the table in double rooms to keep the aisle clear.
  const chair = p.at(-0.166, compact ? 0.29 : 0.646)
  chair.round(0, 0.476, 0, 0.452, 0.086, 0.423, color)
  chair.round(0, 0.742, 0.194, 0.442, 0.462, 0.058, color)
  chair.pot(0, 0.267, 0, 0.042, 0.036, 0.359, iron)
  for (let j = 0; j < 5; j++) {
    const leg = chair.at(0, 0, (j * 2 * PI) / 5)
    leg.rod([0, 0.118, 0], [0, 0.061, 0.238], 0.016, iron)
    leg.oval(0, 0.044, 0.238, 0.078, 0.073, 0.068, black)
  }
  chair.box(0, 0.63, 0.246, 0.052, 0.331, 0.037, iron)
}

function bunk(p, bed, loft, variant) {
  const y = loft ? 1.852 : 0.42
  const c = bed.color,
    alt = finishes[(variant + 2) % finishes.length]
  p.hit(0, loft ? 0.208 : 0, 2.15, loft ? 1.46 : 1.054, loft ? 2.516 : 0.892)
  for (const s of sides) {
    for (const j of sides) p.box(s * 1.034, (y + 0.339) / 2, j * 0.474, 0.067, y + 0.339, 0.074, iron)
    p.box(s * 1.028, y + 0.133, 0, 0.082, 0.493, 0.952, birch)
    p.box(0, y, s * 0.491, 2.112, 0.184, 0.082, oak)
  }
  p.box(0, y - 0.024, 0, 2.081, 0.132, 0.979, iron)
  p.round(0, y + 0.138, 0, 2.006, 0.165, 0.933, cream, 0.062)
  p.round(-0.736, y + 0.288, -0.024, 0.408, 0.175, 0.748, cream, 0.091, 0.063)
  p.round(0.282, y + 0.265, 0, 1.435, 0.116, 0.944, c, 0.051)
  p.round(0.353, y + 0.159, 0.444, 1.288, 0.255, 0.086, c, 0.042)
  p.round(-0.342, y + 0.337, 0, 0.173, 0.082, 0.93, 0xeae4d4, 0.038)
  for (let j = 0; j < 4; j++) {
    const x = 0.611 + 0.065 * j
    p.box(x, y + 0.325, 0, 0.034, 0.012, 0.893, j % 2 ? alt : cream)
    p.box(x, y + 0.157, 0.489, 0.034, 0.214, 0.009, j % 2 ? alt : cream)
  }
  p.box(-0.718, y, 0.544, 0.521, 0.172, 0.021, iron)
  p.label('bed' + bed.number, -0.718, y, 0.556, 0.481, 0.139)
  if (loft) {
    // Open slatted guard rail, reading lamp, fixed ladder and privacy curtain.
    for (let j = 0; j < 7; j++)
      p.rod([0.566, j * 0.259 + 0.177, 0.552], [0.997, j * 0.259 + 0.177, 0.552], 0.023, silver)
    for (const u of [0.556, 1.012]) p.rod([u, 0.033, 0.559], [u, y + 0.114, 0.559], 0.03, iron)
    for (const u of [-1, -0.419, 0.261]) p.rod([u, y + 0.073, 0.487], [u, y + 0.514, 0.487], 0.021, iron)
    for (const dy of [0.378, 0.514]) p.rod([-1.017, y + dy, 0.487], [0.291, y + dy, 0.487], 0.027, iron)
    p.box(0, 2.723, -0.445, 2.11, 1.319, 0.066, alt)
    p.rod([-1.05, 3.361, 0.497], [1.05, 3.361, 0.497], 0.024, dark)
    for (const s of sides) {
      p.rod([s * 1.034, 2.142, 0.473], [s * 1.034, 3.359, 0.473], 0.022, iron)
      p.rod([s * 1.034, 3.359, -0.52], [s * 1.034, 3.359, 0.5], 0.022, iron)
    }
    p.rod([-0.962, 2.485, -0.398], [-0.962, 2.485, -0.453], 0.028, iron)
    for (let j = 0; j < 8; j++) {
      const x = 0.987 - j * 0.047
      p.box(x, 2.747, 0.477 + (j % 2) * 0.042, 0.059, 1.207, 0.132, j % 2 ? c : alt)
    }
    p.box(-0.962, 2.485, -0.194, 0.055, 0.047, 0.442, 0xffefbd)
    p.box(0, 0.886, -0.481, 2.06, 1.695, 0.049, 0xdbc095)
    p.box(-0.221, 1.509, -0.346, 1.394, 0.036, 0.267, birch)
    p.box(-0.221, 1.476, -0.221, 1.164, 0.025, 0.046, 0xffefbd)
    p.label('calendar', -0.187, 1.109, -0.449, 1.064, 0.516)
    p.box(0.779, 0.894, -0.027, 0.435, 1.72, 0.742, oak)
    p.box(0.779, 0.98, 0.355, 0.383, 1.458, 0.021, cream)
    p.box(0.923, 0.88, 0.386, 0.021, 0.202, 0.047, iron)
    p.box(0.779, 0.139, 0.355, 0.383, 0.149, 0.023, birch)
    desk(p.at(0, -0.027), c, false, variant)
  } else {
    p.box(0, 0.167, 0, 2.064, 0.332, 0.896, dark)
    for (let i = -1; i <= 1; i++) {
      p.box(0.657 * i, 0.187, 0.459, 0.635, 0.267, 0.053, birch)
      p.box(0.657 * i, 0.232, 0.511, 0.142, 0.024, 0.047, iron)
    }
    const opposite = p.at(0, bed.deskOffset, PI)
    opposite.hit(0, 0.133, 1.704, 0.846, 1.413)
    desk(opposite, c, true, variant)
    opposite.box(0, 1.847, -0.241, 1.62, 0.044, 0.272, birch)
    opposite.label('calendar', 0, 1.552, -0.231, 1.346, 0.435)
    for (let i = 0; i < 9; i++) {
      const h = 0.258 + 0.072 * Math.sin(i * 12.31)
      opposite.box(-0.685 + i * 0.068, 1.874 + h / 2, -0.191, 0.061, h, 0.168, finishes[(i + variant) % 6])
    }
    artwork(p.at(0, -0.5), variant % 4, 1.698, 1.714)
    p.rod([-1.02, 1.254, -0.587], [-1.02, 1.248, -0.135], 0.018, iron)
    p.pot(-1.02, 1.203, -0.132, 0.054, 0.115, 0.128, c)
  }
}

function cabinet(p, color) {
  p.hit(0, 0, 1.601, 0.621, 2.517)
  p.box(0, 1.265, 0, 1.574, 2.51, 0.568, dark)
  for (const s of sides) {
    const x = s * 0.381
    p.box(x, 1.076, 0.285, 0.741, 2.023, 0.051, birch)
    p.box(x, 2.297, 0.285, 0.741, 0.383, 0.051, cream)
    p.box(s * 0.105, 1.174, 0.328, 0.026, 0.354, 0.056, iron)
    for (let j = 0; j < 5; j++) p.box(x, 0.292 + j * 0.047, 0.312, 0.341, 0.018, 0.012, dark)
    p.round(x, 2.688, -0.028, 0.666, 0.336, 0.427, s === 1 ? color : 0xb07f52, 0.05)
    p.box(x, 2.715, 0.196, 0.26, 0.066, 0.029, cream)
  }
}

function nook(p, color) {
  p.hit(0, 0, 2.197, 1.063, 1.062)
  p.box(0, 0.196, 0, 2.069, 0.343, 0.963, oak)
  p.round(0, 0.424, 0.089, 2.034, 0.166, 0.775, color, 0.068)
  p.round(0, 0.684, -0.357, 2.026, 0.611, 0.206, color, 0.083)
  for (const j of sides) {
    p.round(j * 0.844, 0.707, -0.074, 0.401, 0.421, 0.279, j === 1 ? cream : gold, 0.09, 0.117 * j)
    p.box(j * 0.982, 0.528, 0, 0.072, 0.373, 0.933, birch)
  }
  // Small plush cat on the reading bench.
  p.oval(0.29, 0.663, 0.02, 0.292, 0.349, 0.254, cream)
  p.oval(0.29, 0.894, 0.044, 0.339, 0.29, 0.288, 0xc79258)
  for (const j of sides) {
    p.pot(0.29 + j * 0.111, 1.017, 0.059, 0.007, 0.069, 0.145, 0xc79258)
    p.oval(0.29 + j * 0.058, 0.911, 0.18, 0.024, 0.037, 0.019, iron)
    p.oval(0.29 + j * 0.052, 0.864, 0.181, 0.103, 0.078, 0.054, cream)
    p.oval(0.29 + j * 0.093, 0.566, 0.111, 0.112, 0.103, 0.165, 0xc79258)
  }
  p.oval(0.29, 0.881, 0.208, 0.035, 0.024, 0.019, 0x9d5043)
  p.box(0, 1.331, -0.343, 2.064, 0.06, 0.339, oak)
  for (let j = 0; j < 8; j++) {
    const h = 0.305 + 0.048 * Math.cos(j * 2)
    p.box(j * 0.079 - 0.824, 1.364 + h * 0.5, -0.328, 0.073, h, 0.191, finishes[j % 6])
  }
  planter(p.at(0.75, -0.363), 1.361, cream, 1.31)
  p.label('calendar', -0.117, 2.047, -0.444, 1.597, 0.649)
}

function curio(p, name, color) {
  p.hit(0, 0, 1.579, 0.659, 1.39)
  p.box(0, 0.492, 0, 1.487, 0.906, 0.578, oak)
  p.box(0, 0.96, 0, 1.572, 0.084, 0.67, birch)
  for (const s of sides) {
    p.box(s * 0.357, 0.483, 0.297, 0.678, 0.81, 0.051, cream)
    p.box(s * 0.083, 0.683, 0.334, 0.024, 0.171, 0.03, iron)
  }
  p.box(0, 1.012, 0, 1.183, 0.018, 0.483, color)
  if (name === objects[0]) {
    p.box(0, 1.068, 0, 0.849, 0.094, 0.436, dark)
    p.box(0, 1.116, 0, 0.788, 0.014, 0.389, 0x31535d)
    p.box(0, 1.303, -0.211, 0.855, 0.442, 0.046, oak)
    p.box(0, 1.304, -0.181, 0.787, 0.386, 0.026, 0xf7e2c9)
    for (let j = -1; j <= 1; j++) {
      const shell = p.at(j * 0.248, -0.061)
      const hue = [0xefad8f, 0xfff3dc, 0xd29261][j + 1]
      shell.oval(0, 1.266, -0.046, 0.195, 0.183, 0.079, hue)
      for (let i = -3; i <= 3; i++)
        shell.rod(
          [0, 1.188, -0.015],
          [Math.sin(i * 0.262) * 0.117, 1.229 + Math.cos(i * 0.262) * 0.127, -0.009],
          0.013,
          i % 2 ? hue : cream,
        )
      shell.oval(0, 1.158, 0.131, 0.153, 0.071, 0.086, j === 1 ? gold : cream)
    }
  } else if (name === objects[1]) {
    p.round(0, 1.219, 0, 0.631, 0.393, 0.255, 0xb2693f)
    p.round(0, 1.214, 0.121, 0.582, 0.334, 0.037, cream, 0.017)
    p.box(-0.097, 1.215, 0.143, 0.325, 0.239, 0.017, iron)
    for (let i = -5; i <= 5; i++) p.box(-0.097, 1.213 + i * 0.02, 0.153, 0.312, 0.008, 0.01, gold)
    for (const j of sides) p.disc(0.163 + 0.064 * j, 1.163, 0.174, 0.051, 0.064, black)
    p.box(0.163, 1.285, 0.155, 0.209, 0.043, 0.024, 0x235765)
    for (let j = 0; j < 9; j++)
      p.box(0.079 + j * 0.021, 1.283, 0.172, 0.005, j % 2 ? 0.018 : 0.029, 0.004, cream)
    p.box(0.112, 1.286, 0.176, 0.009, 0.047, 0.004, 0xbe5425)
    for (const j of sides) p.disc(0.163 + 0.064 * j, 1.163, 0.211, 0.035, 0.009, silver)
    p.rod([-0.182, 1.358, 0], [-0.434, 1.82, 0], 0.007, silver)
    p.oval(-0.434, 1.82, 0, 0.026, 0.026, 0.026, iron)
  } else if (name === objects[2]) {
    p.round(0, 1.167, 0, 0.454, 0.267, 0.174, iron, 0.028)
    p.round(0, 1.291, 0.004, 0.468, 0.072, 0.179, silver, 0.016)
    p.round(0.039, 1.341, 0, 0.184, 0.075, 0.146, black, 0.018)
    p.pot(-0.144, 1.335, 0, 0.042, 0.042, 0.033, black)
    for (const [d, r, c] of [
      [0.101, 0.117, silver],
      [0.138, 0.105, iron],
      [0.173, 0.11, black],
      [0.186, 0.09, 0x193c50],
    ])
      p.disc(0.036, 1.167, d, r, 0.041, c)
    p.oval(0.064, 1.205, 0.211, 0.052, 0.031, 0.008, 0xa7cdd2)
    p.box(-0.321, 1.034, 0.087, 0.162, 0.026, 0.183, cream, 0.17)
    p.box(-0.309, 1.052, 0.072, 0.126, 0.012, 0.126, color, 0.17)
    p.pot(0.369, 1.101, 0.087, 0.061, 0.061, 0.155, black)
    p.pot(0.369, 1.101, 0.087, 0.064, 0.064, 0.109, gold)
    p.pot(0.369, 1.187, 0.087, 0.023, 0.023, 0.03, iron)
  } else if (name === objects[3]) {
    p.round(0, 1.063, 0, 0.74, 0.083, 0.275, dark, 0.01)
    for (const s of sides) p.box(0.178 * s, 1.157, 0, 0.03, 0.151, 0.038, gold)
    for (let i = 0; i < 5; i++)
      p.round(
        0,
        1.21 + i * 0.025,
        0,
        0.525 + i * 0.053,
        0.031,
        0.129 + i * 0.012,
        i < 3 ? color : cream,
        0.01,
      )
    p.rod([0, 1.32, 0], [0, 1.844, 0], 0.011, oak)
    for (let j = 0; j < 19; j++) {
      const w = 0.014 * (19 - j)
      p.box(-w / 2 - 0.019, 1.368 + 0.022 * j, 0, w, 0.024, 0.019, cream)
      if (j < 15)
        p.box(w / 2 + 0.018, 1.365 + 0.021 * j, 0, w * 0.961, 0.023, 0.021, j > 11 ? 0xb35837 : 0xe2cc9e)
    }
    p.box(0.07, 1.824, 0, 0.139, 0.054, 0.029, 0xa2392f)
  } else if (name === personal[0]) {
    for (const s of sides) p.box(-0.196 + s * 0.239, 1.158, 0, 0.024, 0.257, 0.279, iron)
    for (let j = 0; j < 7; j++) {
      const h = 0.273 + Math.sin(j * 1.74) * 0.061
      const x = -0.389 + j * 0.065
      p.box(x, 1.021 + h / 2, 0, 0.058, h, 0.233, finishes[j % 6])
      p.box(x, 1.082, 0.119, 0.056, 0.015, 0.012, cream)
    }
    planter(p.at(0.306, 0), 1.022, cream, 1.191)
  } else if (name === personal[1]) {
    p.pot(-0.238, 1.219, 0, 0.118, 0.121, 0.393, cream)
    p.pot(-0.238, 1.402, 0, 0.074, 0.118, 0.093, silver)
    p.pot(-0.238, 1.488, 0, 0.08, 0.08, 0.086, color)
    p.rod([-0.33, 1.387, 0], [-0.436, 1.295, 0], 0.026, dark)
    p.rod([-0.436, 1.295, 0], [-0.33, 1.126, 0], 0.023, dark)
    for (const j of sides) {
      p.pot(0.172 + 0.131 * j, 1.122, 0.062, 0.082, 0.067, 0.196, cream)
      p.pot(0.172 + 0.131 * j, 1.224, 0.062, 0.067, 0.067, 0.006, dark)
      p.rod([0.266 + 0.131 * j, 1.182, 0.062], [0.286 + 0.131 * j, 1.098, 0.062], 0.024, cream)
    }
  } else {
    p.round(0, 1.239, 0, 0.742, 0.416, 0.379, color, 0.076)
    p.round(0, 1.214, 0.206, 0.269, 0.22, 0.043, birch, 0.018)
    for (const j of sides) {
      p.round(0.215 * j, 1.243, 0, 0.057, 0.425, 0.395, dark, 0.017)
      p.rod([j * 0.215, 1.411, 0], [j * 0.109, 1.535, 0], 0.019, dark)
      p.box(j * 0.215, 1.342, 0.201, 0.071, 0.068, 0.031, gold)
    }
    p.rod([-0.109, 1.535, 0], [0.109, 1.535, 0], 0.024, dark)
  }
}

function dormWindow(p, color) {
  p.box(0, 2.103, 0, 2.366, 1.611, 0.113, iron)
  p.label('view', 0, 2.103, 0.064, 2.277, 1.536)
  p.box(0, 1.283, 0.082, 2.519, 0.09, 0.289, birch)
  for (const s of sides) {
    p.box(0.528 * s, 2.092, 0.082, 0.035, 1.571, 0.048, iron)
    for (let j = 0; j < 7; j++) {
      const v = j % 2 === 0 ? 0.13 : 0.17
      p.round(s * (0.934 + j * 0.054), 1.919, v, 0.091, 2.201, 0.141, j % 2 ? color : 0xabb8b7, 0.024)
    }
    p.rod([s * 1.268, 3.039, -0.052], [s * 1.268, 3.039, 0.194], 0.025, gold)
  }
  p.box(0, 2.491, 0.083, 2.279, 0.041, 0.042, iron)
  p.rod([-1.339, 3.039, 0.177], [1.339, 3.039, 0.177], 0.023, dark)
  planter(p.at(0.755, 0.152), 1.329, cream, 1.099)
  // Wall-mounted air conditioning with a louvred air outlet.
  p.round(0, 3.441, 0.132, 1.378, 0.412, 0.338, cream, 0.062)
  p.box(0.47, 3.47, 0.304, 0.17, 0.029, 0.012, iron)
  p.box(0, 3.319, 0.287, 1.128, 0.114, 0.033, iron)
  for (let j = -1; j <= 1; j++) p.box(0, 3.318 + 0.032 * j, 0.312, 1.106, 0.011, 0.033, silver)
}

function hangingClothes(p, color) {
  p.box(0, 2.288, 0, 0.906, 0.135, 0.116, birch)
  for (let i = -1; i <= 1; i++) {
    const shirt = p.at(0.248 * i, 0.141 - i * 0.041, i * 0.35)
    shirt.rod([0, 2.288, -0.169], [0, 2.288, 0.131], 0.022, gold)
    shirt.pot(0, 2.182, 0.085, 0.029, 0.049, 0.168, silver)
    for (const s of sides) shirt.rod([0, 2.19, 0.085], [s * 0.247, 2.043, 0.085], 0.014, dark)
    const c = i === 0 ? color : i === 1 ? 0x9da7a4 : cream
    shirt.round(0, 1.718, 0.088, 0.358, 0.716, 0.107, c, 0.052)
    shirt.round(0, 1.966, 0.088, 0.591, 0.176, 0.146, c, 0.052)
    shirt.round(-0.069, 1.91, 0.171, 0.089, 0.105, 0.021, 0xd8d5c9, 0.009)
    for (let j = 0; j < 3; j++) shirt.disc(0.053, 1.979 - j * 0.073, 0.146, 0.011, 0.018, cream)
  }
}

export function furnishDorm(k, kind, s) {
  // createInteriors positions furniture templates at (±6.4, .017, -10.125).
  const p = frame(k, -6.4 * s, 10.125)
  const rooms = dormRooms(kind).filter((room) => room.side === s)
  const front = rooms[0], color = wings[kind][5]
  for (const r of rooms) {
    for (const bed of r.beds) {
      const { x, z, angle } = bed.frame
      bunk(p.at(x, z, angle), bed, r.capacity === 3, r.variant + bed.number)
    }
    const obj = r.object
    curio(p.at(obj.x, obj.z, obj.angle), obj.name, color)
  }
  const { x, z, angle } = front.nook
  nook(p.at(x, z, angle), color)
  cabinet(p.at(2 * front.x - front.object.x, -11.413), color)
  cabinet(p.at(front.x - 2.038, -5.132, PI), finishes[front.variant])
  cabinet(p.at(front.x + 2.038, -5.132, PI), color)
  artwork(p.at(front.object.x, -11.715), front.variant, 2.381, 1.988)
  hangingClothes(p.at(front.x + 2.942 * s, -11.69), color)
  const runner = p.at(front.x, -8.303)
  runner.box(0, 0.007, 0, 2.417, 0.012, 3.658, color)
  runner.label('rug', 0, 0.017, 0, 2.206, 3.459, 0, true)
  for (const side of sides) {
    for (let j = 0; j < 4; j++) runner.box(0, 0.021, side * (1.232 + j * 0.142), 2.199, 0.004, 0.032, color)
    for (let j = 0; j < 22; j++)
      runner.box((j - 10.5) * 0.108, 0.009, side * 1.865, 0.046, 0.01, 0.082, cream)
  }
  for (const room of rooms.slice(1)) {
    const newBay = room.z < -15.19
    const centre = room.z - (newBay ? 0 : 0.01)
    dormWindow(p.at(s * 10.338, centre, (-s * PI) / 2), newBay ? room.beds[0].color : color)
    twinLockers(p, s, centre, newBay ? 1.08 : 1.164)
  }
}

// A pair of full-height lockers flank the inner corner of a twin room.
function twinLockers(p, s, centre, offset) {
  for (const j of sides) {
    const locker = p.at(s * 3.285, centre + offset * j, j > 0 ? PI : 0)
    locker.hit(0, 0, 1.091, 0.716, 2.342)
    locker.box(0, 1.174, 0, 1.066, 2.336, 0.686, oak)
    for (const a of sides) {
      locker.box(a * 0.246, 1.161, 0.346, 0.479, 2.226, 0.047, cream)
      locker.box(a * 0.069, 1.028, 0.395, 0.027, 0.249, 0.057, iron)
    }
  }
}
