import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { createPaddling, gates, onWater } from '../src/kayak.js'
import { courses, medal } from '../src/kayakCourses.js'
import { createRaceMarkers } from '../src/kayakMarkers.js'
import { createGates } from '../src/kayakPier.js'

function start(id, berth = 0) {
  const game = createPaddling()
  assert(!game.selectCourse(id))
  assert(game.enter(game.boats[berth]))
  assert.equal(game.course.gates, gates)
  assert(game.selectCourse(id))
  game.challenge()
  assert(!game.selectCourse('six'))
  return game
}

test('追浪和环湖所有浮标都在湖内，三种艇与多种帧率下仅使用划行输入可按序完赛', () => {
  assert.deepEqual(courses.map((c) => c.gates.length), [6, 5, 11])
  for (const course of courses.slice(1)) {
    for (const post of course.posts) assert(onWater(post.x, post.z))
    for (const dt of [1 / 60, 1 / 30, 0.1]) {
      for (let i = 0; i < 3; i++) {
        const game = start(course.id, i)
        const { current: boat, race, water } = game
        const p = boat.position
        game.drive(boat, 1, 0, 0, false)
        assert.equal(race.elapsed, 0)
        const passed = []
        let drift = false
        while (course.gates[race.next] && race.elapsed < 110) {
          const gate = course.gates[race.next]
          const error = Math.atan2(gate.x - p.x, p.z - gate.z) - boat.yaw
          const delta = Math.atan2(Math.sin(error), Math.cos(error))
          const before = race.next
          game.drive(boat, dt, Math.abs(delta) > 0.7 ? 0.5 : 1, 2 * delta, false)
          assert(onWater(p.x, p.z))
          if (race.next !== before) passed.push(before)
          if (water.flow) drift = true
        }
        assert.deepEqual(passed, course.gates.map((_, i) => i))
        assert.equal(drift, course.id === 'loop')
        assert(water.boosts > 0)
        const result = race.elapsed
        assert(result > 10 && result < course.medals[1])
        game.drive(boat, 1, 1, 0, false)
        assert.equal(race.elapsed, result)
        assert.equal(medal(course, course.medals[0]), '金牌')
        assert.equal(medal(course, course.medals[1]), '银牌')
        assert.equal(medal(course, course.medals[2]), '铜牌')
        assert.equal(medal(course, course.medals[2] + 1), '完赛')
      }
    }
  }
})

test('路线重试及下艇清空干扰物，切回自由划行不改变当前位置', () => {
  const game = start('sprint')
  const { current: boat, water } = game
  const six = start('six')
  game.drive(boat, 3.7, 1, 0, false)
  six.drive(six.current, 3.7, 1, 0, false)
  assert(water.boost > 0)
  assert(water.boosts === 1 && boat.speed > six.current.speed)
  const p = boat.position.clone()
  game.challenge()
  assert.equal(water.boost, 0)
  assert.equal(water.objects.length, 0)
  assert(p.equals(boat.position))
  assert(game.selectCourse('loop'))
  game.challenge()
  assert.equal(water.boosts, 0)
  game.drive(boat, 4, 1, 0, false)
  assert.equal(water.hits, 1)
  assert(water.impact)
  game.exit(boat)
  assert.equal(water.impact, 0)
  assert.equal(water.objects.length, 0)
  assert(game.enter(boat))
  assert.equal(game.course.id, 'six')
})

test('漂木与艇身的碰撞只计一次，能错开时机绕行，逆向经过箭头不触发奖励', () => {
  const { water, current: boat } = start('loop')
  const wood = water.objects.find((item) => item.kind === 'wood')
  boat.position.set(wood.x, 0, wood.z)
  boat.speed = 4
  water.advance(boat, 2, 1 / 60)
  assert(!wood.spent)
  water.advance(boat, Math.PI / 0.76, 1 / 60)
  assert(wood.spent && boat.speed < 2)
  water.advance(boat, Math.PI / 0.76, 1 / 60)
  assert.equal(water.hits, 1)
  const pad = water.objects.find((item) => item.kind === 'boost')
  boat.position.set(pad.x, 0, pad.z)
  boat.yaw = pad.yaw + Math.PI
  water.advance(boat, 5, 1 / 60)
  assert.equal(water.boost, 0)
  boat.yaw = pad.yaw
  water.advance(boat, 6, 1 / 60)
  assert.equal(water.boosts, 1)
  water.advance(boat, 8, 2)
  assert.equal(water.boost, 0)
})

test('航线切换按真实门数绘制浮标，模型与碰撞位置一致，退出后无残留干扰', () => {
  const scene = new Scene()
  const { course, water, current } = start('loop')
  const gatesUpdate = createGates(scene, course.gates.length)
  const raceUpdate = createRaceMarkers(scene, course.pieces.length)
  water.advance(current, 1, 1 / 60)
  gatesUpdate(1, 0, course.gates)
  raceUpdate(water.objects, 1)
  const posts = scene.getObjectByName('航门左浮标')
  assert.equal(posts.count, 11)
  const logs = scene.getObjectByName('kayak/driftwood')
  assert(logs.visible && logs.count === 4)
  const first = water.objects[0]
  assert(Math.abs(logs.instanceMatrix.array[12] - first.x) < 1e-4)
  assert(Math.abs(logs.instanceMatrix.array[14] - first.z) < 1e-4)
  for (const mesh of scene.children) {
    for (const attr of Object.values(mesh.geometry.attributes)) assert(attr.array.every(Number.isFinite))
    if (mesh.instanceMatrix) assert(mesh.instanceMatrix.array.every(Number.isFinite))
  }
  gatesUpdate(1.1, -1, gates)
  raceUpdate([], 1.1)
  assert.equal(posts.count, 6)
  assert(scene.children.every((mesh) => !mesh.name.startsWith('kayak/') || !mesh.visible))
})
