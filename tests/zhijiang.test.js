import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Scene, Vector3 } from 'three'
import { zhijiang, axis, atBridge, terrace } from '../src/branches/zhijiang.js'
import { buildZhijiang, mountainGrounds } from '../src/branches/zhijiangScene.js'
import { prepareCampus } from '../src/branches/campus.js'
import { buildDistrict } from '../src/branches/district.js'
import { branchTraffic, campusWalks } from '../src/branches/routes.js'
import { branchPerimeter } from '../src/branchPerimeter.js'
import { buildPerimeter } from '../src/perimeter.js'
import { makeKit } from '../src/kit.js'
import { createTraffic } from '../src/traffic.js'
import { createBikes } from '../src/bikes.js'
import { moveWithCollisions } from '../src/walker.js'
import { inside } from '../src/grounds.js'

function setup() {
  const campus = prepareCampus(zhijiang)
  const scene = new Scene()
  const ctx = new Proxy({}, { get: () => () => ctx })
  const original = globalThis.document
  globalThis.document = {
    createElement: () => ({ getContext: () => ctx }),
    createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
  }
  try {
    const kit = makeKit(scene, null)
    const routes = branchTraffic(campus)
    const entries = buildDistrict(kit, scene, campus, true)
    buildZhijiang(kit, campus, { getObjectByName: (key) => campus.landmarks[key] })
    const ground = mountainGrounds(scene, kit, campus, routes)
    const { paths, gates, rails } = branchPerimeter(campus)
    buildPerimeter(kit, paths, gates, rails, ground.fenceHeight)
    const cars = createTraffic(scene, kit, campus.data, ground.surfaceHeight, routes)
    const cycles = createBikes(scene, kit, campus.data, ground.surfaceHeight, routes.bikes)
    kit.finish()
    return { campus, routes, entries, cars, cycles, height: ground.surfaceHeight, walls: kit.colliders }
  } finally {
    if (original) globalThis.document = original
    else delete globalThis.document
  }
}
const { campus, routes, entries, cars, cycles, height, walls } = setup()

function clear(x, z, name) {
  assert.ok(campus.permitted(x, z), name + ' outside')
  const p = new Vector3(x, height(x, z), z)
  assert.ok(Number.isFinite(p.y))
  moveWithCollisions(p, 0, 0, walls)
  assert.ok(Math.hypot(p.x - x, p.z - z) < 0.001, name + ' blocked ' + [x, z])
}

test('之江地标与球场直达点在围墙内，未落水或被树木与车辆挡住', () => {
  assert.ok(entries.length)
  assert.equal(campus.data.meta.boundaryId, 506752910)
  for (const [name, x, z] of campus.stops) {
    clear(x, z, name)
    assert.ok(!campus.data.buildings.some((b) => inside(x, z, b.points)), name)
  }
  for (const b of [...campus.data.sports, ...campus.data.buildings])
    assert.ok(
      b.points.every((p) => inside(...p, campus.data.boundary)),
      b.name,
    )
  const { host, paths } = campusWalks(campus, walls)
  clear(host[0], host[1], '小潮')
  assert.ok(paths.length > 10)
})

test('之江正门和穿堂畅通，72 级石阶接入草坪，情人桥能双向通过且两侧禁入水面', () => {
  for (let i = -5; i <= 8; i += 0.25) clear(...campus.atGate(0, i), '正门')
  let last = 0
  for (let i = 60; i >= -23; i -= 0.125) {
    const point = axis(0, i)
    clear(...point, '石阶与穿堂 ' + i)
    const y = height(...point)
    assert.ok(Math.abs(y - last) < 0.18)
    last = y
  }
  assert.equal(last, terrace)
  for (let i = -15; i <= 15; i += 0.1) {
    const p = atBridge(i, 0)
    clear(...p, '情人桥 ' + i)
    assert.equal(height(...p), terrace)
  }
  for (const v of [-4, 4]) assert.equal(campus.permitted(...atBridge(0, v)), false)
  assert.ok(campus.wet(...atBridge(0, 0)))
  assert.ok(!campus.data.drivable(...atBridge(0, 0)))
})

test('之江车队在多层地形上可上下车，步行和球场高度正确', () => {
  assert.equal(cars.cars.length, 10)
  assert.equal(cycles.bikes.length, 5)
  assert.ok(routes.boosts.length)
  for (const [x, z] of routes.boosts) {
    assert.ok(campus.data.drivable(x, z), 'pickup on inaccessible road ' + [x, z])
    for (const [label, u, v] of campus.stops) assert.ok(Math.hypot(x - u, z - v) > 6, 'pickup at ' + label)
  }
  for (const [api, fleet] of [
    [cars, cars.cars],
    [cycles, cycles.bikes],
  ]) {
    for (const v of fleet) {
      assert.ok(v.spawn, v.name)
      clear(v.spawn.x, v.spawn.z, v.name)
      assert.ok(api.enter(v), v.name)
      const stop = api.exit(v)
      assert.ok(stop, v.name)
      clear(stop.x, stop.z, v.name)
    }
  }
  for (const p of campus.data.sports) assert.equal(height(p.x, p.z), 0.06)
})

test('五份 Blender 地标都已导出，GLB 包含带材质的几何且不引用外部贴图', () => {
  for (const key of Object.keys(campus.landmarks)) {
    const glb = readFileSync('public/models/zhijiang-' + key + '.glb')
    assert.equal(glb.toString('ascii', 0, 4), 'glTF')
    assert.equal(glb.readUInt32LE(8), glb.length)
    const doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
    assert.ok(doc.meshes.length && doc.materials.length >= 3, key)
    assert.ok(
      doc.images?.every((img) => !img.uri),
      key,
    )
    assert.ok(doc.accessors.every((a) => a.count > 0))
    if (key === 'clock')
      assert.equal(doc.nodes.filter((n) => /^Clock(Hour|Minute)(North|South|East|West)$/.test(n.name)).length, 8)
  }
})
