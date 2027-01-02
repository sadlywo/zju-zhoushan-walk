import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { roadCourses, createHeat, bestRun, raceClock, pacePlan, raceInputs } from '../src/roadRaceCourse.js'
import { gridPoint, gridSize } from '../src/roadRaceRoom.js'
import { driving } from '../src/traffic.js'
import { buildPortRoad } from '../src/portRoad.js'
import { buildHarbor } from '../src/harborScene.js'
import { buildPerimeter, zhoushanPerimeter } from '../src/perimeter.js'
import { m4Dimensions } from '../src/m4.js'
import { exoticModels } from '../src/exotics.js'
import { chargingSites } from '../src/scooter.js'

const noop = () => {}
function wharf() {
  const colliders = []
  const obstacle = (x, z, w, d, rot = 0, h = 20) => colliders.push({ x, z, w, d, rot, h })
  const kit = { box: noop, cylinder: noop, roof: noop, sign: noop, poster: noop, grouped: noop, colliders, obstacle }
  const env = {
    kit,
    scene: new T.Scene(),
    plane: noop,
    strip: noop,
    flora: { tree: noop, shrub: noop },
    tree: (x, z) => obstacle(x, z, 0.34, 0.34),
    lamp: (x, z) => obstacle(x, z, 0.16, 0.16),
    bench: (x, z, rot) => obstacle(x, z, 1.82, 0.59, rot),
  }
  const { paths, gates, rails } = zhoushanPerimeter(campus.boundary)
  buildPerimeter(kit, paths, gates, rails)
  buildPortRoad(env)
  buildHarbor(env)
  for (const site of chargingSites) obstacle(site.x, site.z, 0.65, 0.68, site.rot)
  return kit
}
const kit = wharf()
function grid(road, type = 'm4', assist = true, slot = -1) {
  const spot = slot < 0 ? road.path[0] : gridPoint(road, slot)
  const model = type === 'm4' ? m4Dimensions : exoticModels[type]
  const car = {
    type,
    body: { ...spot, w: model.w + 0.14, d: model.d + 0.08 },
    position: new T.Vector3(),
    model,
    speed: 0,
    spin: 0,
    steer: 0,
  }
  const physics = driving(kit, campus, () => 0.075, [car])
  assert(physics.enter(car))
  const heat = createHeat(road, car, assist, spot.lane)
  const move = (...args) => physics.drive(car, ...args)
  return { car, move, ...heat }
}
for (const road of roadCourses) {
  test(road.title + ' · 联机排位八车位互不重叠，全部可从南门辅助驾驶到终点', () => {
    const starts = []
    for (let slot = 0; slot < gridSize; slot++) {
      const start = gridPoint(road, slot)
      assert.ok(starts.every((p) => Math.hypot(p.x - start.x, p.z - start.z) > 2.9))
      starts.push(start)
      const race = grid(road, slot % 2 ? 'm4' : 'ombra', true, slot)
      race.step(3, 1, 0, false, race.move)
      for (let i = 0; i < 4500 && race.state.stage === 'live'; i++) {
        const op = race.step(1 / 50, 1, 0, false, race.move)
        assert.notEqual(op, 'recover', 'slot ' + slot + ' at ' + race.state.here.s)
      }
      assert.equal(race.state.stage, 'finish', 'slot ' + slot + ' at ' + race.state.here.s)
      assert.equal(race.state.crossings.length, road.gates.length)
    }
  })
  test(road.title + ' · 从浙大南门通过全部计时门到达码头，真实碰撞与车辆控制无卡点', () => {
    assert(road.length > 1000)
    assert.equal(road.gates.at(-1).name, '惠民桥码头')
    const race = grid(road)
    const { state: s } = race
    race.step(1, 1, 0, false, race.move)
    assert.equal(s.stage, 'lights')
    assert.equal(race.car.speed, 0)
    race.step(2, 1, 0, false, race.move)
    assert.equal(s.stage, 'live')
    for (let i = 0; i < 4600 && s.stage === 'live'; i++) {
      if (s.ready) {
        race.pulse()
        race.pulse()
      }
      const outcome = race.step(1 / 60, 1, 0, false, race.move)
      assert.notEqual(outcome, 'recover')
      assert(s.here.offset < s.here.width / 2, '车辆偏离路面')
    }
    assert.equal(s.stage, 'finish')
    assert.equal(s.passed, road.gates.length)
    assert.equal(s.perfect, road.gates.length)
    assert.equal(s.splits.at(-1), s.result)
    assert.equal(s.medal, '金牌')
    assert(s.result < s.rival.total)
    assert(s.topSpeed > 115)
    assert(race.car.speed === 0)
    const prior = s.result
    race.step(0.1, 1, 1, false, race.move)
    assert.equal(s.result, prior)
  })
  test(road.title + ' · 领航幻影计时可逆，车辆不会在路口跳过检查点', () => {
    const plan = pacePlan(road, 'ombra')
    for (const gate of road.gates) {
      assert(Math.abs(plan.progress(plan.elapsed(gate.s)) - gate.s) < 0.001)
    }
    const race = grid(road, 'ombra')
    race.step(3, 1, 0, false, race.move)
    const skip = race.step(0.02, 1, 0, false, () => {
      Object.assign(race.car.body, road.gates[1])
      race.car.speed = 18
    })
    assert.equal(skip, 'recover')
    assert.equal(race.state.passed, 0)
    const time = race.state.result
    race.reset(race.recover())
    assert.equal(race.state.result, time + 3)
    assert.equal(race.state.here.s, 0)
  })
}
test('手动模式原样传递油门与转向，辅助模式保留倒车和人工接管', () => {
  const road = roadCourses[0],
    race = grid(road),
    plan = pacePlan(road, 'm4')
  const h = road.at(road.bends[0].s - 5)
  Object.assign(race.car.body, h)
  race.car.speed = 24
  const get = (v, u, a) => raceInputs(road, plan, race.car, h, v, u, a)
  assert.deepEqual(get(1, -0.7, false), { throttle: 1, steer: -0.7 })
  assert.deepEqual(get(-1, 0.44, true), { throttle: -1, steer: 0.44 })
  assert.equal(get(1, 1, true).steer, 1)
  assert(get(1, 0, true).throttle < 1)
  assert(Math.abs(get(1, 0, true).steer) > 0.2)
})
test('最好成绩按车型、路线和驾驶模式独立保存，禁用本地存储仍可完成比赛', () => {
  const db = new Map(),
    storage = { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) }
  const [east, west] = roadCourses
  assert(bestRun(storage, east, 'm4', true, 49.81).newBest)
  assert.equal(bestRun(storage, east, 'm4', true, 56.19).best, 49.81)
  assert(bestRun(storage, east, 'm4', true, 40.01).newBest)
  assert(!bestRun(storage, west, 'm4', true).best)
  assert(!bestRun(storage, east, 'lunga', true).best)
  assert(!bestRun(storage, east, 'm4', false).best)
  assert.equal(bestRun(undefined, east, 'm4', true, 42.09).saved, false)
  assert.equal(raceClock(59.996), '01:00.00')
  assert.equal(raceClock(42.09), '00:42.09')
})
