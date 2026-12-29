import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, Scene, Vector3 } from 'three'
import { xixi } from '../src/branches/xixi.js'
import { huajiachi } from '../src/branches/huajiachi.js'
import { chooseCampus, prepareCampus } from '../src/branches/campus.js'
import { buildDistrict } from '../src/branches/district.js'
import { branchGrounds } from '../src/branches/gardens.js'
import { loadCampusCars, branchStart } from '../src/branches/cars.js'
import { readFile } from 'node:fs/promises'
import { branchTraffic, campusWalks } from '../src/branches/routes.js'
import { createTraffic } from '../src/traffic.js'
import { createBikes } from '../src/bikes.js'
import { moveWithCollisions } from '../src/walker.js'
import { inside } from '../src/grounds.js'
import { courtFor } from '../src/court.js'
import { fitRoom, furnishedRoom, insideEntry, pointAt, programs, relative, roomName } from '../src/rooms.js'

const branches = [xixi, huajiachi]
const noop = () => {}

// Keep actual landmark meshes, collision hulls and furnished-room coordinates.
// Only labels and batched rendering need stand-ins when running without WebGL.
function setup(source, detailed = false, fleet = null) {
  const campus = prepareCampus(source)
  const scene = new Scene()
  const colliders = []
  const kit = {
    colliders,
    glass: { envMap: null },
    tiles: null,
    box: noop,
    roof: noop,
    grouped: noop,
    poster: noop,
    sign: noop,
    cylinder: noop,
    mesh: (g, m) => new Mesh(g, m),
    obstacle(x, z, w, d, rot = 0, h = 20) {
      colliders.push({ x, z, w, d, rot, h })
    },
  }
  const routes = branchTraffic(campus, fleet)
  let entries, terrain
  const previous = globalThis.document
  const ctx = new Proxy({}, { get: () => () => ctx })
  globalThis.document = {
    createElement: () => ({ getContext: () => ctx }),
    createElementNS: () => ({ addEventListener: noop, removeEventListener: noop }),
  }
  try {
    entries = buildDistrict(kit, scene, campus, detailed)
    terrain = branchGrounds(scene, kit, campus, entries, routes)
  } finally {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  }
  for (const entry of entries) {
    function roomKit(u, v) {
      return {
        ...kit,
        obstacle(x, z, w, d, rot = 0, h = 20) {
          kit.obstacle(...pointAt(entry, x + u, z + v), w, d, entry.rot + rot, entry.base + h)
        },
      }
    }
    fitRoom(roomKit(0, 0), entry, {})
    for (const side of [-1, 1]) furnishedRoom(roomKit(side * 6.4, -10.125), entry.kind, side)
  }
  const height = terrain.surfaceHeight
  const cars = createTraffic(scene, kit, campus.data, height, routes)
  const cycles = createBikes(scene, kit, campus.data, height, routes.bikes)
  return { campus, entries, colliders, routes, cars, cycles, height }
}

test('校区参数优先，原有舟山直达链接和未知校区都回到主校区', () => {
  for (const search of ['', '?start=m4', '?start=kayak', '?campus=unknown']) {
    assert.equal(chooseCampus(search, branches), null)
  }
  for (const { id } of branches) {
    assert.equal(chooseCampus('?start=' + id, branches).id, id)
    assert.equal(chooseCampus('?campus=' + id + '&start=library', branches).id, id)
  }
  assert.equal(chooseCampus('?campus=xixi&start=huajiachi', branches).id, 'xixi')
})

for (const source of branches) {
  const { campus, entries, colliders, routes, cars, cycles, height } = setup(source)
  const { name, frame, data, stops, permitted } = campus

  test(name + '加载精建地标后仍可使用原入口、车辆路线和直达点', () => {
    const full = setup(source, true)
    assert.deepEqual(full.entries.map((e) => e.name), entries.map((e) => e.name))
    const cores = source === xixi ? [[28, 82]] : [[-91.05, -265.8], [44.2, -271.8]]
    for (const [x, z] of cores) {
      const hull = full.colliders.find((c) => c.x === x && c.z === z && c.h > 15)
      assert.ok(hull && hull.w >= 19 && hull.d >= 18)
    }
    for (const [label, x, z] of stops) {
      const pos = new Vector3(x, 0, z)
      moveWithCollisions(pos, 0, 0, full.colliders)
      assert.ok(Math.hypot(pos.x - x, pos.z - z) < 0.001, label)
    }
    assert.deepEqual(full.routes.bikes, routes.bikes)
  })

  function clear(label, x, z) {
    assert.ok(permitted(x, z), label)
    const pos = new Vector3(x, 0, z)
    moveWithCollisions(pos, 0, 0, colliders)
    assert.ok(Math.hypot(pos.x - x, pos.z - z) < 0.001, label)
  }

  test(name + '地图边界、球场与全部直达点共用米制坐标，出生时不穿墙、不落水', () => {
    assert.equal(data.meta.unit, 'm')
    assert.ok(data.boundary.length >= 4)
    assert.ok(stops.length >= 6)
    assert.equal(new Set(stops.map((s) => s[6])).size, stops.length)
    for (const [x, z] of [...data.boundary, ...stops.map((s) => s.slice(1, 3))]) {
      assert.ok(Math.abs(x - frame.x) < frame.size / 2 && Math.abs(z - frame.z) < frame.size / 2)
    }
    assert.equal(permitted(frame.right + 100, frame.bottom + 100), false)
    for (const [label, x, z, yaw, , pitch, slug] of stops) {
      assert.ok([x, z, yaw, pitch].every(Number.isFinite) && slug, label)
      clear(label, x, z)
      assert.ok(Number.isFinite(height(x, z)), label)
      assert.ok(!data.buildings.some((b) => inside(x, z, b.points)), label)
    }
    for (const deck of campus.decks) {
      assert.ok(Math.abs(height(...deck.center) - deck.y) < 1e-5)
    }
    const ball = stops.find((s) => s[6] === 'basketball')
    assert.ok(Math.abs(height(ball[1], ball[2]) - 0.06) < 1e-5)
    assert.deepEqual(ball.slice(1, 4), courtFor(data.sports.find((s) => s.kind === 'basketball')).start)
    for (const field of data.sports.filter((s) => s.kind === 'soccer')) {
      assert.ok(permitted(field.x, field.z))
      assert.equal(data.drivable(field.x, field.z), false)
    }
  })

  test(name + '每栋开放建筑均可从室外穿过门厅到访两间房，再沿原路返回', () => {
    assert.ok(entries.some((e) => e.kind === 'reading'))
    assert.ok(entries.some((e) => e.kind === (campus.id === 'xixi' ? 'humanities' : 'agriculture')))
    for (const e of entries) {
      const [x, z] = pointAt(e, 0, 4.8)
      const p = new Vector3(x, e.base, z)
      function walk(u, v) {
        const [X, Z] = pointAt(e, u, v)
        assert.ok(permitted(X, Z), e.name)
        moveWithCollisions(p, X - p.x, Z - p.z, colliders)
        assert.ok(Math.hypot(X - p.x, Z - p.z) < 0.001, e.name + ' / ' + [u, v])
        return relative(e, p.x, p.z)
      }
      assert.ok(insideEntry(e, ...walk(0, -2.35)))
      for (const side of [-1, 1]) {
        const u = side * 6.4
        walk(u, -2.35)
        assert.equal(roomName(e, ...walk(u, -11.3)), programs[e.kind][Number(side > 0)])
        walk(u, -2.35)
        walk(0, -2.35)
      }
      assert.equal(insideEntry(e, ...walk(0, 4.8)), false)
    }
  })

  test(name + '志愿者、步行路线和加速带均在本校区', () => {
    const { host, paths } = campusWalks(campus, colliders)
    clear('志愿者', host[0], host[1])
    assert.ok(paths.length > 0)
    for (const { points } of paths) {
      for (const p of points) assert.ok(permitted(...p))
    }
    assert.ok(routes.boosts.length > 0)
    for (const p of routes.boosts) assert.ok(data.drivable(...p))
  })

  test(name + '每辆车都有可用车位，玩家可以上车、下车并再次找到车辆', () => {
    assert.deepEqual(
      cars.cars.filter((v) => !v.body.autonomous).map((v) => v.type),
      routes.parking.map((p) => p[1]),
    )
    assert.equal(
      cars.cars.filter((v) => v.body.autonomous).length,
      routes.lines.flatMap((l) => l.fleet).length,
    )
    assert.deepEqual(
      cycles.bikes.map((v) => v.name),
      routes.bikes.map((p) => p[0]),
    )
    for (const [api, vehicles] of [
      [cars, cars.cars],
      [cycles, cycles.bikes],
    ]) {
      for (const v of vehicles) {
        const { x, z } = v.position
        assert.ok(data.drivable(x, z), v.name)
        assert.ok(v.spawn, v.name)
        clear(v.name, v.spawn.x, v.spawn.z)
        assert.equal(api.nearest(v.spawn)?.name, v.name)
        assert.ok(api.enter(v), v.name)
        const exit = api.exit(v)
        assert.ok(exit, v.name)
        clear(v.name, exit.x, exit.z)
        assert.equal(api.nearest(exit)?.name, v.name)
      }
    }
  })

  test(name + '校门的汽车和单车可以实际前进和刹停', () => {
    for (const [api, v] of [
      [cars, cars.cars[0]],
      [cycles, cycles.bikes[0]],
    ]) {
      const start = v.position.clone()
      assert.ok(api.enter(v))
      for (let i = 0; i < 25; i++) api.drive(v, 1 / 30, 1, 0, false, [])
      assert.ok(v.position.distanceTo(start) > 0.5, v.name)
      for (let i = 0; i < 32; i++) api.drive(v, 1 / 30, 0, 0, true, [])
      assert.equal(v.speed, 0)
      assert.ok(api.exit(v))
    }
  })
}

test('华家池水面禁止通行，紫藤长廊桥面从南到北连续可走', () => {
  const c = prepareCampus(huajiachi)
  assert.ok(c.wet(-215, -144))
  assert.equal(c.permitted(-215, -144), false)
  const [a, b] = c.data.roads.find((r) => r.id === 338125073).points
  for (let i = 0; i <= 100; i++) {
    assert.ok(c.permitted(a[0] + ((b[0] - a[0]) * i) / 100, a[1] + ((b[1] - a[1]) * i) / 100))
  }
})

test('西溪与华家池均装配六款 Blender 汽车，保留旧直达链接和行驶车辆接管', async (t) => {
  const bytes = await readFile(new URL('../public/models/campus-cars.glb', import.meta.url))
  const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }))
  globalThis.campusAssets = { 'models/campus-cars.glb': url }
  t.after(() => {
    delete globalThis.campusAssets
    URL.revokeObjectURL(url)
  })
  const fleet = await loadCampusCars()
  const types = ['m4', 'carrera', 'g63', 'mx5', 'su7', 'mini']
  assert.deepEqual(Object.keys(fleet), types)
  for (const type of types) {
    const old = branchStart(type, false)
    assert.equal(branchStart(old, true), type)
    assert.equal(branchStart(type, true), type)
  }
  for (const source of branches) {
    const { cars: api, campus } = setup(source, true, fleet)
    assert.deepEqual(api.cars.slice(0, 6).map((v) => v.type), types)
    assert.equal(api.cars.filter((v) => v.body.autonomous).length, 4)
    for (const car of api.cars) {
      const label = campus.name + car.name
      assert.ok(car.drawModel && car.spawn && car.model.eye.every(Number.isFinite), label)
      assert.equal(api.nearest(car.spawn), car, label)
      assert.ok(api.enter(car), label)
      assert.equal(car.body.autonomous, false)
      const camera = { position: car.position.clone().add(new Vector3(...car.model.eye)) }
      const root = car.drawModel(0, camera)
      const wheel = root.getObjectByName(car.type + '_wheel_detail_LF')
      assert.equal(root.getObjectByName(car.type + '_driver_detail').visible, false)
      assert.ok(Math.abs(wheel.position.y - car.model.wheel) < 0.0001, label)
      for (let i = 0; i < 9; i++) api.drive(car, 1 / 30, 1, 0.6, false, [])
      car.drawModel(0.2, camera)
      assert.ok(Math.abs(wheel.rotation.x) > 0.01 && Math.abs(wheel.rotation.y) > 0.01, label)
      api.drive(car, 1 / 30, 0, 0, true, [])
      car.drawModel(0.3, camera)
      assert.ok(root.getObjectByName(car.type + '_shell_brake').material.emissiveIntensity > 1, label)
      assert.ok(api.exit(car), label)
    }
  }
})
