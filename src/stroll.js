import { Color, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { INNER, LANE, runningLane, STRAIGHT } from './stadium.js'
import { moveWithCollisions } from './walker.js'

// A single course on the apron, between the last lane and the spectators.
// Offsetting across the tangent, not along three independent laps, keeps
// adjacent elbows close even where the inner walker takes shorter steps.
const course = runningLane((47.06 - INNER) / LANE + 0.5)
const profiles = [
  { name: '青鸟', look: 2, face: 2, outfit: 'bluebird', gear: '', shirt: 0x22a8b7, height: 0.969, greeting: '我是青鸟，和我们走一圈吗？' },
  { name: '黄猫', look: 0, face: 3, outfit: 'tabby', gear: 'bag', shirt: 0xf1b329, height: 1, greeting: '我叫黄猫，今天想去中场踢球！' },
  { name: '白兔', look: 1, face: 4, outfit: 'rabbit', gear: '', shirt: 0xfffefb, height: 0.989, greeting: '我是白兔，走完这圈去教超吧！' },
]

// The map is paused while open. Resolve this from the current lap again
// each time, even when the three are already around the far bend.
export function strollMeeting(friends) {
  const middle = friends.find(p => p.slot === 0)
  if (!middle) return
  const { x, z, y } = middle.position, yaw = middle.heading
  return {
    name: friends.map(p => p.name).join(' · '),
    face: middle.face, look: middle.look, x, z,
    destination: {
      x: x + 5.8 * Math.sin(yaw), z: z + 5.8 * Math.cos(yaw), y,
      yaw: -yaw, pitch: -.15, indoor: true, name: '体育场 · 外侧步道',
    },
  }
}

export function createStroll(stand) {
  const group = profiles.map(({ shirt, ...profile }, i) =>
    Object.assign(stand(0, 0), profile, {
      strollGroup: true,
      slot: i - 1,
      shirt: new Color(shirt),
      width: 1,
      speed: 1.09,
      link: 1,
      length: course.length,
      distance: 0,
      progress: STRAIGHT + 29,
    }),
  )
  const centre = group[1],
    origin = new Vector3(),
    next = group.map(() => new Vector3())
  function sample(progress) {
    const yaw = course.sample(progress, origin)
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    for (const [i, p] of group.entries()) {
      const x = p.slot * 0.566,
        z = p.slot ? -0.118 : 0
      next[i].set(origin.x + c * x + s * z, p.position.y, origin.z - s * x + c * z)
    }
    return yaw
  }
  const heading = sample(centre.progress)
  for (const [i, p] of group.entries()) {
    p.heading = p.yaw = heading
    p.position.copy(next[i])
  }

  let travel = 0
  function advance(dt, player, vehicles, height, recover) {
    // The friends wait in place through a greeting, fall and the return
    // to the original spot. Restore the pose only once everyone faces ahead.
    const busy = group.some((p) => p.action || p.rejoin.length || Math.cos(p.yaw - p.heading) < 0.999)
    if (busy) {
      for (const p of group) {
        p.link = 0
        if (p.action || p.rejoin.length) recover(p)
        else {
          p.idleTime += dt
          p.motion = Math.max(0, p.motion - 5 * dt)
          const delta = p.heading - p.yaw
          p.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-11 * dt))
        }
      }
      return
    }
    const motion = Math.min(1, centre.motion + dt * 3)
    const step = centre.speed * motion * dt
    const progress = (centre.progress + step) % course.length
    const yaw = sample(progress)
    for (const p of group) {
      p.link = Math.min(1, p.link + dt * 3.5)
      p.idleTime += dt
    }
    const blocked = next.some((point, i) => {
      const { x, z } = point
      const distance = point.distanceToSquared(player)
      // Leave space to greet a visitor standing directly in front. A
      // student walking beside the group does not interrupt their lap.
      const across = (x - player.x) * Math.cos(yaw) - (z - player.z) * Math.sin(yaw)
      const gap = Math.abs(across) < .67 ? 2.78 : .72
      if (distance < gap ** 2 && distance < group[i].position.distanceToSquared(player)) return true
      if (vehicles.length) moveWithCollisions(point, 0, 0, vehicles, 0.45)
      return point.x !== x || point.z !== z
    })
    if (blocked) {
      for (const p of group) p.motion = 0
      return
    }
    travel += step
    for (const [i, p] of group.entries()) {
      p.progress = progress
      p.heading = p.yaw = yaw
      p.position.copy(next[i])
      p.position.y = height(p.position.x, p.position.z) + 0.004
      p.motion = motion
      p.distance = travel + 0.033 * i
    }
  }
  return { group, advance }
}

// Aim in world space after the walking clip. Save local rotations because the
// actor pool can give this very skeleton to an unrelated runner next frame.
export function createStrollPose(root) {
  const bones = new Map()
  root.traverse((b) => {
    if (b.isBone) bones.set(b.name, b)
  })
  const changes = new Map(),
    touched = []
  const x = new Vector3(),
    y = new Vector3(),
    z = new Vector3()
  const frame = new Matrix4(),
    q = new Quaternion(),
    parent = new Quaternion()
  const shoulder = new Vector3(),
    elbow = new Vector3(),
    wrist = new Vector3()
  const axis = new Vector3(),
    pole = new Vector3(),
    start = new Vector3(),
    end = new Vector3()
  const at = (name, v) => bones.get(name).getWorldPosition(v)
  function save(name) {
    const b = bones.get(name)
    if (!changes.has(b)) changes.set(b, new Quaternion())
    changes.get(b).copy(b.quaternion)
    touched.push(b)
    return b
  }
  function reset() {
    for (const b of touched) b.quaternion.copy(changes.get(b))
    touched.length = 0
  }
  const right = new Vector3(),
    forward = new Vector3(),
    up = new Vector3(0, 1, 0)
  function direction(v, a, b, c) {
    return v.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(forward, c)
  }
  function aim(name, target, roll, weight) {
    const bone = save(name)
    y.copy(target).normalize()
    z.crossVectors(roll, y).normalize()
    x.crossVectors(y, z)
    q.setFromRotationMatrix(frame.makeBasis(x, y, z))
    bone.parent.getWorldQuaternion(parent)
    bone.quaternion.slerp(q.premultiply(parent.invert()), weight)
  }
  function relax(side, strength) {
    for (const finger of ['index', 'middle', 'ring', 'pinky'])
      for (let i = 1; i <= 3; i++) save(finger + '_0' + i + side).rotateX(-strength * (i === 2 ? 1.25 : 1))
    save('thumb_01' + side).rotateX(-strength * 0.54)
  }
  // Zj opens one elbow on each side, forearms held gently forward.
  function offer(side, s, swing, w) {
    const roll = direction(pole, -1, 0, 0)
    aim('upperarm' + side, direction(axis, s * 0.5, -0.86, 0.108 + swing), roll, w)
    aim('forearm' + side, direction(axis, -s * 0.45, -0.32 + swing * 0.8, 1), roll, w)
    aim('hand' + side, direction(axis, -s * 0.55, -1.1, 1), direction(pole, -1, -s * 0.44, 0), w)
    relax(side, 0.41 * w)
  }
  // Thread the neighbour's arm from behind and rest a curved hand on top
  // of the moving forearm. Solve the elbow with the actual segment lengths.
  function linkTo(side, s, middle, w) {
    const mate = s > 0 ? '_L' : '_R'
    middle.getObjectByName('forearm' + mate).getWorldPosition(start)
    middle.getObjectByName('hand' + mate).getWorldPosition(end)
    at('upperarm' + side, shoulder)
    at('forearm' + side, elbow)
    at('hand' + side, wrist)
    const a = shoulder.distanceTo(elbow),
      b = elbow.distanceTo(wrist)
    wrist.lerpVectors(start, end, 0.46).add(direction(axis, -s * 0.069, 0.087, -0.043))
    axis.subVectors(wrist, shoulder)
    const d = MathUtils.clamp(axis.length(), Math.abs(a - b) + 0.001, a + b - 0.001)
    axis.normalize()
    const along = (a * a - b * b + d * d) / (2 * d)
    direction(pole, -s * 0.62, -1, -0.07)
    pole.addScaledVector(axis, -pole.dot(axis)).normalize()
    elbow
      .copy(axis)
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)))
    aim('upperarm' + side, elbow, direction(pole, -1, 0, 0), w)
    at('forearm' + side, elbow)
    aim('forearm' + side, axis.subVectors(wrist, elbow), direction(pole, -0.72, s * 0.52, 0.21), w)
    aim('hand' + side, direction(axis, s * 0.78, -0.18, 0.6), direction(pole, -0.25, s, 0.22), w)
    relax(side, 0.31 * w)
  }
  function apply(p, middle) {
    const w = MathUtils.smoothstep(p.link, 0, 1)
    const { slot, yaw } = p
    right.set(Math.cos(yaw), 0, -Math.sin(yaw))
    forward.set(Math.sin(yaw), 0, Math.cos(yaw))
    const conversation = Math.sin(p.idleTime * 0.83)
    save('head')
      .rotateY(w * (slot ? -slot * (0.18 + 0.14 * conversation) : 0.29 * conversation))
      .rotateX(w * (0.029 + 0.027 * Math.sin(p.idleTime * 2.96)))
    if (slot) linkTo(slot > 0 ? '_R' : '_L', slot, middle, w)
    else {
      const swing = 0.042 * Math.cos(p.distance * 4.1) + 0.017 * Math.sin(p.idleTime * 2.3)
      offer('_L', 1, swing, w)
      offer('_R', -1, -swing, w)
    }
  }
  return { reset, apply }
}
