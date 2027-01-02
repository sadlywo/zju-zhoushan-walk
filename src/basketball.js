import * as T from 'three'
import { canvasMap, random } from './kit.js'
import { BALL, courtFor, launch, stepShot, timing, shotVelocity, flightPoint } from './court.js'
import { gripPoint } from './shooting.js'
import { gymScoreboard } from './gymInterior.js'
import { hoopsPanel } from './hoopsPanel.js'
import { $, notify } from './ui.js'

const { smoothstep, clamp } = T.MathUtils
const horizontal = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const vec = () => new T.Vector3()

function basketball() {
  const rand = random(214)
  const hide = canvasMap(1024, 512, (g) => {
    g.fillStyle = '#bc4817'
    g.fillRect(0, 0, 1024, 512)
    for (let j = 0; j < 102; j++)
      for (let i = 0; i < 205; i++) {
        const x = i * 5 + 2.5 * (j % 2),
          y = j * 5
        g.fillStyle = rand() < 0.4 ? '#e77125' : '#df6121'
        g.beginPath()
        g.arc(x, y, 2.3, 0, 2 * Math.PI)
        g.fill()
      }
    g.strokeStyle = '#271911'
    g.lineCap = 'round'
    g.lineWidth = 8
    for (let i = 0; i <= 4; i++) {
      g.beginPath()
      g.moveTo(i * 256, 0)
      g.lineTo(i * 256, 512)
      g.stroke()
    }
    for (const sign of [-1, 0, 1]) {
      g.beginPath()
      for (let i = 0; i <= 1024; i++) {
        const a = (i / 1024) * Math.PI * 2
        g.lineTo(i, 256 + sign * (107 - 42 * Math.cos(2 * a)))
      }
      g.stroke()
    }
    g.fillStyle = '#361e17'
    g.textAlign = 'center'
    g.font = 'italic bold 38px Arial'
    for (const i of [128, 640]) g.fillText('ZJU', i, 218)
  })
  const mesh = new T.Mesh(
    new T.SphereGeometry(BALL, 42, 28),
    new T.MeshStandardMaterial({ map: hide, bumpMap: hide, bumpScale: 0.0009, roughness: 0.78 }),
  )
  mesh.castShadow = mesh.receiveShadow = true
  mesh.name = '校园篮球'
  return mesh
}

// The mesh deforms only on a made shot, separately for each hoop.
function web(scene, goal) {
  const points = []
  for (let j = 0; j < 12; j++)
    for (const sign of [-1, 1]) {
      for (let k = 0; k < 5; k++)
        for (let a = k; a <= k + 1; a++) {
          const r = 0.222 - 0.018 * a,
            angle = (Math.PI * (j + sign * a * 0.48)) / 6
          points.push(Math.cos(angle) * r, -a * 0.076, Math.sin(angle) * r)
        }
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const mesh = new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0xfaf9e5 }))
  mesh.position.copy(goal.rim)
  scene.add(mesh)
  return mesh
}
function flightGuide(scene) {
  const g = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(3 * 21), 3)
  g.setAttribute('position', position)
  const points = new T.Points(
    g,
    new T.PointsMaterial({
      size: 0.066,
      color: 0xfff4cf,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  )
  points.frustumCulled = false
  points.visible = false
  scene.add(points)
  const scratch = vec()
  return (start, goal) => {
    points.visible = !!start
    if (!start) return
    const v = shotVelocity(start, goal)
    const duration = horizontal(start, goal.rim) / Math.max(0.01, Math.hypot(v.x, v.z))
    for (let i = 0; i < position.count; i++) {
      flightPoint(scratch, start, v, (duration * (i + 1)) / (position.count + 1))
      position.setXYZ(i, scratch.x, scratch.y, scratch.z)
    }
    position.needsUpdate = true
  }
}

export function createBasketball(scene, sports, player) {
  const template = basketball(),
    guide = flightGuide(scene)
  const shadowMap = canvasMap(64, 64, (g) => {
    const rad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    rad.addColorStop(0, '#170d01d9')
    rad.addColorStop(1, '#170d0100')
    g.fillStyle = rad
    g.fillRect(0, 0, 64, 64)
  })
  const courts = sports
    .filter((s) => s.kind === 'basketball')
    .map((s, i) => {
      const court = courtFor(s)
      const ball = template.clone()
      ball.position.copy(court.home)
      const shadow = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          map: shadowMap,
        }),
      )
      shadow.rotation.x = -Math.PI / 2
      scene.add(ball, shadow)
      for (const goal of court.goals) goal.net = web(scene, goal)
      const scoreboard = s.indoor && gymScoreboard(scene, court, s.angle)
      return { ...court, ball, shadow, scoreboard, number: i + 1 }
    })
  const board = $('#courtHUD'),
    cue = $('#ballCue'),
    shoot = $('#shoot'),
    meter = $('#power'),
    zone = $('#sweet'),
    status = $('#courtHint'),
    score = $('#points'),
    record = $('#accuracy')
  const pose = { bounce: 1, raise: 0, extend: 0, weight: 1 }
  const origin = vec(),
    catchPoint = vec(),
    screen = vec()
  let multiplayer, game, activePosition
  let current = null,
    nearby = null,
    goal = null,
    phase = 0,
    charge = null,
    throwTime = null,
    attempt = null
  let points = 0,
    made = 0,
    shots = 0,
    streak = 0,
    returnTime = 0,
    afterHit = 0,
    delay = 0,
    nearDistance = 0
  function stats() {
    score.textContent = points
    record.textContent = made + ' / ' + shots + ' 命中  ·  连中 ' + streak
    for (const court of courts) if (court.scoreboard) court.scoreboard(points, made, shots, streak)
  }
  stats()
  function drop(reset = true) {
    if (!current) return
    if (game?.active) reset = true
    multiplayer?.leave()
    if (!reset && !attempt) {
      const p = current.ball.position
      p.y = current.floor + BALL
      if (!current.contains(p)) p.copy(current.home)
    } else current.ball.position.copy(current.home)
    for (const g of current.goals) g.net.scale.setScalar(1)
    current = charge = throwTime = attempt = nearby = goal = null
    board.hidden = cue.hidden = true
    guide(null)
    returnTime = delay = afterHit = 0
  }
  function interact() {
    if (current) {
      drop(false)
      return true
    }
    if (!nearby || nearDistance > 2.6) return false
    current = nearby
    nearby = null
    cue.hidden = false
    board.hidden = false
    phase = 0
    pose.weight = 1
    pose.raise = pose.extend = 0
    origin.copy(current.ball.position)
    delay = 0.3
    stats()
    return true
  }
  function press() {
    if (game?.active && !game.owner) {
      if (game.state) game.action('grab')
      return
    }
    if (!current || attempt || throwTime !== null || charge !== null || !goal) return
    delay = 0
    charge = 0
    meter.value = 0
  }
  function cancel() {
    charge = null
  }
  let releasePower = 0.64,
    startRaise = 0,
    firstBounce = -1
  function release() {
    if (charge === null || !current) return
    // A tap is an assisted set shot within the key. Range shots require timing.
    const range = horizontal(goal.rim, player)
    releasePower = charge < 0.17 && range < 6.15 ? timing(range).middle : Number(meter.value)
    startRaise = pose.raise
    charge = null
    throwTime = 0
    delay = 0
  }
  shoot.onpointerdown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    shoot.setPointerCapture(e.pointerId)
    press()
  }
  shoot.onpointerup = release
  shoot.onpointercancel = cancel
  shoot.onlostpointercapture = cancel
  $('#putBall').onclick = () => drop(false)
  function track(pos, enabled) {
    activePosition = pos
    nearby = null
    if (!enabled) {
      drop()
      return
    }
    if (current && (!current.contains(pos, 1.55) || Math.abs(pos.y - current.floor) > 1)) {
      drop()
      notify('已离开球场，篮球已归位')
    }
    if (current) return
    nearDistance = 14
    for (const court of courts) {
      if (!court.contains(pos, 6)) court.ball.position.copy(court.home)
      const d = horizontal(court.ball.position, pos)
      if (d < nearDistance && Math.abs(pos.y - court.floor) < 1) {
        nearDistance = d
        nearby = court
      }
    }
  }
  function attemptStep(dt, heading) {
    const s = attempt
    const ball = current.ball
    if (returnTime) {
      returnTime += dt
      const t = clamp(returnTime / 0.68, 0, 1)
      phase = 0
      pose.bounce = 1
      pose.raise = pose.extend = 0
      pose.weight = smoothstep(t, 0.36, 0.88)
      gripPoint(catchPoint, pose, player, heading)
      ball.position.lerpVectors(origin, catchPoint, t)
      ball.position.y += 3.8 * t * (1 - t)
      if (t === 1) {
        attempt = throwTime = null
        returnTime = 0
        pose.weight = 1
        phase = 0
      }
      return
    }
    const scored = s.scored
    stepShot(s, dt)
    ball.position.copy(s.p)
    if (!scored && s.scored) {
      points += s.scored
      made++
      streak++
      afterHit = 0.51
      status.textContent = '命中  +' + s.scored + ' 分'
      stats()
    }
    if (afterHit > 0) {
      afterHit = Math.max(0, afterHit - dt)
      goal.net.scale.y = 1 + Math.sin(afterHit * 18.48) * afterHit * 0.6
    }
    if (s.bounces && firstBounce < 0) firstBounce = s.age
    if ((firstBounce >= 0 && s.age - firstBounce > 0.27) || !current.contains(s.p, 1.6) || s.age > 4.25) {
      if (!s.scored) {
        streak = 0
        status.textContent = s.error > 0 ? '力量偏大' : s.error < 0 ? '力量偏小' : '换个角度再试试'
        stats()
      }
      goal.net.scale.y = 1
      origin.copy(ball.position)
      returnTime = 0.001
    }
  }
  function step(dt, yaw, heading, speed) {
    guide(null)
    const changed = multiplayer?.view(activePosition || player, dt, current)
    if (changed) {
      attempt = throwTime = charge = null
      returnTime = delay = 0
      pose.raise = pose.extend = 0
      shoot.classList.remove('charging')
    }
    if (current && game?.active && !game.owner) {
      const state = game.state
      pose.weight = 0
      meter.style.setProperty('--power', '0%')
      goal = current.goals[1]
      current.ball.position.fromArray(state?.ball || current.home.toArray())
      current.ball.rotation.z += dt * 4.963
    } else if (current) {
      const ball = current.ball
      if (game?.owner) goal = current.goals[1]
      else if ((throwTime === null && charge === null) || !goal) goal = current.target(player, yaw)
      const range = horizontal(player, goal.rim)
      const { middle, width } = timing(range)
      zone.style.left = (middle - width) * 100 + '%'
      zone.style.width = width * 200 + '%'
      phase = (phase + dt * (1.45 + speed * 0.104)) % 1
      pose.bounce = 1 - (2 * Math.min(phase, 1 - phase)) ** 2
      pose.weight = 1
      pose.extend = 0
      if (charge !== null) {
        charge += dt
        meter.value = 1 - Math.abs(((charge / 1.08) % 2) - 1)
        pose.raise = smoothstep(charge, 0, 0.31)
        status.textContent = '在绿色区松开'
        gripPoint(origin, { bounce: 1, raise: 1, extend: 1 }, player, heading)
        guide(origin, goal)
      } else if (throwTime === null) {
        pose.raise = 0
        meter.value = 0
        status.textContent = range < 6.15 ? '轻按投篮  ·  长按蓄力' : '按住蓄力  ·  绿区松开'
      } else {
        throwTime += dt
        pose.raise = startRaise + (1 - startRaise) * smoothstep(throwTime, 0, 0.113)
        pose.extend = smoothstep(throwTime, 0.08, 0.23)
        pose.weight = 1 - smoothstep(throwTime, 0.33, 0.69)
        if (game?.owner) {
          if (throwTime - dt < 0.23 && throwTime >= 0.23) game.action('shoot', releasePower)
          if (throwTime >= 1.19) throwTime = null
        } else if (throwTime >= 0.23 && !attempt) {
          firstBounce = -1
          gripPoint(ball.position, pose, player, heading)
          attempt = launch(ball.position, current, goal, releasePower, player)
          shots++
          stats()
          status.textContent = '投篮中…'
        }
      }
      if (attempt) attemptStep(dt, heading)
      else {
        gripPoint(ball.position, pose, player, heading)
        if (delay > 0 && charge === null) {
          delay = Math.max(0, delay - dt)
          ball.position.lerp(origin, 1 - smoothstep(0.3 - delay, 0, 0.3))
        }
      }
      ball.rotation.z += dt * (attempt ? 9 : 2)
      meter.style.setProperty('--power', meter.value * 100 + '%')
      shoot.disabled = throwTime !== null
      shoot.classList.toggle('charging', charge !== null)
    }
    for (const { shadow, ball, floor } of courts) {
      const p = ball.position
      const height = p.y - floor
      shadow.position.set(p.x, floor + 0.009, p.z)
      shadow.scale.setScalar(0.43 + 0.18 * height)
      shadow.material.opacity = 0.82 / (1 + height * 0.94)
    }
  }
  function draw(camera) {
    cue.hidden = true
    if (current && game?.state && !game.owner && game.state.phase !== 'final') {
      screen.copy(current.ball.position)
      screen.y += 0.63
      cue.textContent =
        game.state.phase === 'rebound'
          ? '争抢篮板'
          : horizontal(player, current.ball.position).toFixed(1) + ' m'
    } else if (current && goal && !attempt && (!game?.active || game.owner)) {
      screen.copy(goal.rim)
      screen.y += 1.22
      cue.textContent =
        current.value(player, goal) + ' 分球  ·  ' + horizontal(player, goal.rim).toFixed(1) + ' m'
    } else if (nearby) {
      screen.copy(nearby.ball.position)
      screen.y += 0.53
      cue.textContent = '篮球  ·  ' + nearDistance.toFixed(1) + ' m'
    } else return
    camera.updateMatrixWorld()
    screen.project(camera)
    if (Math.abs(screen.z) > 1 || Math.abs(screen.x) > 0.93 || Math.abs(screen.y) > 0.91) return
    cue.hidden = false
    cue.style.left = (1 + screen.x) * 50 + '%'
    cue.style.top = (1 - screen.y) * 50 + '%'
  }
  return {
    attach(team, notify) {
      multiplayer = hoopsPanel(team, courts, notify, { board, score, record, status, shoot, stats })
      game = multiplayer.game
    },
    track,
    step,
    draw,
    drop,
    press,
    release,
    cancel,
    interact,
    get playing() {
      return !!current
    },
    get label() {
      return !current && nearby && nearDistance <= 2.6 ? '捡篮球' : ''
    },
    get pose() {
      return current && pose.weight > 0 ? pose : null
    },
    get aiming() {
      return charge !== null || (throwTime !== null && throwTime < 0.38)
    },
    get aimYaw() {
      return goal ? Math.atan2(goal.rim.x - player.x, player.z - goal.rim.z) : 0
    },
  }
}
