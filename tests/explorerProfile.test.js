import assert from 'node:assert/strict'
import test from 'node:test'
import { readProfile, saveOutfit, saveProfile } from '../src/explorerProfile.js'
import { prepareCampus } from '../src/branches/campus.js'
import { xixi } from '../src/branches/xixi.js'
import { huajiachi } from '../src/branches/huajiachi.js'
import { stops as home } from '../src/locations.js'

const west = prepareCampus(xixi).stops
const lake = prepareCampus(huajiachi).stops
const outfit = { look: 1, face: 3, build: 0, pack: false }

function memory() {
  const data = new Map()
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }
}

test('切换三校区时共用脸型、体型、造型和背包，锚点与自定义坐标分开保存', () => {
  const store = memory()
  const custom = { x: 24, z: 84, yaw: 0, name: '我的位置' }
  const first = { ...outfit, look: 0, face: 1, build: 2, pack: true }
  saveProfile(store, 'zhoushan', home, first, 'saved', custom)
  saveProfile(store, 'xixi', west, first, 'car', null)
  saveProfile(store, 'huajiachi', lake, first, 'bike', null)
  // Switching without respawning carries the draft outfit only.
  saveOutfit(store, outfit)
  assert.deepEqual(readProfile(store, 'zhoushan', home), { ...outfit, anchor: 'saved', custom })
  assert.deepEqual(readProfile(store, 'xixi', west), { ...outfit, anchor: 'car', custom: null })
  assert.deepEqual(readProfile(store, 'huajiachi', lake), { ...outfit, anchor: 'bike', custom: null })
})

test('华家池旧网球场与新增东大楼分别恢复，重新排列出生点后仍按地标定位', () => {
  const store = memory()
  store.setItem('huajiachi.explorer.3', JSON.stringify({ ...outfit, anchor: '10' }))
  const existing = readProfile(store, 'huajiachi', lake)
  assert.equal(lake[existing.anchor][6], 'tennis')
  assert.equal(existing.pack, false)
  for (const id of ['east', 'tennis', 'plaza', 'brick']) {
    const index = lake.findIndex((point) => point[6] === id)
    assert.notEqual(index, -1)
    saveProfile(store, 'huajiachi', lake, outfit, String(index), null)
    for (const stops of [lake, [...lake].reverse()]) {
      const saved = readProfile(store, 'huajiachi', stops)
      assert.equal(stops[saved.anchor][6], id)
    }
  }
})

test('旧版舟山外观可随行，单个校区存档损坏不影响其他校区或公共外观', () => {
  const store = memory()
  store.setItem('zhoushan.explorer.3', JSON.stringify({ look: 2, face: 3, anchor: 'pool' }))
  const old = readProfile(store, 'xixi', west)
  assert.equal(old.look, 2)
  assert.equal(old.face, 3)
  assert.equal(old.anchor, '0')
  store.setItem('xixi.explorer.3', '{')
  saveOutfit(store, outfit)
  assert.deepEqual(readProfile(store, 'xixi', west), { ...outfit, anchor: '0', custom: undefined })
  assert.equal(readProfile(store, 'zhoushan', home).anchor, 'pool')
})
