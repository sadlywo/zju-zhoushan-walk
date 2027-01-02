import test from 'node:test'
import assert from 'node:assert/strict'
import { bridgeEntry, bridgeRoom } from '../src/oceanBridge.js'
import { libraryAt } from '../src/libraryLevels.js'
import { serviceSpot } from '../src/serviceSession.js'

test('地面导航缺少海拔时不应把玩家送上空中连廊', () => {
  const p = { x: bridgeEntry.x, z: bridgeEntry.z - 11 }
  for (const y of [undefined, NaN, 0, 4.2]) assert.equal(bridgeRoom(bridgeEntry, { ...p, y }), undefined)
  assert.equal(bridgeRoom(bridgeEntry, { ...p, y: bridgeEntry.base }).e, bridgeEntry)
  assert.equal(bridgeRoom(bridgeEntry, { y: bridgeEntry.base }), undefined)
})

test('归架在一楼，楼上同一位置不会触发归架', () => {
  const e = { kind: 'library', x: 0, z: 34, base: 4.2, rot: 0, half: 10.6 }
  assert.equal(serviceSpot({ e, x: 0, z: -4 }).id, 'books')
  for (const y of [9.05, 18.75]) {
    const floor = libraryAt(e, { x: 0, z: 30, y })
    assert.ok(floor)
    assert.equal(serviceSpot(floor), undefined)
    assert.equal(libraryAt(e, { x: NaN, z: 30, y }), undefined)
  }
})
