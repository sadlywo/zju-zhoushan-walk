import * as T from 'three'
import { berth, buoys, quayAngle, worldPoint, islands, seaOutline, quays } from './harbor.js'
import { createZijinVessel, vesselSpec } from './zijinVessel.js'
import { knot, topSpeed } from './voyageMotion.js'
import { createOceanClass, drawStations } from './oceanClass.js'
import { waterline } from './channel.js'
import './voyage.css'

const { clamp } = T.MathUtils
const toDegrees = 180 / Math.PI
const north = 26.7 / toDegrees - quayAngle
function chart(g, state, cruise) {
  const { u, v, yaw } = state
  const scale = 0.91
  g.fillStyle = '#123d50'
  g.fillRect(0, 0, 300, 300)
  g.save()
  g.translate(150, 150)
  g.rotate(north)
  g.scale(scale, scale)
  g.translate(-u, -v)
  g.fillStyle = '#799783'
  g.beginPath()
  g.rect(u - 250, v - 250, 500, 500)
  g.moveTo(...seaOutline[0])
  for (const [a, b] of seaOutline) g.lineTo(a, b)
  g.closePath()
  g.fill('evenodd')
  g.fillStyle = '#9ba783'
  for (const [x, z, w, d] of islands) {
    g.beginPath()
    g.ellipse(x, z, w, d, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = '#efd8ad'
  for (const [x, z, w, d] of quays) g.fillRect(x - w / 2, z - d / 2, w, d)
  for (const [x, z] of buoys) {
    g.fillStyle = z < 200 ? '#ff735a' : '#64e7ad'
    g.beginPath()
    g.arc(x, z, 4, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = '#b7e2ee66'
  g.lineWidth = 1.6
  g.beginPath()
  g.arc(u, v, 100, 0, Math.PI * 2)
  g.stroke()
  drawStations(g, cruise, scale)
  g.save()
  g.translate(u, v)
  g.rotate(-yaw)
  g.fillStyle = '#fff'
  g.beginPath()
  g.moveTo(0, -17)
  g.lineTo(7, 14)
  g.lineTo(0, 10)
  g.lineTo(-7, 14)
  g.fill()
  g.restore()
  const d = Math.max(1, Math.hypot(u, v) / 135)
  g.fillStyle = '#ffc053'
  g.beginPath()
  g.arc(u - u / d, v - v / d, 6, 0, 2 * Math.PI)
  g.fill()
  g.restore()
  g.font = 'bold 22px Arial'
  g.fillStyle = 'white'
  g.textAlign = 'center'
  g.fillText('N', 150, 29)
}

export function createVoyage({ scene, wash, onExit, team, missions }) {
  const boat = createZijinVessel(),
    root = boat.root
  scene.add(root)
  const panel = document.createElement('section')
  panel.id = 'voyage'
  panel.hidden = true
  panel.innerHTML = `
    <div class="shipName"><div>浙江大学 · 教学实习船</div><strong>紫金港号</strong></div>
    <div class="shipButtons"><button id="bridgeView">驾驶室 · C</button><button id="berth">返港下船 · E</button></div>
    <div class="plot"><canvas width="300" height="300" aria-label="航道图，橙点为惠民桥码头"></canvas><span></span></div>
    <div class="shipPanel"><div class="shipData">
      <div>航速 <b id="knots"></b> 节</div><div>航向 <b id="bearing"></b></div><div>航程 <b id="trip"></b> m</div>
    </div><div class="helm"><i></i></div>
    <div class="shipKeys">W 前进　S 倒车　A / D 转向　空格制动　拖动环视</div></div>
    <output></output>
    <div class="helmKeys"><button data-code="KeyA">左舵</button><button data-code="KeyD">右舵</button></div>
    <div class="engineKeys"><button data-code="KeyW">前进</button><button data-code="Space">制动</button><button data-code="KeyS">倒车</button></div>`
  document.body.append(panel)
  const find = (s) => panel.querySelector(s),
    ctx = find('canvas').getContext('2d')
  const keys = new Set(),
    fingers = new Map()
  const drive = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowLeft: 1, ArrowDown: 1, ArrowRight: 1, Space: 1 }
  const { session } = team
  const ocean = createOceanClass({ scene, root, panel, team, missions, resetInput, onExit })
  let state = { ...session.state.boat },
    clock = 0,
    bridge = false,
    spin = 0,
    tilt = 0,
    range = 0,
    drag,
    displayAge = 0
  const eye = new T.Vector3(),
    aim = new T.Vector3()
  function setView(inside) {
    bridge = inside
    drag = null
    spin = inside ? 0 : -0.65
    tilt = inside ? -0.17 : 0.327
    range = 35
    find('#bridgeView').textContent = bridge ? '船外 · C' : '驾驶室 · C'
    panel.dataset.view = bridge ? 'bridge' : 'chase'
  }
  function place(dt) {
    const { u, v, yaw, speed, rudder, rate } = state
    clock += dt
    const [x, z] = worldPoint(u, v),
      power = Math.abs(speed) / topSpeed
    root.position.set(x, waterline + 0.043 * Math.sin(clock * 1.48) + power * 0.08, z)
    root.rotation.set(
      0.004 * Math.sin(clock * 1.23) + power * 0.016,
      quayAngle + yaw,
      0.008 * Math.sin(clock * 0.91) + rate * power * 0.15,
      'YXZ',
    )
    boat.update(dt, speed, rudder)
    wash(x, z, quayAngle + yaw, power, rudder)
  }
  function hud() {
    const { u, v, speed, yaw, log, rudder, warning } = state
    const d = Math.hypot(u - berth.u, v - berth.v)
    chart(ctx, state, session.state)
    find('.plot span').textContent = '惠民桥  ·  ' + Math.round(d) + ' m'
    find('#knots').textContent = (speed / knot).toFixed(1)
    find('#bearing').textContent =
      String(((Math.round((north - yaw) * toDegrees) % 360) + 360) % 360).padStart(3, '0') + '°'
    find('#trip').textContent = Math.floor(log)
    find('.helm i').style.left = 50 - rudder * 48 + '%'
    const hint =
      warning ||
      (log < 0.05
        ? '按住前进驶离浮桥'
        : log < 12
          ? '正在离泊 · 左舵驶向开阔水面'
          : d < 18 && Math.abs(speed) < 0.6
            ? '已到泊位附近 · 可返港下船'
            : Math.abs(u) > 1000
              ? '接近航区边界 · 请掉头'
              : '')
    find('output').textContent = hint
  }
  function resetInput() {
    keys.clear()
    fingers.clear()
    drag = null
    for (const btn of panel.querySelectorAll('[data-code]')) btn.classList.remove('held')
  }
  const read = (a, b) => Number(keys.has(a) || keys.has(b) || [...fingers.values()].includes(a))
  function tick(dt, paused) {
    if (paused) resetInput()
    const input =
      paused || panel.hidden || ocean.immersed
        ? undefined
        : [
            read('KeyW', 'ArrowUp') - read('KeyS', 'ArrowDown'),
            read('KeyA', 'ArrowLeft') - read('KeyD', 'ArrowRight'),
            !!read('Space'),
          ]
    if (!paused || team.net.connected) session.update(dt, input)
    const b = session.state.boat
    if (session.authority || session.state.phase >= 0 || Math.hypot(state.u - b.u, state.v - b.v) > 6) {
      Object.assign(state, b)
    } else {
      const { u, v, yaw } = state
      Object.assign(state, b)
      for (const [key, value] of [
        ['u', u],
        ['v', v],
        ['yaw', yaw],
      ])
        state[key] = T.MathUtils.damp(value, b[key], 14, dt)
    }
  }
  function update(dt, camera) {
    place(dt)
    if (ocean.update(dt, camera)) return
    panel.classList.toggle('passenger', !session.pilot)
    find('#berth').textContent = session.count > 1 ? '离船 · E' : '返港下船 · E'
    const fov = bridge ? 70 : camera.aspect < 1 ? 65 : 50
    const near = bridge ? 0.035 : 0.24
    if (camera.fov !== fov || camera.near !== near) {
      camera.fov = fov
      camera.near = near
      camera.updateProjectionMatrix()
    }
    if (bridge) {
      eye
        .set(...vesselSpec.bridge)
        .applyQuaternion(root.quaternion)
        .add(root.position)
      camera.position.copy(eye)
      camera.rotation.set(tilt, spin, 0, 'YXZ')
      camera.quaternion.premultiply(root.quaternion)
    } else {
      const yaw = root.rotation.y + spin,
        r = range * Math.max(1, Math.min(1.65, 0.82 / camera.aspect))
      aim.copy(root.position)
      aim.y += 2.4
      camera.position
        .set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt))
        .multiplyScalar(r)
        .add(aim)
      camera.lookAt(aim)
    }
    if ((displayAge += dt) > 0.07) {
      hud()
      displayAge = 0
    }
  }
  function start() {
    session.seat(true)
    state = { ...session.state.boat }
    root.visible = true
    resetInput()
    setView(false)
    panel.hidden = false
    place(0)
    hud()
  }
  function stop() {
    ocean.close()
    resetInput()
    session.seat(false)
    state = { ...session.state.boat }
    place(0)
    panel.hidden = true
  }
  function idle(dt, camera) {
    root.visible = camera.position.distanceToSquared(root.position) < 820 * 820
    if (root.visible) place(dt)
  }
  window.addEventListener('keydown', (e) => {
    if (panel.hidden || ocean.immersed || e.ctrlKey || e.altKey || e.metaKey) return
    if (!e.repeat && (e.code === 'KeyC' || e.code === 'KeyV')) setView(!bridge)
    if (e.code === 'Digit1' || e.code === 'Digit2') setView(e.code === 'Digit2')
    if (drive[e.code]) {
      e.preventDefault()
      keys.add(e.code)
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', resetInput)
  document.addEventListener('visibilitychange', resetInput)
  // Browsers suspend animation frames in other tabs. Keep a guest's helm
  // responsive when the host is looking at a different tab, within the
  // browser's timer limits. Never replay a long sleep as a large movement.
  let backgroundTimer
  document.addEventListener('visibilitychange', () => {
    clearInterval(backgroundTimer)
    if (!document.hidden) return
    let last = performance.now()
    backgroundTimer = setInterval(() => {
      const now = performance.now()
      let dt = Math.min(1, (now - last) / 1000)
      last = now
      if (!team.net.connected || !session.authority || !session.count || !team.net.peers.length) return
      while (dt > 0.001) {
        session.update(Math.min(dt, 0.1))
        dt -= 0.1
      }
    }, 250)
  })
  find('#bridgeView').onclick = () => setView(!bridge)
  find('#berth').onclick = onExit
  panel.onpointerdown = (e) => {
    const btn = e.target.closest('button')
    if (btn && !btn.dataset.code) return
    e.preventDefault()
    if (btn) {
      fingers.set(e.pointerId, btn.dataset.code)
      btn.classList.add('held')
    } else drag = { id: e.pointerId, x: e.clientX, y: e.clientY, a: spin, b: tilt }
    e.target.setPointerCapture(e.pointerId)
  }
  panel.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    spin = drag.a + (drag.x - e.clientX) * 0.007
    if (bridge) spin = clamp(spin, -1.48, 1.48)
    tilt = clamp(drag.b + (e.clientY - drag.y) * (bridge ? -0.004 : 0.005), bridge ? -0.68 : 0.13, bridge ? 0.6 : 1.37)
  }
  panel.onlostpointercapture =
    panel.onpointercancel =
    panel.onpointerup =
      (e) => {
        if (drag?.id === e.pointerId) drag = null
        fingers.delete(e.pointerId)
        e.target.classList.remove('held')
      }
  panel.onwheel = (e) => {
    e.preventDefault()
    range = clamp(range * Math.exp(e.deltaY * 0.001), 21, 72)
  }
  place(0)
  return {
    start,
    stop,
    idle,
    update,
    tick,
    key: ocean.key,
    root,
    get immersed() {
      return ocean.immersed
    },
    position: root.position,
  }
}
