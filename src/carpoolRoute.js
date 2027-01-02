import * as T from 'three'
import { chargingSites } from './scooter.js'

// Drivers broadcast a small public stop index, never arbitrary coordinates.
// A passenger can read their own driver's beacon. Other drivers opt in.
export function createConvoy(net, notify, now, scene) {
  const links = new Map()
  let stop = -1,
    leader,
    view,
    marker,
    lastSent = 0,
    arrived = false,
    sharing = false,
    canSet = false
  const valid = (n) => Number.isInteger(n) && n >= 0 && n < chargingSites.length
  const announce = (n) => {
    if (net.connected) net.send({ kind: 'carpool', op: 'route', stop: n })
    lastSent = now()
  }
  function select(n) {
    if (!canSet || !valid(n)) return false
    stop = n
    leader = undefined
    arrived = false
    sharing = true
    announce(stop)
    return true
  }
  function clear() {
    if (sharing) announce(-1)
    sharing = arrived = false
    stop = -1
    leader = undefined
    if (marker) marker.visible = false
  }
  function follow(id) {
    const record = links.get(id)
    if (!canSet || !record || !net.peers.includes(id) || now() - record.at > 9000) return false
    clear()
    leader = id
    stop = record.stop
    return true
  }
  function receive(id, m) {
    if (!net.connected || !net.peers.includes(id) || m?.op !== 'route') return
    if (m.stop === -1) {
      links.delete(id)
      if (leader === id) clear()
    } else if (valid(m.stop)) {
      links.set(id, { stop: m.stop, at: now() })
      if (leader === id && stop !== m.stop) {
        arrived = false
        stop = m.stop
      }
    }
  }
  function sync() {
    const members = new Set(net.peers)
    for (const id of links.keys()) if (!members.has(id)) links.delete(id)
    if (!members.size) {
      clear()
      canSet = false
      view?.hide()
    } else if (leader && !members.has(leader)) clear()
  }
  function update({ eligible, pos, yaw, riding, operator }) {
    canSet = !!(eligible && net.connected && net.peers.length)
    if (!canSet && !riding) {
      if (sharing || stop !== -1) clear()
      view?.hide()
      return
    }
    for (const [id, q] of links) if (now() - q.at > 9000) links.delete(id)
    if (riding) {
      if (sharing) clear()
      leader = operator
      stop = links.get(leader)?.stop ?? -1
    }
    if (leader && !links.has(leader)) clear()
    if (sharing && now() - lastSent > 2300) announce(stop)
    const goal = chargingSites[stop]
    if (!globalThis.document?.body) return
    if (!view) view = panel(net, select, follow, clear)
    if (!goal) {
      if (marker) marker.visible = false
      if (riding) return view.hide()
      return view.render({ stop, links, leader })
    }
    const x = goal.x - pos.x,
      z = goal.z - pos.z
    const distance = Math.round(Math.hypot(x, z))
    const delta = Math.atan2(x, -z) - yaw
    if (!arrived && distance <= 9) {
      arrived = true
      notify('已抵达车队集合点 · ' + goal.name)
    }
    if (scene) {
      if (!marker) marker = beacon(scene)
      marker.visible = true
      marker.position.set(goal.x, 0.145, goal.z)
      marker.children[1].position.y = 3.2 + 0.18 * Math.sin(now() * 0.003)
      marker.rotation.y = now() * 0.0016
    }
    view.render({ stop, goal, links, distance, delta, leader, riding })
  }
  return {
    update,
    sync,
    select,
    follow,
    clear,
    receive,
    get stop() {
      return stop
    },
    get leader() {
      return leader
    },
  }
}

function beacon(scene) {
  const group = new T.Group()
  group.name = '车队集合点'
  const mat = new T.MeshBasicMaterial({
    color: 0x72ffcc,
    transparent: true,
    opacity: 0.87,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const rim = new T.Mesh(new T.RingGeometry(3.27, 3.42, 72), mat)
  rim.rotation.x = -Math.PI / 2
  const pin = new T.Mesh(new T.OctahedronGeometry(0.49), mat)
  pin.scale.y = 1.39
  group.add(rim, pin)
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4
    const flag = new T.Mesh(new T.PlaneGeometry(0.57, 0.077), mat)
    flag.position.set(3.34 * Math.sin(a), 0.38, 3.34 * Math.cos(a))
    flag.rotation.y = a
    group.add(flag)
  }
  scene.add(group)
  return group
}

function panel(net, select, follow, clear) {
  const root = document.createElement('aside')
  root.id = 'fleetGuide'
  root.setAttribute('aria-label', '联机车队导航')
  root.innerHTML = `<button type="button" class="fleetChip"><i></i><span><b></b><small></small></span><em>⌄</em></button>
   <div class="fleetPicker" hidden>
    <div class="fleetHead"><b>车队集合点</b><button type="button">关闭 ×</button></div>
    <p>选择充电站并通知队友，按直线方向前往绿色标记处集合。也可跟随队友的目的地。</p>
    <section></section><footer></footer>
    <button type="button" class="fleetStop">结束导航</button>
   </div>`
  document.body.append(root)
  const get = (key) => root.querySelector(key)
  const chip = get('.fleetChip'),
    pick = get('.fleetPicker'),
    routes = get('section'),
    followList = get('footer')
  const quit = get('.fleetStop')
  const arrow = get('i'),
    title = get('.fleetChip b'),
    hint = get('small')
  const close = () => {
    pick.hidden = true
    chip.setAttribute('aria-expanded', 'false')
  }
  const text = (el, value) => {
    if (el.textContent !== value) el.textContent = value
  }
  function choice(target, title, fn) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = title
    btn.onclick = () => {
      fn()
      close()
    }
    target.append(btn)
    return btn
  }
  const options = chargingSites.map((p, i) => choice(routes, p.name, () => select(i)))
  let prev = ''
  chip.onclick = () => {
    if (!pick.hidden) return close()
    chip.setAttribute('aria-expanded', 'true')
    pick.hidden = false
  }
  get('.fleetHead button').onclick = close
  quit.onclick = () => {
    clear()
    close()
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (root.hidden || pick.hidden || e.code !== 'Escape' || document.querySelector('dialog[open]')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      close()
    },
    true,
  )
  return {
    hide() {
      root.hidden = true
      close()
    },
    render({ goal, stop, links, leader, distance, delta, riding }) {
      root.hidden = false
      chip.disabled = !!riding
      get('.fleetChip em').hidden = !!riding
      if (riding) close()
      text(arrow, goal ? (distance <= 9 ? '✓' : '↑') : '◎')
      arrow.style.transform = goal && distance > 9 ? 'rotate(' + delta + 'rad)' : ''
      text(title, goal ? goal.name + '　' + (distance <= 9 ? '已抵达' : distance + ' m') : '车队导航')
      const behind = leader ? '跟随 ' + (net.names.get(leader) || '队友') : '全队已共享'
      text(hint, goal ? behind : links.size ? '有 ' + links.size + ' 个集合点可跟随' : '共享集合点')
      if (pick.hidden) return
      const key = [stop, leader, ...Array.from(links, ([id, x]) => id + x.stop)].join('/')
      if (key === prev) return
      prev = key
      options.forEach((b, i) => b.setAttribute('aria-pressed', String(i === stop && !leader)))
      quit.hidden = !goal
      followList.replaceChildren()
      for (const [id, item] of links) {
        const btn = choice(
          followList,
          '跟随 ' + (net.names.get(id) || '队友') + '　·　' + chargingSites[item.stop].name,
          () => follow(id),
        )
        btn.setAttribute('aria-pressed', String(id === leader))
      }
    },
  }
}
