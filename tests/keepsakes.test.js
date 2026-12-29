import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { Scene, Texture, TextureLoader, Raycaster, Vector3 } from 'three'
import campus from '../src/osm.json' with { type: 'json' }
import { architecture } from '../src/architecture.js'
import { ground, grounds, northCampusRoutes } from '../src/grounds.js'
import { createBikes } from '../src/bikes.js'
import { addCampusDetails } from '../src/campusDetails.js'
import { buildSpiritStone } from '../src/spiritStone.js'
import { makeKit } from '../src/kit.js'
import { createInteriors } from '../src/interiors.js'
import { pointAt, relative, roomName } from '../src/rooms.js'
import { moveWithCollisions } from '../src/walker.js'
import { keepsakes, approachable, createLifeSave } from '../src/keepsakes.js'
import { catList } from '../src/campusCats.js'
import { dormRooms, dormRoomAt } from '../src/dorms.js'
import { stops } from '../src/locations.js'

// Keep this independent of the room definitions. A correct-looking object in
// a second copy of the same interior (e.g. the library side door) must not count.
const targets = {
  gate: ['南门广场', '校名石'],
  stone: ['大学精神石', '石刻题字'],
  court: ['凝思亭', '南侧木柱'],
  market: ['教育超市', '收银屏'],
  dorm: ['龙泉南楼', '贝壳标本盒', '101'],
  dorm2: ['龙泉北楼', '复古收音机', '104'],
  dorm3: ['遵义南楼', '胶片相机', '103'],
  dorm4: ['遵义北楼', '船模展示架', '102'],
  library: ['图书馆', '翻开的海图'],
  teaching: ['教学楼', '演示波槽'],
  student: ['学生活动中心', '话筒'],
  canteen: ['知味馆', '竹蒸笼'],
  office: ['行政楼', '取号机'],
  medical: ['医务楼', '身高尺'],
  hotel: ['海际酒店', '前台铜铃'],
  history: ['县工委旧址', '科考船模型'],
  engineering: ['海工楼', '压力筒观察窗'],
  science: ['海科楼', '岩芯盒'],
  robot: ['智海楼', '水下机器人摄像头'],
  harbor: ['港工楼', '红色航标'],
}

const scene = new Scene()
let items, entries, surfaceHeight, interiors, colliders

before((t) => {
  // Replace browser image I/O only. Retain terrain, stone, trees, parked
  // bicycles, furniture, doorway transforms, room detection and collision.
  const context = { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }
  const brush = new Proxy(context, { get: (obj, key) => obj[key] ?? (() => brush) })
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  try {
    const data = northCampusRoutes(campus)
    const kit = makeKit(scene, null)
    entries = architecture(kit, data, ground)
    surfaceHeight = grounds(scene, kit, data).surfaceHeight
    addCampusDetails(scene, kit, data, ground)
    buildSpiritStone(kit)
    createBikes(scene, kit, data, surfaceHeight)
    kit.finish()
    interiors = createInteriors(scene, kit, entries, true)
    colliders = kit.colliders
    items = keepsakes(entries)
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
})

function route(item) {
  const { entry: e, bedroom, side, stand } = item
  if (!e) {
    const start = item.id === 'court' ? '图书馆' : item.place
    const [, x, z] = stops.find(([name]) => name === start)
    // Walk up the library steps, through the atrium and onto the pavilion.
    if (item.id === 'court') return [[x, z], [0, 3.2], [stand[0], 3.2], stand]
    const tracked = item.id === 'stone' ? [stand[0] - 2.75, z] : [x, stand[1] + 3.5]
    return [[x, z], tracked, stand]
  }
  const [, z] = relative(e, ...stand)
  const path = [[0, 1.8]]
  if (bedroom?.capacity === 2) path.push([0, bedroom.z], [bedroom.x, bedroom.z])
  else if (item.id === 'market') path.push([0, -2.74], [0, z])
  else {
    const aisle = bedroom?.x ?? side * 6.4
    path.push([0, -2.35], [aisle, -2.35], [aisle, -8.54], [aisle, z])
  }
  return [...path.map(([u, v]) => pointAt(e, u, v)), stand]
}

function walkTo(item) {
  const path = route(item)
  const [a, b] = path[0]
  const pos = new Vector3(a, surfaceHeight(a, b), b)
  let room
  for (const [x, z] of path) {
    moveWithCollisions(pos, x - pos.x, z - pos.z, colliders)
    assert.ok(Math.hypot(pos.x - x, pos.z - z) < 1e-4, item.name + ' 通路受阻 ' + [x, z])
    room = interiors.update(pos, 1 / 30, false).room
    pos.y = room?.e.base ?? surfaceHeight(x, z, pos.y)
  }
  return { pos, room }
}

test('20 件藏品的交互点可从门外或校园锚点步行到达，视线落在对应物件上', () => {
  assert.equal(items.length, 20)
  assert.equal(new Set(items.map((item) => item.name)).size, 20)
  assert.deepEqual(new Set(items.map((item) => item.id)), new Set(Object.keys(targets)))
  for (const item of items) {
    const [building, object, number] = targets[item.id]
    const { pos, room } = walkTo(item)
    assert.equal(room?.e, item.entry, item.name)
    assert.equal(room?.e.name ?? item.place, building)
    assert.equal(item.target, object)
    assert.equal(item.bedroom?.number, number)
    if (number) {
      assert.equal(dormRoomAt(room.e.kind, room.x, room.z), item.bedroom)
      assert.equal(item.bedroom.object.name, object)
    } else if (room) assert.equal(roomName(room.e, room.x, room.z), item.area)
    assert.deepEqual(
      items.filter((i) => approachable(i, pos, room)),
      [item],
      building,
    )

    // Check the first visible surface, not just the stored interaction point.
    // A narrow ray can pass through ship railings, so sample an 8 cm strip.
    scene.updateMatrixWorld()
    const meshes = []
    scene.traverseVisible((node) => {
      if (node.isMesh) meshes.push(node)
    })
    const eye = pos.clone()
    eye.y += 1.57
    const target = new Vector3(item.x, item.y, item.z)
    const visible = [0, -0.04, 0.04].some((dy) => {
      const aim = target.clone().sub(eye)
      aim.y += dy
      const ray = new Raycaster(eye, aim.normalize(), 0, eye.distanceTo(target) + 0.25)
      const [hit] = ray.intersectObjects(meshes, false)
      return hit && hit.point.distanceTo(target) < 0.25
    })
    assert.ok(visible, building + ' · ' + object + ' 交互标记偏离模型或被遮挡')
  }
})

test('错误楼层、同类侧门、隔壁寝室和家具背面不触发收集', () => {
  const sideDoor = entries.find((e) => e.kind === 'robot' && e.name.includes('侧门'))
  assert.ok(sideDoor)
  for (const item of items) {
    const { pos, room } = walkTo(item)
    assert.ok(!approachable(item, { ...pos, y: pos.y + 5 }, room), item.id)
    assert.ok(!approachable(item, { ...pos, x: pos.x + 3 }, room), item.id)
    assert.ok(!approachable(item, pos, room ? null : { e: sideDoor }), item.id)
    // Within reach of the object, but on the wrong side of the interaction spot.
    const toward = new Vector3(item.x - pos.x, 0, item.z - pos.z).setLength(1.65)
    assert.ok(!approachable(item, pos.clone().add(toward), room), item.id)
    if (item.id === 'robot') assert.ok(!approachable(item, pos, { ...room, e: sideDoor }))
    if (!item.bedroom) continue
    for (const bedroom of dormRooms(room.e.kind)) {
      if (bedroom === item.bedroom) continue
      const [u, v] = bedroom.object.stand
      const [x, z] = pointAt(room.e, u, v)
      const wrongRoom = interiors.update({ x, z, y: pos.y }, 1 / 30, false).room
      assert.equal(dormRoomAt(room.e.kind, wrongRoom.x, wrongRoom.z), bedroom)
      assert.ok(!approachable(item, { x, z, y: pos.y }, wrongRoom))
      // Isolate room identity from the distance check.
      assert.ok(!approachable(item, pos, wrongRoom))
    }
  }
})

test('按藏品 ID 恢复进度，重复收集和伪造物品不会写档，入住和猫咪记录互不覆盖', () => {
  let raw = null,
    writes = 0
  const load = (list) =>
    createLifeSave(
      list,
      catList,
      () => raw,
      (s) => {
        raw = s
        writes++
      },
      assert.fail,
    )
  const save = load(items)
  const home = { kind: 'dorm3', number: '103', bed: 2 }
  assert.ok(save.move(home))
  const cat = catList[0].id
  save.pet(cat)
  assert.ok(!save.collect({ ...items[0] }))
  for (const [index, item] of items.entries()) {
    assert.ok(save.collect(item))
    assert.ok(!save.collect(item))
    assert.equal(save.badges.size, index + 1)
    const restored = load(keepsakes(entries).reverse())
    assert.deepEqual(restored.badges, save.badges)
    assert.deepEqual(restored.home, home)
    assert.equal(restored.bonds[cat], 1)
  }
  const reordered = keepsakes(entries).reverse()
  const restored = load(reordered)
  for (const item of reordered) assert.ok(!restored.collect(item))
  assert.equal(writes, 22)
  assert.equal(JSON.parse(raw).items.length, 20)
  assert.ok(restored.move(null))
  assert.equal(load(items).home, null)
  assert.equal(load(items).badges.size, 20)
})

test('异常存档过滤未知或重复 ID、错误床位和异常亲密度，禁用存储后仍可在本次漫游收集', () => {
  const [a, b, c] = catList.map((cat) => cat.id)
  const load = (raw) => createLifeSave(items, catList, () => raw, assert.fail, assert.fail)
  for (const raw of ['{', 'null', '[]', '{"items":"gate","home":{}}']) {
    const save = load(raw)
    assert.equal(save.badges.size, 0)
    assert.equal(save.home, null)
  }
  for (const kind of [['dorm'], { toString: 1 }, '__proto__']) {
    const home = { kind, number: '101', bed: 1 }
    const save = load(JSON.stringify({ home, items: ['gate'] }))
    assert.equal(save.home, null)
    assert.ok(!save.move(home))
    assert.deepEqual(save.badges, new Set(['gate']))
  }
  const invalid = { kind: 'dorm3', number: '103', bed: 3 }
  const recovered = load(
    JSON.stringify({
      items: ['stone', 'unknown', 'stone', null, 'history', 1],
      home: invalid,
      bonds: { [a]: -1, [b]: 7, [c]: 1.5, other: 3 },
    }),
  )
  assert.deepEqual(recovered.badges, new Set(['stone', 'history']))
  assert.equal(recovered.home, null)
  assert.ok(!recovered.move(invalid))
  assert.deepEqual([recovered.bonds[a], recovered.bonds[b], recovered.bonds[c]], [0, 5, 0])
  assert.ok(!Object.hasOwn(recovered.bonds, 'other'))

  const blocked = () => {
    throw new Error('storage blocked')
  }
  const warnings = []
  const session = createLifeSave(items, catList, blocked, blocked, (message) => warnings.push(message))
  assert.ok(session.collect(items[0]))
  assert.ok(!session.collect(items[0]))
  assert.deepEqual(session.badges, new Set([items[0].id]))
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /存档/)
})
