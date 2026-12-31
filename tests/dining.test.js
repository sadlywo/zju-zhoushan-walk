import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCanteen, diningFloor } from '../src/canteen.js'
import {
  windows,
  recipes,
  tables,
  steamer,
  orderingPoint,
  diningSpot,
  seatPlacement,
  chooseDish,
} from '../src/canteenPlan.js'
import { placeSetting } from '../src/diningFood.js'
import { roomDiscoveries } from '../src/interiorLayouts.js'
import { moveWithCollisions } from '../src/walker.js'

function sample() {
  const plates = [],
    walls = [],
    signs = [],
    entry = { kind: 'canteen', half: 14, d: 23 }
  const bind = buildCanteen(
    {
      box(...b) {
        plates.push(b)
      },
      cylinder(...b) {
        plates.push(b)
      },
      obstacle(x, z, w, d, rot = 0, h) {
        walls.push({ x, z, w, d, rot, h })
      },
      poster(...args) {
        signs.push(args)
      },
    },
    {},
    entry,
  )
  const group = {}
  const tick = bind(group)
  assert.equal(diningFloor(entry).group, group)
  tick(0.1, false)
  return { walls, plates, signs }
}
test('知味馆左手海鲜小炒和四个后窗均可到达，蒸笼保留原纪念品交互', () => {
  const { walls, plates, signs } = sample()
  assert.equal(windows.length, 5)
  assert.ok(windows[0].x < 0 && windows[0].yaw === Math.PI / 2)
  assert.ok(plates.length > 1000 && signs.length > 15)
  assert.equal(diningSpot(0, -2.31).stall, 0)
  assert.equal(diningSpot(-3.6, -3.2).stall, 0)
  assert.equal(diningSpot(4.55, -7.7).table, 1)
  assert.equal(diningSpot(0, 0.44), undefined)
  assert.equal(diningSpot(...roomDiscoveries.canteen.stand), undefined)
  assert.ok(Math.hypot(steamer.x - roomDiscoveries.canteen.x, steamer.z - roomDiscoveries.canteen.z) < 0.001)
  const visitor = { x: 0, y: 0.02, z: -0.15 }
  const walk = (x, z) => {
    moveWithCollisions(visitor, x - visitor.x, z - visitor.z, walls)
    assert.ok(Math.hypot(visitor.x - x, visitor.z - z) < 0.01, 'blocked at ' + [x, z])
  }
  walk(0, orderingPoint.z)
  walk(orderingPoint.x, orderingPoint.z)
  assert.equal(diningSpot(visitor.x, visitor.z).stall, 0)
  walk(0, orderingPoint.z)
  walk(0, -18.26)
  for (const [i, stall] of windows.entries())
    if (i) {
      walk(stall.x, -18.26)
      assert.equal(diningSpot(visitor.x, visitor.z).stall, i)
      walk(0, -18.26)
    }
})
test('十张实木桌的座位相向，每个有人用餐的桌位可从旁边拼桌', () => {
  const { walls } = sample()
  assert.equal(tables.length, 10)
  for (const [i, [x, z, name]] of tables.entries()) {
    const guest = seatPlacement(i, true),
      player = seatPlacement(i)
    assert.equal(guest.x, player.x)
    assert.ok(guest.z < z && player.z > z)
    if (!name) continue
    const origin = { x: x - 1.55, z, y: 0 }
    moveWithCollisions(origin, 0, 0, walls)
    assert.equal(diningSpot(origin.x, z)?.table, i)
  }
})
test('知味馆跨窗口选菜、撤回和餐盘容量，十七道菜都有可显示的三维模型', () => {
  assert.equal(recipes.length, 17)
  assert.equal(new Set(recipes.map((r) => r.id)).size, recipes.length)
  const selected = ['hairtail', 'rice', 'tea'].reduce(chooseDish, [])
  assert.equal(
    selected.reduce((s, d) => s + d.price, 0),
    17,
  )
  assert.equal(chooseDish(selected, 'buns'), selected)
  assert.deepEqual(
    chooseDish(selected, 'tea').map((d) => d.id),
    ['hairtail', 'rice'],
  )
  assert.equal(chooseDish(selected, 'invalid'), selected)
  for (const recipe of recipes) {
    const { root, courses, remaining } = placeSetting([recipe.shape])
    const [food] = courses
    assert.ok(food.geometry.attributes.position.count > 60, recipe.id)
    assert.ok(food.geometry.attributes.position.array.every(Number.isFinite), recipe.id)
    remaining(0.5)
    assert.ok(food.scale.x < 1 && food.scale.x > 0)
    remaining(0)
    assert.equal(food.visible, false)
    assert.equal(root.children[1].visible, true)
  }
})
