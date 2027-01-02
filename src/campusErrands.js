import { routes, courierJob } from './courierJob.js'
import * as T from 'three'
import { catalogue, partsBook } from './motorClub.js'
import { yuan } from './studentLife.js'
import './errands.css'

function showroom(root) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.031, 150)
  scene.background = new T.Color(0x182e39)
  const platform = new T.Mesh(
    new T.CylinderGeometry(4, 4.24, 0.16, 96),
    new T.MeshStandardMaterial({ color: 0x415461, roughness: 0.49 }),
  )
  platform.position.y = -0.084
  const edge = new T.Mesh(new T.TorusGeometry(3.83, 0.021, 8, 96), new T.MeshBasicMaterial({ color: 0xfac272 }))
  edge.rotation.x = Math.PI / 2
  const car = root.clone()
  car.getObjectByName('Driver').visible = false
  car.position.set(0, 0, 0)
  car.rotation.set(0, 0, 0)
  const point = new T.DirectionalLight(0xffead0, 3.3)
  point.position.set(3, 6, 2)
  const rim = new T.DirectionalLight(0x96caff, 2.5)
  rim.position.set(-3, 1, -4)
  scene.add(platform, edge, car, point, rim, new T.HemisphereLight(0xe9f4ff, 0xffefe1, 1.44))
  function draw(display, ix, angle, visible) {
    car.getObjectByName('M4 / Track wing').visible = visible
    const vertical = innerWidth < 780,
      viewW = vertical ? innerWidth : innerWidth - 344,
      viewH = vertical ? innerHeight * 0.53 : innerHeight
    cam.aspect = viewW / viewH
    cam.setViewOffset(viewW, viewH, 0, 0, innerWidth, innerHeight)
    if (ix === 3) {
      cam.position.set(-0.066, 1.097, 0.315)
      cam.lookAt(0.04, 0.754, -0.645)
      cam.fov = 78
    } else {
      const radius = ix === 1 ? 3.75 : Math.max(7.4, 9.2 / cam.aspect)
      cam.position.set(radius * Math.sin(angle), ix === 1 ? 1.05 : radius * 0.43, radius * Math.cos(angle))
      cam.lookAt(0, ix === 1 ? 0.41 : 0.61, 0)
      cam.fov = 39
    }
    cam.updateProjectionMatrix()
    display.render(scene, cam)
  }
  return { draw }
}
export function createErrands({ student, rides, display, scene, notify, setPosition, roadRace, hud }) {
  let storage
  try {
    storage = localStorage
  } catch {}
  const store = partsBook(student, storage)
  const car = rides.vehicles.find((v) => v.type === 'm4')
  car.workshop.set(store.current)
  const dialog = document.createElement('dialog')
  dialog.id = 'islandShop'
  document.body.append(dialog)
  let stage,
    ix,
    values,
    angle,
    last = 0,
    job,
    detail = ''
  const btn = (k, t, a = false) => '<button data-shop="' + k + '" aria-pressed="' + a + '">' + t + '</button>'
  function shop() {
    const price = store.quote(values)
    dialog.innerHTML =
      '<section><div class="shopTitle"><b>郭少的 M4</b>' +
      btn('quit', '离开 ×') +
      '</div><small>校园车库　/　' +
      yuan(student.s.cash) +
      '</small><div class="shopTab">' +
      catalogue.map(([key], i) => btn('t' + i, key, i === ix)).join('') +
      '</div><div class="shopParts">' +
      catalogue[ix][1]
        .map(([title, , paint], j) =>
          btn(
            'p' + j,
            (paint ? '<i style="background:#' + paint.toString(16).padStart(6, '0') + '"></i>' : '') +
              title +
              '<span>' +
              (store.cost(ix, j) ? '¥' + store.cost(ix, j) : '已拥有') +
              '</span>',
            values[ix] === j,
          ),
        )
        .join('') +
      '</div><p>' +
      (detail ||
        (ix === 4
          ? '运动调校提升加速、制动和最高时速，计时赛单独记成绩。'
          : '选择配件可试装，付过款的配件可免费换装。')) +
      '</p><footer>' +
      btn('factory', '恢复原厂') +
      btn('install', price ? '支付 ¥' + price + ' 并安装' : '确认安装', true) +
      '</footer></section>'
  }
  function garage() {
    if (roadRace.active || Math.abs(rides.vehicle?.speed || 0) > 1) return notify('请停稳并结束比赛再改装')
    stage ??= showroom(car.workshop.root)
    dialog.className = 'modShop'
    detail = ''
    angle = 2.46
    ix = 0
    values = store.current
    shop()
    dialog.showModal()
  }
  function render(dt) {
    if (!dialog.open || dialog.className !== 'modShop') return
    angle += dt * 0.178
    stage.draw(display, ix, angle, !!values[2])
  }
  const drop = document.createElement('button')
  drop.id = 'riderGuide'
  drop.className = 'glass'
  hud.append(drop)
  drop.hidden = true
  const marker = new T.Group()
  const mat = new T.MeshBasicMaterial({ color: 0xffb839 })
  const ring = new T.Mesh(new T.TorusGeometry(2.24, 0.074, 8, 56), mat)
  ring.rotation.x = Math.PI / 2
  const pointer = new T.Mesh(new T.ConeGeometry(0.52, 0.85, 5), mat)
  pointer.rotation.x = Math.PI
  marker.add(ring, pointer)
  marker.visible = false
  scene.add(marker)
  function orders() {
    dialog.className = 'takeout'
    dialog.innerHTML =
      '<section><div class="shopTitle"><b>校园骑手</b>' +
      btn('quit', '离开 ×') +
      '</div><small>校园卡　·　' +
      yuan(student.s.cash) +
      '</small><p>骑电瓶车到橙色路标附近停稳，即可取货或交给同学。取货后 95 秒内送达可多赚 ¥5。中途可换车，须完成实际骑行里程。</p><div class="shopParts">' +
      (job
        ? '<b>' + job.to()[0] + '</b>' + btn('quit', '继续配送', true) + btn('cancel', '放弃本单')
        : routes
            .map(([food, from, , , to, , , fee], i) =>
              btn('d' + i, '<div>' + food + '<small>' + from + ' → ' + to + '</small></div><span>¥' + fee + '</span>'),
            )
            .join('')) +
      '</div><footer>' +
      btn('bike', '找附近的电瓶车') +
      '</footer></section>'
    if (!dialog.open) dialog.showModal()
  }
  drop.onclick = orders
  const cancel = () => {
    job = null
    marker.visible = false
    drop.hidden = true
  }
  dialog.onclose = () => {
    if (dialog.className === 'modShop') car.workshop.set(store.current)
  }
  dialog.onclick = (e) => {
    const op = e.target.closest('button')?.dataset.shop
    if (!op) return
    const i = Number(op.slice(1))
    if (op === 'quit') return dialog.close()
    if (op === 'bike') {
      dialog.close()
      if (rides.vehicle) return notify('请先下车，或驾驶当前电瓶车前往路标')
      const bike = rides.vehicles
        .filter((v) => v.scooter && !v.body.fallen)
        .sort(
          (a, b) =>
            a.position.distanceToSquared(display.camera.position) -
            b.position.distanceToSquared(display.camera.position),
        )[0]
      const p = bike && rides.getPoint(true, bike)
      return p ? setPosition(p) : notify('暂时没有空车')
    }
    if (op === 'cancel') {
      cancel()
      return orders()
    }
    if (op[0] === 'd') {
      job = courierJob(i)
      marker.visible = true
      drop.hidden = false
      last = 0
      dialog.close()
      return notify('已接单 · 请骑电瓶车到' + job.to()[0] + '取货')
    }
    detail = ''
    if (op[0] === 't') {
      ix = i
      angle = i === 2 ? 3.55 : i === 1 ? 1.47 : 2.36
    }
    if (op[0] === 'p') values[ix] = i
    if (op === 'factory') values = m4ConfigDefault()
    if (op === 'install')
      detail = store.install(values) ? '已安装，离开车库后即可驾驶。' : '校园卡余额不足，可先送外卖赚钱。'
    car.workshop.set(values)
    shop()
  }
  function m4ConfigDefault() {
    return catalogue.map(() => 0)
  }
  function update(dt, pos, yaw, blocked) {
    if (!job) return
    drop.hidden = blocked
    const bike = rides.vehicle?.scooter ? rides.vehicle : null
    const message = job.tick(dt, pos, bike)
    if (typeof message === 'string') notify(message)
    if (message?.price) {
      cancel()
      student.reward('外卖 · ' + message.name, message.price)
      return notify('已送达 ' + message.name + ' · 到账 ¥' + message.price)
    }
    const [label, x, z] = job.to()
    marker.position.set(x, 0.23, z)
    marker.rotation.y += dt
    pointer.position.y = 2.41 + 0.18 * Math.sin(marker.rotation.y * 3)
    last -= dt
    if (last > 0) return
    last = 0.14
    const dist = Math.round(Math.hypot(x - pos.x, z - pos.z)),
      a = Math.atan2(x - pos.x, pos.z - z) - yaw
    const rest = Math.ceil(job.required - job.ride)
    const hint = !bike
      ? '骑电瓶车'
      : dist < 12 && rest > 0 && job.picked
        ? '还需骑行 ' + rest + ' m'
        : dist < 12
          ? '停稳车辆'
          : job.picked
            ? '送达'
            : '取货'
    drop.innerHTML =
      '<i style="transform:rotate(' +
      a +
      'rad)">↑</i><span>' +
      label +
      '　' +
      dist +
      ' m<small>' +
      hint +
      (job.picked ? '　' + Math.floor(job.time) + ' s' : '') +
      '</small></span>'
  }
  return { garage, orders, update, render }
}
