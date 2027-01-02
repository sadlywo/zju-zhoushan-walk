import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { fieldScene } from '../src/blueScene.js'
import {
  expeditions,
  photoScore,
  startExpedition,
  recordProject,
  readExpeditions,
  portraits,
} from '../src/blueExpedition.js'

function approach(game) {
  const s = game.s
  const target = s.target
  const photo = s.mode === 'photo'
  const threshold = photo ? 2.65 : target.operation === 'throw' ? 3.7 : 1.95
  for (let i = 0; i < 750; i++) {
    game.look()
    const d = Math.hypot(target.x - s.x, target.z - s.z)
    const y = target.y - s.y
    if (d < threshold && Math.abs(y) < 0.85 && s.speed < 0.45) break
    game.tick(0.05, {
      forward: Math.min(1, Math.max(0, d - threshold + 0.24) * 0.23),
      lift: Math.min(1, Math.max(-1, y * 0.4)),
    })
  }
  game.look()
  if (photo) s.frame = { x: 0, y: 0, front: true }
}

for (const mode of Object.keys(expeditions)) {
  test('完整操作四站、存档、复玩及科研去重 · ' + mode, () => {
    const log = readExpeditions()
    for (let round = 0; round < 2; round++) {
      const game = startExpedition(mode, 9.2)
      const s = game.s
      for (const p of s.samples) {
        assert.equal(s.target, p)
        approach(game)
        const status = game.scan()
        if (status === 'challenge') {
          const op = s.challenge
          if (op.options) game.answer(op.right)
          else {
            let i = 0
            while ((game.pulse() < op.low || game.pulse() > op.high) && i++ < 300) game.tick(0.03)
            game.answer()
          }
        }
        assert(s.scan > 0, JSON.stringify([mode, status, s.x, s.y, s.z, s.speed, p]))
        let done
        for (let i = 0; i < 60 && s.scan; i++) done = game.tick(0.05)
        assert(['record', 'complete'].includes(done))
      }
      const res = recordProject(s, log)
      assert.equal(res.first, !round)
      assert.equal(res.mission, mode)
      assert.equal(res.records.length, 4)
      assert(res.score >= 70 && res.score <= 100)
      assert.equal(recordProject(s, log), undefined)
      if (mode === 'sub') assert(res.records[3].pressure > res.records[0].pressure)
      const saved = readExpeditions({ getItem: () => JSON.stringify(log) })
      assert.equal(saved.projects[mode].repeats, round + 1)
    }
  })
}

test('摄影比赛由实际取景和速度评分，菜单暂停，补给不重置倒计时', () => {
  const g = startExpedition('photo')
  assert.equal(photoScore({ front: false, x: 0, y: 0 }, 2.5, 0), 0)
  assert.equal(photoScore({ front: true, x: 1, y: 1 }, 2.5, 0), 0)
  assert.equal(photoScore({ front: true, x: 0, y: 0 }, 2.52, 0), 25)
  g.s.paused = true
  g.tick(0.1)
  assert.equal(g.s.remaining, 150)
  g.s.paused = false
  g.tick(0.1)
  g.spawn()
  assert.equal(g.s.remaining, 149.9)
  g.s.runtime = 149.99
  assert.equal(g.tick(0.08), 'timeout')
  assert(!recordProject(g.s, {}))
})

test('沉船需探灯和断艉入口，侧壁阻挡，错判扣分，压载控制可以悬停', () => {
  const game = startExpedition('wreck')
  approach(game)
  game.s.light = false
  assert(game.scan().includes('探灯'))
  game.s.light = true
  assert.equal(game.scan(), 'challenge')
  assert(game.answer().includes('绿'))
  assert.equal(game.s.attempts, 1)
  game.s.challenge = null
  game.s.z = 1
  game.s.yaw = 0
  for (let i = 0; i < 24; i++) game.tick(0.1, { side: 1 })
  assert(game.s.x < 2.7)
  const sub = startExpedition('sub')
  sub.tick(0.1, { lift: -1 })
  assert(sub.s.vy < 0)
  for (let i = 0; i < 31; i++) sub.tick(0.1)
  assert(Math.abs(sub.s.vy) < 0.01)
})

test('照片存档仅允许本地 JPEG，拒绝外部链接和损坏深度', () => {
  const log = readExpeditions({
    getItem: () =>
      JSON.stringify({
        albums: {
          bream: { depth: 3, hour: 6, score: 25, image: 'https://example.invalid/a.jpg' },
          cuttle: { depth: -4, hour: 9 },
        },
      }),
  })
  assert.equal(log.albums.bream.image, '')
  assert.equal(log.albums.cuttle, undefined)
})

test('专项切换销毁独立物件，摄影回调和校园相机还原', (t) => {
  const old = globalThis.document
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1.4, 0.12, 600)
  const previous = scene.onAfterRender
  const stage = fieldScene(scene, camera)
  const initial = scene.children.length
  for (const mode of Object.keys(expeditions)) {
    const { s } = startExpedition(mode)
    stage.enter(s)
    stage.draw(s, 0.016)
    assert.equal(scene.children.length, initial + 1)
    assert(camera.matrixWorld.elements.every(Number.isFinite))
    if (mode === 'photo') {
      for (const p of portraits) {
        s.opened = p
        stage.draw(s, 0.016)
        assert(scene.getObjectByName(p.id))
      }
    }
  }
  stage.exit()
  assert.equal(scene.children.length, initial)
  assert.equal(scene.onAfterRender, previous)
  assert.equal(camera.fov, 60)
})
