import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { trainingSet, exercises } from '../src/trainingProgram.js'
import { trainingPose } from '../src/trainingPose.js'
import { stations } from '../src/gymFloor.js'

test('力量区的训练台与一楼实际交互位置一致', () => {
  for (const [id, spec] of Object.entries(exercises)) {
    const spot = stations.find(s => s.id === id)
    assert.equal(spot.x, spec.x)
    assert.equal(spot.z, -9.5)
  }
})

test('力量训练须按时松开且完成回程才计数，过早或过迟都可重试', () => {
  for (const id of Object.keys(exercises)) {
    const game = trainingSet(id)
    for (const offset of [-.3, .64, 1.2]) {
      game.press(game.key)
      game.advance(game.spec.work + offset)
      game.release(game.key)
      assert.equal(game.phase, 'recovery')
      game.advance(2)
      assert.equal(game.count, 0)
      assert.equal(game.progress, 0)
    }
    for (let i = 0; i < game.spec.target; i++) {
      const key = id === 'row' ? (i % 2 ? 'KeyD' : 'KeyA') : 'Space'
      assert.equal(game.key, key)
      game.press(key === 'KeyA' ? 'KeyD' : 'KeyA')
      assert.equal(game.phase, 'ready')
      game.press(key)
      game.advance(game.spec.work + .27)
      assert.equal(game.progress, 1)
      assert(game.meter >= game.zone[0] && game.meter <= game.zone[1])
      game.release(key)
      game.advance(.42)
      assert.equal(game.count, i)
      assert(game.progress > 0 && game.progress < 1)
      game.press(key)
      assert.equal(game.advance(2), i === game.spec.target - 1)
      assert.equal(game.count, i + 1)
      assert.equal(game.perfect, game.count)
    }
    assert.equal(game.phase, 'done')
    game.press(game.key)
    assert.equal(game.advance(5), false)
  }
})

test('真实学生骨骼全程双脚固定、杠铃与哑铃保持在握心，离场还原姿势和背包', async () => {
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({})
  const bytes = readFileSync(new URL('../public/character/student.glb', import.meta.url))
  const { scene: model, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const root = new Group()
  root.add(model)
  root.position.set(213, .28, -56)
  root.rotation.y = -.92
  model.scale.setScalar(.98)
  const mixer = new AnimationMixer(model)
  mixer.clipAction(animations.find(clip => clip.name === 'idle')).play()
  mixer.update(0)
  const bones = model.getObjectByName('casual-walker').skeleton.bones
  const before = bones.map(b => b.quaternion.clone())
  const rig = trainingPose(root)
  const point = name => root.worldToLocal(model.getObjectByName(name).getWorldPosition(new Vector3()))
  const start = point('hips')
  const bag = model.getObjectByName('Daypack')
  bag.visible = true
  for (const id of Object.keys(exercises)) {
    let lastY, lastHeight
    for (const side of [1, -1]) {
      for (let i = 0; i <= 40; i++) {
        const { left, right } = rig.apply(id, i / 40, side, i * .12)
        assert.equal(bag.visible, false)
        const height = point('hips').y
        if (id === 'deadlift' && i > 0) assert(height > lastHeight)
        lastHeight = height
        const y = side === 1 ? left.y : right.y
        if (i > 0) assert(id === 'bench' ? y < lastY : y > lastY)
        lastY = y
        if (id !== 'row') assert(Math.abs(left.y - right.y) < .001)
        else if (i === 40) assert((left.y - right.y) * side > .39)
        for (const s of [1, -1]) {
          const suffix = s === 1 ? '_L' : '_R'
          const grip = s === 1 ? left : right
          const palm = point('hand' + suffix)
          if (id === 'bench') palm.add(new Vector3(0, .089, .023))
          if (id === 'deadlift') palm.add(new Vector3(0, -.089, -.023))
          if (id === 'row') palm.add(new Vector3(-.023 * s, -.089, 0))
          assert(palm.distanceTo(grip) < .003, id + ' ' + i + ' ' + palm.distanceTo(grip))
          const foot = point('foot' + suffix)
          assert(Math.abs(foot.y - .081) < .001)
          assert(Math.abs(foot.z - ({ bench: .595, row: -.205, deadlift: -.133 })[id]) < .001)
        }
      }
    }
    rig.reset()
    assert.equal(bag.visible, true)
    assert(point('hips').distanceTo(start) < .0001)
    bones.forEach((b, i) => assert(b.quaternion.equals(before[i]), b.name))
  }
})
