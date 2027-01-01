import { Vector3 } from 'three'
import { clearPath } from './encounters.js'
import { driverSeat } from './drivetrain.js'
import { below } from './garage.js'

const allowed = new Set(['m4', 'sedan', 'suv', 'veloce', 'fulmine', 'brezza', 'ombra', 'lunga'])
const stopped = (v) => Math.abs(v.speed) < 0.75
const requestTime = 12000
const timeout = 30000

// Room messages already travel through the host, which stamps the sender ID.
// The driver owns a single seat. A reply must match both its peer and request
// number so that a delayed accept can never board the player on a new trip.
export function createCarpool({ net, actors, notify, now = () => performance.now() }) {
  const people = new Map()
  let game, panel, trip, serial = 0, view = false, reason = '', lastDoor, nextDoor = 0
  const passenger = () => trip?.stage === 'riding'
  const guest = () => trip?.stage === 'driving' ? trip.id : undefined
  const name = (id) => net.names.get(id) || '队友'
  const send = (op, t = trip) => net.send({ kind: 'carpool', op, to: t.id, token: t.token })
  const waiting = () => trip?.stage === 'request' || trip?.stage === 'offer' || trip?.stage === 'arrival'
  const fresh = (p) => p && now() - p.at < 3500

  function near(walker, car, ignore) {
    return Math.abs(walker.y - car.y) < 1.4 &&
      Math.hypot(walker.x - car.x, walker.z - car.z) <= 4 &&
      clearPath(walker, car, game.walls, ignore)
  }
  function canRide(p) {
    return fresh(p) && p.mode === 'ride' && !p.aboard && !p.guest && allowed.has(p.ride) &&
      stopped(p) && game.canBoard() && near(game.pos, p, game.traffic.passengerOverlap(p))
  }
  function canTake(id) {
    const p = people.get(id), v = game.rides.vehicle
    return v && allowed.has(v.type) && stopped(v) && fresh(p) && !p.aboard &&
      p.mode === 'walk' && near(p, v.position, v.body)
  }
  function nearest() {
    let best, range = Infinity
    for (const [id, p] of people) {
      const d = game.pos.distanceToSquared(p)
      if (d < range && canRide(p)) {
        best = id
        range = d
      }
    }
    return best
  }
  function close(message, tell = true) {
    if (!trip) return
    if (passenger()) {
      reason = message
      game.onExit()
      return
    }
    const t = trip
    trip = null
    if (tell) send('end', t)
    panel?.hide()
    if (message) notify(message)
  }
  function request(id) {
    if (trip || !canRide(people.get(id))) return
    trip = { stage: 'request', id, type: people.get(id).ride, token: ++serial, at: now() }
    send('ask')
  }
  function accept() {
    if (trip?.stage !== 'offer') return
    if (trip.vehicle !== game.rides.vehicle || !canTake(trip.id) || now() - trip.at > requestTime)
      return close('请在队友身旁停稳车辆')
    trip.stage = 'driving'
    trip.at = now()
    send('yes')
  }
  function receive(id, msg) {
    if (!game || !net.connected || !net.peers.includes(id) || msg.to !== net.id ||
      !Number.isSafeInteger(msg.token) || msg.token < 1) return
    if (msg.op === 'ask') {
      if (trip?.id === id && trip.token === msg.token) return
      const vehicle = game.rides.vehicle
      if (trip || !allowed.has(vehicle?.type) || !stopped(vehicle)) return send('end', { id, token: msg.token })
      // A request sent just after joining (or getting out of a car) can
      // precede the next walking packet by one network tick. Do not offer
      // the seat until that packet passes the usual proximity checks.
      const stage = canTake(id) ? 'offer' : 'arrival'
      trip = { stage, id, token: msg.token, at: now(), vehicle }
      return
    }
    if (!trip || trip.id !== id || msg.token !== trip.token) return
    if (msg.op === 'end') {
      const text = waiting() ? '搭乘申请已结束' : passenger() ? '已结束搭乘' : '队友已下车'
      return close(text, false)
    }
    if (msg.op !== 'yes' || trip.stage !== 'request') return
    const p = people.get(id)
    if (now() - trip.at > requestTime || !canRide(p) || trip.type !== p.ride)
      return close('车辆已离开，请重新申请')
    trip.stage = 'riding'
    trip.at = now()
    trip.pose = p
    game.onBoard()
  }
  function avatar(id, p) {
    // Called only after the actor layer has validated the avatar packet.
    people.set(id, { ...p, at: now() })
    if (id !== trip?.id) return
    if (trip.stage === 'arrival') {
      if (canTake(id) && now() - trip.at < 2000) trip.stage = 'offer'
      else close('', true)
    } else if (passenger()) {
      if (p.mode !== 'ride' || p.aboard || trip.type !== p.ride || p.guest !== net.id ||
        Math.hypot(trip.pose.x - p.x, trip.pose.z - p.z) > 50)
        return close('司机已离开车辆')
      trip.pose = p
    } else if (guest()) {
      if (p.mode === 'passenger') trip.confirmed = true
      else if (trip.confirmed) close('队友已下车')
    }
  }
  function sync() {
    const active = new Set(net.peers)
    if (trip && !active.has(trip.id)) close('队友已离线，搭乘结束', false)
    for (const id of people.keys()) if (!active.has(id)) people.delete(id)
    if (!active.size) panel?.hide()
  }
  function check() {
    const { id, at, vehicle, stage } = trip
    const p = people.get(id)
    if (vehicle && vehicle !== game.rides.vehicle) return close('已结束搭乘')
    if (stage === 'arrival') {
      if (now() - at >= 2000) close('')
      return
    }
    if (!p || now() - p.at > timeout) return close('队友连接超时，搭乘结束')
    if (guest() && !trip.confirmed && now() - at > 6000) return close('队友未能上车')
    if (waiting() && (now() - at > requestTime || (stage === 'request' ? !canRide(p) : !canTake(id))))
      close('搭乘申请已失效，请在车旁停稳后重试')
  }
  const target = new Vector3()
  function follow(camera) {
    const { pose, id, type } = trip
    const model = actors.vehicle(id)
    const yaw = model ? Math.PI - model.rotation.y : pose.yaw
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const at = game.pos.copy(model?.position ?? pose)
    const seat = driverSeat({ type })
    if (view && seat) {
      const [x, h, z] = seat
      camera.position.set(at.x + x * c + z * s, at.y + h, at.z + x * s - z * c)
      target.set(at.x + x * c + s * 9, at.y + h - 0.72, at.z + x * s - c * 9)
    } else {
      const y = below(at.x, at.z, at.y) ? 2.5 : 3.61
      camera.position.set(at.x - 7 * s, at.y + y, at.z + 7 * c)
      target.set(at.x + 1.1 * s, at.y + 1.02, at.z - 1.1 * c)
    }
    camera.lookAt(target)
  }
  const door = () => game.traffic.passengerExit(trip.pose)
  function start() {
    view = false
    reason = ''
    lastDoor = game.pos.clone()
    nextDoor = 0
    trip.cabin = actors.cabin?.(trip.id, trip.type)
    game.pos.copy(trip.pose)
  }
  function stop() {
    if (!passenger()) return
    const t = trip
    const exit = door() || lastDoor
    trip.cabin?.restore()
    trip = null
    send('end', t)
    panel?.hide()
    game.setPosition({ x: exit.x, y: exit.y, z: exit.z, yaw: t.pose.yaw, name: reason || '已从副驾下车' })
  }
  function update(dt, camera) {
    // Main runs world updates before interpolating the other players. Put the
    // camera near the car for culling, then align it exactly after interpolation.
    follow(camera)
    if (now() > nextDoor) {
      nextDoor = now() + 400
      lastDoor = door() || lastDoor
    }
  }
  function frame(dt, { vehicle }, camera) {
    if (!game || !net.connected) return
    if (trip) check()
    if (!people.size) return
    if (passenger()) follow(camera)
    actors.seats(dt, camera, net.id, vehicle, guest(), passenger() && trip.id, game.traffic.passengerOverlap)
    if (!panel) return
    if (trip?.stage === 'arrival') return panel.hide()
    if (!trip) {
      const id = nearest()
      if (id) return panel.show(name(id) + ' 的车', 'Y  申请搭乘', () => request(id))
      return panel.hide()
    }
    const peer = name(trip.id)
    if (passenger()) {
      const label = peer + ' 驾驶 · ' + Math.round(Math.abs(trip.pose.speed) * 3.6) + ' km/h'
      return panel.show(label, 'E  下车', game.onExit,
        driverSeat({ type: trip.type }) ? view ? 'V  追车' : 'V  副驾视角' : '', () => {
          view = !view
          trip.cabin?.inside(view)
        })
    }
    if (guest()) return panel.show('副驾 · ' + peer, stopped(vehicle) ? 'U  结束搭乘' : '', () => close('已结束搭乘'))
    if (trip.stage === 'offer') return panel.show(peer + ' 想搭车', 'Y  同意', accept, 'U  拒绝', () => close('已拒绝搭乘'))
    panel.show('等待 ' + peer + ' 同意', 'U  撤回', () => close('已撤回申请'))
  }
  return {
    receive, avatar, sync, frame, start, stop, update, request, accept,
    get passenger() { return passenger() },
    get guest() { return guest() },
    get sharing() { return passenger() || !!(guest() && trip.confirmed) },
    attach(options) {
      game = options
      if (globalThis.document?.body) panel = createPanel()
    },
  }
}

function createPanel() {
  const el = document.createElement('aside')
  el.id = 'carpool'
  el.setAttribute('aria-label', '联机搭乘')
  el.hidden = true
  el.innerHTML = '<span></span><button></button><button></button>'
  document.body.append(el)
  const [text, primary, extra] = el.children
  function action(button, label, fn) {
    button.hidden = !label
    if (button.textContent !== label) button.textContent = label
    button.onclick = fn
  }
  window.addEventListener('keydown', (e) => {
    if (el.hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    for (const button of [primary, extra]) {
      // E / Escape already exit any activity through the main input handler.
      if (!button.hidden && e.code !== 'KeyE' && e.code === 'Key' + button.textContent[0]) {
        e.preventDefault()
        e.stopImmediatePropagation()
        button.click()
        return
      }
    }
  }, true)
  return {
    hide() { el.hidden = true },
    show(label, a, run, b = '', alt = null) {
      el.hidden = false
      if (text.textContent !== label) text.textContent = label
      action(primary, a, run)
      action(extra, b, alt)
    },
  }
}
