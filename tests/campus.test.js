import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { architecture } from '../src/architecture.js'
import { ground, inside } from '../src/grounds.js'
import { stops } from '../src/locations.js'
import { moveWithCollisions } from '../src/walker.js'

const campus = JSON.parse(readFileSync(new URL('../src/osm.json', import.meta.url)))
const walls = []
const noop = () => {}
architecture(
  {
    box: noop,
    cylinder: noop,
    sign: noop,
    roof: noop,
    mesh: noop,
    obstacle(x, z, w, d, rot, h) {
      walls.push({ x, z, w, d, rot, h })
    },
  },
  campus,
  ground,
)

test('地标与校园数据坐标一致', () => {
  assert.equal(campus.buildings.length, 23)
  assert.equal(campus.meta.unit, 'm')
  const tower = campus.pois.find((p) => p.kind === 'tower')
  assert.equal(ground(tower.x, tower.z), 30)
  assert.equal(ground(0, 0), 0)
  assert(inside(220, 185, campus.water[0].points))
})
test('十个目的地位于室外且未落入湖中', () => {
  assert.equal(stops.length, 10)
  for (const [name, x, z] of stops) {
    if (name !== '南门广场') assert(inside(x, z, campus.boundary), name)
    assert(!inside(x, z, campus.water[0].points), name)
    const p = new Vector3(x, 0, z)
    moveWithCollisions(p, 0, 0, walls)
    assert(p.distanceTo(new Vector3(x, 0, z)) < 0.001, name)
  }
})
test('南门校名墙挡住直行路线，两侧仍然可通行', () => {
  const p = new Vector3(-3, 0, 319)
  moveWithCollisions(p, 0, -48, walls)
  assert(p.z >= 292 && p.z < 293)
  for (const x of [-20.7, 14.7]) {
    const q = new Vector3(x, 0, 319)
    moveWithCollisions(q, 0, -58, walls)
    assert(Math.abs(q.z - 261) < 0.01)
    assert(Math.abs(q.x - x) < 0.01)
  }
})
test('图书馆庭院通道可达，旁边的砖墙不能穿越', () => {
  const p = new Vector3(0, 0, 45)
  moveWithCollisions(p, 0, -41, walls)
  assert(Math.abs(p.z - 4) < 0.01)
  const q = new Vector3(13, 0, 45)
  moveWithCollisions(q, 0, -41, walls)
  assert(q.z > 34)
})
test('高速移动不能穿透斜向薄墙，沿墙方向保留速度', () => {
  const p = new Vector3(0, 0, 3)
  moveWithCollisions(p, 0, -10, [{ x: 0, z: 0, w: 32, d: 0.08, rot: Math.PI / 4 }])
  assert(Math.abs((p.x + p.z) / Math.sqrt(2) - 0.42) < 0.001)
  assert(p.x > 3)
})
test('离线角色文件包含所有必需的骨骼动画', () => {
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  for (const name of ['idle', 'look_around', 'run', 'walk']) {
    const clip = model.animations.find((a) => a.name === name)
    assert(clip?.channels.length > 0, name)
  }
  assert(model.skins[0].joints.length > 10)
})
