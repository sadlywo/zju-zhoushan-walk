import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { fieldScene } from '../src/blueScene.js'
import {
  blueStations,
  nearStation,
  models,
  surveys,
  readNotes,
  startSurvey,
  tideAt,
  fieldKey,
} from '../src/blueMission.js'
import { inHarbor, canBoard } from '../src/harbor.js'
import { nearInstructor } from '../src/contacts.js'

const idle = { forward: 0, side: 0, lift: 0, turn: 0 }

test('Three survey signs are on the walkable pontoon outside the course and boarding triggers', () => {
  for (const point of Object.values(blueStations)) {
    assert.ok(inHarbor(point.x, point.z))
    assert.equal(canBoard(point.x, point.z), false)
    assert.equal(nearInstructor(point), false)
    assert.equal(nearStation(point), point)
  }
  assert.equal(nearStation({ x: 0, z: 0 }), undefined)
  assert.equal(nearStation({ x: 110, z: 1000 }), undefined)
})

function scan(survey) {
  assert.equal(survey.scan(), undefined)
  for (let i = 0; i < 60; i++) {
    const event = survey.tick(0.05, idle)
    if (event) return event
  }
  assert.fail('A scan should finish within three seconds')
}

test('All twelve survey stations can be reached by walking or swimming and only pay once', () => {
  const entries = {}
  for (const mode of Object.keys(surveys)) {
    const survey = startSurvey(mode, entries, 2)
    const { s } = survey
    assert.ok(survey.range(s.target) <= 2.7)
    if (mode === 'tide') survey.drawPreview()
    for (const p of s.samples) {
      survey.select(p.id)
      assert.ok(survey.exposed(p))
      for (let i = 0; i < 420 && survey.range(p) > 1.89; i++) {
        const distance = Math.hypot(s.x - p.x, s.z - p.z)
        const side = Math.atan2(p.x - s.x, s.z - p.z) - s.yaw
        const pace = Math.min(1, distance)
        const lift = mode === 'tide' ? 0 : Math.max(-1, Math.min(1, p.y + 1 - s.y))
        survey.tick(0.05, { turn: 0, forward: pace * Math.cos(side), side: pace * Math.sin(side), lift })
      }
      survey.select(p.id)
      assert.ok(survey.range(p) <= 2.7, p.title)
      assert.equal(scan(survey), 'sample')
      assert.equal(s.opened.id, p.id)
      const resource = s.resource
      survey.tick(0.1, idle)
      assert.equal(s.resource, resource)
      survey.resume()
      survey.select(p.id)
      assert.equal(scan(survey), 'repeat')
      survey.resume()
    }
  }
  assert.deepEqual(Object.keys(entries).sort(), models.map((p) => p.id).sort())
  const storage = { getItem: (k) => (k === fieldKey ? JSON.stringify(entries) : null) }
  assert.deepEqual(readNotes(storage), entries)
  assert.deepEqual(readNotes({ getItem: () => '{' }), {})
  assert.deepEqual(readNotes({ getItem: () => '{"bad":{},"net":{"depth":9,"hour":55}}' }), {})
})

test('High water covers sea stars and low-tide practice leaves the campus clock untouched', () => {
  const game = startSurvey('tide', {}, 2)
  game.select('star')
  assert.equal(game.scan(), 'covered')
  game.drawPreview()
  assert.equal(game.scan(), 'far')
  assert.equal(game.s.hour, 2)
  assert.equal(game.s.tide.height, -0.64)
  game.drawPreview()
  assert.deepEqual(game.s.tide, tideAt(2))
  assert.equal(tideAt(2 + 12.42 / 2).label, '低潮')
  assert.equal(tideAt(2 + 12.42).label, '高潮')
})

test('Surface replenishment, ROV battery draw, empty supply recovery and cancelled scans', () => {
  const dive = startSurvey('dive'),
    rov = startSurvey('rov')
  dive.s.resource = 23
  for (let i = 0; i < 35; i++) dive.tick(0.1, { ...idle, lift: 1 })
  assert.ok(dive.s.resource > 23)
  assert.equal(dive.scan(), 'far')
  rov.scan()
  for (let i = 0; i < 15 && rov.s.scan; i++) rov.tick(0.1, { ...idle, forward: -1 })
  assert.equal(rov.s.scan, 0)
  assert.equal(rov.s.opened, null)
  rov.s.resource = 0.001
  assert.equal(rov.tick(0.1, idle), 'empty')
  rov.tick(0.1, idle)
  assert.equal(rov.s.resource, 100)
  assert.equal(rov.s.z, 9)
  assert.deepEqual(rov.s.notes, {})
})

test('Field scenes and rotating specimens use their own camera layer and restore projection on exit', () => {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(63, 1.65, 0.16, 2200)
  camera.layers.enable(3)
  const controls = fieldScene(scene, camera)
  for (const mode of Object.keys(surveys)) {
    const { s } = startSurvey(mode)
    controls.enter(s)
    controls.draw(s, 0.016)
    assert.equal(camera.layers.test(new T.Layers()), false)
    const valid = () => {
      let count = 0
      scene.traverseVisible((o) => {
        if (o.isMesh) {
          count++
          assert.ok(camera.layers.test(o.layers))
          assert.ok(o.matrixWorld.elements.every(Number.isFinite))
          assert.ok(o.geometry.attributes.position.count > 0)
        }
      })
      assert.ok(count >= 3)
      assert.ok(camera.matrixWorld.elements.every(Number.isFinite))
    }
    valid()
    for (const m of s.samples) {
      s.opened = m
      controls.draw(s, 0.016, 0.57)
      valid()
    }
  }
  controls.exit()
  assert.deepEqual([camera.layers.mask, camera.near, camera.far, camera.fov], [9, 0.16, 2200, 63])
})
