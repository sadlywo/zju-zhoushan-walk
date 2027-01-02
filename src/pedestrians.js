import * as THREE from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { dress } from './appearance.js'
import { createBodyMotion } from './bodyMotion.js'
import { updatePortrait } from './faces.js'
import { createGesture } from './gestures.js'
import { local, random } from './kit.js'
import { fieldPoint, runningLane } from './stadium.js'
import { advanceFlight, createFallPose, launch, shortRecoil } from './knockback.js'
import { clearPath } from './encounters.js'
import { moveWithCollisions, strideLength } from './walker.js'
import { contacts } from './contacts.js'
import { createStroll, createStrollPose } from './stroll.js'

const { PI } = Math
const { smoothstep, clamp } = THREE.MathUtils
const colors = [
  0x407786, 0xd3954b, 0xbd5662, 0x6382a2, 0x82bfe8, 0x647b54, 0x705f8e, 0xeee5ce, 0x354a75, 0x46a894,
  0x9c5041, 0xe1be83, 0x667578,
]
const nicknames = [
  '阿澜 小夏 听雨 阿禾 小舟 小莫 蓝鲸 清源 纪宁 团子 南星 昕昕 北辰 松子 宁溪 沐阳',
  '桃子 小石 予安 乐乐 阿泽 汐汐 小九 以晴 一帆 星野 阿乔 可可 桐桐 小苏 七喜 阿南',
  '晓岚 小顾 小叶 陈晨 豆包 木木 小鱼 阿满 章鱼 小郑 阿树 一川 橙子 陆陆 白露 若水',
  '嘉禾 小金 之遥 夏至 沈舟 江江 安安 星河 小满 阿宇 小林 十一 予墨 龙井 风铃 小乐',
  '小唐 远航 田田 向阳 阿东 小姚 小柚 小青 子言 青山 巴豆 椰子 冬青 远山 冰糖 佳佳',
  '方方 阿晨 小董 季风 小朵 雨桐 小朱 阿黎 小许 阿杰 林溪 书言 小吴 乔乔 小岑 晓海',
  '晓渔 小苗 阿俊 小谢 亦然 圆圆 小余 阿星 小章 恬恬 鹿鹿 小樱 小宋 小方 小鹿 阿越',
  '小宁 阿哲 小孟 一然 星雨 阿航 晓晴 汪汪 海盐 落日 大白 小柳 秋秋 微澜 小周 小魏',
  '小槿 流星 贝壳 语迟 江舟 阿诺 朵朵 霜降 莉莉 九月 小白 晨曦 邱邱 晴天 米粒 锦鲤',
]
  .join(' ')
  .split(' ')

function population(entries, walks) {
  const people = []
  const rand = random(1018)
  function add(points, speed = 0, facing = 0, floor, lane = 0, start = 0) {
    const index = people.length
    const [x, z] = points[0]
    const segments = []
    const course = lane ? runningLane(lane) : null
    let length = course?.length ?? 0
    for (let i = 1; i < points.length; i++) {
      const [px, pz] = points[i - 1]
      const [nx, nz] = points[i]
      const size = Math.hypot(nx - px, nz - pz)
      segments.push({
        x: px,
        z: pz,
        dx: (nx - px) / size,
        dz: (nz - pz) / size,
        start: length,
        end: length + size,
      })
      length += size
    }
    const running = speed > 2
    const gear = running || floor !== undefined ? ['', '', 'cap'] : ['bag', 'cap', '', 'both', 'bag']
    const p = {
      index,
      name: nicknames[index] || '同学' + index,
      shirt: new THREE.Color(colors[(index * 5) % colors.length]),
      gear: gear[Math.floor(rand() * gear.length)],
      height: 0.917 + rand() * 0.128,
      width: 0.91 + rand() * 0.135,
      position: new THREE.Vector3(x, floor || 0, z),
      floor,
      yaw: facing,
      heading: facing,
      speed,
      idleTime: rand() * 11,
      distance: rand() * 9,
      motion: 0,
      action: null,
      airborne: false,
      rejoin: [],
      segments,
      length,
      course,
      lane,
      progress: course ? start : length * rand(),
      direction: !course && index % 2 ? -1 : 1,
      wait: 0,
    }
    if (speed) {
      samplePath(p, p.progress, p.position)
      p.yaw = p.heading
    }
    people.push(p)
    return p
  }
  const stand = (x, z, yaw) => add([[x, z]], 0, yaw)
  function chat(x, z, yaw = 1.13) {
    stand(x, z, yaw)
    stand(x + Math.sin(yaw) * 1.48, z + Math.cos(yaw) * 1.48, yaw + PI)
  }
  function stroll(x, z, u, v, speed = 1.08 + rand() * 0.49) {
    add(
      [
        [x, z],
        [u, v],
      ],
      speed,
    )
  }

  if (walks) {
    for (const route of walks.paths) add(route.points, route.speed, route.facing)
    stand(...walks.host)
    for (const p of people) p.permitted = walks.permitted
    Object.assign(people.at(-1), {
      volunteer: true, name: '小潮', gear: 'cap', shirt: new THREE.Color(0xe84132), height: 0.966,
    })
    return { people }
  }

  // Meet the first student from the starting point, leaving a clear line to the gate.
  stand(-4.1, 317.7, 0.7)
  chat(1.4, 312.4)
  chat(-12.4, 297, 2.1)
  stroll(-14, 311.1, -6, 311.1)
  stroll(5.6, 316.3, 14, 316.3)
  stroll(-12, 304.2, 8, 304.2)
  stroll(-2.5, 306.2, 11.6, 306.2)
  stand(6, 294.44, -2.84)

  // The two parallel pavements leave the vehicle lanes free.
  for (const x of [-14.04, 6.06]) {
    for (const [z, end] of [
      [62, 96],
      [99, 139],
      [143, 191],
      [198, 232],
      [235, 271],
    ]) {
      stroll(x, z, x, end)
    }
  }
  chat(-7, 209.1)
  chat(-1, 96.9, 2)
  stand(-10.38, 266.6, -PI / 2)
  stroll(-119, 272.8, -75, 272.8)
  stroll(-71.5, 272.86, -33, 272.86)
  chat(-68, 287.7)

  // Students arriving, chatting, reading the map and walking around the courtyard.
  stroll(-22, 52.6, 12, 52.6)
  stroll(13.4, 49.2, 28, 49.2)
  chat(-16.3, 42)
  stand(20.8, 48.6, PI)
  stroll(17.8, 40, 28.4, 40)
  stroll(-11.5, 6, -11.5, -9.5)
  chat(10.6, -6)
  stroll(-15.2, -53.3, 15.2, -53.3)
  stroll(48, 5, 83, 5)
  stroll(88, 4.2, 118, 4.2)
  chat(85, 11)
  for (const [x, u] of [
    [141, 177],
    [182, 222],
    [229, 264],
    [287, 331],
    [337, 386],
    [406, 438],
  ]) {
    stroll(x, 16.27, u, 16.27)
  }
  chat(429.7, 6.1)
  stroll(206, 3.6, 261, 3.6)
  stroll(306, 4.8, 358, 4.8)
  chat(23, -66.18)
  stroll(31.5, -69.6, 62.6, -69.6)
  stand(46.2, -62.5, -2.1)
  chat(254.3, 139.8)
  stroll(216, 119.6, 237, 119.6)
  stroll(259, 122, 259, 145)

  // Tower summit and waterside path. Avoid stepping across the pond on bends.
  chat(133.2, 151.22, -0.55)
  stand(122.7, 145, 1.4)
  stroll(262.4, 182, 263, 210)
  add(
    [
      [262, 215],
      [255, 229],
      [245, 233],
      [226, 235.4],
    ],
    1.24,
  )
  chat(238, 231.2, -1)
  stand(261.36, 195.7, -1.78)
  add(
    [
      [215.6, 254],
      [208, 265],
      [185, 265],
    ],
    1.4,
  )
  stroll(171.5, 231, 175.4, 216)

  // One runner per lane. The spectators stay on the apron rather than
  // standing on the football pitch or interfering with the outside lane.
  const starts = [76, 184, 47, 247, 365, 24, 130, 302]
  starts.forEach((start, i) => add([fieldPoint(0, 0)], 2.95 + rand() * 1.17, 0, undefined, i + 1, start))
  chat(...fieldPoint(17, 48.42), 0.764)
  stand(...fieldPoint(-15, -48.5), -0.8)
  stroll(256.5, -144, 276.5, -144, 2.42)
  stroll(258.2, -127.73, 277, -127.73, 2.55)
  stroll(24, -307.37, 51, -280.15)
  stroll(54, -343.58, 28, -319.03)
  chat(56, -277.8)
  stroll(52, -273, 66, -259)

  // Keep indoor routes off the threshold, doorways and teleport landing points.
  for (const e of entries) {
    if (e.half <= 10) continue
    const pointAt = (x, z) => local(e.x, e.z, e.rot, x, z)
    const sign = people.length % 2 ? -1 : 1
    const use = e.kind.startsWith('dorm') ? 'dorm' : e.kind === 'student' ? 'teaching' : e.kind
    if (!['lab', 'dorm', 'medical', 'history'].includes(use)) {
      const [x, z] = pointAt(-3.15, 3.84)
      stand(x, z, e.rot + 0.28)
    }
    if (
      !['library', 'teaching', 'dorm', 'medical', 'history', 'office', 'hotel', 'sport', 'canteen'].includes(
        use,
      ) ||
      e.name === '智海楼'
    )
      continue
    const here = (x, z) => pointAt(x * sign, z)
    add([here(2.1, -1.88), here(8.29, -1.88)], 0.87 + rand() * 0.41, 0, e.base + 0.007)
    const interior = (side, x, z, angle) =>
      add([pointAt(side * 6.4 + x, z - 10.125)], 0, angle + e.rot, e.base + 0.019)
    switch (e.kind) {
      case 'library':
        interior(-1, -2.25, -0.31, PI)
        interior(1, 2.21, 2.77, PI)
        break
      case 'student':
      case 'teaching':
        interior(-1, 1.24, -3.19, -0.41)
        break
      case 'medical':
      case 'office':
      case 'hotel':
        interior(-1, 0, -3.65, 0)
        break
      case 'history':
        interior(1, 1.92, 0.46, 0.25)
        break
    }
  }
  // Append the volunteer to keep existing students, outfits and paths stable.
  stand(-1.56, 316.93, -0.61)
  Object.assign(people.at(-1), {
    volunteer: true, name: '小潮', gear: 'cap', shirt: new THREE.Color(0xe84132), height: 0.966,
  })
  for (const contact of contacts) {
    if (contact.aboard) continue // This guide also rides on the moving vessel.
    stand(contact.x, contact.z, contact.yaw)
    Object.assign(people.at(-1), {
      contact, name: contact.name, gear: contact.gear, shirt: new THREE.Color(contact.shirt),
    })
  }
  return { people, stroll: createStroll(stand) }
}

function samplePath(person, distance, out) {
  if (person.course) {
    person.heading = person.course.sample(distance, out)
    return
  }
  const leg = person.segments.find((s) => distance <= s.end) || person.segments.at(-1)
  const along = distance - leg.start
  person.heading = Math.atan2(leg.dx * person.direction, leg.dz * person.direction)
  out.x = leg.x + leg.dx * along
  out.z = leg.z + leg.dz * along
}

function turnToward(p, target, dt, rate) {
  const diff = target - p.yaw
  p.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-rate * dt))
}

function walkBack(p, dt, player, vehicles, surfaceHeight, next) {
  const pos = p.position,
    destination = p.rejoin.at(-1)
  const dx = destination.x - pos.x,
    dz = destination.z - pos.z
  const distance = Math.hypot(dx, dz)
  turnToward(p, Math.atan2(dx, dz), dt, 11)
  const step = Math.min(distance, dt * 1.59)
  const fraction = distance ? step / distance : 1
  next.set(pos.x + dx * fraction, pos.y, pos.z + dz * fraction)
  const x = next.x,
    z = next.z
  moveWithCollisions(next, 0, 0, vehicles, 0.38)
  const approaching =
    next.distanceToSquared(player) < 0.68 ** 2 &&
    next.distanceToSquared(player) < pos.distanceToSquared(player)
  if (x !== next.x || z !== next.z || approaching) {
    p.motion = 0
    return
  }
  pos.set(x, p.floor ?? surfaceHeight(x, z) + 0.004, z)
  p.motion = Math.min(1, p.motion + dt * 5)
  p.distance += step
  if (step === distance) {
    p.rejoin.pop()
    p.motion = 0
  }
}

// Routes have disjoint footprints. Only vehicles, the avatar and temporary
// recoil can move into a route. Never advance the stride while yielding.
function advance(p, dt, player, vehicles, surfaceHeight, next) {
  p.idleTime += dt
  const pos = p.position
  const act = p.action
  if (act?.kind === 'fall') {
    turnToward(p, act.yaw, dt, 18)
    advanceFlight(p, dt, surfaceHeight, vehicles)
    return
  }
  if (!act && p.rejoin.length) {
    walkBack(p, dt, player, vehicles, surfaceHeight, next)
    return
  }
  if (act) {
    act.elapsed += dt
    const t = act.elapsed
    turnToward(p, act.yaw, dt, 20)
    p.motion = 0
    const recovery = 1 - smoothstep(t, act.duration * 0.48, act.duration)
    const reach = smoothstep(t, 0, 0.17) * recovery
    pos.copy(act.origin).addScaledVector(act.offset, reach)
    if (t >= act.duration) p.action = null
  } else if (p.speed) {
    if (p.wait > 0) {
      p.wait -= dt
      p.motion = Math.max(0, p.motion - dt * 5)
    } else {
      const end = p.direction === 1 ? p.length - p.progress : p.progress
      const braking = p.course ? 1 : clamp(Math.sqrt(end / (p.speed * 0.32)), 0.12, 1)
      p.motion = Math.min(braking, p.motion + dt * 3.4)
      const step = Math.min(p.course ? Infinity : end, p.speed * dt * p.motion)
      const target = p.course ? (p.progress + step) % p.length : p.progress + p.direction * step
      samplePath(p, target, next)
      next.y = pos.y
      const approaching =
        next.distanceToSquared(player) < 0.68 ** 2 &&
        next.distanceToSquared(player) < pos.distanceToSquared(player)
      const x = next.x,
        z = next.z
      if (vehicles.length) moveWithCollisions(next, 0, 0, vehicles, 0.54)
      if (approaching || next.x !== x || next.z !== z) {
        p.motion = 0
      } else {
        p.progress = target
        p.distance += step
        pos.copy(next)
        if (!p.course && step >= end) {
          p.direction *= -1
          p.wait = 1.36 + 0.41 * (p.index % 4)
          p.heading += PI
        }
      }
    }
  }
  if (!act) turnToward(p, p.heading, dt, p.wait > 0 ? 4.2 : 9.5)
  if (p.floor === undefined && (act || p.speed)) pos.y = surfaceHeight(pos.x, pos.z) + 0.004
}

function makeActor(scene, walker) {
  const root = clone(walker.root)
  root.name = '校园行人'
  // We cull once per character. Individual skinned bounds are unreliable
  // during a gesture, in particular close to the camera.
  root.traverse((child) => {
    if (child.isMesh) child.frustumCulled = false
  })
  scene.add(root)
  const mixer = new THREE.AnimationMixer(root)
  const action = (name) => mixer.clipAction(walker.clips[name]).play()
  const idle = action('idle'),
    glance = action('look_around')
  const walk = action('walk'),
    run = action('run')
  const gesture = createGesture(root)
  const fall = createFallPose(root)
  const gait = createBodyMotion(root)
  let strollPose
  function pose(p, dt) {
    if (this.person !== p) {
      this.person = p
      // Vary everyday hair independently of face and build. The named students
      // keep their own outfits even when a skeleton is reassigned mid-lap.
      const variation = Math.floor(p.index / 3)
      const student = p.index % 3 === 2
      const look = p.look ?? p.contact?.look ?? (p.volunteer ? 2 : student ? variation % 3 : p.index % 3)
      const face = p.face ?? p.contact?.face ?? (p.volunteer ? 2 : student ? 2 + Math.floor(variation / 3) % 3 : variation % 2)
      const build = p.strollGroup ? 2 : p.contact || p.volunteer ? look : (p.index + Math.floor(p.index / 6)) % 3
      dress(root, look, { npc: true, face, build, shirt: p.shirt, gear: p.gear, outfit: p.outfit })
      root.scale.set(p.width, p.height, p.width)
    }
    root.visible = true
    root.position.copy(p.position)
    // A clone of a player facing away may have x and z both represented as π.
    // Author the full rotation to avoid mirroring the NPC's heading.
    root.rotation.set(0, p.yaw, 0)
    const running = p.speed > 2 && !p.rejoin.length
    const look = p.action ? 0 : 0.27 * (1 + Math.sin(p.idleTime * 0.68)) * (1 - p.motion)
    idle.time = p.idleTime % idle.getClip().duration
    glance.time = p.idleTime % glance.getClip().duration
    idle.setEffectiveWeight(1 - p.motion - look)
    glance.setEffectiveWeight(look)
    walk.setEffectiveWeight(running ? 0 : p.motion)
    run.setEffectiveWeight(running ? p.motion : 0)
    const cycle = running ? run : walk
    const stride = p.width * strideLength(running ? 1 : 0)
    cycle.time = ((p.distance / stride) % 1) * cycle.getClip().duration
    strollPose?.reset()
    fall.reset()
    gesture.reset()
    gait.reset()
    mixer.update(0)
    if (!p.action) gait.apply(cycle.time / cycle.getClip().duration, p.motion, running ? 1 : 0,0,0,p.idleTime)
    updatePortrait(root, dt, p.action?.kind === 'wave', p.link ? .28 : 0)
    if (p.action?.kind === 'fall') fall.apply(p)
    else gesture.apply(p.action?.kind ?? null, p.action?.elapsed ?? 0)
  }
  function link(middle) {
    strollPose ??= createStrollPose(root)
    strollPose.apply(this.person, middle)
  }
  return { root, pose, link, person: null }
}

export function createPedestrians(scene, walker, colliders, surfaceHeight, entries, walks) {
  const { people, stroll } = population(entries, walks)
  const volunteer = people.find((p) => p.volunteer)
  const hosts = people.filter((p) => p.volunteer || p.contact)
  for (const p of people) {
    if (p.floor === undefined) p.position.y = surfaceHeight(p.position.x, p.position.z) + 0.004
    p.carImpact = (car, probe) => launch(p, probe, car, colliders, surfaceHeight)
  }
  const actors = [],
    nearby = [],
    vehicles = []
  const view = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    next = new THREE.Vector3()
  const bounds = new THREE.Sphere(new THREE.Vector3(), 1.24)
  const budget = globalThis.matchMedia?.('(pointer:coarse)').matches ? 9 : 13

  function react(p, kind, playerPos) {
    if (!p || p.airborne || p.action?.kind === 'fall' || !['wave', 'hit', 'kick'].includes(kind)) return false
    if (Math.abs(p.position.y - playerPos.y) > 0.85 || !clearPath(playerPos, p.position, colliders))
      return false
    if (kind === 'kick' || kind === 'hit') {
      if (launch(p, playerPos, null, colliders, surfaceHeight, kind)) return true
      // No space for a safe landing against a wall. Keep a short recoil.
      kind = 'hit'
    }
    // Repeated gestures always return to the route rather than accumulating
    // displacement into a desk, a wall or the shore.
    const origin = p.action?.origin ?? p.position.clone()
    const yaw = Math.atan2(playerPos.x - origin.x, playerPos.z - origin.z)
    const offset =
      kind === 'hit' ? shortRecoil(p, origin, yaw, colliders, surfaceHeight) : new THREE.Vector3()
    p.action = { kind, yaw, origin, offset, elapsed: 0, duration: kind === 'hit' ? 0.8 : 1.8 }
    return true
  }

  function speaker(pos, range = 3.6) {
    let best = null, distance = range ** 2
    for (const p of hosts) {
      const d = p.position.distanceToSquared(pos)
      if (d > distance || p.airborne || p.rejoin.length || (p.action && p.action.kind !== 'wave')) continue
      if (Math.abs(pos.y - p.position.y) >= 0.85 || !clearPath(pos, p.position, colliders)) continue
      best = p
      distance = d
    }
    return best
  }
  const canTalk = (pos) => !!speaker(pos)
  function update(dt, camera) {
    const playerPos = walker.root.position
    const host = speaker(playerPos)
    for (const p of hosts) {
      if (p.position.distanceToSquared(playerPos) > 7 ** 2) {
        p.greeted = false
        if (p.contact) p.heading = p.contact.yaw
      }
    }
    if (host) {
      if (!host.greeted) {
        host.greeted = true
        react(host, 'wave', playerPos)
      }
      if (host.contact) {
        host.heading = Math.atan2(playerPos.x - host.position.x, playerPos.z - host.position.z)
        if (host.action) host.action.yaw = host.heading
      }
    }
    camera.updateMatrixWorld()
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    nearby.length = vehicles.length = 0
    // A player can park on a route after the pedestrians have been created.
    for (const b of colliders) if (b.vehicle) vehicles.push(b)
    // A person on the ground temporarily occupies more space than a standing
    // walker. Approach, wait and resume the same route once it is clear.
    for (const p of people) {
      if (p.action?.kind === 'fall' && !p.airborne) vehicles.push(p.action.footprint)
    }
    const player = walker.root.position
    const step = p => advance(p, dt, player, vehicles, surfaceHeight, next)
    stroll?.advance(dt, player, vehicles, surfaceHeight, step)
    let groupPriority = Infinity
    for (const p of people) {
      if (!p.strollGroup) step(p)
      if (p.invited) continue
      if (p.lane && walker.root.userData.trackLanes?.has(p.lane)) continue
      const dist = camera.position.distanceToSquared(p.position)
      if (dist > (p.lane ? 212 : 105) ** 2) continue
      bounds.center.copy(p.position).y += 0.91
      const close = player.distanceToSquared(p.position) < 6.2 ** 2
      if (!close && !view.intersectsSphere(bounds)) continue
      p.priority = dist - (close ? 220 : 0) - (p.action ? 440 : 0) - (p.rendered ? 16 : 0)
      if (p.link) groupPriority = Math.min(groupPriority, p.priority)
      else nearby.push(p)
    }
    nearby.sort((a, b) => a.priority - b.priority)
    // Reserve three adjacent slots as a unit so a linked hand is never
    // gripping an invisible person at the edge of the view or actor budget.
    const trioVisible = groupPriority < (nearby[budget - 3]?.priority ?? Infinity)
    if (trioVisible) nearby.unshift(...stroll.group)
    nearby.length = Math.min(nearby.length, budget)
    // Retain current assignments before recycling any off-camera skeleton.
    for (const actor of actors) {
      if (actor.person && !nearby.includes(actor.person)) {
        actor.person.rendered = false
        actor.root.visible = false
        actor.person = null
      }
    }
    for (const p of nearby) {
      let actor = actors.find((a) => a.person === p) ?? actors.find((a) => !a.person)
      if (!actor) {
        actor = makeActor(scene, walker)
        actors.push(actor)
      }
      actor.pose(p, dt)
      p.rendered = true
    }
    if (trioVisible) {
      const [left, middle, right] = stroll.group.map(p => actors.find(a => a.person === p))
      middle.link()
      left.link(middle.root)
      right.link(middle.root)
    }
  }
  return { people, actors, update, react, volunteer, canTalk, speaker }
}
