import * as T from 'three'
import { menu } from './eastWing.js'
import { yuan } from './studentLife.js'
import './maxwell.css'

const cream = 0xfff3df,
  berry = 0xda3744,
  cocoa = 0x623623,
  green = 0x7e953d
function tray(item) {
  const root = new T.Group()
  const materials = new Map()
  function piece(g, x, y, z, c) {
    if (!materials.has(c))
      materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: c === cream ? 0.26 : 0.63 }))
    const obj = new T.Mesh(g, materials.get(c))
    obj.position.set(x, y, z)
    root.add(obj)
    return obj
  }
  const C = (x, y, z, r, h, c, r2 = r) => piece(new T.CylinderGeometry(r, r2, h, 64), x, y, z, c)
  const ball = (x, y, z, size, c) => piece(new T.SphereGeometry(size, 20, 12), x, y, z, c)
  const ring = (x, y, z, r, d, c) => piece(new T.TorusGeometry(r, d, 12, 64), x, y, z, c)
  const B = (x, y, z, w, h, d, c) => piece(new T.BoxGeometry(w, h, d), x, y, z, c)
  const curve = (points, rad, c) =>
    piece(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), 32, rad, 8), 0, 0, 0, c)
  const r = item < 3 ? 0.146 : 0.177
  C(0, 0.005, 0, r, 0.011, cream, r - 0.032)
  ring(0, 0.011, 0, r - 0.004, 0.005, cream).rotation.x = Math.PI / 2
  ring(0, 0.011, 0, r - 0.013, 0.0013, 0xc99349).rotation.x = Math.PI / 2
  if (item < 3) {
    const color = [0x1d655d, 0x9e4633, 0x335986][item]
    C(0, 0.079, 0, 0.099, 0.131, color, 0.068)
    C(0, 0.019, 0, 0.069, 0.016, color)
    ring(0, 0.146, 0, 0.097, 0.0044, cream).rotation.x = Math.PI / 2
    curve(
      [
        [0.092, 0.121, 0],
        [0.139, 0.133, 0],
        [0.147, 0.087, 0],
        [0.122, 0.058, 0],
        [0.077, 0.053, 0],
      ],
      0.011,
      color,
    )
    C(0, 0.143, 0, 0.094, 0.005, [0xbf7644, 0xba7138, 0xd39050][item])
    ring(0, 0.1454, 0, 0.089, 0.0014, 0xf7ca87).rotation.x = Math.PI / 2
    // Rosetta poured into the crema. Each pair curls toward the rim.
    const hearts = []
    function layer() {
      const path = new T.Shape()
      hearts.push(path)
      return path
    }
    let foam = layer()
    foam.moveTo(0, 0.028)
    foam.bezierCurveTo(-0.032, 0.053, -0.006, 0.068, 0, 0.054)
    foam.bezierCurveTo(0.006, 0.068, 0.032, 0.053, 0, 0.028)
    for (let i = 0; i < 7; i++) {
      const w = 0.033 + 0.022 * Math.sin((Math.PI * i) / 6),
        y = 0.013 - i * 0.01
      for (const s of [-1, 1]) {
        foam = layer()
        foam.moveTo(0, y)
        foam.bezierCurveTo(w * s * 0.36, y + 0.003, w * s * 0.91, y + 0.01, w * s, y + 0.038)
        foam.bezierCurveTo(w * s * 1.11, y + 0.009, w * s * 0.6, y - 0.005, 0, y - 0.008)
      }
    }
    foam = layer()
    foam.moveTo(-0.0012, 0.042)
    foam.lineTo(0.0012, 0.042)
    foam.bezierCurveTo(0.004, -0.064, 0, -0.064, -0.003, -0.063)
    foam.closePath()
    piece(new T.ShapeGeometry(hearts, 20), 0, 0.14585, 0, cream).rotation.x = -Math.PI / 2
    if (item === 2)
      for (let i = 1; i < 6; i++) {
        const a = i * 1.02
        ball(Math.sin(a) * 0.073, 0.146, Math.cos(a) * 0.073, 0.003, cream)
      }
    ring(0, 0.084, 0.0856, 0.021, 0.0023, 0xe9b970).rotation.x = 0.232
    B(0, 0.084, 0.0856, 0.021, 0.004, 0.004, cream)
  } else {
    const layers = item === 3 ? 13 : 5
    const cake = [berry, green, cocoa][item - 3]
    for (let i = 0; i < layers; i++) {
      const h = 0.116 / layers
      B(
        0,
        0.011 + h * (i + 0.5),
        0,
        0.165,
        h,
        0.149,
        i === 0 ? 0xab6d40 : i === layers - 1 ? cake : i % 2 ? cream : item === 3 ? 0xe5aa5d : cake,
      )
    }
    if (item === 3) {
      for (let i = -2; i <= 2; i++) ball(i * 0.032, 0.066, 0.071, 0.013, berry).scale.set(1, 1.23, 0.32)
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      ball(Math.sin(a) * 0.041, 0.135, Math.cos(a) * 0.037, 0.021, cream).scale.set(1, 0.87, 1)
    }
    if (item === 3) {
      const fruit = ball(0, 0.164, 0, 0.032, berry)
      fruit.scale.y = 1.19
      for (let i = 0; i < 5; i++) {
        let a = i * Math.PI * 0.4
        const leaf = ball(0.014 * Math.sin(a), 0.198, 0.014 * Math.cos(a), 0.022, green)
        leaf.scale.set(0.36, 0.122, 1)
        leaf.rotation.y = a
      }
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4,
          y = ((i % 6) - 2.5) * 0.009,
          r = 0.032 * Math.sqrt(1 - (y / 0.039) ** 2)
        ball(r * Math.sin(a), 0.164 + y, r * Math.cos(a), 0.00191, 0xffd57b)
      }
    } else {
      for (const j of [-1, 1])
        B(0.019 * j, 0.166, 0, 0.036, 0.072, 0.005, item === 5 ? 0x41170a : green).rotation.z = -0.41
    }
    B(0.116, 0.018, 0, 0.012, 0.009, 0.191, 0x95734b)
    for (let j = -1; j <= 1; j++) B(0.116 + j * 0.008, 0.019, -0.107, 0.004, 0.005, 0.041, 0xc4aa7f)
  }
  return root
}
const action = (id, label, cls = '') => '<button class="' + cls + '" data-maxwell="' + id + '">' + label + '</button>'
export function createMaxwell({ scene, entry, student, onExit, notify }) {
  const anchor = new T.Group()
  anchor.position.set(entry.x, entry.base, entry.z)
  anchor.rotation.y = entry.rot
  anchor.visible = false
  scene.add(anchor)
  const holder = new T.Group()
  anchor.add(holder)
  const light = new T.PointLight(0xffe9d6, 1.44, 2.6, 1.65)
  light.position.set(-0.27, 1.82, -9.133)
  anchor.add(light)
  const products = []
  const panel = document.createElement('section')
  panel.id = 'maxwell'
  panel.setAttribute('aria-label', '麦斯威点单')
  panel.hidden = true
  document.body.append(panel)
  let item = 0,
    step,
    pack,
    elapsed,
    prev,
    message
  function show(next) {
    step = next
    elapsed = 0
    const [name, price, food, info] = menu[item]
    const coffee = item < 3
    holder.clear()
    products[item] ??= tray(item)
    holder.add(products[item])
    const cost = price * 100
    const error =
      student.s.cash < cost
        ? '余额不足，可到图书馆归架赚取餐费。'
        : student.s.bag.length >= 8
          ? '餐袋已满，请先离店打开校园卡。'
          : ''
    const list = menu
      .map(([n, p], i) => action(i, n + '<small>¥' + p + '</small>', item === i ? 'mxCurrent' : ''))
      .join('')
    panel.innerHTML =
      '<div class="mxHead"><span>图书馆　1F　/　麦斯威</span>' +
      action('leave', '离开 ×') +
      '</div>' +
      '<h2>' +
      name +
      '</h2><p>' +
      info +
      '</p>' +
      (step === 'menu' ? '<div class="mxGrid">' + list + '</div>' : '') +
      '<p class="mxStats">饱腹 +' +
      food +
      (coffee ? '　精神 +16　疲劳 −9' : '　精神 +3') +
      '　·　余额 ' +
      yuan(student.s.cash) +
      '</p>' +
      (step === 'menu'
        ? error || message
          ? '<p class="mxError">' + (error || message) + '</p>'
          : action('pay', '校园卡支付　¥' + price, 'mxPay')
        : step === 'prep'
          ? '<progress max="1"></progress><p>正在准备你的' + name + '…</p>'
          : step === 'ready'
            ? '<div class="mxLine">' +
              action('pack', '打包带走') +
              action('eat', coffee ? '喝咖啡' : '享用甜品', 'mxPay') +
              '</div>'
            : step === 'eating'
              ? '<p>慢慢享用…</p>'
              : '<p>' +
                name +
                ' · 已享用　饱腹度 ' +
                Math.floor(student.s.food) +
                '</p>' +
                action('more', '继续点单', 'mxPay'))
  }
  function start() {
    item = 0
    pack = null
    message = ''
    anchor.visible = true
    panel.hidden = false
    show('menu')
  }
  function stop() {
    if (pack?.left) notify('已打包到校园卡餐袋 · 按 Z 享用')
    if (prev) {
      prev.camera.fov = prev.fov
      prev.camera.updateProjectionMatrix()
      prev = null
    }
    panel.hidden = true
    anchor.visible = false
    pack = null
  }
  function act(op) {
    if (op === 'leave' || op === 'pack') return onExit()
    if (op === 'more') return show('menu')
    if (step === 'ready' && op === 'eat') return show('eating')
    if (step !== 'menu') return
    message = ''
    if (op === 'pay') {
      const [name, price, food] = menu[item]
      pack = student.purchase(item < 3 ? 'coffee' : 'snack', name, price, food)
      if (!pack) {
        message = '无法支付，请检查校园卡。'
        return show('menu')
      }
      return show('prep')
    }
    if (menu[+op]) {
      item = +op
      show('menu')
    }
  }
  panel.onclick = (e) => {
    const btn = e.target.closest('[data-maxwell]')
    if (btn) act(btn.dataset.maxwell)
  }
  const eye = new T.Vector3(),
    focus = new T.Vector3()
  function update(dt, camera) {
    elapsed += dt
    if (!prev) prev = { camera, fov: camera.fov }
    if (step === 'prep') {
      const t = Math.min(1, elapsed / 1.34)
      panel.querySelector('progress').value = t
      if (t === 1) show('ready')
    }
    if (step === 'eating' && elapsed >= 1.16) {
      student.eat(pack)
      show('done')
    }
    const mobile = camera.aspect < 0.89
    const sip = step === 'eating' ? Math.min(1, elapsed / 1.16) : 0
    holder.visible = step !== 'done' && sip < 0.89
    holder.position.set(
      -0.08,
      1.063 + 0.145 * sip,
      -9.706 - (step === 'prep' ? 0.52 * (1 - Math.min(elapsed / 1.34, 1)) : 0) + 0.247 * sip,
    )
    holder.rotation.set(0.52 * sip, Math.sin(elapsed) * 0.138, 0)
    if (camera.fov !== 40) {
      camera.fov = 40
      camera.updateProjectionMatrix()
    }
    const shift = mobile ? 0 : Math.min(0.275, 0.128 * camera.aspect)
    eye.set(0.108 + shift, 1.537, -9.227 + (mobile ? 0.474 : 0))
    focus.set(-0.085 + shift, mobile ? 0.94 : 1.139, -9.716)
    camera.position.copy(anchor.localToWorld(eye))
    camera.lookAt(anchor.localToWorld(focus))
  }
  function key(e) {
    if (!['Space', 'Enter'].includes(e.code)) return false
    e.preventDefault()
    if (!e.repeat) panel.querySelector('.mxPay')?.click()
    return true
  }
  return { start, stop, key, update }
}
