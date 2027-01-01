import assert from 'node:assert/strict'
import test from 'node:test'
import { architecture } from '../src/architecture.js'
import { ground } from '../src/grounds.js'
import { roomDiscoveries, furnishLayout, isOpenPlan, drawOpenPlan } from '../src/interiorLayouts.js'
import { fitRoom, programs, roomName, pointAt, relative } from '../src/rooms.js'
import { moveWithCollisions } from '../src/walker.js'
import campus from '../src/osm.json' with { type: 'json' }

const noop = () => {}
const emptyKit = {
  box: noop,
  cylinder: noop,
  obstacle: noop,
  poster: noop,
  sign: noop,
  roof: noop,
  mesh: noop,
}
const entries = architecture(emptyKit, campus, ground)
const allKinds = [...Object.keys(roomDiscoveries), 'workshop', 'fluid']

function build(kind) {
  const entry = { ...entries.find((e) => e.kind === kind) }
  const walls = [],
    pieces = []
  const kit = (x0 = 0, z0 = 0) => ({
    ...emptyKit,
    obstacle(x, z, w, d, rot = 0, h) {
      const [X, Z] = pointAt(entry, x0 + x, z0 + z)
      walls.push({ x: X, z: Z, w, d, rot: rot + entry.rot, h })
    },
    box(x, y, z, w, h, d) {
      pieces.push([x0 + x, 0.017 + y, z0 + z, w, h, d])
    },
    cylinder(x, y, z, r, b, h) {
      const width = 2 * Math.max(r, b)
      pieces.push([x0 + x, 0.017 + y, z0 + z, width, h, width])
    },
  })
  fitRoom(kit(), entry, {}, true)
  if(kind!=='canteen') for (const s of [-1, 1]) assert.ok(furnishLayout(kit(s * 6.4, -10.125), kind, s, {}))
  function visitor(u, v) {
    const [x, z] = pointAt(entry, u, v)
    const pos = { x, z }
    function walk(a, b) {
      const [tx, tz] = pointAt(entry, a, b)
      moveWithCollisions(pos, tx - pos.x, tz - pos.z, walls)
      const [px, pz] = relative(entry, pos.x, pos.z)
      assert.ok(Math.hypot(a - px, b - pz) < 0.001, kind + ' 目标 ' + [a, b] + ' 实际 ' + [px, pz])
    }
    walk(u, v)
    return walk
  }
  return { entry, walls, pieces, visitor }
}

test('功能分区保留两侧传送点和门口的完整步行路线', () => {
  const silhouettes = new Set()
  for (const kind of allKinds) {
    const { entry, visitor, walls, pieces } = build(kind)
    assert.ok(pieces.length > 200, kind)
    for (const values of pieces) assert.ok(values.every(Number.isFinite))
    const walk = visitor(0, 1.56)
    walk(0, -2.35)
    for (const s of [-1, 1]) {
      const x = s * 6.4
      walk(x, -2.35)
      walk(x, -8.54)
      assert.equal(roomName(entry, x, -8.54), programs[kind][+(s > 0)])
      walk(x, -11.3)
      walk(x, -2.35)
      walk(0, -2.35)
    }
    walk(0, 1.56)
    silhouettes.add(JSON.stringify(walls.map((w) => [w.w, w.d, w.h])))
  }
  assert.equal(silhouettes.size, allKinds.length)
})

test('十二个交互对象锚定真实网格，走到站位后均在伸手范围内', () => {
  assert.equal(Object.keys(roomDiscoveries).length, 12)
  for (const [kind, item] of Object.entries(roomDiscoveries)) {
    const { entry, pieces, visitor } = build(kind)
    const {
      side,
      x,
      y,
      z,
      stand: [sx, sz],
    } = item
    assert.ok(
      pieces.some(
        ([u, h, v, w, height, d]) =>
          Math.abs(x - u) <= w / 2 + 0.046 &&
          Math.abs(y - h) <= height / 2 + 0.046 &&
          Math.abs(z - v) <= d / 2 + 0.046,
      ),
      kind + ' 未落在交互目标上',
    )
    assert.ok(Math.hypot(x - sx, z - sz) < 1.6, kind)
    const name = programs[kind][+(side > 0)]
    assert.equal(roomName(entry, sx, sz), name)
    const walk = visitor(side * 6.4, -8.54)
    walk(side * 6.4, sz)
    walk(sx, sz)
    walk(side * 6.4, sz)
    walk(side * 6.4, -2.35)
  }
})

test('演示波槽只改变上表面，蒸汽和水波随可见材质重新绘制', (t) => {
  let time = 0
  t.mock.method(performance, 'now', () => time)
  const effects = []
  const k = { ...emptyKit, mesh: (geometry, material) => effects.push({ geometry, material }) }
  furnishLayout(k, 'canteen', 1)
  furnishLayout(k, 'teaching', -1)
  const vapour = effects.find((e) => e.material.uniforms?.phase)
  const water = effects.find((e) => e.material.isMeshPhongMaterial)
  const positions = water.geometry.attributes.position
  water.material.onBeforeRender()
  const heights = Array.from({ length: positions.count }, (_, i) => positions.getY(i))
  time = 318
  vapour.material.onBeforeRender()
  assert.ok(vapour.material.uniforms.phase.value > 0)
  water.material.onBeforeRender()
  assert.ok(heights.some((y, i) => Math.abs(y - positions.getY(i)) > 0.01))
  heights.forEach((y, i) => {
    if (y < 0.96) assert.equal(positions.getY(i), y)
    assert.ok(positions.getY(i) < 1.282)
  })
})

test('大开间向中庭、取餐区和行政窗口敞开，平面图使用匹配分区', () => {
  for (const kind of ['library', 'canteen', 'office']) {
    const { entry, visitor } = build(kind)
    assert.ok(isOpenPlan(kind) && entry.openPlan)
    const labels = []
    drawOpenPlan(
      {
        fillText(str) {
          labels.push(str)
        },
        fillRect() {},
      },
      kind,
      entry.d,
      programs[kind],
    )
    assert.deepEqual(labels, programs[kind].slice(0, 2))
    const walk = visitor(0, -2.35)
    if (kind === 'library') {
      walk(0, -entry.d - 1.48)
      walk(0, -8.35)
      walk(-3.34, -8.35)
    } else {
      walk(-3.5, -2.35)
      walk(-3.5, -5.48)
    }
  }
  for (const kind of ['dorm', 'market', 'round', 'tower', 'sport', 'dhData']) {
    assert.ok(!isOpenPlan(kind))
    assert.ok(!furnishLayout({}, kind, 1))
  }
})
