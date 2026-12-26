import * as THREE from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { strideLength } from './walker.js'

// Coordinates are in the same local metre grid as the buildings. Each route
// stays on one flat surface, away from entrances, lamps and roadside trees.
function routes() {
  const people = []
  function add(from, to, floor, speed, shirt, gear, height, width, facing = 0) {
    const [x, z] = from
    const dx = to[0] - x,
      dz = to[1] - z
    people.push({
      x,
      z,
      dx,
      dz,
      speed,
      height,
      width,
      gear,
      shirt: new THREE.Color(shirt),
      yaw: speed ? Math.atan2(dx, dz) : facing,
      duration: speed ? Math.hypot(dx, dz) / speed : 0,
      position: new THREE.Vector3(x, floor + 0.004, z),
      time: people.length * 7.63 + 4.5,
    })
  }

  // Central avenue
  add([6, 99], [6, 65], 0.017, 1.31, 0x3a8192, 'bag', 0.96, 0.92)
  add([-14, 113], [-14, 131], 0.017, 1.13, 0xffefd6, 'cap', 0.91, 0.93)
  add([6, 122], [6, 166], 0.017, 1.45, 0xb94f50, 'both', 1.02, 1.05)
  add([-14, 186], [-14, 164], 0.017, 1.24, 0x647b54, '', 0.97, 1.04)
  add([-14, 210], [-14, 230], 0.017, 1.18, 0x82bfe8, 'bag', 1.04, 0.97)

  // Library forecourt, including two students talking by the steps
  add([-21, 47.6], [9, 47.6], 0.023, 1.33, 0x587bad, 'bag', 1, 0.97)
  add([-11, 42], [-11, 42], 0.023, 0, 0x5d9283, 'cap', 0.94, 0.98, 1.15)
  add([-9.5, 42.6], [-9.5, 42.6], 0.023, 0, 0xe1be83, 'bag', 1.02, 0.99, -1.92)

  // East-west promenade
  add([56, 5], [104, 5], 0.009, 1.38, 0xf3efe9, 'bag', 0.93, 0.89)
  add([223, 16.23], [195, 16.26], 0.017, 1.26, 0x8d80ad, '', 0.99, 1.02)
  add([302, 16.25], [343, 16.15], 0.017, 1.43, 0x75aaa8, 'both', 1.01, 0.98)
  add([395, 16.04], [369, 16.1], 0.017, 1.22, 0xbd5662, 'bag', 0.94, 0.93)

  // Two straight track lanes, with one spectator by the touchline
  add([117.28, -174.61], [169.86, -119.73], 0.06, 3.85, 0xe4ebfb, '', 0.99, 0.94)
  add([227.22, -176.07], [176.03, -229.5], 0.06, 3.25, 0xbd374b, 'cap', 1.03, 1.02)
  add([190.35, -204.44], [190.35, -204.44], 0.06, 0, 0x3c5076, '', 0.97, 1.06, -0.8)

  // Diagonal pavements outside the residence halls
  add([24, -307.37], [51, -280.15], 0.017, 1.16, 0x6382a2, 'bag', 0.92, 0.95)
  add([54, -343.58], [28, -319.03], 0.017, 1.44, 0xf2ca8f, 'both', 1.02, 1.04)
  return people
}

function advance(person, dt) {
  person.time += dt
  if (!person.speed) return
  const pause = 1.8,
    ramp = 0.35
  const leg = person.duration + ramp
  const t = person.time % (leg + pause)
  const back = Math.floor(person.time / (leg + pause)) % 2
  // Integrate linear acceleration and braking so the soles stay planted
  // during the pause and turn at each end of a route.
  const travel =
    t < ramp
      ? (t * t) / (2 * ramp)
      : t < person.duration
        ? t - ramp / 2
        : person.duration - Math.max(0, leg - t) ** 2 / (2 * ramp)
  const fraction = travel / person.duration
  const k = back ? 1 - fraction : fraction
  person.position.x = person.x + k * person.dx
  person.position.z = person.z + k * person.dz
  person.turn = back + THREE.MathUtils.smoothstep(t - leg, 0.25, pause - 0.25)
  person.motion = THREE.MathUtils.clamp(Math.min(t, leg - t) / ramp, 0, 1)
  person.distance = travel * person.speed
}

function makeActor(scene, walker) {
  // Only the skeleton and sweatshirt color vary. Keep the player's mesh,
  // textures, material and animation state untouched.
  const root = clone(walker.root)
  root.name = '校园行人'
  root.visible = false
  scene.add(root)
  const bag = root.getObjectByName('Daypack')
  const cap = root.getObjectByName('Baseball_cap')
  const body = root.getObjectByName('casual-walker')
  const source = body.geometry
  const geometry = new THREE.BufferGeometry().setIndex(source.index)
  Object.assign(geometry.attributes, source.attributes)
  const colors = source.attributes.color.clone()
  geometry.setAttribute('color', colors)
  body.geometry = geometry
  const jacket = []
  for (let i = 0; i < colors.count; i++) {
    if (colors.getX(i) > 0.9) jacket.push(i)
  }
  const mixer = new THREE.AnimationMixer(root)
  const action = (name) => mixer.clipAction(walker.clips[name]).play()
  const idle = action('idle'),
    glance = action('look_around')
  const walk = action('walk'),
    run = action('run')
  function pose(person) {
    if (this.person !== person) {
      this.person = person
      bag.visible = person.gear === 'bag' || person.gear === 'both'
      cap.visible = person.gear === 'cap' || person.gear === 'both'
      root.scale.set(person.width, person.height, person.width)
      const { r, g, b } = person.shirt
      for (const i of jacket) colors.setXYZ(i, r, g, b)
      colors.needsUpdate = true
    }
    root.visible = true
    root.position.copy(person.position)
    root.rotation.y = person.yaw + Math.PI * (person.turn || 0)
    const motion = person.motion || 0
    const running = person.speed > 2
    const look = 0.24 * (1 + Math.sin(person.time * 0.68)) * (1 - motion)
    idle.time = person.time % idle.getClip().duration
    glance.time = person.time % glance.getClip().duration
    idle.setEffectiveWeight(1 - motion - look)
    glance.setEffectiveWeight(look)
    walk.setEffectiveWeight(running ? 0 : motion)
    run.setEffectiveWeight(running ? motion : 0)
    const cycle = running ? run : walk
    const stride = person.width * strideLength(running ? 1 : 0)
    cycle.time = (((person.distance || 0) / stride) % 1) * cycle.getClip().duration
    mixer.update(0)
  }
  return { root, pose, person: null }
}

export function createPedestrians(scene, walker) {
  const people = routes()
  const actors = Array.from({ length: 4 }, () => makeActor(scene, walker))
  const view = new THREE.Frustum(),
    matrix = new THREE.Matrix4()
  const bounds = new THREE.Sphere(new THREE.Vector3(), 1.2)
  const nearby = []
  return function update(dt, camera) {
    camera.updateMatrixWorld()
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    nearby.length = 0
    for (const person of people) {
      advance(person, dt)
      bounds.center.copy(person.position).y += 0.88
      person.range = camera.position.distanceToSquared(person.position)
      if (person.range > 85 ** 2 || !view.intersectsSphere(bounds)) continue
      if (walker.root.position.distanceToSquared(person.position) < 0.6 ** 2) continue
      nearby.push(person)
    }
    nearby.sort((a, b) => a.range - b.range)
    nearby.length = Math.min(nearby.length, actors.length)
    for (const actor of actors) actor.root.visible = nearby.includes(actor.person)
    for (const person of nearby) {
      const actor = actors.find((a) => a.person === person) || actors.find((a) => !a.root.visible)
      actor.pose(person)
    }
  }
}
