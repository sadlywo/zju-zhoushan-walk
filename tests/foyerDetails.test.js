import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { fitFoyer } from '../src/foyerDetails.js'
import { makeKit } from '../src/kit.js'
import { labs, programs } from '../src/rooms.js'

function build(kind, passage = false) {
  const scene = new T.Group()
  const common = new T.MeshLambertMaterial()
  const kit = makeKit(scene, null, { brick: common, stone: common, glass: common, tiles: new T.Texture() })
  const e = { kind, half: 10.6, d: passage ? 20 : 30, passage }
  const labels = [], boxes = []
  const context = {
    fillText: str => labels.push(str),
    fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {},
    fill() {}, stroke() {}, save() {}, restore() {}, translate() {},
  }
  const saved = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  try {
    fitFoyer({
      ...kit,
      box(...args) {
        boxes.push(args)
        kit.box(...args)
      },
    }, e, { wood: common, lit: new T.MeshBasicMaterial() })
    kit.finish()
  } finally {
    if (saved === undefined) delete globalThis.document
    else globalThis.document = saved
  }
  return { scene, labels, boxes, obstacles: kit.colliders }
}

test('专用场馆、塔、门卫、超市和连廊沿用各自的门厅', () => {
  for (const kind of ['round', 'acoustic', 'coastal', 'tower', 'sport', 'gate', 'market', 'link', 'engineeringSide'])
    fitFoyer({}, { kind, half: 10.6 }, {})
  for (const overrides of [{ hall: true }, { gym: true }, { half: 4.8 }, { passage: true, d: 12 }])
    fitFoyer({}, { kind: 'teaching', half: 10.6, ...overrides }, {})
})

test('双面导视按进出方向标注实际房间，每个门厅的展板共享一张贴图', () => {
  for (const kind of ['library', 'teaching', 'student', 'dorm', 'dorm2', 'dorm3', 'dorm4', 'history',
    'office', 'canteen', 'hotel', 'medical', 'dhData', 'dhOptics', 'dhRobots', 'lab', ...Object.keys(labs)]) {
    const { labels, scene } = build(kind)
    const [left, right] = programs[kind]
    assert.ok(labels.includes(left) && labels.includes(right), kind)
    assert.ok(labels.includes('←  ' + right) && labels.includes(left + '  →'), kind)
    assert.equal(scene.children.filter(p => p.material.map).length, 1, kind)
    assert.ok(scene.children.length <= 6, kind)
  }
})

test('地面装饰与门厅吊顶不增加碰撞，贯通庭院和双侧门口均有净空', () => {
  for (const [kind, passage] of [['library', true], ['engineering', true], ['history', false], ['medical', false]]) {
    const { scene, obstacles, boxes } = build(kind, passage)
    assert.deepEqual(obstacles, [])
    const depth = passage ? 20 : 15.25
    for (const [x, y, z, w, h, d, , rot = 0] of boxes) {
      const dx = (Math.abs(w * Math.cos(rot)) + Math.abs(d * Math.sin(rot))) / 2
      const dz = (Math.abs(d * Math.cos(rot)) + Math.abs(w * Math.sin(rot))) / 2
      assert.ok(z + dz <= 0 && z - dz >= -depth, kind)
      if (y + h / 2 <= .013 || y - h / 2 >= 2.72) continue
      assert.ok(Math.abs(x) - dx >= 1.91, kind)
      if (Math.abs(z + 5.025) <= dz + .22) assert.ok(Math.abs(Math.abs(x) - 6.4) - dx > 1.15, kind)
    }
    for (const part of scene.children) {
      const { min, max } = new T.Box3().setFromObject(part)
      assert.ok(min.z >= -depth && max.z <= 0 && min.y >= -.001 && max.y <= 3.864, kind)
    }
  }
})
