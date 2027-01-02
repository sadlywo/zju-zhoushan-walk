import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadPortraits } from '../src/faces.js'
import { dress } from '../src/appearance.js'
import { crewLimit } from '../src/crewLink.js'
import { createCrewActors, crewSnapshot, crewStations } from '../src/crewActors.js'
import { worldPoint } from '../src/harbor.js'
import { copyVehicle, moveVehicle } from '../src/crewActorGear.js'
import { createTraffic } from '../src/traffic.js'
import { createBikes } from '../src/bikes.js'
import { ground } from '../src/grounds.js'
import campus from '../src/osm.json' with { type: 'json' }

const outfit = { look: 2, build: 2, face: 4, pack: false }
const sample = { x: 3, y: 0.06, z: 40, yaw: Math.PI, speed: 2, mode: 'walk', name: '小海', outfit, aboard: false }
test('Crew pose messages reject invalid transforms and bound outfit and movement to the student rig', () => {
  for (const bad of [
    { x: NaN },
    { z: 9999999 },
    { y: Infinity },
    { speed: '15' },
    { mode: 'ride', ride: '__proto__' },
    { aboard: 1 },
    { mode: 'garage' },
  ])
    assert.equal(crewSnapshot({ ...sample, ...bad }), null)
  const other = crewSnapshot({
    ...sample,
    speed: 400,
    name: '  甲乙丙丁戊己庚辛壬癸\n',
    outfit: { look: 99, face: 'constructor' },
  })
  assert.deepEqual(other.outfit, { look: 0, face: 0, build: 0, pack: true })
  assert.equal(other.name, '甲乙丙丁戊己庚辛')
  assert(other.speed <= 90)
  assert.deepEqual(crewSnapshot(sample), sample)
})

test('Eight students fit behind the wheelhouse with room for the instructor and sampling winch', () => {
  assert.equal(crewStations.length, crewLimit)
  crewStations.forEach(([x, y, z], i) => {
    assert(Math.hypot(x + 0.83, z - 9.2) > 0.81)
    assert(Math.abs(x) < 1.21 && z > 8.5 && z < 12 && y > 0.96)
    for (const [a, , b] of crewStations.slice(0, i)) assert(Math.hypot(a - x, b - z) > 0.81)
  })
})

test('Remote riders borrow the campus models without moving the parked vehicle or registering a new collider', () => {
  const scene = new T.Scene(),
    kit = { colliders: [], box() {} }
  createTraffic(scene, kit, campus, ground)
  createBikes(scene, kit, campus, ground)
  const n = kit.colliders.length
  const bike = scene.getObjectByName('校园自行车')
  const origin = bike.position.clone()
  for (const ride of ['m4', 'sedan', 'bus', 'suv', 'veloce', 'bike']) {
    const model = copyVehicle(scene, ride)
    assert(model?.isGroup, ride)
    moveVehicle(model, { ride, spin: 3, phase: 0.7, steer: 0.2, paint: 0xda1122 })
    const bounds = new T.Box3().setFromObject(model)
    assert(bounds.min.toArray().every(Number.isFinite))
    assert(bounds.max.z - bounds.min.z > 1.5)
  }
  assert.equal(kit.colliders.length, n)
  assert(bike.position.equals(origin))
})

test('Real GLB crew interpolate across ±π, equip independent outfits, board, hide for labs and disembark', async (t) => {
  const read = (path) => Uint8Array.from(readFileSync(new URL('../public/' + path, import.meta.url))).buffer
  const ctx = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  globalThis.Path2D = class {}
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async function (path) {
    return this.parseAsync(read(path), '')
  })
  t.mock.method(T.TextureLoader.prototype, 'loadAsync', async () => new T.Texture())
  const { scene: model, animations } = await new GLTFLoader().loadAsync('character/student.glb')
  await loadPortraits()
  const walker = { root: new T.Group(), clips: Object.fromEntries(animations.map((clip) => [clip.name, clip])) }
  model.scale.setScalar(0.98)
  walker.root.add(model)
  dress(walker.root, 0)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.01, 2700),
    boat = new T.Group()
  scene.add(walker.root, boat)
  const actors = createCrewActors({ scene, walker, getOutfit: () => outfit })
  const [x, z] = worldPoint(-6.5, 0)
  const home = new T.Vector3(x, 0.071, z)
  assert(actors.teacher.position.distanceTo(home) < 0.01)
  const payload = actors.pack(new T.Vector3(3, 0.06, 40), Math.PI, 2, { name: '小海' })
  assert.deepEqual(payload, sample)
  assert(!actors.push('unknown', sample))
  actors.sync(['a', 'b', 'c', 'd', 'e'])
  assert(!actors.push('a', { ...sample, yaw: null }))
  assert(actors.push('a', sample))
  camera.position.set(3, 2, 46)
  const tick = (immersed = false, aboard = false) => actors.update(1 / 30, camera, boat, immersed, aboard, 'z')
  tick()
  const player = scene.getObjectByName('小海')
  assert(player.visible)
  assert.equal(player.getObjectByName('Daypack').visible, false)
  assert.equal(walker.root.getObjectByName('Daypack').visible, true)
  assert.notEqual(player.getObjectByName('Skin').geometry, walker.root.getObjectByName('Skin').geometry)
  assert(actors.push('a', { ...sample, x: 5, yaw: -Math.PI + 0.1, mode: 'jump', lift: 1, tuck: 0.7 }))
  tick()
  assert(player.position.x > 3 && player.position.x < 5)
  assert(Math.abs(player.rotation.y) < 0.1)
  for (const mode of ['wave', 'kick', 'punch', 'walk']) {
    actors.push('a', { ...sample, mode, time: 0.44 })
    tick()
    player.updateMatrixWorld(true)
    assert(player.getObjectByName('hand_R').matrixWorld.elements.every(Number.isFinite))
  }
  boat.position.set(x + 8, -0.9, z)
  camera.position.set(x, 4, z + 15)
  for (const id of ['a', 'b', 'c', 'd', 'e']) actors.push(id, { ...sample, aboard: true, name: '甲板' + id })
  tick(false, true)
  assert.equal(actors.teacher.parent, boat)
  assert.equal(boat.children.filter((el) => el.visible).length, 7)
  assert.equal(player.parent, boat)
  assert(player.getObjectByName('甲板救生衣').visible)
  const slot = player.position.clone()
  const a = player.getWorldPosition(new T.Vector3())
  boat.rotation.y = 0.45
  tick(false, true)
  assert(player.position.equals(slot))
  assert(player.getWorldPosition(new T.Vector3()).distanceTo(a) > 2)
  tick(true, true)
  assert(boat.children.every((p) => !p.visible))
  actors.sync(['a'])
  actors.push('a', sample)
  camera.position.set(3, 2, 46)
  tick()
  assert.equal(player.parent, scene)
  assert.equal(actors.teacher.parent, scene)
  assert(actors.teacher.position.equals(home))
  assert(!player.getObjectByName('甲板救生衣').visible)
  for (const ride of ['bike', 'scooter', 'kayak']) {
    actors.push('a', { ...sample, mode: 'ride', ride, steer: 0.22, phase: 0.3, effort: 0.76 })
    tick()
    player.updateMatrixWorld(true)
    assert(player.getObjectByName('hand_L').matrixWorld.elements.every(Number.isFinite))
  }
  // Seated passengers use the student's current rig; no standing avatar is
  // left behind, and the pose overlay releases the bones on disembarkation.
  actors.push('a', { ...sample, mode: 'passenger' })
  tick()
  assert(!player.visible)
  const vehicle = { type: 'm4', position: new T.Vector3(3, 0.06, 40), body: { rot: 0 } }
  actors.seats(1 / 30, camera, 'z', vehicle, 'a')
  assert(player.visible)
  const relative = (name) => player.getObjectByName(name).getWorldPosition(new T.Vector3()).sub(vehicle.position)
  const head = relative('head')
  assert(Math.abs(head.x + 0.37) < 0.06 && head.y > 0.88 && head.y < 1.26, head.toArray())
  assert(relative('foot_L').z > head.z + 0.45)
  assert(relative('hand_R').z > head.z)
  // Use real student armatures at all three assigned seats. Removing the
  // front occupant must leave both rear poses in the same local positions.
  for (const slot of [1, 2]) {
    tick()
    const seats = [null, null, null]
    seats[slot] = 'a'
    actors.seats(1 / 30, camera, 'z', vehicle, seats)
    const rear = relative('head')
    assert(rear.z < head.z - 0.62)
    assert(slot === 1 ? rear.x > 0.26 : rear.x < -0.26)
  }
  const coupe = new T.Group(),
    wheel = new T.Group(),
    dummy = new T.Group()
  coupe.name = 'traffic/M4'
  wheel.name = 'Steering'
  wheel.position.set(0.37, 0.825, 0.22)
  dummy.name = 'Driver'
  coupe.add(wheel, dummy)
  scene.add(coupe)
  actors.push('a', { ...sample, mode: 'ride', ride: 'm4', steer: 0.27 })
  tick()
  assert.equal(player.getObjectByName('Driver').visible, false)
  assert.equal(player.getObjectByName('Steering').rotation.z, 0.27 * 2.18)
  assert(relative('head').x > 0.25 && relative('head').y < 1.29)
  actors.push('a', sample)
  tick()
  assert(relative('head').y > 1.3)
  actors.sync([])
  assert(!player.parent)
  assert(!actors.push('a', sample))
})
