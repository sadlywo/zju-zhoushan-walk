import * as T from 'three'
import { local, random, PI, canvasMap } from '../kit.js'
import { createLandscape } from '../landscape.js'
import { inside } from '../grounds.js'
import { edgeDistance, segmentDistance } from './campus.js'
import { axis, angle, atBridge, bridge, terrace, uv, bridgeUV } from './zhijiang.js'
import { land, stair, surfaceHeight, terrain } from './zhijiangTerrain.js'

const sides = [-1, 1]
const pale = 0xdecfb5,
  frame = 0x542c1f,
  rail = 0x334139

// Weathered clay pan tiles. The shared roof builder supplies UVs in metres.
function pantiles() {
  const rand = random(1932)
  const tiles = canvasMap(512, 512, (g) => {
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 8; j++) {
        const x = i * 32,
          y = j * 64
        const fade = g.createLinearGradient(x, y, x + 32, y)
        const tone = rand() * 13
        for (const [s, l] of [
          [0, 27],
          [0.23, 44],
          [0.45, 39],
          [0.89, 32],
          [1, 25],
        ])
          fade.addColorStop(s, `hsl(15,51%,${l + tone}%)`)
        g.fillStyle = fade
        g.fillRect(x, y, 32, 64)
        g.fillStyle = '#401d167a'
        g.fillRect(x, y + 61, 32, 3)
      }
  })
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping
  tiles.repeat.set(0.31, 0.35)
  return new T.MeshLambertMaterial({ map: tiles, side: T.DoubleSide })
}

function historicWing(kit, b, clay) {
  const { x, z, w, d, angle: r, floors, style } = b
  const base = Math.max(land(x, z), ...b.points.map((p) => land(...p)))
  const lib = style === 'library',
    white = style === 'white',
    villa = style === 'villa'
  const level = lib ? 4.65 : white && floors === 1 ? 6.4 : 3.68
  const h = floors * level + 0.8
  const at = (u, v) => local(x, z, r, u, v)
  function box(u, y, v, width, height, depth, mat, tint, shadow = true) {
    const [X, Z] = at(u, v)
    kit.box(X, base + y, Z, width, height, depth, mat, r, tint, shadow)
  }
  const tint = white ? 0xf9e9d2 : lib ? 0xf2c7ac : villa ? 0xdeac96 : 0xffe5d5
  box(0, h / 2, 0, w, h, d, white ? kit.stone : kit.brick, tint)
  box(0, -2.64, 0, w + 0.17, 6.98, d + 0.17, kit.stone, 0x9e988a)
  box(0, 0.86, 0, w + 0.25, 0.13, d + 0.25, pale)
  kit.obstacle(x, z, w, d, r, base + h + 2)
  box(0, h, 0, w + 1.2, 0.3, d + 1.2, pale)
  if (style === 'modern') {
    for (let j = 1; j <= floors; j++) box(0, j * level + 0.31, 0, w + 0.56, 0.17, d + 0.56, pale)
    box(0, h + 0.92, 0, 9, 2, 5, kit.brick)
  } else kit.roof(x, base + h + 0.35, z, w + 1.48, d + 1.48, Math.min(w, d) * 0.25, r, villa, clay)
  const count = 2 * Math.floor((w - 1) / 7) + 1,
    step = (w - 1) / count
  for (const side of sides) {
    for (let k = 0; k < floors; k++) {
      const y = level * k + level * 0.54 + 0.63
      const ht = lib ? 2.82 : 2.03
      for (let i = -(count - 1) / 2; i <= (count - 1) / 2; i++) {
        if (!i && !k && side === 1) continue
        const u = step * i,
          width = step * (lib ? 0.63 : 0.5)
        const v = (side * d) / 2
        box(u, y, v + side * 0.047, width + 0.17, ht + 0.19, 0.12, frame, undefined, false)
        box(u, y, v + side * 0.12, width, ht, 0.06, kit.glass, undefined, false)
        box(u, y, v + side * 0.17, 0.078, ht, 0.045, frame, undefined, false)
        box(u, y + ht * 0.19, v + side * 0.17, width, 0.075, 0.045, frame, undefined, false)
        box(u, y - ht / 2 - 0.07, v + side * 0.11, width + 0.38, 0.14, 0.41, pale)
        if (lib || !villa) box(u, y + ht / 2 + 0.12, v + side * 0.11, width + 0.28, 0.18, 0.23, pale)
      }
      for (let v = 2 - d / 2; v < d / 2 - 1; v += 3.45) {
        box(side * (w / 2 + 0.045), y, v, 0.095, ht, 1.39, kit.glass, undefined, false)
        box(side * (w / 2 + 0.11), y - ht / 2, v, 0.31, 0.14, 1.72, pale)
        box(side * (w / 2 + 0.095), y, v, 0.064, ht, 0.074, frame, undefined, false)
      }
    }
    box(side * (w / 2 - 0.22), h / 2, d / 2, 0.51, h, 0.4, kit.stone, pale)
  }
  const v = d / 2,
    width = lib ? 8.1 : 4.1
  box(0, 1.7, v + 0.13, 2.7, 3.41, 0.28, frame)
  for (const s of sides) {
    box(s * 0.59, 2.15, v + 0.28, 1.07, 1.83, 0.08, kit.glass)
    box(s * width * 0.43, 1.95, v + 1.64, 0.41, 3.9, 0.42, kit.stone, pale)
  }
  box(0, 3.84, v + 1, width + 0.38, 0.43, 2.41, pale)
  kit.obstacle(...at(0, v + 1), width, 2, r, base + 4)
  if (b.name) {
    const signW = Math.min(5.8, b.name.length * 0.58 + 0.56)
    box(0, 3.8, v + 2.25, signW, 0.83, 0.095, 0x522e21)
    const [sx, sz] = at(0, v + 2.31)
    kit.sign(b.name, sx, base + 3.8, sz, signW - 0.24, 0.6, r)
  }
  if (lib) {
    for (const s of sides)
      for (const i of [1, 2]) {
        const u = s * (i * 2.1 + 0.8)
        box(u, 5.15, v + 0.44, 0.53, 9.99, 1.03, kit.stone, pale)
        box(u, 9.78, v + 0.44, 0.79, 0.4, 1.31, pale)
        kit.obstacle(...at(u, v + 0.49), 0.65, 1.11, r, base + h)
      }
    box(0, 10, v + 0.1, 11.87, 0.83, 3.1, kit.stone, pale)
  }
}

function buildings(kit, campus, models) {
  const clay = pantiles()
  const has = (key) => models?.getObjectByName(key)
  for (const b of campus.data.buildings) {
    if (!b.custom || b.style === 'clock') continue
    if (has(b.style)) {
      const at = (u, v) => local(b.x, b.z, b.angle, u, v)
      const solid = (u, v, w, d, h) => kit.obstacle(...at(u, v), w, d, b.angle, terrace + h)
      if (b.style === 'hall') {
        solid(0, 0, 44.4, 14.4, 16)
        solid(0, 7.75, 14.6, 1.1, 15)
        for (const s of sides) {
          for (const x of [1.4, 3.6]) solid(x * s, 10.6, 0.55, 0.55, 4.7)
          solid(4.21 * s, 11.77, 0.79, 2.04, 1.6)
        }
      } else if (b.style === 'chapel') {
        solid(0, 0, 12.4, 28, 13)
        solid(6.2, 11.75, 4.5, 4.5, 18)
        solid(0, 15.35, 5.9, 2.73, 6)
        solid(6.2, 14.75, 2.42, 1.5, 1)
      }
    } else historicWing(kit, b, clay)
  }
  function part(point, r, u, v, w, d, h, base, mat) {
    const [x, z] = point(u, v)
    if (mat) kit.box(x, base + h / 2, z, w, h, d, mat, r)
    kit.obstacle(x, z, w, d, r, base + h)
  }
  const gate = (c) => campus.atGate(c, 0)
  for (const s of sides) {
    const mat = !has('clock') && kit.brick
    part(axis, angle, 4.55 * s, 0, 5.97, 15.4, 17.5, terrace, mat)
    part(axis, angle, 13.5 * s, 0, 12, 10, 5, terrace, mat)
    part(axis, angle, 23.5 * s, 0, 8, 12.4, 5, terrace, mat)
    part(axis, angle, 28.55 * s, 0, 2.1, 2.24, 0.77, terrace)
    part(atBridge, bridge.angle, 0, s * 1.14, 21.1, 0.14, 1.22, terrace, !has('bridge') && frame)
    part(campus.atGate, campus.gate.angle, 7.25 * s, 0, 6.5, 1.6, s < 0 ? 6.4 : 2.4, 0, !has('gate') && kit.brick)
  }
  if (!has('gate')) {
    const [x, z] = gate(0)
    kit.box(x, 4.1, z, 19.5, 0.82, 3.9, pale, campus.gate.angle)
    const [a, b] = campus.atGate(0, 2)
    kit.sign('浙江大学 · 之江校区', a, 4.1, b, 7, 0.7, campus.gate.angle)
  }
  if (!has('clock')) {
    kit.box(255, terrace + 11.2, 123, 15, 14.2, 15, kit.brick, angle)
    kit.box(255, terrace + 20, 123, 5, 5, 5, kit.brick, angle)
  }
  if (!has('bridge')) kit.box(bridge.x, terrace - 0.21, bridge.z, 21, 0.42, 2.5, frame, bridge.angle)
  kit.obstacle(...atBridge(-10.9, -1.75), 1, 0.64, bridge.angle, terrace + 1)
}

function stoneSteps(kit) {
  for (let flight = 0; flight < 4; flight++) {
    for (let i = 0; i <= 18; i++) {
      const width = i === 18 ? 2 : 10 / 18
      const v = 12 + 12 * flight + (i * 10) / 18 + width / 2,
        y = stair(v)
      const [x, z] = axis(0, v)
      kit.box(x, y - 0.46, z, 7.2, 0.92, width + 0.002, kit.stone, angle, i % 2 ? 0xc4bfb3 : 0xd2cbbf)
      for (const s of sides) {
        const [a, b] = axis(s * 3.55, v)
        kit.box(a, y - 0.19, b, 0.38, 1.42, width + 0.002, kit.stone, angle, 0x8e887e)
        kit.box(a, y + 0.51, b, 0.46, 0.119, width + 0.01, pale, angle)
        if (i % 6 === 0) {
          kit.box(a, y + 0.53, b, 0.47, 1.08, 0.47, kit.stone, angle)
          kit.box(a, y + 1.09, b, 0.55, 0.14, 0.55, pale, angle)
        }
      }
    }
    for (const s of sides) kit.obstacle(...axis(3.55 * s, 18 + flight * 12), 0.43, 12, angle, 13.12 - 3 * flight)
  }
}

function courtyard(kit) {
  const rand = random(1917)
  const [x, z] = axis(0, -32)
  const disk = (y, rad, h, color) => kit.cylinder(x, terrace + y, z, rad, rad, h, color, 72)
  disk(0.02, 5.21, 0.054, 0xb5aba0)
  disk(0.157, 3.31, 0.29, 0x9b927f)
  disk(0.335, 3.41, 0.09, 0xe4d6c0)
  disk(0.39, 3.18, 0.065, 0x524333)
  const foliage = [0x415a26, 0x556829, 0x2f4a2a, 0xf8c970, 0xc34c35, 0xf0885f].map(
    (color) => new T.MeshLambertMaterial({ color, flatShading: true }),
  )
  for (let i = 0; i < 650; i++) {
    const a = i * 2.4,
      r = 3.09 * Math.sqrt(i / 650)
    const X = x + r * Math.cos(a),
      Z = z + r * Math.sin(a)
    const mat = foliage[Math.floor(rand() * 3)]
    kit.grouped(new T.IcosahedronGeometry(0.167, 0).translate(X, terrace + 0.5, Z), mat)
    if (i % 2 === 0)
      kit.grouped(
        new T.IcosahedronGeometry(0.085, 0).translate(X, terrace + 0.64 + rand() * 0.08, Z),
        foliage[3 + (i % 3)],
        false,
      )
  }
  // The central cycad has two radial whorls of arching pinnate leaves.
  kit.cylinder(x, terrace + 0.94, z, 0.21, 0.31, 1.1, 0x543b24, 12)
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4,
      reach = 1.16 + rand() * 0.56
    const verts = []
    for (let k = 0; k < 22; k++) {
      const t = k / 22
      const y = terrace + 1.39 + Math.sin(PI * t) * 0.65 + (i % 2 ? 0.47 : -0.35) * t
      for (const s of sides)
        for (const [l, v, h] of [
          [0, 0, 0],
          [0.31, 0.23 * s, -0.084],
          [0.102, 0, 0.02],
        ]) {
          const [X, Z] = local(x, z, a, t * reach + l, v * Math.sin(PI * t))
          verts.push(X, y + h, Z)
        }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array((verts.length * 2) / 3), 2))
    g.computeVertexNormals()
    const mat = foliage[i % 3]
    mat.side = T.DoubleSide
    kit.grouped(g, mat)
  }
  for (let j = 0; j < 16; j++) {
    const a = (j * PI) / 8
    kit.obstacle(...local(x, z, a, 0, 3.27), 1.31, 0.17, a, terrace + 0.55)
  }
  // Low crossed edging along the four paved paths leaves entrances free.
  for (const [r, from, to] of [
    [angle, 5.3, 20.7],
    [angle + PI, 5.3, 30.2],
    [angle + PI / 2, 5.3, 30],
    [angle - PI / 2, 5.3, 30],
  ]) {
    for (const s of sides) {
      for (let i = from; i < to; i += 0.65) {
        const [a, b] = local(x, z, r, 1.46 * s, i)
        kit.box(a, terrace + 0.13, b, 0.036, 0.28, 0.036, rail, r, undefined, false)
      }
      for (const h of [0.06, 0.221]) {
        const [a, b] = local(x, z, r, 1.46 * s, (from + to) / 2)
        kit.box(a, terrace + h, b, 0.037, 0.035, to - from, rail, r, undefined, false)
      }
    }
  }
}

export function buildZhijiang(kit, campus, models) {
  buildings(kit, campus, models)
  stoneSteps(kit)
  courtyard(kit)
}

function plant(scene, kit, campus, routes) {
  const garden = createLandscape(scene, 1936)
  const rand = random(1936)
  const { data } = campus
  const segments = data.roads.flatMap((r) => r.points.slice(1).map((b, i) => ({ a: r.points[i], b, r })))
  const reserved = [
    ...campus.stops.map(([, x, z]) => [x, z, 6.9]),
    ...routes.parking.map(([, , , x, z]) => [x, z, 5]),
    ...routes.bikes.map(([, x, z]) => [x, z, 3.8]),
  ]
  const lots = [...data.buildings, ...data.sports, ...data.parking, ...data.green]
  const sightlines = ['chapel', 'library'].map((key) => {
    const [, x, z] = campus.stops.find((s) => s[6] === key)
    const dest = data.buildings.find((b) => b.style === key)
    return [
      [x, z],
      [dest.x, dest.z],
    ]
  })
  function open(x, z, space = 1.6) {
    if (!inside(x, z, data.boundary) || campus.wet(x, z)) return false
    if (sightlines.some(([a, b]) => segmentDistance(x, z, a, b) < 8.1)) return false
    const [u, v] = uv(x, z),
      [a, b] = bridgeUV(x, z)
    if (
      (Math.abs(u) < 7.6 && v < 67 && v > -81) ||
      (Math.abs(a) < 22 && Math.abs(b) < 5) ||
      Math.hypot(x - campus.gate.x, z - campus.gate.z) < 16
    )
      return false
    if (reserved.some(([a, b, r]) => (a - x) ** 2 + (b - z) ** 2 < r * r)) return false
    if (
      lots.some(
        (p) =>
          Math.abs(x - p.x) + Math.abs(z - p.z) < p.w + p.d + 5 &&
          (inside(x, z, p.points) || edgeDistance(x, z, p.points) < space),
      )
    )
      return false
    return !segments.some((e) => segmentDistance(x, z, e.a, e.b) < e.r.width / 2 + space * 0.83)
  }
  function tree(x, z, h, kind) {
    const y = land(x, z)
    const actor = garden.tree(x, z, h, kind, y)
    kit.colliders.push({
      x,
      z,
      rot: 0,
      w: 0.4,
      d: 0.4,
      h: h + y,
      roadside: { kind: 'tree', actor, height: h, base: y },
    })
    reserved.push([x, z, 4.4])
  }
  for (const s of sides) {
    for (const [u, v, h] of [
      [20, -14, 11.6],
      [27, -20, 14],
      [26, -46, 14],
      [22, -59, 13],
      [15, -62, 9],
      [12, -13, 7],
    ]) {
      if (s > 0 && v <= -46) continue
      tree(...axis(s * u, v), h, s === 1 && v === -14 ? 'autumn' : 'camphor')
    }
    for (let i = 0; i < 6; i++)
      tree(...axis((9.1 + rand() * 2) * s, 19 + i * 7.6), 12 + rand() * 4, i % 3 === 2 ? 'pine' : 'camphor')
    for (let i = 0; i < 21; i++) garden.shrub(...axis(s * (17 + i * 0.5), -11.8), 1.1 + rand() * 0.57, terrace)
    for (let i = 0; i < 5; i++) {
      const [x, z] = axis(s * 6.1, 13 + i * 11.6)
      const y = land(x, z)
      const rot = angle - (s * PI) / 2
      const actor = garden.lamp(x, z, rot, y)
      kit.colliders.push({
        x,
        z,
        rot,
        w: 0.21,
        d: 0.21,
        h: y + 5.07,
        roadside: { kind: 'lamp', actor, base: y, height: 5.07 },
      })
    }
    for (const v of [-21, -46]) {
      const [x, z] = axis(s * 29, v)
      garden.bench(x, z, angle - (s * PI) / 2, terrace)
      kit.obstacle(x, z, 1.9, 0.61, angle - (s * PI) / 2, terrace + 1)
    }
  }
  for (const { a, b, r } of segments) {
    if (r.role === 'city') continue
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const rot = Math.atan2(b[0] - a[0], b[1] - a[1])
    for (let j = 5; j < len - 2; j += 10.6)
      for (const side of sides) {
        const [x, z] = local(...a, rot, side * (r.width / 2 + 2.3), j)
        if (!open(x, z)) continue
        if (rand() < 0.14) {
          const base = land(x, z)
          const actor = garden.lamp(x, z, rot - (side * PI) / 2, base)
          kit.colliders.push({
            x,
            z,
            rot,
            w: 0.2,
            d: 0.2,
            h: base + 5.07,
            roadside: { kind: 'lamp', actor, base, height: 5.07 },
          })
        } else tree(x, z, 9 + rand() * 7, rand() < 0.09 ? 'autumn' : 'camphor')
      }
  }
  for (let i = 0; i < 4700; i++) {
    const [x, z] = axis(-690 + rand() * 1045, 104 - rand() * 403)
    if (!open(x, z, 2.2)) continue
    const near = edgeDistance(x, z, data.water[0].points) < 13
    if (near || rand() < 0.63) tree(x, z, 9 + rand() * 8, near ? 'willow' : rand() < 0.16 ? 'pine' : 'camphor')
    else garden.shrub(x, z, 1.2 + rand() * 2.2, land(x, z))
  }
  for (let i = 0; i < 240; i++) {
    const a = data.water[0].points[i % data.water[0].points.length]
    const b = data.water[0].points[(i + 1) % data.water[0].points.length]
    const t = rand(),
      x = T.MathUtils.lerp(a[0], b[0], t),
      z = T.MathUtils.lerp(a[1], b[1], t)
    const [u, v] = bridgeUV(x, z)
    if (Math.abs(v) < 3 || (u < 0 && v > 11 && v < 24)) continue
    const [X, Z] = atBridge(u + Math.sign(u) * 1.72, v)
    garden.shrub(X, Z, 0.65 + rand() * 0.94, terrace - 0.26)
  }
  garden.finish(null, false)
  return garden
}
export function mountainGrounds(scene, kit, campus, routes) {
  const reflect = terrain(scene, kit, campus)
  const garden = plant(scene, kit, campus, routes)
  return {
    surfaceHeight,
    fenceHeight: land,
    waterUpdate(time, camera) {
      garden.update(time, camera)
      reflect(time, camera)
    },
  }
}
