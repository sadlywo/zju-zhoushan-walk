import { inDonghai } from '../src/donghai.js'
import { inHarbor } from '../src/harbor.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3, PlaneGeometry } from 'three'
import { architecture } from '../src/architecture.js'
import { ground, inside, makeSurfaceIndex } from '../src/grounds.js'
import { inNorthPlaza } from '../src/northGate.js'
import { stops, starts, STONE } from '../src/locations.js'
import { stoneGeometry } from '../src/spiritStone.js'
import { moveWithCollisions, strideLength } from '../src/walker.js'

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

test('鞋底高度取道路、草地与斜坡上重叠路面中的最高一层', () => {
  const surfaces = makeSurfaceIndex()
  const path = new PlaneGeometry(40, 12)
    .rotateX(-Math.PI / 2)
    .rotateZ(Math.PI / 6)
    .translate(-15, 12, 0)
  surfaces.add(path)
  surfaces.add(new PlaneGeometry(12, 12).rotateX(-Math.PI / 2).translate(-15, 13, 0))
  assert(Math.abs(surfaces.height(-15, 0) - 13) < 1e-5)
  assert(Math.abs(surfaces.height(-5, 0) - (12 + 10 / Math.sqrt(3))) < 1e-5)
  assert.equal(surfaces.height(-15, -9), -0.008)
  assert(surfaces.height(128, 144) > 29.95)
})
test('地标与校园数据坐标一致', () => {
  assert.equal(campus.buildings.length, 23)
  assert.equal(campus.meta.unit, 'm')
  const tower = campus.pois.find((p) => p.kind === 'tower')
  assert.equal(ground(tower.x, tower.z), 30)
  assert.equal(ground(0, 0), 0)
  assert(inside(220, 185, campus.water[0].points))
})
test('原有锚点编号不变，网球场和体育馆在可走区域且未落入湖中', () => {
  assert.deepEqual(stops.slice(18).map(s => s[0]), ['启真湖钓台', '网球场', '体育馆', '启真湖畔合唱','惠民桥码头','菜鸟驿站','自助洗衣房','遵义南楼'])
  for (const [name, x, z] of stops) {
    if (name === '北门') assert(inNorthPlaza(x, z), name)
    else if (name === '东海实验室') assert(inDonghai(x, z), name)
    else if (name === '惠民桥码头') assert(inHarbor(x,z),name)
    else if (name !== '南门广场') assert(inside(x, z, campus.boundary), name)
    assert(!inside(x, z, campus.water[0].points), name)
    const p = new Vector3(x, 0, z)
    moveWithCollisions(p, 0, 0, walls)
    assert(p.distanceTo(new Vector3(x, 0, z)) < 0.001, name)
  }
})
test('精神石题字面朝向锚点，每个直达链接都对应唯一的出生点', () => {
  for (const name of Object.values(starts))
    assert.equal(stops.filter(([s]) => s === name).length, 1)
  const [, x, z, yaw] = stops.find(([s]) => s === starts.stone)
  const g = stoneGeometry()
  g.computeBoundingBox()
  const { min, max } = g.boundingBox
  assert(min.y < 0 && max.y > 2 && max.x - min.x > 5.5)
  const { normal, uv } = g.attributes
  let face = 0
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    if (u < 0.27 || u > 0.79 || v < 0.23 || v > 0.8) continue
    assert(normal.getZ(i) > 0.5)
    face++
  }
  assert(face > 100)
  assert(Math.abs(Math.atan2(STONE.x - x, z - STONE.z) - yaw) < 1e-6)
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

test('步行与跑步的步频和移动速度匹配，骨骼动画可以连续循环', () => {
  const spm = (speed, gait) => (120 * speed) / strideLength(gait)
  assert(Math.abs(spm(2.05, 0) - 159) < 1)
  assert(Math.abs(spm(5.25, 1) - 194) < 1)
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  const end = 20 + bytes.readUInt32LE(12)
  const model = JSON.parse(bytes.toString('utf8', 20, end))
  for (const clip of model.animations.filter((c) =>
    ['idle', 'look_around', 'walk', 'run'].includes(c.name),
  )) {
    for (const sampler of clip.samplers) {
      const output = model.accessors[sampler.output]
      const view = model.bufferViews[output.bufferView]
      const offset = end + 8 + (view.byteOffset || 0) + (output.byteOffset || 0)
      const n = output.type === 'VEC4' ? 4 : 3
      const last = offset + (output.count - 1) * (view.byteStride || n * 4)
      const firstFrame = [],
        lastFrame = []
      for (let i = 0; i < n; i++) {
        firstFrame.push(bytes.readFloatLE(offset + i * 4))
        lastFrame.push(bytes.readFloatLE(last + i * 4))
      }
      // Opposite quaternion signs represent the same orientation.
      const near = (sign) => firstFrame.every((v, i) => Math.abs(v - sign * lastFrame[i]) < 1e-5)
      assert(near(1) || (n === 4 && near(-1)), clip.name + ' 首尾帧不连续')
    }
  }
})
