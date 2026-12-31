import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cycleShelters } from './campusDetails.js'
import { local } from './kit.js'
import { driving } from './traffic.js'
import { createBikeImpacts } from './bikeImpact.js'
import { bayOffset, chargingSites, updateCharge } from './scooter.js'
import { chargerModel, moveScooter, scooterDimensions, scooterModel } from './scooterModel.js'

const PI = Math.PI
const alloy = 0xb9c7cb,
  steel = 0x374652,
  rubber = 0x222633
const up = new T.Vector3(0, 1, 0)

function assembly(mat) {
  const parts = []
  function add(g, paint) {
    const c = new T.Color(paint)
    const values = new Float32Array(g.attributes.position.count * 3)
    for (let j = 0; j < values.length; j += 3) c.toArray(values, j)
    g.setAttribute('color', new T.BufferAttribute(values, 3))
    parts.push(g)
  }
  function pipe(from, to, r, paint, segments = 8) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to)
    const delta = b.clone().sub(a),
      mid = a.lerp(b, 0.5)
    const g = new T.CylinderGeometry(r, r, delta.length(), segments)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, delta.normalize()))
    add(g.translate(mid.x, mid.y, mid.z), paint)
  }
  function box(x, y, z, w, h, d, paint) {
    add(new T.BoxGeometry(w, h, d).translate(x, y, z), paint)
  }
  function finish() {
    const result = new T.Mesh(mergeGeometries(parts), mat)
    result.castShadow = result.receiveShadow = true
    return result
  }
  return { add, pipe, box, finish }
}

// Wheel centres are 1.10 m apart. The local positive Z direction is forward.
function wheel(mat) {
  const { add, pipe, finish } = assembly(mat)
  add(new T.TorusGeometry(0.319, 0.026, 7, 30).rotateY(PI / 2), rubber)
  add(new T.TorusGeometry(0.293, 0.012, 5, 30).rotateY(PI / 2), alloy)
  pipe([-0.062, 0, 0], [0.062, 0, 0], 0.031, alloy, 12)
  for (let i = 0; i < 22; i++) {
    const a = (i * PI) / 11
    pipe([i % 2 ? 0.021 : -0.021, 0, 0], [0, 0.292 * Math.cos(a), 0.292 * Math.sin(a)], 0.0027, alloy, 3)
  }
  for (let s of [-1, 1]) pipe([0, s * 0.16, 0], [0, s * 0.236, 0], 0.012, 0xffac17)
  return finish()
}

function chassis(mat, paint) {
  const { pipe, box, add, finish } = assembly(mat)
  const hub = [0, 0.325, -0.084],
    head = [0, 0.761, 0.463]
  pipe(hub, head, 0.038, paint)
  pipe([0, 0.496, -0.131], [0, 0.828, 0.452], 0.023, paint)
  pipe(hub, [0, 0.831, -0.205], 0.029, paint)
  pipe([0, 0.784, -0.193], [0, 0.94, -0.235], 0.019, alloy)
  for (const side of [-1, 1]) {
    const x = side * 0.047
    pipe([x, 0.345, -0.55], [x, 0.325, -0.084], 0.016, paint)
    pipe([x, 0.345, -0.55], [x, 0.773, -0.192], 0.014, paint)
    pipe([x, 0.345, -0.55], [x, 0.723, -0.576], 0.01, steel)
    pipe([x, 0.722, -0.565], [x, 0.733, -0.175], 0.011, steel)
  }
  pipe([-0.117, 0.325, -0.084], [0.117, 0.325, -0.084], 0.044, alloy)
  add(new T.TorusGeometry(0.099, 0.012, 6, 20).rotateY(PI / 2).translate(-0.094, 0.325, -0.084), rubber)
  for (const s of [-1, 1])
    pipe([-0.09, 0.325 + s * 0.098, -0.084], [-0.09, 0.345 + s * 0.03, -0.55], 0.007, steel)
  add(new T.SphereGeometry(1, 14, 7).scale(0.084, 0.038, 0.098).translate(0, 0.939, -0.245), rubber)
  box(0, 0.936, -0.149, 0.077, 0.043, 0.104, rubber)
  box(0, 0.73, -0.547, 0.148, 0.018, 0.351, steel)
  box(0, 0.716, -0.729, 0.071, 0.046, 0.021, 0xdf3226)
  return finish()
}

function handlebar(mat, paint) {
  const { pipe, box, finish } = assembly(mat)
  for (const s of [-1, 1]) {
    pipe([s * 0.047, 0.345, 0], [s * 0.032, 0.71, -0.072], 0.021, paint)
    pipe([s * 0.032, 0.71, -0.072], [0, 0.739, -0.084], 0.023, paint)
    pipe([s * 0.219, 1.075, -0.136], [s * 0.349, 1.075, -0.136], 0.023, rubber)
    pipe([s * 0.201, 1.064, -0.136], [s * 0.311, 1.038, -0.074], 0.008, steel)
    for (let j = 0; j < 5; j++) box(s * 0.155, 0.81 + 0.041 * j, 0.105, 0.009, 0.011, 0.26, steel)
    for (let j = -2; j <= 2; j++) box(s * 0.155, 0.888, 0.105 + j * 0.061, 0.008, 0.169, 0.008, steel)
  }
  pipe([0, 0.686, -0.066], [0, 1.075, -0.136], 0.022, alloy)
  pipe([-0.258, 1.075, -0.136], [0.258, 1.075, -0.136], 0.017, alloy)
  pipe([0, 0.784, -0.091], [0, 0.801, 0.125], 0.018, steel)
  box(0, 0.799, 0.105, 0.315, 0.022, 0.27, steel)
  for (const z of [-0.027, 0.237]) {
    for (let i = 0; i < 5; i++) box(0, 0.81 + i * 0.041, z, 0.319, 0.011, 0.011, steel)
    for (let i = -3; i <= 3; i++) box(i * 0.05, 0.888, z, 0.01, 0.169, 0.008, steel)
  }
  box(0, 0.755, 0.231, 0.104, 0.047, 0.031, 0xffefbb)
  return finish()
}

// The wheel contact line is the model origin. Roll about the frame's
// centre instead, keeping its horizontal footprint on the collision body.
function pose(group, bike) {
  group.rotation.set(0, bike.body.rot, bike.roll, 'YXZ')
  group.position.copy(bike.position)
  group.position.y += bike.lift
  const shift = 0.58 * Math.sin(bike.roll)
  group.position.x += shift * Math.cos(bike.body.rot)
  group.position.z -= shift * Math.sin(bike.body.rot)
}

function cycleModel(scene, mat, wheelPrototype, paint, terrainHeight) {
  const group = new T.Group()
  group.name = '校园自行车'
  const front = new T.Group(),
    rearWheel = wheelPrototype.clone(),
    frontWheel = wheelPrototype.clone()
  front.position.z = 0.55
  rearWheel.position.set(0, 0.345, -0.55)
  frontWheel.position.y = 0.345
  front.add(handlebar(mat, paint), frontWheel)
  group.add(chassis(mat, paint), front, rearWheel)
  const cranks = new T.Group()
  cranks.position.set(0, 0.325, -0.084)
  const crank = assembly(mat),
    pedals = []
  for (const s of [-1, 1]) {
    crank.pipe([0.108 * s, 0, 0], [0.108 * s, -0.172 * s, 0], 0.013, alloy)
    const pad = assembly(mat)
    pad.box(0, 0, 0, 0.116, 0.025, 0.084, rubber)
    pad.box(0, 0, 0.043, 0.086, 0.017, 0.006, 0xffb82f)
    const p = pad.finish()
    p.position.set(s * 0.164, -0.172 * s, 0)
    pedals.push(p)
    cranks.add(p)
  }
  cranks.add(crank.finish())
  group.add(cranks)
  scene.add(group)
  return function sync(bike) {
    pose(group, bike)
    if (terrainHeight) {
      const { x, z, rot } = bike.body
      const front = terrainHeight(...local(x, z, rot, 0, 0.55))
      const rear = terrainHeight(...local(x, z, rot, 0, -0.55))
      group.rotation.x = Math.atan2(rear - front, 1.1)
    }
    front.rotation.y = bike.steer
    rearWheel.rotation.x = frontWheel.rotation.x = bike.spin
    cranks.rotation.x = bike.phase
    for (const p of pedals) p.rotation.x = -bike.phase
  }
}

export function createBikes(scene, kit, data, surfaceHeight, bays) {
  const bikes = [], scooters = [], chargers = [], available = []
  const mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 45 })
  const wheelPrototype = wheel(mat)
  function height(x, z, altitude) {
    let h = surfaceHeight(x, z, altitude)
    if (!bays) for (const [cx, cz] of cycleShelters)
      if (Math.abs(x - cx) < 4.22 && Math.abs(z - cz) < 1.66) h = Math.max(h, 0.073)
    return h
  }
  const controls = driving(kit, data, height, available)
  const impacts = createBikeImpacts(controls, height)
  // The bikes in the first eight bays are lightweight instanced scenery.
  // Give them individual footprints without adding draw calls or map icons.
  const slot = new T.Object3D()
  for (const mesh of kit.parkedBikeMeshes ?? []) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, slot.matrix)
      const position = new T.Vector3().setFromMatrixPosition(slot.matrix)
      const { x, y, z } = position
      const rot = Math.atan2(slot.matrix.elements[8], slot.matrix.elements[10])
      const body = { x, y, z, rot, w: 0.52, d: 1.72, h: 1.05, bike: true, vehicle: true }
      kit.colliders.push(body)
      impacts.attach({
        body,
        position,
        sync(bike) {
          pose(slot, bike)
          slot.updateMatrix()
          mesh.setMatrixAt(i, slot.matrix)
          mesh.instanceMatrix.needsUpdate = true
          mesh.boundingSphere = null
        },
      })
    }
  }
  function add(name, x, z, rot, paint, electric = false) {
    const y = height(x, z)
    const body = { x, y, z, rot, w: 0.74, d: 1.86, h: 1.124, bike: true, vehicle: true, moving: false }
    if (electric) Object.assign(body, { w: 0.8, d: 1.68, h: 1.282 })
    if (controls.blocked(body, null, [])) return
    kit.colliders.push(body)
    const bike = {
      name,
      bike: true,
      position: new T.Vector3(x, y, z),
      body,
      model: electric ? scooterDimensions : { axle: 0.55, wheel: 0.345 },
      speed: 0,
      phase: 0,
      spin: 0,
      steer: 0,
      yaw: Math.atan2(Math.sin(rot), -Math.cos(rot)),
    }
    if (electric) {
      const group = scooterModel(paint)
      scene.add(group)
      Object.assign(bike, { scooter: true, paint, battery: 100 })
      bike.sync = (v) => {
        pose(group, v)
        moveScooter(group, v)
      }
      scooters.push(bike)
    } else {
      bike.sync = cycleModel(scene, mat, wheelPrototype, paint, data.hillside && height)
      bikes.push(bike)
    }
    impacts.attach(bike)
    available.push(bike)
    const p = controls.exit(bike)
    if (p) bike.spawn = { x: p.x, z: p.z }
    bike.sync(bike)
  }
  if (bays) for (const bay of bays) add(...bay)
  else add('南门 · 明黄单车', 4.05, 315, PI, 0xf3b21a)
  if (!bays) for (const [x, z, rot, name] of cycleShelters) {
    const [px, pz] = local(x, z, rot, 2.94, 0.04)
    add(name + ' · 青蓝单车', px, pz, rot, 0x13acba)
  }
  if (!bays) {
    const build = chargerModel()
    const colors = [0x30d3c0, 0xf5d06d, 0xb99ade, 0x95cffa, 0xe75d54, 0xfff0ce, 0x5d8aca, 0xf59d67]
    for (const [i, site] of chargingSites.entries()) {
      const { name, x, z, rot } = site
      const station = { ...site, y: height(x, z) }
      const post = { ...station, w: 0.78, d: 0.49, h: 1.73 }
      if (controls.blocked(post, null, [])) continue
      kit.colliders.push(post)
      station.indicate = build(scene, station)
      chargers.push(station)
      const [sx, sz] = local(x, z, rot, bayOffset, 1.6)
      add(name + ' · 电瓶车', sx, sz, rot, colors[i % colors.length], true)
    }
    for (const scooter of scooters) updateCharge(scooter, chargers, 0)
  }
  function update(dt, playerPos, camera, people = []) {
    controls.people(people)
    impacts.update(dt)
    for (const scooter of scooters) {
      if (scooter.body.driven || scooter.body.fallen || scooter.battery < 100)
        updateCharge(scooter, chargers, dt)
    }
    for (const site of chargers)
      site.indicate(scooters.some((s) => s.charging && s.charger === site))
    if (controls.active) controls.active.sync(controls.active)
  }
  function drive(bike, ...args) {
    controls.drive(bike, ...args)
    bike.sync(bike)
  }
  function exit(bike, force = false) {
    const p = controls.exit(bike, force)
    if (p) bike.sync(bike)
    return p
  }
  return { bikes, scooters, chargers, update, drive, exit, nearest: controls.nearest, enter: impacts.enter }
}
