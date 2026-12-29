// WGS84 metric plan from tools/huajiachi.py. Architectural details follow the
// university's photo gallery (sources in meta) with estimated heights and bays.
import * as T from 'three'
import { canvasMap, local, random, PI } from '../kit.js'
import { sculpture } from './steeds.js'
import { courtFor } from '../court.js'
import data from './huajiachi.json' with { type: 'json' }

const court = courtFor(data.sports.find((s) => s.kind === 'basketball'))
const stops = [
  ['西门 · 凯旋路', -427, -165, 1.396, undefined, 0.048, 'west'],
  ['植物园', -375, -198, 0, undefined, -0.02, 'garden'],
  ['紫藤长廊', -333, -179, PI - 0.076, undefined, -0.066, 'wisteria'],
  ['阡陌之舞', -252, -246, -0.41, undefined, -0.121, 'farm'],
  ['中心大楼', -26, -273, -0.093, undefined, 0.085, 'center'],
  ['和平岛', -31.73, -216, -2.897, undefined, -0.05, 'island'],
  ['图书馆', 68, -259, 2.68, undefined, 0.212, 'library'],
  ['奋进广场', -26, -288, 0.137, undefined, 0.097, 'plaza'],
  ['篮球场', ...court.start, undefined, -0.054, 'basketball'],
  ['西大楼', -92, -231, -0.137, undefined, 0.218, 'brick'],
  ['东大楼', 44, -236, 0.167, undefined, 0.218, 'east'],
]

const clearings = [
  [77, -250, 13],
  [-410, -168, 16],
  [-392, -171, 10],
  [-379, -174, 9],
  [-366, -178, 10],
  [-357, -181, 9],
  [-375, -208, 9],
  [-375, -219, 6],
  [-375, -231, 7],
  [-375, -242, 7],
  [-26, -259, 7],
  [-26, -277, 20],
  [-26, -303, 34],
  [-26, -324, 25],
  [-26, -344, 16],
  [-31, -216, 7],
  [-35, -201, 9],
  [-41, -193, 8],
  [-90, -243, 14],
  [44, -248, 14],
  [44.5, -256, 11],
  [-91, -250, 11],
  [-254, -276, 54],
  [-254, -307, 42],
  ...stops.map(([, x, z]) => [x, z, 7]),
  ...Array.from({ length: 13 }, (_, i) => [-332.3 + i * 0.76, -174 + i * 10, 7]),
]

const pale = 0xe8e1ce,
  dark = 0x383b39,
  ink = 0x282a2c,
  bronze = 0x66402c,
  sides = [-1, 1]

// Use a local reference frame for the masonry, ironwork and collision hull.
function frame(kit, x, z, a = 0) {
  const point = (u, v) => local(x, z, a, u, v)
  function box(u, y, v, w, h, d, material, tint, cast) {
    const [X, Z] = point(u, v)
    kit.box(X, y, Z, w, h, d, material, a, tint, cast)
  }
  function wall(u, v, w, d, h) {
    const [X, Z] = point(u, v)
    kit.obstacle(X, Z, w, d, a, h)
  }
  function label(str, u, y, v, w, h, style = 'white') {
    const [X, Z] = point(u, v)
    kit.sign(str, X, y, Z, w, h, a, style)
  }
  return { box, wall, point, label }
}

// Colour instances share one low-poly mesh per location, including petals,
// branch tips, vines, clipped shrubs and lily pads.
function garden(name, detail = 0) {
  const parts = []
  function add(x, y, z, rx, ry, rz, tint, rot = 0, lean = 0) {
    parts.push([x, y, z, rx, ry, rz, tint, rot, lean])
  }
  function finish() {
    const leaves = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, detail),
      new T.MeshLambertMaterial({ flatShading: true }),
      parts.length,
    )
    const m = new T.Object3D()
    parts.forEach(([x, y, z, w, h, d, tint, rot, lean], i) => {
      m.position.set(x, y, z)
      m.rotation.set(0, rot, lean, 'YXZ')
      m.scale.set(w, h, d)
      m.updateMatrix()
      leaves.setMatrixAt(i, m.matrix)
      leaves.setColorAt(i, new T.Color(tint))
    })
    leaves.name = name
    leaves.receiveShadow = leaves.castShadow = true
    return leaves
  }
  return { add, finish }
}

function westGate(kit) {
  const rot = -1.457
  const { box, point, wall } = frame(kit, -410.7, -168.1, rot)
  // The older west entrance at 268 Kaixuan Rd has a flush, gridded granite
  // header, a deep central passage and two smaller side portals.
  function granite(x, y, w, h, d, cols, rows) {
    box(x, y, 0, w, h, d, 0x9f9d97)
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        box(
          x + w * ((i + 0.5) / cols - 0.5),
          y + h * ((j + 0.5) / rows - 0.5),
          0,
          w / cols - 0.022,
          h / rows - 0.022,
          d + 0.055,
          kit.stone,
          (i + j) % 3 ? 0xfbf3e9 : 0xeee9df,
        )
      }
  }
  granite(0, 8.8, 16, 3.6, 4.5, 16, 4)
  box(0, 10.66, 0, 16.32, 0.18, 4.82, 0xaaa397)
  box(0, 10.8, 0, 16.5, 0.12, 4.95, 0xeae3d6)
  for (let i = -5; i <= 5; i++) box(i, 6.96, 0, 0.039, 0.08, 4.4, dark)
  for (let i = -2; i <= 2; i++) box(0, 6.95, i, 10.9, 0.06, 0.027, dark)
  for (const side of sides) {
    const u = side * 6.75
    granite(u, 3.5, 2.5, 7, 4.5, 3, 8)
    wall(u, 0, 2.5, 4.5, 10.8)
    granite(side * 10.1, 5.85, 4.2, 1.7, 3.2, 4, 2)
    granite(side * 11.6, 2.5, 1.2, 5, 3.2, 1, 5)
    wall(side * 11.6, 0, 1.2, 3.2, 7)
    for (let j = 0; j < 6; j++) box(side * (8.3 + j * 0.65), 6.1, 1.7, 0.14, 0.45, 0.26, 0xb2aeaa)
    // Sliding gates stowed along the jambs
    for (let j = 0; j < 21; j++) box(side * 5.39, 2.04, -2 + j * 0.2, 0.068, 3.97, 0.04, ink)
    for (const y of [0.32, 0.55, 3.21, 3.58]) box(side * 5.39, y, 0, 0.095, 0.073, 4.05, ink)
    box(side * 13.9, 0.51, 0, 3.6, 1.02, 1.1, kit.stone)
    for (let j = 0; j < 18; j++) box(side * (12.3 + j * 0.2), 1.79, 0, 0.045, 1.7, 0.05, dark)
  }
  for (const [text, u, y, w, h, bg, fg] of [
    ['浙江大学', 0, 8.79, 9.5, 2.32, null, '#2d2b30'],
    ['凯旋路 268', 6.66, 4, 1.29, 0.52, '#173e70', '#faf5e7'],
    ['华家池校区', -6.64, 4, 1.57, 0.73, '#c5a364', '#372816'],
  ]) {
    const [x, z] = point(u, 2.318)
    if (!bg) {
      const texture = canvasMap(1536, 384, (g) => {
        g.font = 'bold 337px KaiTi,STKaiti,SimSun,serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.shadowOffsetY = 11
        g.shadowBlur = 8
        g.shadowColor = '#41353294'
        g.fillStyle = fg
        ;[...text].forEach((ch, i) => g.fillText(ch, 192 + 384 * i, 190))
      })
      const plaque = kit.mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
        false,
      )
      plaque.position.set(x, y, z)
      plaque.rotation.y = rot
    } else
      kit.poster(x, y, z, w, h, rot, (g, W, H) => {
        g.fillStyle = bg
        g.fillRect(0, 0, W, H)
        g.fillStyle = fg
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.font = 'bold ' + Math.floor((W / text.length) * 0.84) + 'px SimSun, serif'
        g.fillText(text, W / 2, H / 2)
      })
  }
  // Security booth and blue awning inside the gate, off the traffic lane.
  box(-7.2, 1.37, -6, 3.2, 2.74, 3.7, 0xf3eee1)
  box(-7.2, 1.87, -6, 3.3, 1.32, 3.8, kit.glass)
  box(-7.2, 2.79, -6, 3.6, 0.26, 4, 0x325577)
  wall(-7.2, -6, 3.3, 3.8, 3)
  box(9.25, 2.8, 2.6, 3.6, 0.32, 3.6, 0x20539e)
  for (const i of sides)
    for (const j of sides) box(9.25 + 1.62 * i, 1.36, 2.6 + 1.62 * j, 0.05, 2.72, 0.05, pale)
  const [x, z] = point(9.25, 2.6)
  kit.grouped(
    new T.ConeGeometry(2.54, 1.22, 4).rotateY(rot + PI / 4).translate(x, 3.55, z),
    new T.MeshLambertMaterial({ color: 0x285cad }),
  )
  box(0, 0.012, 0, 25, 0.033, 11, 0xb8b3a7)
}

function botanicalGarden(kit, scene, rand) {
  const { box, wall, label } = frame(kit, -375, -209)
  const plants = garden('植物园 · 藤蔓与林下花境')
  box(0, 3.56, 0, 6.4, 0.72, 0.72, kit.stone, 0xb7b796)
  label('植物园', 0, 3.55, 0.42, 3.9, 0.59, 'gold')
  for (const side of sides) {
    box(2.41 * side, 1.74, 0, 0.64, 3.48, 0.68, kit.stone)
    box(2.41 * side, 3.07, 0, 1, 0.23, 0.99, pale)
    wall(2.41 * side, 0, 0.64, 0.68, 3.6)
    for (let i = 0; i < 20; i++) box(side * (2.8 + i * 0.18), 1.46, 0, 0.052, 2.92, 0.071, dark)
    for (let i = 0; i < 5; i++) {
      const x = -375 + side * 2.4,
        z = -214 - i * 6
      kit.cylinder(x, 1.43, z, 0.036, 0.065, 2.9, dark, 8)
      kit.box(x, 2.83, z, 0.7, 0.12, 0.62, dark)
      kit.box(x, 2.53, z, 0.4, 0.49, 0.4, 0xffebaf)
    }
    for (let i = 0; i < 170; i++) {
      const x = -375 + side * (2.7 + rand() * 5),
        z = -208 - rand() * 34
      plants.add(
        x,
        0.56,
        z,
        0.52 + rand(),
        0.6 + rand() * 0.37,
        0.78,
        rand() > 0.4 ? 0x57773c : 0x296238,
        rand() * 6,
      )
      if (i % 2) plants.add(x, 1.08, z, 0.23, 0.18, 0.24, rand() > 0.5 ? 0xf4b8c0 : 0xf4dc7c)
    }
  }
  for (let i = 0; i < 80; i++) {
    plants.add(
      -375 + rand() * 9 - 4.5,
      4.08 + rand() * 0.3,
      -209 + rand() - 0.5,
      0.48 + rand() * 0.65,
      0.43 + rand() * 0.45,
      0.65,
      rand() > 0.5 ? 0x46762d : 0x325226,
      rand() * 6,
    )
  }
  // Small stone bust on an inscribed plinth at the end of the garden walk.
  box(0, 0.92, -32, 1.46, 1.84, 1.4, kit.stone)
  box(0, 1.1, -31.28, 1.02, 0.8, 0.07, dark)
  label('植物园', 0, 1.1, -31.21, 0.9, 0.25, 'gold')
  wall(0, -32, 1.46, 1.4, 3.4)
  plants.add(-375, 2.15, -241, 1, 0.58, 0.46, 0x737b6d)
  plants.add(-375, 2.88, -241, 0.36, 0.54, 0.39, 0x999c88)
  scene.add(plants.finish())
}

export const huajiachi = {
  id: 'huajiachi',
  name: '华家池校区',
  data,
  stops,
  clearings,
  decks: [
    { center: local(-332.3, -174.1, 0.076, 0, 62.5), w: 5.15, d: 125, y: 0.059, angle: 0.076 },
    { center: [-34.5, -205], w: 3.95, d: 10, y: 0.074, angle: Math.atan2(-4, 16) },
  ],
  build(kit, scene, detailed) {
    const rand = random(1934)
    westGate(kit)
    botanicalGarden(kit, scene, rand)
    causeway(kit, scene, rand)
    island(kit, scene, rand)
    teachingWings(kit, scene, detailed)
    forecourt(kit, scene, rand)
    demonstrationPlots(kit, scene, rand)
    sculpture(kit, scene)
  },
}

// Two locally painted cutout textures, shared across the whole 125 m gallery.
// The compound leaflets and pendant racemes use separate, crossed cards.
function wisteria(scene) {
  const rng = random(3506)
  const leaves = canvasMap(512, 512, (g) => {
    for (let stem = 0; stem < 41; stem++) {
      g.save()
      g.translate(254 + (rng() - 0.5) * 184, 140 + rng() * 123)
      g.rotate((rng() - 0.5) * 4.5)
      const size = 0.58 + rng() * 0.52
      g.scale(size, size)
      g.lineWidth = 2.3
      g.strokeStyle = '#705934'
      g.beginPath()
      g.moveTo(0, 0)
      g.quadraticCurveTo(-25, 106, 12, 206)
      g.stroke()
      const tone = 80 + Math.floor(rng() * 61)
      for (let i = 0; i < 7; i++)
        for (const side of sides) {
          g.save()
          g.translate(-11 + i * i * 0.55, 14 + i * 29 + rng() * 10)
          g.rotate(side * (0.55 + rng() * 0.9))
          g.scale(0.73 + rng() * 0.48, 0.65 + rng() * 0.5)
          g.fillStyle = 'rgb(' + Math.floor(tone * 0.66) + ',' + tone + ',33)'
          g.beginPath()
          g.moveTo(0, 0)
          g.bezierCurveTo(17, 22, 18, 37, 0, 60)
          g.bezierCurveTo(-20, 42, -15, 21, 0, 0)
          g.fill()
          g.fillStyle = '#b6d17448'
          g.beginPath()
          g.moveTo(0, 0)
          g.bezierCurveTo(17, 22, 18, 37, 0, 60)
          g.fill()
          g.restore()
        }
      g.restore()
    }
  })
  const bloom = canvasMap(192, 512, (g) => {
    g.fillStyle = '#66542b'
    g.fillRect(95, 0, 3, 473)
    for (let i = 0; i < 92; i++) {
      const t = i / 92
      const w = 1 - t * 0.72
      const x = 96 + Math.sin(i * 2.4) * w * (24 + rng() * 46)
      const y = 468 - t * 404
      g.save()
      g.translate(96 + (x - 96) * (1 - w + 0.26), y)
      g.rotate(Math.sin(i) * 0.75)
      g.scale(0.32 + t * 0.93, 0.32 + t * 0.93)
      for (const [a, b, rx, ry, tint] of [
        [0, 8, 13, 21, '#8a67c2'],
        [-11, 4, 11, 15, '#c4a0ec'],
        [11, 3, 10, 16, '#ac88e1'],
        [0, -6, 21, 13, i % 3 ? '#e1b9f1' : '#f4d9ff'],
        [0, 1, 6, 4, '#ebd497'],
      ]) {
        g.fillStyle = tint
        g.beginPath()
        g.ellipse(a, b, rx, ry, 0, 0, 2 * PI)
        g.fill()
      }
      g.restore()
    }
  })
  function batch(map, name) {
    const matrices = [],
      object = new T.Object3D()
    function add(x, y, z, w, h, yaw, pitch, lean = 0) {
      object.position.set(x, y, z)
      object.rotation.set(pitch, yaw, lean, 'YXZ')
      object.scale.set(w, h, 1)
      object.updateMatrix()
      matrices.push(object.matrix.clone())
    }
    function finish() {
      const m = new T.MeshLambertMaterial({
        map,
        side: T.DoubleSide,
        alphaTest: 0.36,
        emissive: map === leaves ? 0x0c1703 : 0x331652,
      })
      const mesh = new T.InstancedMesh(new T.PlaneGeometry(), m, matrices.length)
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
      mesh.castShadow = mesh.receiveShadow = true
      mesh.name = name
      scene.add(mesh)
    }
    return { add, finish }
  }
  return [batch(leaves, '紫藤 · 羽状复叶'), batch(bloom, '紫藤 · 总状花序')]
}

// Tangled vines spill over a permeable concrete pergola. The path is aligned
// with OSM bridge 338125073. Its clear span is wide enough for a bicycle.
function causeway(kit, scene, rand) {
  const { box, point, wall } = frame(kit, -332.3, -174.1, 0.076)
  const [leaves, flowers] = wisteria(scene)
  const bark = new T.MeshLambertMaterial({ color: 0x61442f })
  box(0, 0.032, 62.5, 5.15, 0.054, 125, kit.stone)
  for (const s of sides) {
    box(s * 2.27, 3.31, 62.5, 0.33, 0.29, 125, 0xbcb6a2)
    box(s * 2.46, 0.27, 62.5, 0.18, 0.44, 125, 0x948f83)
    wall(s * 2.34, 62.5, 0.34, 125, 3.5)
  }
  for (let i = 0; i <= 30; i++) {
    const v = i * 4.12 + 0.65
    box(0, 3.54, v, 5.8, 0.24, 0.28, 0xccc6b7)
    for (const s of sides) {
      box(s * 2.27, 1.65, v, 0.28, 3.24, 0.29, kit.stone)
      box(s * 2.2, 0.62, v + 1.73, 0.59, 0.14, 3.17, 0xa6a59a)
      box(s * 2.2, 0.34, v + 1.71, 0.41, 0.58, 0.29, kit.stone)
      // Tubular vines wrap around the pillars and branch along the crossbars.
      for (let strand = 0; strand < 2; strand++) {
        const path = []
        for (let j = 0; j <= 14; j++) {
          const a = j * (strand ? 0.74 : 0.52) + i * 0.62 + strand * 2
          const [x, z] = point(s * (2.27 + Math.sin(a) * 0.26), v + Math.cos(a) * 0.26)
          path.push(new T.Vector3(x, 0.1 + j * 0.242, z))
        }
        const [x, z] = point(s * (strand ? 3.08 : 0.68), v + 0.36)
        path.push(new T.Vector3(x, 3.8, z))
        kit.grouped(
          new T.TubeGeometry(new T.CatmullRomCurve3(path), 22, strand ? 0.038 : 0.075, 6, false),
          bark,
        )
      }
    }
  }
  for (let i = 0; i < 155; i++) {
    const v = i * 0.8 + 0.17
    if (i % 5) box(0, 3.55, v, 5.6, 0.14, 0.14, 0xb9b79e)
    for (let n = 0; n < 10; n++) {
      const u = (n - 4.5) * 0.64 + rand() * 0.52 - 0.26
      const [x, z] = point(u, v + rand() * 0.63)
      const y = 3.88 + rand() * 0.19 - 0.035 * Math.abs(u)
      const a = rand() * PI
      leaves.add(x, y, z, 1.55 + rand() * 0.59, 1.57, a, PI / 2 + rand() * 0.48 - 0.24)
      leaves.add(x, y, z, 1.81, 1.12 + rand() * 0.57, a + 1.25, rand() * 0.67 - 0.33)
    }
    for (let j = 0; j < 13; j++) {
      const u = (j % 2 ? 1 : -1) * (0.26 + rand() * 2.89)
      const [x, z] = point(u, v + rand())
      const h = 0.49 + rand() * 0.66 + Math.abs(u) * 0.095
      const a = rand() * PI
      for (const rot of [a, a + PI / 2])
        flowers.add(x, 3.74 - h * 0.48, z, h * 0.41, h, rot, 0, 0.08 * Math.sin(i + j))
    }
    for (const side of sides) {
      const [x, z] = point(3.01 * side, v)
      leaves.add(x, 3.52 + rand() * 0.16, z, 1.46, 1.12 + rand() * 0.91, PI / 2 + rand() - 0.5, rand() * 0.31)
    }
  }
  for (let i = 0; i < 42; i++) {
    const [x, z] = point(rand() * 6.5 - 3.25, rand() * 0.62 - 0.25)
    if (i % 2) leaves.add(x, 3.63 + rand() * 0.36, z, 1.44, 1.32, rand() - 0.5, rand() - 0.5)
    else flowers.add(x, 3.17, z, 0.43, 0.98 + rand() * 0.55, rand() - 0.5, 0)
  }
  for (const [a, b] of [
    [-57, -196],
    [-26, -194],
    [-56, -207],
    [-15, -201],
    [-51, -187],
    [-46, -196],
  ]) {
    for (let i = 0; i < 26; i++)
      leaves.add(a + rand() * 3 - 1.5, 0.72, b + rand() * 2 - 1, 1.7, 1.56, rand() * PI, rand() * 1.5)
  }
  leaves.finish()
  flowers.finish()
}

// Three curved roof panels per octant. Lift the corner ribs and rolled-up
// tips independently of the radial slope; the underside remains visible.
function pavilion(kit, x, z) {
  const roof = new T.MeshLambertMaterial({ color: 0x424c50, side: T.DoubleSide })
  const trim = new T.MeshLambertMaterial({ color: 0x89897b })
  const vertices = []
  const center = (i, t) => {
    const a = (i * PI) / 12
    const r = t * (i % 4 === 0 ? 4.61 : 4.06)
    return new T.Vector3(
      x + Math.sin(a) * r,
      6.21 - 2.56 * (1 - (1 - t) ** 2) + (i % 4 === 0 ? 0.89 : 0.13) * t ** 4,
      z + Math.cos(a) * r,
    )
  }
  function bar(a, b, r, mat) {
    const dir = b.clone().sub(a)
    const g = new T.CylinderGeometry(r, r, dir.length(), 7)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
    kit.grouped(g.translate(...a.clone().lerp(b, 0.5).toArray()), mat)
  }
  kit.cylinder(x, 0.12, z, 3.42, 3.5, 0.25, 0x979286, 6)
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < 8; j++) {
      const a = center(i, j / 8),
        b = center(i, (j + 1) / 8),
        c = center(i + 1, (j + 1) / 8),
        d = center(i + 1, j / 8)
      for (const p of [a, b, c, a, c, d]) vertices.push(p.x, p.y, p.z)
      if (i % 4 === 0) bar(a, b, 0.085, trim)
      if (j === 7) bar(b, c, 0.091, trim)
    }
    if (i % 4) continue
    const a = (i * PI) / 12
    const X = x + Math.sin(a) * 2.77,
      Z = z + Math.cos(a) * 2.77
    kit.cylinder(X, 1.94, Z, 0.146, 0.17, 3.51, bronze, 10)
    kit.cylinder(X, 0.37, Z, 0.23, 0.25, 0.31, 0xb7b5a6, 10)
    kit.obstacle(X, Z, 0.38, 0.38, 0, 3.6)
    const face = a + PI / 6
    const { box } = frame(kit, x, z, face)
    box(0, 3.41, 2.41, 2.9, 0.27, 0.25, bronze)
    for (let n = -5; n <= 5; n++) box(n * 0.23, 3.13, 2.4, 0.064, 0.36, 0.07, 0x894736)
    box(0, 2.95, 2.4, 2.8, 0.065, 0.08, bronze)
    if (i === 8 || i === 12) continue
    box(0, 0.67, 2.45, 2.76, 0.13, 0.51, bronze)
    box(0, 1.19, 2.65, 2.76, 0.12, 0.1, bronze)
    for (let n = -5; n <= 5; n++) box(n * 0.23, 0.93, 2.65, 0.075, 0.49, 0.09, bronze)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.computeVertexNormals()
  kit.grouped(g, roof)
  kit.cylinder(x, 6.41, z, 0.06, 0.24, 0.66, 0x5d5c55, 10)
}

function island(kit, scene, rand) {
  pavilion(kit, -40, -190)
  const plants = garden('和平岛 · 荷塘')
  for (const [x, z] of [
    [-336, -103],
    [-319, -140],
    [-48, -175],
    [-63, -183],
    [-13, -173],
    [-70, -198],
    [-193, -180],
    [-96, -68],
    [26, -143],
    [-28, -205],
    [-41, -207],
  ]) {
    for (let i = 0; i < 53; i++) {
      const a = rand() * PI * 2,
        r = Math.sqrt(rand()) * 3.28,
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r
      plants.add(
        X,
        0.095 + rand() * 0.11,
        Z,
        0.42,
        0.053,
        0.35,
        rand() > 0.5 ? 0x4c853d : 0x77a34f,
        a,
        rand() * 0.28,
      )
      if (i % 7) continue
      kit.cylinder(X, 0.25, Z, 0.018, 0.022, 0.47, 0x688342, 5)
      for (let n = 0; n < 8; n++) {
        const b = n * PI * 0.25
        plants.add(
          X + 0.102 * Math.cos(b),
          0.51,
          Z - 0.102 * Math.sin(b),
          0.097,
          0.16,
          0.087,
          n % 2 ? 0xf6b7cc : 0xf291af,
          b,
          -0.62,
        )
      }
      plants.add(X, 0.54, Z, 0.095, 0.105, 0.095, 0xf5d286)
    }
  }
  for (const [x, z] of [
    [-57, -196],
    [-26, -194],
    [-56, -207],
    [-15, -201],
    [-51, -187],
    [-46, -196],
  ]) {
    for (let i = 0; i < 10; i++)
      plants.add(
        x + rand() * 4 - 2,
        0.52,
        z + rand() * 3 - 1.5,
        0.8,
        0.6 + rand() * 0.63,
        0.82,
        rand() > 0.5 ? 0x476b30 : 0x67983e,
        rand() * 6,
      )
  }
  // Centre the bridge on the path segment (-32,-215) → (-36,-199).
  const bank = frame(kit, -34.5, -205, Math.atan2(-4, 16))
  for (const s of sides) {
    bank.wall(s * 1.9, 0, 0.1, 10, 1.15)
    bank.box(s * 1.9, 0.92, 0, 0.089, 0.1, 10, bronze)
    bank.box(s * 1.9, 0.34, 0, 0.085, 0.079, 10, bronze)
    for (let i = -3; i <= 3; i++) bank.box(s * 1.9, 0.54, i * 1.6, 0.115, 1.1, 0.115, bronze)
  }
  for (let i = -29; i <= 29; i++) bank.box(0, 0.044, i * 0.17, 3.95, 0.06, 0.157, i % 3 ? 0x875939 : 0x946041)
  // Three small stone lanterns facing the lake.
  for (const [x, z] of [
    [-45, -181],
    [-50, -180],
    [-55, -181],
  ]) {
    plants.add(x, 0.55, z, 0.72, 0.78, 0.72, 0x8a938b)
    for (const y of [1.23, 2.04]) {
      kit.cylinder(x, y, z, 0.31, 0.68, 0.24, 0x717e76, 8)
      kit.cylinder(x, y + 0.22, z, 0.22, 0.27, 0.38, 0x919891, 8)
    }
    kit.cylinder(x, 1.64, z, 0.33, 0.33, 0.57, 0x535f57, 6)
    kit.cylinder(x, 2.45, z, 0.042, 0.17, 0.46, 0x68746a, 8)
  }
  scene.add(plants.finish())
}

// The mirrored red-brick wings have open courts facing outward and taller
// four-storey entrance pavilions. Do not close the courtyards with a hull.
function teachingWings(kit, scene, detailed) {
  const shrubs = garden('东西大楼 · 门前黄杨', 1)
  const tile = new T.MeshLambertMaterial({
    color: new T.Color(3.9, 0.89, 0.42),
    map: kit.tiles,
    side: T.DoubleSide,
  })
  function tiledRoof(x, z, rot, w, d, y) {
    const vertices = [],
      uv = []
    const r = Math.min(w, d) * 0.5
    const rise = Math.min(3.2, r * 0.31)
    const at = (u, v, h) => {
      const [X, Z] = local(x, z, rot, u, v)
      vertices.push(X, y + h, Z)
      uv.push((u + v) * 0.72, h * 2)
    }
    const corners = [
      [-w / 2, d / 2],
      [w / 2, d / 2],
      [w / 2, -d / 2],
      [-w / 2, -d / 2],
    ]
    const ridge = corners.map(([u, v]) => [Math.sign(u) * (w / 2 - r), Math.sign(v) * (d / 2 - r)])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        A = corners[i],
        B = corners[j],
        C = ridge[i],
        D = ridge[j]
      at(...A, 0)
      at(...B, 0)
      at(...C, rise)
      if (C[0] !== D[0] || C[1] !== D[1]) {
        at(...C, rise)
        at(...B, 0)
        at(...D, rise)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    kit.grouped(g, tile)
    kit.box(
      x,
      y + rise,
      z,
      Math.max(0.26, w - 2 * r + 0.3),
      0.21,
      Math.max(0.26, d - 2 * r + 0.3),
      0x9b392a,
      rot,
    )
  }
  function block(x, z, w, d, n, rot, sign = '') {
    const center = !n
    const height = center ? 23.5 : n * 4.04 + 0.6
    const floors = center ? 6 : n
    const { box, wall, label } = frame(kit, x, z, rot)
    wall(0, 0, w, d, height)
    if (detailed && !center) {
      if (!sign) return
      const face = d / 2
      const { point } = frame(kit, x, z, rot)
      wall(0, face + 1.63, 10.8, 3.28, 4.8)
      const [px, pz] = point(0, face + 2.59)
      kit.poster(px, 5.52, pz, 2.42, 0.69, rot, (g, W, H) => {
        g.fillStyle = '#d0b89b'
        g.fillRect(0, 0, W, H)
        g.font = 'bold ' + H * 0.93 + 'px KaiTi, STKaiti, serif'
        g.textBaseline = 'middle'
        g.textAlign = 'center'
        g.shadowBlur = 4
        g.shadowOffsetY = H * 0.03
        g.shadowColor = '#241606aa'
        for (const [i, c] of [...sign].entries()) {
          g.fillStyle = '#c7b68f'
          g.fillText(c, W * (i + 0.5) / 3, H * 0.52)
          g.fillStyle = '#35413b'
          g.fillText(c, W * (i + 0.5) / 3, H * 0.48)
        }
      })
      for (const s of sides) {
        wall(s * 5.75, face + 1.62, 1.78, 2.35, 1.92)
        const [u, v] = point(s * 5.75, face + 1.62)
        for (let i = 0; i < 7; i++) {
          const a = (i * PI) / 3
          shrubs.add(u + Math.cos(a)*0.43, 1.34 + (i === 6 ? .28 : 0),
            v + Math.sin(a)*.48, .55, .55, .55, i%2 ? 0x496629 : 0x638039)
        }
      }
      return
    }
    if (center) {
      box(0, height / 2, 0, w, height, d, 0xe3b8af)
      if (sign) {
        // A set-back row of seven bays breaks the long horizontal roof line.
        box(0, height + 1.58, -0.35, 32, 3.4, d - 1.4, 0xe9bfba)
        box(0, height + 3.32, -0.35, 33.2, 0.63, d - 0.54, 0xfffcf1)
        for (let i = -3; i <= 3; i++) {
          for (const s of sides) {
            const v = s * (d / 2 - 0.67) - 0.35
            box(i * 3.7, height + 1.69, v, 2.14, 1.68, 0.2, kit.glass)
            box(i * 3.7, height + 1.69, v + s * 0.14, 0.069, 1.7, 0.08, ink)
          }
        }
      }
    } else {
      box(0, height / 2, 0, w, height, d, kit.brick, 0xffe3cd)
    }
    box(0, 0.48, 0, w + 0.13, 0.96, d + 0.13, kit.stone, 0xb5aa9e)
    box(0, height - 0.25, 0, w + 1.25, 0.46, d + 1.25, center ? 0xe4ddd2 : pale)
    box(0, height, 0, w + 1.63, 0.17, d + 1.63, center ? 0x55585e : 0x783b29)
    if (!center) tiledRoof(x, z, rot, w + 1.68, d + 1.68, height + 0.094)
    else {
      for (const s of sides) box(0, height + 0.31, (s * d) / 2, w + 0.24, 0.63, 0.22, pale)
      for (const side of sides) {
        const u = side * w * 0.31
        box(u, height + 0.76, 0, 4.1, 1.52, 3.2, 0x8b8a83)
        for (let j = 0; j < 4; j++) box(u, height + 0.57 + j * 0.19, 1.64, 3.92, 0.09, 0.13, 0x586261)
      }
    }
    for (let side = 0; side < 4; side++) {
      const span = side % 2 ? d : w,
        front = (side % 2 ? w : d) / 2
      const facade = frame(kit, x, z, rot + (side * PI) / 2).box
      const count = Math.max(2, Math.floor(span / (center ? 3.4 : 3.88)))
      const frontBay = center && side === 0
      if (frontBay) {
        for (let k = 0; k <= count; k++) {
          const u = span * (k / count - 0.5)
          facade(u, height / 2, front + 0.16, 0.264, height - 0.51, 0.47, 0xfff5ea)
        }
      }
      for (let j = 0; j < floors; j++) {
        const y = ((j + 0.55) * height) / floors
        for (let i = 0; i < count; i++) {
          const u = span * ((i + 0.5) / count - 0.5)
          if (side === 0 && sign && Math.abs(u) < 5.3 && j < (center ? 1 : 3)) continue
          const width = (span / count) * (center ? 0.57 : 0.58)
          facade(u, y, front + 0.02, width + 0.2, 2.39, 0.16, center ? 0xb89080 : 0xe7c9aa)
          facade(u, y, front + 0.115, width, 2.19, 0.09, kit.glass)
          if (frontBay) {
            facade(u, y, front + 0.198, 0.064, 2.15, 0.076, 0x425057)
            facade(u, y + 0.53, front + 0.198, width, 0.067, 0.076, 0x425057)
            if (j > 0 && i % 2 === 0 && (i + j * 3) % 7 !== 0) {
              const a = u + width * 0.5 + 0.43
              facade(a, y - 0.95, front + 0.39, 0.84, 0.63, 0.64, 0xeee5d9)
              facade(a, y - 0.95, front + 0.73, 0.63, 0.45, 0.055, 0x9b9a8c)
            }
          }
          if (!center) {
            facade(u, y, front + 0.17, 0.066, 2.18, 0.058, bronze)
            facade(u, y + 0.56, front + 0.19, width, 0.063, 0.05, bronze)
          }
          facade(u, y - 1.21, front + 0.095, width + 0.32, 0.107, 0.32, pale)
        }
      }
      if (!center)
        for (const s of sides)
          facade(s * (span / 2 - 0.53), height / 2, front + 0.13, 0.1, height - 0.73, 0.13, bronze)
    }
    if (!sign) return
    const face = d / 2
    if (center) {
      box(0, 2.03, face + 0.075, 31.84, 4, 0.5, 0x494d47)
      for (let j = -4; j <= 4; j++)
        box(j * 3.58, 1.94, face + 0.46, 3.09, 3.77, 0.3, kit.glass)
      for (let j = -4.5; j < 5; j++)
        box(j * 3.58, 2.07, face + 1.74, 0.6, 4.1, 1.1, 0xe9e4d8)
      box(0, 4.08, face + 1.4, 33.53, 0.61, 3.17, 0xfff7e7)
      box(0, 4.05, face + 3.07, 5.58, 0.85, 0.22, 0x414a49)
      label(sign, 0, 4.05, face + 3.2, 3.6, 0.65)
      for (let j = 0; j < 4; j++)
        box(0, 0.1 + j * 0.094, face + 2 - j * 0.17, 32.91, 0.15, 4 - j * 0.34, 0xbfae9e)
      wall(0, face + 2, 32.91, 4, 4.2)
      return
    }
    // Recessed-looking stone lintels, canopy and entrance doors.
    box(0, 6.58, face + 0.11, 10.48, 12.7, 0.39, kit.stone, 0xe6cbb2)
    for (const s of [-1, 0, 1]) {
      box(s * 3.18, 2.4, face + 0.39, 2.76, 3.65, 0.22, bronze)
      for (const t of sides) box(s * 3.18 + t * 0.67, 2.73, face + 0.53, 1.18, 2.54, 0.11, kit.glass)
      for (const j of [6.83, 10.73]) {
        box(s * 3.18, j, face + 0.38, 2.63, 2.46, 0.26, kit.glass)
        box(s * 3.18, j, face + 0.58, 0.075, 2.47, 0.09, bronze)
      }
    }
    for (const u of [-4.95, -1.6, 1.6, 4.95]) {
      box(u, 2.51, face + 1.62, 0.54, 4.23, 0.62, kit.stone, 0xdac4ab)
      box(u, 8.5, face + 0.59, 0.32, 8.33, 0.38, kit.stone, 0xe1c8ad)
    }
    box(0, 4.52, face + 1, 11.04, 0.53, 2.54, kit.stone, 0xbeb399)
    box(0, 5.09, face + 2.04, 10.77, 0.97, 0.47, 0xa09582)
    label(sign, 0, 5.08, face + 2.33, 4.5, 0.8)
    for (let i = 0; i < 4; i++)
      box(0, 0.34 - i * 0.078, face + 1.2 + i * 0.31, 11, 0.64 - i * 0.155, 2.62 + i * 0.61, 0xbfb3a5)
    wall(0, face + 1.63, 10.8, 3.28, 4.8)
  }
  block(-91.05, -265.8, 19.5, 18.6, 4, 0.024, '西大楼')
  block(-127.3, -264.7, 52.2, 18.6, 3, 0.024)
  block(-89.4, -292.2, 15.7, 34.4, 3, 0.024)
  block(-108.6, -317.4, 51.6, 17.2, 3, 0.024)
  block(44.2, -271.8, 19.4, 19.2, 4, 0.022, '东大楼')
  block(78.45, -272.5, 48.8, 19.2, 3, 0.022)
  block(42, -297.1, 16.1, 32.1, 3, 0.022)
  block(59, -322, 51.7, 17.2, 3, 0.022)
  if (detailed) scene.add(shrubs.finish())
  block(-26.9, -364.6, 93.2, 22.8, 0, 0.02, '中心大楼')
  block(-99.3, -360.9, 50.8, 16.8, 0, 0.02)
  block(44.6, -365, 49.4, 16.8, 0, 0.02)
  block(-27, -418.6, 93, 18.7, 0, 0.012)
  block(-68, -392.5, 11, 33, 0, 0.01)
  block(13.3, -393.2, 12, 32.5, 0, 0.01)
}

function demonstrationPlots(kit, scene, rand) {
  const crops = garden('阡陌之舞 · 试验田')
  for (const [x, z, w, d] of [
    [-302, -247, 32, 23],
    [-280, -319, 28, 19],
    [-303, -289, 27, 22],
    [-269, -274, 15, 28],
    [-241, -297, 16, 36],
    [-210, -301, 29, 30],
    [-211, -252, 19, 15],
  ]) {
    kit.box(x, 0.044, z, w, 0.08, d, 0x987552)
    for (let j = 0; j < w - 1; j += 1.31) {
      const X = x - w / 2 + 1 + j
      kit.box(X, 0.11, z, 0.96, 0.12, d - 0.6, 0x788e36)
      for (let i = 0; i < d - 1; i += 1.29) {
        const h = 0.34 + rand() * 0.48
        crops.add(X, h * 0.77, z - d / 2 + 1 + i, 0.66, h, 0.79, rand() < 0.5 ? 0xb0bb37 : 0x759937, rand())
      }
    }
  }
  const frameA = frame(kit, -277, -292, 0.14)
  frameA.box(0, 2.5, 0, 13, 0.44, 8, 0xb44c32)
  frameA.box(0, 2.9, 0, 13, 0.5, 1.65, kit.brick)
  for (const s of sides)
    for (const t of sides) {
      frameA.box(5.9 * s, 1.26, t * 3.3, 0.73, 2.56, 0.73, kit.brick)
      frameA.wall(5.9 * s, t * 3.3, 0.73, 0.73, 2.7)
    }
  frameA.box(0, 2.19, 3.85, 6, 0.87, 0.3, 0x5e3123)
  frameA.label('阡陌之舞', 0, 2.18, 4.03, 4, 0.71)
  scene.add(crops.finish())
}

function forecourt(kit, scene, rand) {
  // The two existing water polygons meet at the rockery. Keep their shared
  // edge and trim the paving to the same outline as the water collision.
  const pool = data.water.find((w) => w.id === 516169260).points
  const basin = data.water.find((w) => w.id === 516169259).points
  const edge = [basin[7], ...pool.slice(0, 14)]
  const cx = -26.06, cz = -303.87
  const paving = canvasMap(512, 512, (g) => {
    g.fillStyle = '#868172'
    g.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 8; j++) {
      for (let i = -1; i < 4; i++) {
        const x = i * 128 + (j % 2) * 64
        g.fillStyle = ['#c5bfae', '#b7b4aa', '#cbc4b6', '#c6c3ba'][(j * 3 + i * i) % 4]
        g.fillRect(x, j * 64, 126, 62)
        g.fillStyle = '#f9f1e75d'
        g.fillRect(x, j * 64, 126, 1)
      }
    }
    const grain = random(757)
    for (let i = 0; i < 8800; i++) {
      g.fillStyle = i % 2 ? '#2e191112' : '#fffcef32'
      g.fillRect(grain() * 512, grain() * 512, 1 + grain() * 2, 1.4)
    }
  })
  paving.wrapS = paving.wrapT = T.RepeatWrapping
  const stone = new T.MeshLambertMaterial({ map: paving })
  const rose = new T.MeshLambertMaterial({ map: paving, color: 0xc67558 })
  function pave(points, y, material) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
    const g = new T.ShapeGeometry(shape)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 26) / 3.6, uv.getY(i) / 3.6)
    kit.grouped(g.rotateX(-PI / 2).translate(0, y, 0), material, false)
  }
  pave([
    [-50, -308.4], [-50, -294], [-36, -294], [-28.2, -290],
    [-28.2, -255], [-23.8, -255], [-23.8, -290], [-16, -294], [-2, -294],
    [-2, -310], basin[8], ...edge, basin[1],
  ], 0, stone)
  pave([[-27.8, -255], [-24.2, -255], [-24.2, -291.3], [-27.8, -291.3]], 0.005, rose)
  const arc = new T.RingGeometry(8.67, 9.06, 72, 1, 2.72, 4.14)
  kit.grouped(arc.rotateX(-PI / 2).translate(cx, 0.009, cz), rose, false)
  // Jointed coping continues along the two side basins. The central
  // recess on the north edge is occupied by the horse monument.
  function rim(points, height, width) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1], [u, v] = points[i]
      const angle = Math.atan2(u - a, v - b), length = Math.hypot(u - a, v - b)
      const x = (u + a) / 2, z = (v + b) / 2
      kit.box(x, height / 2, z, width, height, length + 0.12, kit.stone, angle, 0x938f84)
      kit.box(x, height + 0.047, z, width + 0.11, 0.094, length + 0.074, kit.stone, angle, 0xd7cfbc)
    }
  }
  rim([[-37.2, -323.2], basin[0], basin[1], edge.at(-1)], 0.29, 0.38)
  rim([edge[0], basin[8], basin[9], [-14.8, -323.5]], 0.29, 0.38)
  rim(basin.slice(2, 8), 0.21, 0.87)
  const arcStart = Math.atan2(cz - edge.at(-1)[1], edge.at(-1)[0] - cx)
  const arcEnd = 2 * PI + Math.atan2(cz - edge[0][1], edge[0][0] - cx)
  const delta = (arcEnd - arcStart) / 48
  for (let i = 0; i < 48; i++) {
    const a = arcStart + (i + 0.5) * delta
    const x = cx + Math.cos(a) * 8.12, z = cz - Math.sin(a) * 8.12
    kit.box(x, 0.14, z, 0.43, 0.29, 8.36 * delta, kit.stone, a, 0x968777)
    kit.box(x, 0.332, z, 0.58, 0.102, 8.19 * delta, kit.stone, a, i % 3 ? 0xe4daca : 0xd4cabc)
  }
  poolRocks(kit, rand, cx, cz)
  const plants = garden('奋进广场 · 花圃与睡莲')
  flowerBeds(kit, scene, rand, plants)
  for (const side of sides) {
    for (let i = 0; i < 58; i++) {
      const x = cx + side * (11.7 + rand() * 6.9), z = -311.4 - rand() * 9.4
      const r = 0.23 + rand() * 0.25
      plants.add(x, 0.046 + rand() * 0.036, z, r, 0.044, r * 0.82, i % 3 ? 0x547838 : 0x729648, i, rand() * 0.17)
      if (i % 6) continue
      for (let j = 0; j < 8; j++) {
        const a = j * PI / 4
        plants.add(x + Math.cos(a) * 0.093, 0.144, z - Math.sin(a) * 0.093,
          0.101, 0.12, 0.064, j % 2 ? 0xffbed3 : 0xf17896, a, -0.91)
      }
      plants.add(x, 0.197, z, 0.09, 0.064, 0.09, 0xffc651)
    }
  }
  scene.add(plants.finish())
}

// Rough split grey limestone on the low shelf in front of the plinth.
// Displace coincident vertices identically so the facets stay watertight.
function poolRocks(kit, rand, cx, cz) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  for (let i = 0; i < 32; i++) {
    const x = (i / 31 - 0.5) * 12.8
    const z = cz - Math.sqrt(8.12 ** 2 - x * x) + (i % 2 ? 0.44 : -0.14)
    const height = (0.31 + rand() * 0.63) * (Math.abs(x) < 2 ? 0.62 : 1)
    const width = 0.28 + rand() * 0.46
    const g = new T.IcosahedronGeometry(1, 2)
    const p = g.attributes.position
    const colors = []
    const shade = new T.Color(i % 2 ? 0x857f72 : 0x68665f)
    for (let j = 0; j < p.count; j++) {
      const a = p.getX(j), b = p.getY(j), c = p.getZ(j)
      const crack = Math.cos(12 * b + 5 * a + i) * Math.cos(9 * c - b)
      const s = 0.88 + 0.18 * crack + 0.23 * Math.sin(a * 5 - b * 4 + c * 3 + i)
      p.setXYZ(j, (a * s + b * 0.21) * width, b * s * height, c * s * 0.52)
      colors.push(...shade.clone().multiplyScalar(0.87 + b * 0.3 + crack * 0.27).toArray())
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    kit.grouped(g.rotateY(i * 1.7).translate(cx + x, 0.23 + height * 0.43, z), mat)
  }
}

// One low, spreading spray with five open blooms. Shape the petals towards
// the sun so both the walking view and the overhead view show the flowers.
function flowerBeds(kit, scene, rand, plants) {
  const vertices = [], colors = []
  function triangle(a, b, c, tint) {
    vertices.push(...a, ...b, ...c)
    const color = new T.Color(tint).toArray()
    colors.push(...color, ...color, ...color)
  }
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4
    const spread = 0.17 + 0.086 * Math.sin(i * 7)
    const y = 0.08 + (i % 5) * 0.026
    const tip = [Math.cos(a) * spread, y, Math.sin(a) * spread]
    for (const s of sides) {
      const flank = [tip[0] * 0.6 + s * Math.sin(a) * 0.061, y * 0.92, tip[2] * 0.6 - s * Math.cos(a) * 0.061]
      triangle([0, 0, 0], tip, flank, s > 0 ? 0x5f943d : 0x92af4b)
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = i ? Math.cos(i * 1.57) * 0.134 : 0
    const z = i ? Math.sin(i * 1.57) * 0.134 : 0
    const y = i ? 0.142 + (i % 3) * 0.02 : 0.239
    const middle = [x, y, z]
    triangle([0, 0, 0], middle, [x - 0.015, y, z + 0.008], 0x528043)
    for (let j = 0; j < 5; j++) {
      const a = 2 * PI * j / 5 + i
      const petal = (da, r, h) => [x + r * Math.cos(a + da), y + h, z + r * Math.sin(a + da)]
      const left = petal(-0.48, 0.067, 0.039), right = petal(0.48, 0.067, 0.039)
      triangle(middle, left, right, i % 2 ? 0xffebda : 0xfffbef)
      triangle(left, right, petal(0, 0.078, 0.03), 0xffcfce)
      triangle([x, y + 0.026, z], petal(-0.63, 0.023, 0.014), petal(0.63, 0.023, 0.014), 0xffb834)
    }
  }
  const flowers = []
  function bed(x, z, w, d, rows, count) {
    kit.box(x, 0.073, z, w, 0.158, d, kit.stone, 0, 0xcbb9a5)
    kit.box(x, 0.187, z, w - 0.19, 0.096, d - 0.19, 0x426227)
    for (const s of sides) {
      for (let i = 0; i < d * 2.5; i++) {
        plants.add(x + s * (w / 2 - 0.25), 0.27, z - d / 2 + 0.2 + i * 0.4,
          0.27, 0.19 + rand() * 0.09, 0.32, i % 2 ? 0x4c7c32 : 0x638837, rand())
      }
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < count; j++) {
        const X = x + ((i + 0.5) / rows - 0.5) * (w - 0.81) + rand() * 0.1 - 0.05
        const Z = z + ((j + 0.5) / count - 0.5) * (d - 0.2) + rand() * 0.1 - 0.05
        const color = [0xff6873, 0xffba4e, 0xfff7cb, 0xff8594][(Math.floor(j / 5) + Math.min(i, rows - 1 - i)) % 4]
        flowers.push([X, Z, color])
      }
    }
  }
  for (const side of sides) {
    // Leave a five-metre gap down the central path, including the spawn.
    for (const z of [-274.4, -285.6]) bed(-26 + 3.55 * side, z, 2, 9.6, 3, 21)
    bed(-26 + 16.6 * side, -300.7, 4.1, 4.1, 7, 8)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const mesh = new T.InstancedMesh(geometry, material, flowers.length)
  mesh.name = '奋进广场 · 花带'
  mesh.receiveShadow = true
  const plant = new T.Object3D()
  flowers.forEach(([x, z, color], i) => {
    plant.position.set(x, 0.23, z)
    plant.scale.set(1.14, 0.89 + rand() * 0.42, 1.14)
    plant.rotation.y = rand() * 2 * PI
    plant.updateMatrix()
    mesh.setMatrixAt(i, plant.matrix)
    mesh.setColorAt(i, new T.Color(color))
  })
  scene.add(mesh)
}
