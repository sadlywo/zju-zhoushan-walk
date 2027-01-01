import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Triangle, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { libraryFloor, librarySeats, libraryAt, libraryStarts, librarySpot } from '../src/libraryLevels.js'
import { fitLibraryLevel, libraryLift } from '../src/libraryInterior.js'
import { fitRoom } from '../src/rooms.js'
import { furnishLayout } from '../src/interiorLayouts.js'
import { moveWithCollisions } from '../src/walker.js'
import { local } from '../src/kit.js'

const entry = { name: '图书馆', kind: 'library', x: 0, z: 34, rot: 0, d: 20, passage: true, half: 10.6, base: 4.264 }
const noop = () => {}
function stage(n) {
  const e = libraryFloor(entry, n)
  const walls = []
  const k = {
    box: noop,
    cylinder: noop,
    poster: noop,
    grouped: noop,
    mesh: noop,
    obstacle(x, z, w, d, rot = 0, h = 20) {
      walls.push({ x, z, w, d, rot, h })
    },
  }
  if (n === 1) {
    fitRoom(k, e, {}, true)
    libraryLift(k, n, {})
    for (const s of [-1, 1]) {
      furnishLayout(
        {
          ...k,
          obstacle(u, v, ...args) {
            k.obstacle(u + s * 6.4, v - 10.125, ...args)
          },
        },
        'library',
        s,
      )
    }
  } else fitLibraryLevel(k, n, {})
  const [x, z] = n === 1 ? [0, 3] : libraryStarts[n]
  const p = { x, z, y: e.base }
  return function walk(u, v, free = true) {
    moveWithCollisions(p, u - p.x, v - p.z, walls)
    const d = Math.hypot(p.x - u, p.z - v)
    assert(free ? d < 1e-5 : d > 0.1, '从 ' + n + 'F 前往 ' + [u, v] + '，实际停在 ' + [p.x, p.z])
    return { e, x: p.x, z: p.z }
  }
}

test('楼层按实际高度切换，楼上避障独立，原一楼和室外地点不误判', () => {
  const file = libraryFloor(entry, 4)
  const lobby = libraryFloor(file, 2)
  assert.notEqual(file.floorWalls, lobby.floorWalls)
  assert.equal(libraryFloor(lobby, 1), entry)
  assert.equal(libraryFloor(entry, 3), undefined)
  assert.equal(libraryFloor({ kind: 'reading' }, 2), undefined)
  assert.equal(libraryAt(entry, { x: 0, z: 31, y: entry.base }), undefined)
  assert.equal(libraryAt(entry, { x: 0, z: 34, y: lobby.base }), undefined)
  assert.equal(libraryAt(entry, { x: 0, z: 31, y: lobby.base + 0.01 }).e, lobby)
  assert.equal(libraryAt(entry, { x: 0, z: 31, y: file.base + 0.02 }).e, file)
  assert.equal(libraryAt(file, { x: -12, z: 31, y: file.base }), undefined)
  assert.equal(libraryAt(false, { x: 0, z: 31, y: file.base }), undefined)
  assert.equal(librarySpot({ e: entry, x: 0, z: -3 }), undefined)
  assert.equal(librarySpot({ e: { kind: 'market' }, x: -8, z: -3 }), undefined)
})
test('从图书馆门厅乘电梯上二楼，穿过书亭到连廊并折返', () => {
  const ground = stage(1)
  ground(0, -3.45)
  assert.equal(librarySpot(ground(...libraryStarts[1].slice(0, 2))).level, 2)
  ground(0, -3.45)
  ground(0, 3)
  const walk = stage(2)
  const [x, z] = libraryStarts.bridge
  assert.equal(librarySpot(walk(0, -4)).id, 'toBridge')
  assert.equal(librarySpot(walk(x, z)).id, 'toBridge')
  walk(x, -22, false)
  walk(0, -3.45)
  assert.equal(librarySpot(walk(-8.48, -3.45)).level, 4)
  walk(-14, -3.45, false)
})
test('四楼五个位置均能从电梯走到，选座和实物一致，书桌与墙体可阻挡穿行', () => {
  const walk = stage(4)
  assert.equal(librarySeats.length, 5)
  for (const [i, [x, z, a]] of librarySeats.entries()) {
    walk(0, -5.8)
    const [u, v] = local(x, z, a, 0, -1.04)
    walk(u, -5.8)
    const spot = librarySpot(walk(u, v))
    assert.equal(spot.index, i)
    assert.equal(spot.id, 'study')
    assert.equal(spot.e, libraryFloor(entry, 4))
    walk(u, z - 1.4, false)
    walk(u, -5.8)
  }
  walk(0, -3.45)
  assert.equal(librarySpot(walk(-8.48, -3.45)).level, 2)
  walk(-8.48, 1, false)
})

test('图书馆东台阶入口到中庭之间没有砖柱、窗框等模型遮挡', async (t) => {
  const bytes = await readFile(new URL('../public/models/zhoushan-library.glb', import.meta.url))
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 })
  t.after(() => {
    delete globalThis.self
    delete globalThis.createImageBitmap
  })
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    '',
  )
  scene.updateMatrixWorld(true)
  const opening = new Box3(new Vector3(14, 4.2, 0.12), new Vector3(34, 8.2, 8.88))
  const face = new Triangle()
  scene.traverse((node) => {
    if (!node.isMesh || !opening.intersectsBox(new Box3().setFromObject(node))) return
    const { attributes, index } = node.geometry
    const count = index?.count ?? attributes.position.count
    const point = (p, i) =>
      p.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(node.matrixWorld)
    for (let i = 0; i < count; i += 3) {
      point(face.a, i)
      point(face.b, i + 1)
      point(face.c, i + 2)
      assert.ok(!opening.intersectsTriangle(face), node.name + ' · ' + i / 3)
    }
  })
})
