import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { dress, looks, builds } from './appearance.js'
import { defaultFace, faces, updatePortrait } from './faces.js'
import { strideLength } from './walker.js'
import { createJumpPose } from './jump.js'
import { wearFrom } from './wardrobeBook.js'
import { createGesture } from './gestures.js'
import { createCyclist, createRiderRig } from './cycling.js'
import { createPaddler } from './paddling.js'
import { driverSeat } from './drivetrain.js'
import { driverPose } from './driverPose.js'
import { manifest, seatAnchor } from './carSeats.js'
import { m4Config } from './motorClub.js'
import { grade } from './garage.js'
import { worldPoint } from './harbor.js'
import { cleanName, crewLimit } from './crewLink.js'
import { crewTag, copyVehicle, issueVest, moveVehicle } from './crewActorGear.js'

const modes = new Set(['walk', 'ride', 'passenger', 'jump', 'wave', 'punch', 'kick', 'football', 'lab', 'inside'])
const rides = new Set(['bike', 'scooter', 'kayak', 'bus', 'sedan', 'suv', 'm4', 'veloce', 'fulmine', 'brezza', 'ombra', 'lunga'])
const gestures = new Set(['wave', 'punch', 'kick', 'football'])
const { clamp, damp, smoothstep } = T.MathUtils
const { atan2, sin, cos, PI } = Math
const angle = (a) => atan2(sin(a), cos(a))
const limit = (a, min, max, fallback = 0) => (Number.isFinite(a) ? clamp(a, min, max) : fallback)
const choice = (i, items, fallback) => (Number.isInteger(i) && i >= 0 && i < items.length ? i : fallback)
export function outfit(value) {
  const look = choice(value?.look, looks, 0)
  return {
    look,
    face: choice(value?.face, faces, defaultFace(look)),
    build: choice(value?.build, builds, look),
    pack: value?.pack !== false,
    ...(value?.wear?{wear:wearFrom(value.wear)}:{}),
  }
}

// Only allow finite movement and known rig/wardrobe choices. A peer never
// selects a DOM element, model URL, bone name or local vehicle instance.
export function crewSnapshot(p) {
  if (!p || !modes.has(p.mode) || typeof p.aboard !== 'boolean') return null
  if (
    ![p.x, p.y, p.z, p.speed, p.yaw].every(Number.isFinite) ||
    Math.abs(p.x) > 3400 ||
    Math.abs(p.z) > 3400 ||
    Math.abs(p.y) > 640
  )
    return null
  const state = {
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: angle(p.yaw),
    speed: clamp(p.speed, -90, 90),
    mode: p.mode,
    aboard: p.aboard,
    name: cleanName(p.name),
    outfit: outfit(p.outfit),
  }
  if (p.mode === 'ride') {
    if (!rides.has(p.ride)) return null
    state.ride = p.ride
    state.phase = angle(limit(p.phase, -1e9, 1e9))
    state.steer = limit(p.steer, -1, 1)
    state.effort = limit(p.effort, 0, 1)
    state.paint = Math.round(limit(p.paint, 0, 0xffffff, 0x366996))
    state.signal = p.signal === 1 || p.signal === -1 ? p.signal : 0
    state.brake = p.brake === true
    if (p.ride === 'm4' && Array.isArray(p.upgrades)) state.upgrades = m4Config(p.upgrades)
    if (typeof p.guest === 'string' && p.guest.length > 0 && p.guest.length <= 128) state.guest = p.guest
    if(Array.isArray(p.passengers))state.passengers=manifest(p)
  } else if (p.mode === 'jump') {
    state.lift = limit(p.lift, 0, 4)
    state.tuck = limit(p.tuck, 0, 1)
    state.compression = limit(p.compression, 0, 1)
  } else if (gestures.has(p.mode)) state.time = limit(p.time, 0, 2)
  return state
}

// Vessel-local metres. The grating is 12.5 cm above the steel working deck.
// Leave the stairs, the hoist to port, the A-frame and the winch accessible.
export const crewStations = [
  [0, 1.085, 9.2, -0.18],
  [-0.83, 1.085, 10.51, 0.44],
  [0.83, 1.085, 10.51, -0.48],
  [-1.08, 0.966, 11.66, 0.95],
  [0, 0.966, 11.66, 0.15],
  [1.15, 0.966, 11.66, -0.95],
  [0.83, 1.085, 9.2, -0.39],
  [0, 1.085, 10.51, 0.04],
]
const instructorSeat = [-0.83, 1.085, 9.2, 0.41]
const [tx, tz] = worldPoint(-6.5, 0)
const pier = new T.Vector3(tx, 0.071, tz)
const instructor = {
  name: '林老师 · 海洋实习',
  outfit: { look: 1, face: 1, build: 1, pack: false },
  speed: 0,
  mode: 'walk',
  aboard: false,
}

// Solve in the same +Z frame as the cockpit. Mirror only the seat anchor
// across the centre console; the passenger rests both hands on their lap.
export function frontSeat(body) {
  const { start, reset, torso, bones, aim, reach } = createRiderRig(body)
  const goal = new T.Vector3(), pole = new T.Vector3(), side = new T.Vector3(-1, 0, 0)
  function apply([x, eye, z], clock) {
    const h = eye - 0.685
    start(-x, h, z + 0.044)
    torso('hips', -0.12, 0, 0)
    torso('spine', -0.16, 0, 0)
    torso('spine1', -0.14, 0, 0)
    torso('chest', -0.09, 0, 0)
    torso('neck', 0.08, 0, 0)
    torso('head', 0.04, 0.12 * sin(clock * 0.85), 0)
    for (const s of [-1, 1]) {
      const part = (name) => bones.get(name + (s > 0 ? '_L' : '_R'))
      const hand = part('hand'), foot = part('foot')
      goal.set(-x + s * 0.13, Math.max(0.205, h - 0.33), z + 0.68)
      reach(part('thigh'), part('calf'), foot, goal, pole.set(0.17 * s, 1, 0.25), side)
      aim(foot, pole.set(0, -0.49, 1), side)
      aim(part('toe'), pole.set(0, -0.05, 1), side)
      goal.set(-x + s * 0.116, h + 0.14, z + 0.34)
      reach(part('upperarm'), part('forearm'), hand, goal, pole.set(0.5 * s, -1, -0.65), side)
      aim(hand, pole.set(-0.14 * s, -0.23, 1), side)
    }
  }
  return { apply, reset }
}

function actor(scene, base, clips, teacher = false) {
  const root = new T.Group(),
    body = clone(base)
  body.position.set(0, 0, 0)
  body.rotation.set(0, 0, 0)
  body.visible = true
  body.traverse((o) => {
    if (o.isMesh) o.frustumCulled = false
  })
  const vest = issueVest(teacher)
  body.getObjectByName('chest').add(vest)
  const bag = body.getObjectByName('Daypack')
  const tag = crewTag(teacher)
  root.add(body, tag.sprite)
  scene.add(root)
  root.visible = false
  const mixer = new T.AnimationMixer(body)
  const action = (name) => mixer.clipAction(clips[name]).play()
  const idle = action('idle'),
    walk = action('walk'),
    run = action('run')
  const gesture = createGesture(body),
    jump = createJumpPose(body.children[0]),
    cycle = createCyclist(body)
  const models = new Map()
  const cabins = new Map()
  let paddle, seat, controls,
    extras,
    vehicle,
    uniform,
    clock = Math.random() * 4,
    stride = 0,
    spin = 0
  let motion = 0,
    gestureAge = 0,
    previousMode,
    phase = 0,
    height = 0,
    tuck = 0
  function reset() {
    root.visible = false
    root.removeFromParent()
    height = tuck = motion = gestureAge = phase = spin = stride = 0
    previousMode = null
  }
  function animate(dt, s, name, onDeck, chair, close = true) {
    const ride = onDeck ? null : s.ride
    const car = ride && ride !== 'bike' && ride !== 'scooter' && ride !== 'kayak'
    if (vehicle) vehicle.visible = false
    if (ride) {
      if (!models.has(ride)) {
        const obj = copyVehicle(scene, ride)
        if (obj) {
          const driver = obj.getObjectByName('Driver')
          if (driver) driver.visible = true
          const wheel = obj.getObjectByName('Steering')
          const anchor = driverSeat({type:ride})
          if(driver && wheel && anchor)cabins.set(ride,{driver,wheel,anchor})
          models.set(ride, obj)
          root.add(obj)
        }
      }
      vehicle = models.get(ride)
      if (vehicle) {
        spin += (dt * s.speed) / (ride === 'bus' ? 0.402 : ride === 'scooter' ? 0.235 : 0.345)
        phase += angle(s.phase - phase) * (1 - Math.exp(-19 * dt))
        moveVehicle(vehicle, { ...s, spin, phase })
        vehicle.visible = true
      }
    }
    const cabin = car && cabins.get(ride)
    if(cabin)cabin.driver.visible=!close
    const driving=close && cabin
    body.visible = !!driving || !(car && vehicle)
    if (extras) extras.visible = ride === 'kayak'
    if (body.visible) {
      gesture.reset()
      cycle.reset()
      controls?.reset()
      seat?.reset()
      paddle?.reset()
      jump.reset()
      const o = s.outfit
      const key = [o.look, o.build, o.face, o.pack, JSON.stringify(o.wear)].join('-')
      if (uniform !== key) {
        uniform = key
        dress(body, o.look, teacher ? { ...o, npc: true, gear: 'cap', shirt: new T.Color(0x1f4b68) } : o)
      }
      const speed = ride || onDeck ? 0 : Math.abs(s.speed)
      clock += dt
      motion = damp(motion, smoothstep(speed, 0.07, 1.05), 14, dt)
      const running = smoothstep(speed, 2.05, 3.8)
      stride = (stride + dt * Math.min(2.36, speed / strideLength(running))) % 1
      idle.time = clock % idle.getClip().duration
      idle.setEffectiveWeight(1 - motion)
      walk.time = stride * walk.getClip().duration
      walk.setEffectiveWeight(motion * (1 - running))
      run.time = stride * run.getClip().duration
      run.setEffectiveWeight(motion * running)
      mixer.update(0)
      if (s.mode !== previousMode) gestureAge = 0
      previousMode = s.mode
      gestureAge += dt
      if (gestures.has(s.mode)) gesture.apply(s.mode, Math.max(s.time ?? 0, gestureAge))
      height = damp(height, s.lift ?? 0, 24, dt)
      tuck = damp(tuck, s.tuck ?? 0, 22, dt)
      if (driving) {
        controls ??= driverPose(body)
        driving.wheel.rotation.z=s.steer*2.18
        controls.apply(driving.anchor,driving.wheel,s,dt)
      }
      else if (chair) (seat ??= frontSeat(body)).apply(chair, clock)
      else if (ride === 'bike' || ride === 'scooter') cycle.apply(phase, s.steer, ride === 'scooter')
      else if (ride === 'kayak') {
        if (!paddle) {
          extras = new T.Group()
          root.add(extras)
          paddle = createPaddler(body, extras)
        }
        paddle.apply({ ...s, phase }, true)
      } else if (!onDeck && (height > 0.002 || s.compression)) jump.apply(height, tuck, s.compression ?? 0)
      vest.visible = teacher || onDeck || ride === 'kayak'
      if (bag) bag.visible = !chair && !driving && !vest.visible && o.pack
      if(!driving)updatePortrait(body, dt, s.mode === 'wave', teacher ? 0.28 : 0)
    }
    root.name = name
    if (chair) tag.sprite.visible = false
    tag.sprite.position.y = (ride === 'bus' ? 3.15 : ride === 'kayak' ? 1.48 : 2.12) + height
  }
  function label(camera, distance, aboard) {
    const marker = tag.sprite
    // Adjacent crew on a 5.6 m boat share too little screen space for six
    // legible labels in the chase camera. Reveal them again on close approach.
    marker.visible = distance < (aboard ? 14 : teacher ? 42 : 68) && distance > 1
    if (!marker.visible) return
    tag.draw(root.name)
    const fov = camera.fov ?? 56
    const size = clamp(distance * Math.tan((fov * PI) / 360) * 0.062, 0.18, 1.94)
    marker.scale.set((size * 512) / 96, size, 1)
  }
  return { root, animate, label, reset }
}

export function createCrewActors({ scene, walker, getOutfit, teacherName = instructor.name }) {
  const base = clone(walker.root)
  const guide = actor(scene, base, walker.clips, true)
  const teacher = guide.root
  teacher.name = teacherName
  teacher.position.copy(pier)
  const players = new Map(),
    reserve = []
  let local,
    lastOutfit = outfit(getOutfit?.()),
    timer = 0,
    nearby = false
  const seenFrom = new T.Vector3(),
    destination = new T.Vector3()
  const obscured = new Set()
  function restoreCars() {
    for (const car of obscured) car.visible = true
    obscured.clear()
  }
  function sync(ids) {
    restoreCars()
    const active = new Set(
      ids.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 128).slice(0, crewLimit - 1),
    )
    for (const [id, p] of players)
      if (!active.has(id)) {
        players.delete(id)
        if (p.avatar) {
          p.avatar.reset()
          reserve.push(p.avatar)
        }
      }
    for (const id of active)
      if (!players.has(id)) players.set(id, { target: new T.Vector3(), snapshot: null, first: true })
  }
  function push(id, snapshot) {
    const p = players.get(id)
    if (!p) return false
    const next = crewSnapshot(snapshot)
    if (!next) return false
    if (
      !p.snapshot ||
      next.aboard !== p.snapshot.aboard ||
      next.ride !== p.snapshot.ride ||
      (next.mode === 'inside') !== (p.snapshot.mode === 'inside')
    )
      p.first = true
    p.target.set(next.x, next.y, next.z)
    p.snapshot = next
    return true
  }
  function pack(pos, yaw, speed, action = {}) {
    lastOutfit = outfit(action.outfit ?? getOutfit?.() ?? lastOutfit)
    return crewSnapshot({
      ...action,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw,
      speed,
      mode: action.mode ?? 'walk',
      aboard: !!action.aboard,
      outfit: lastOutfit,
    })
  }
  function onDeck(a, seat, boat, dt, camera, s, name) {
    const obj = a.root
    if (obj.parent !== boat) boat.add(obj)
    obj.position.fromArray(seat)
    obj.rotation.set(0, seat[3], 0)
    const d = obj.getWorldPosition(seenFrom).distanceTo(camera.position)
    obj.visible = d < 140
    if (!obj.visible) return
    a.animate(dt, s, name, true)
    a.label(camera, d, true)
  }
  function update(dt, camera, boat, immersed, localAboard = false, localSeatId = 'solo', hiddenOpponent) {
    if (immersed) {
      teacher.visible = false
      if (local) local.root.visible = false
      for (const p of players.values()) if (p.avatar) p.avatar.root.visible = false
      return
    }
    const seats = []
    if (localAboard && boat) seats.push(localSeatId)
    for (const [id, p] of players) if (p.snapshot?.aboard) seats.push(id)
    seats.sort()
    if (localAboard && boat) {
      onDeck(guide, instructorSeat, boat, dt, camera, instructor, teacherName)
      local ??= actor(scene, base, walker.clips)
      onDeck(
        local,
        crewStations[seats.indexOf(localSeatId)],
        boat,
        dt,
        camera,
        { mode: 'walk', speed: 0, outfit: outfit(getOutfit?.() ?? lastOutfit) },
        '我',
      )
      nearby = false
    } else {
      if (local) local.root.visible = false
      if (teacher.parent !== scene) scene.add(teacher)
      teacher.position.copy(pier)
      const d = teacher.position.distanceTo(camera.position)
      teacher.visible = d < 100
      const visitor = walker.root.position
      const near = visitor.distanceTo(pier) < 12 && d < 25
      if (near && !nearby) timer = 0
      nearby = near
      timer = (timer + dt) % 13
      if (teacher.visible) {
        const yaw = near ? atan2(visitor.x - tx, visitor.z - tz) : 2.3
        teacher.rotation.y += angle(yaw - teacher.rotation.y) * (1 - Math.exp(-5 * dt))
        const state = near && timer < 1.8 ? { ...instructor, mode: 'wave', time: timer } : instructor
        guide.animate(dt, state, teacherName, false)
        guide.label(camera, d, false)
      }
    }
    let i = 0
    for (const [id, p] of players) {
      i++
      const s = p.snapshot
      if (!s) continue
      const d = p.target.distanceTo(camera.position)
      if (s.mode === 'passenger' || id === walker.root.userData.roomPeer || id === hiddenOpponent || (s.aboard ? !boat : d > 150)) {
        if (p.avatar) p.avatar.root.visible = false
        p.first = true
        continue
      }
      const a = (p.avatar ??= reserve.pop() ?? actor(scene, base, walker.clips))
      const obj = a.root
      const name = s.name || '队友 ' + i
      if (s.aboard) {
        onDeck(a, crewStations[seats.indexOf(id)], boat, dt, camera, s, name)
        continue
      }
      if (obj.parent !== scene) scene.add(obj)
      obj.visible = true
      // Teleports use the new anchor immediately. For ordinary packets, blend
      // position and the shortest arc so crossing ±π never causes a full spin.
      // Players spawn at identical anchors. Separate them visually without
      // changing their canonical positions or affecting collision checks.
      destination.copy(p.target)
      if (!s.ride && destination.distanceToSquared(walker.root.position) < 0.19) {
        const phi = 0.9 + i * 2.4
        destination.x += 0.65 * Math.sin(phi)
        destination.z += 0.65 * Math.cos(phi)
      }
      const k = p.first || obj.position.distanceToSquared(destination) > 15 ** 2 ? 1 : 1 - Math.exp(-13 * dt)
      p.first = false
      obj.position.lerp(destination, k)
      obj.rotation.x = obj.rotation.z = 0
      obj.rotation.y += angle(PI - s.yaw - obj.rotation.y) * k
      a.animate(dt, s, name, false, undefined, d < 45)
      a.label(camera, d, false)
    }
  }
  function vehicle(id) {
    const p = players.get(id)
    if (p?.snapshot?.mode === 'ride' && p.avatar?.root.visible) return p.avatar.root
  }
  function cabin(id, type) {
    if (!driverSeat({ type })) return
    const key = 'traffic/' + (type === 'm4' ? 'M4' : type)
    const model = vehicle(id)?.getObjectByName(key)
    if (!model) return
    // Do not change the glass material shared with the local fleet.
    const windows = []
    model.traverse(o => {
      if (o.visible && o.material?.isMeshPhongMaterial && o.material.transparent) windows.push(o)
    })
    return {
      inside(value) { for (const pane of windows) pane.visible = !value },
      restore() {
        for (const pane of windows) pane.visible = true
      },
    }
  }
  function seats(dt, camera, self, car, guests, driver, overlaps, ownSeat=0) {
    restoreCars()
    // A seat uses the driver's *interpolated* transform, never the previous
    // passenger packet. Both stay together through turns and packet jitter.
    function show(id, type, at, rot,index) {
      const chair = seatAnchor(type,index)
      const d = at.distanceToSquared(camera.position)
      if (!chair || d > 45 ** 2 || (id === self && d < 4)) return
      const p = players.get(id)
      let a, state
      if (id === self) {
        a = local ??= actor(scene, base, walker.clips)
        state = { mode: 'passenger', speed: 0, outfit: lastOutfit, name: '我' }
      } else {
        state = p?.snapshot
        if (state?.mode !== 'passenger') return
        a = p.avatar ??= reserve.pop() ?? actor(scene, base, walker.clips)
      }
      const obj = a.root
      if (obj.parent !== scene) scene.add(obj)
      obj.position.copy(at)
      const tilt = grade(at.x, at.z)
      obj.rotation.set(-tilt * cos(rot), rot, tilt * sin(rot), 'YXZ')
      obj.visible = true
      a.animate(dt, state, state.name, false, chair)
    }
    if (guests && car) {
      const ids=Array.isArray(guests)?guests:[guests]
      ids.forEach((id,i)=>{if(id)show(id,car.type,car.position,car.body.rot,i)})
    }
    for (const [id, p] of players) {
      const model = vehicle(id)
      if (!model) continue
      // A player getting out beside the point of departure may still be
      // looking at two overlapping copies of the same parked sports car.
      const type = p.snapshot.ride
      // Two players can select the same local parking slot. Drawing both
      // shells in one spot causes flickering and mixes their paint colours.
      // Keep each driver's own car until their world positions separate.
      if(car&&!car.bike&&!car.kayak&&driverSeat({type})&&model.position.distanceToSquared(car.position)<1.8**2){
        model.visible=false
        continue
      }
      if (driverSeat({ type }) && overlaps?.(p.snapshot)) {
        const key = 'traffic/' + (type === 'm4' ? 'M4' : type)
        const parked = scene.children.find(o => o.name === key && o.visible)
        if (parked) {
          parked.visible = false
          obscured.add(parked)
        }
      }
      const occupants=manifest(p.snapshot)
      if(driver===id)occupants[ownSeat]=self
      occupants.forEach((who,index)=>{
        if(who && (who!==self || driver===id&&ownSeat===index))show(who,type,model.position,model.rotation.y,index)
      })
    }
  }
  return { sync, push, update, teacher, pack, vehicle, seats, cabin, peer:id=>players.get(id) }
}
