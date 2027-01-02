import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Texture, TextureLoader, Vector3 } from 'three'
import osm from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { makeKit } from '../src/kit.js'
import { grounds, ground, northCampusRoutes } from '../src/grounds.js'
import { createBridge } from '../src/oceanBridge.js'
import { createInteriors } from '../src/interiors.js'
import { createCampusFinish } from '../src/campusFinish.js'
import { addCampusDetails } from '../src/campusDetails.js'
import { createBikes } from '../src/bikes.js'
import { createSports } from '../src/sports.js'
import { gymCourt } from '../src/gym.js'
import { moveWithCollisions } from '../src/walker.js'
import { socialBook, directory, trio, classmates } from '../src/socialCampusBook.js'
import { makeDayRoute, registerStudent } from '../src/socialCampusRoutes.js'

function fixture() {
  const memory = new Map()
  const store = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) }
  const student = { s: { day: 1, cash: 0 }, reward: (_name, price) => (student.s.cash += price) }
  return { store, student, book: socialBook(student, store) }
}
test('Campus directory tracks daily conversation, first meeting and local profile without exceeding full affinity', () => {
  const { book, student, store } = fixture()
  assert.equal(new Set(directory.map((c) => c.id)).size, directory.length)
  for (const c of directory) {
    assert.ok(c.major && c.trait && c.prompt && c.choices.length === 2)
    assert.equal(book.reply(c, 0, false), 5)
    assert.equal(book.reply(c, 1, true), 6)
    assert.equal(book.reply(c, 0, true), 0)
  }
  assert.equal(book.friendship, 11)
  const reloaded = socialBook(student, store)
  assert.equal(reloaded.reply(classmates[0], 0, true), 0)
  student.s.day++
  reloaded.state.tide.bond = 99
  assert.equal(reloaded.reply(classmates[0], 1, true), 1)
  assert.equal(reloaded.state.tide.bond, 100)
  const blocked = socialBook(student, {})
  assert.equal(blocked.reply(trio[0], 0, true), 11)
  assert.equal(blocked.canSave, false)
})
test('Bluebird, Yellow Cat and Bunny award once and require the right interactions after accepting', () => {
  const { book, student, store } = fixture()
  assert.equal(book.pet('gold'), false)
  assert.equal(book.accept(classmates[0]), false)
  for (const c of trio) {
    assert.equal(book.progress(c, c.job.goal), false)
    assert.ok(book.accept(c))
    assert.equal(book.accept(c), false)
    assert.equal(book.claim(c), false)
  }
  assert.equal(book.pet('gold'), false)
  assert.equal(book.pet('gold'), false)
  assert.equal(book.state.yellowcat.done, 1)
  assert.equal(book.pet('ink'), true)
  assert.equal(book.progress(trio[0], -1), false)
  assert.equal(book.progress(trio[0], Infinity), false)
  assert.equal(book.progress(trio[0], 19.91), false)
  assert.equal(book.progress(trio[0], 0.5), true)
  assert.equal(book.progress(trio[2], 15.33), true)
  const resume = socialBook(student, store)
  assert.deepEqual(resume.state.yellowcat.cats, ['gold', 'ink'])
  for (const c of trio) {
    assert.ok(resume.claim(c))
    assert.equal(resume.claim(c), false)
    assert.equal(resume.state[c.id].bond, 24)
  }
  assert.equal(student.s.cash, 45)
  assert.equal(socialBook(student, store).claim(trio[0]), false)
})
test('Five timetables walk through doorways and up library steps, pause for a conversation and wrap at midnight', (t) => {
  const brush = new Proxy({}, { get: () => () => brush })
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const saved = { document: globalThis.document, Path2D: globalThis.Path2D }
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  globalThis.Path2D = class {}
  const campus = northCampusRoutes(osm)
  const scene = new Scene()
  const kit = makeKit(scene, null)
  const entries = architecture(kit, campus, ground)
  entries.push(createBridge(scene, kit).e)
  const gym = entries.find((e) => e.gym)
  createSports(scene, [...campus.sports, gymCourt(gym)], kit.colliders)
  const { surfaceHeight } = grounds(scene, kit, campus)
  createCampusFinish(scene, kit, campus, surfaceHeight)
  addCampusDetails(scene, kit, campus, ground)
  createBikes(scene, kit, campus, surfaceHeight)
  createInteriors(scene, kit, entries, true)
  const seen = new Set(),
    pos = new Vector3(),
    people = []
  for (const [slot, profile] of classmates.entries()) {
    const route = makeDayRoute(entries, slot)
    assert.equal(route.timetable(0).entry.kind, 'dorm')
    assert.equal(route.timetable(9).entry.kind, 'teaching')
    assert.equal(route.timetable(12.5).entry.kind, 'canteen')
    assert.equal(route.timetable(15).entry.kind, 'library')
    assert.equal(route.timetable(17.9).entry.kind, 'sport')
    assert.equal(route.timetable(20).where, '启真湖北岸')
    assert.equal(route.timetable(24).entry.kind, 'dorm')
    for (let i = 1; i < route.path.length; i++) {
      const a = route.path[i - 1],
        b = route.path[i],
        length = b.distance - a.distance
      assert.ok(length > 0)
      const key = JSON.stringify([a.x, a.z, b.x, b.z])
      if (seen.has(key)) continue
      seen.add(key)
      const walls = kit.colliders.filter((o) => {
        const r = (o.w + o.d) * 0.5 + 0.5
        return (
          o.x + r > Math.min(a.x, b.x) &&
          o.x - r < Math.max(a.x, b.x) &&
          o.z + r > Math.min(a.z, b.z) &&
          o.z - r < Math.max(a.z, b.z)
        )
      })
      const n = Math.ceil(length / 0.18)
      let height = surfaceHeight(a.x, a.z)
      for (let j = 0; j <= n; j++) {
        const x = a.x + ((b.x - a.x) * j) / n,
          z = a.z + ((b.z - a.z) * j) / n
        const y = surfaceHeight(x, z)
        pos.set(x, y, z)
        moveWithCollisions(pos, 0, 0, walls, 0.38)
        assert.ok(Math.hypot(x - pos.x, z - pos.z) < 1e-4, 'blocked at ' + x + ',' + z)
        assert.ok(Math.abs(height - y) < 0.24, 'vertical step at ' + x + ',' + z)
        height = y
      }
    }
    const npc = registerStudent({ people, entries, colliders: kit.colliders, surfaceHeight }, profile, slot)
    const hour = route.stops[2].depart + 0.1
    const player = new Vector3(1000, 0, 0)
    npc.update(0, 0, player, [])
    assert.ok(Number.isFinite(npc.p.position.x))
    npc.update(0.01, hour, player, [])
    assert.ok(npc.activity.moving)
    const from = npc.p.position.clone()
    player.copy(from).addScalar(5)
    npc.wait(1)
    npc.update(0.1, hour + 0.02, player, [])
    assert.equal(npc.p.position.distanceTo(from), 0)
    npc.update(0.91, hour + 0.04, player, [])
    assert.ok(npc.p.position.distanceTo(from) > 0 && npc.p.position.distanceTo(from) < 1.75)
    assert.equal(npc.p.motion, 1)
  }
  assert.equal(people.length, 5)
})
