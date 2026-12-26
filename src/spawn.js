import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { dress, looks } from './appearance.js'
import { $, icon, notify } from './ui.js'
import { stops } from './locations.js'

const saveKey = 'zhoushan.explorer.3'
function portrait(walker) {
  const canvas = $('#preview')
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, Math.max(1.35, devicePixelRatio)))
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(28, 1, 0.05, 20)
  const person = clone(walker.root)
  person.position.set(0, 0, 0)
  person.rotation.set(0, 0.27, 0)
  person.visible = true
  const mixer = new T.AnimationMixer(person)
  mixer.clipAction(walker.clips.idle).play()
  const main = new T.DirectionalLight(0xfff4e7, 2.21),
    rim = new T.DirectionalLight(0xbeeaff, 2.6)
  main.position.set(3, 4, 5)
  rim.position.set(-3, 2, -2)
  scene.add(person, main, rim, new T.HemisphereLight(0xf3fbff, 0xdabfbb, 1.83))
  let angle = 0.33,
    drag,
    close = false,
    zoom = 0
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = e.clientX
  }
  canvas.onpointermove = (e) => {
    if (drag == null) return
    angle += (e.clientX - drag) * 0.014
    drag = e.clientX
  }
  canvas.onlostpointercapture = () => (drag = null)
  canvas.ondblclick = $('#inspect').onclick = () => {
    close = !close
    $('#inspect').textContent = close ? '全身' : '近景'
  }
  let width = 0,
    height = 0
  return {
    show(i) {
      dress(person, i)
      angle = 0.33
    },
    draw(dt) {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      if (w !== width || h !== height) {
        width = w
        height = h
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      mixer.update(dt)
      person.rotation.y = T.MathUtils.damp(person.rotation.y, angle, 13, dt)
      zoom = T.MathUtils.damp(zoom, close ? 1 : 0, 9, dt)
      camera.position.set(0, 1.28 + 0.33 * zoom, 4.13 - 2.48 * zoom)
      camera.lookAt(0, 0.91 + 0.58 * zoom, 0)
      renderer.render(scene, camera)
    },
  }
}

export function createSpawn(walker, map, handlers) {
  let pref = {}
  try {
    pref = JSON.parse(localStorage.getItem(saveKey)) || {}
  } catch {}
  let custom = handlers.valid(pref.custom) ? pref.custom : null
  let selected = looks[pref.look] ? Number(pref.look) : 0,
    anchor = pref.anchor ?? '0'
  let draft,
    choice,
    begun = false
  const panel = $('#start'),
    viewer = portrait(walker)
  const targets = new Map()
  const rows = [],
    swatches = []
  function add(key, label, container, html, pt) {
    const btn = document.createElement('button')
    btn.innerHTML = html
    btn.title = label
    btn.dataset.point = key
    btn.onclick = () => pick(key)
    $(container).append(btn)
    rows.push(btn)
    targets.set(key, label)
    if (pt) {
      const pin = document.createElement('button')
      pin.dataset.point = key
      pin.textContent = +key + 1
      pin.title = label
      pin.style.left = 50 + (pt[1] - 72) / 9.02 + '%'
      pin.style.top = 50 + (pt[2] + 75) / 9.02 + '%'
      pin.onclick = btn.onclick
      $('#chart').append(pin)
      rows.push(pin)
    }
    return btn
  }
  map.drawBase($('#chartMap'))
  stops.forEach((pt, i) =>
    add(String(i), pt[0], '#choices', '<b>' + String(i + 1).padStart(2, '0') + '</b>' + pt[0], pt),
  )
  add('pool', '圆池馆', '#special', icon('pin') + '圆池馆')
  add('car', '汽车旁', '#special', icon('car') + '汽车旁')
  add('bike', '单车旁', '#special', icon('bike') + '单车旁')
  const marker = add('saved', '自定锚点', '#special', icon('pin') + '自定锚点')
  if (!targets.has(anchor) || (anchor === 'saved' && !custom)) anchor = '0'
  looks.forEach((look, i) => {
    const btn = document.createElement('button')
    btn.innerHTML = '<i style="background:' + look.color + '"></i>' + look.name
    btn.onclick = () => show(i)
    swatches.push(btn)
    $('#looks').append(btn)
  })
  function show(i) {
    choice = i
    swatches.forEach((btn, j) => btn.setAttribute('aria-pressed', i === j))
    viewer.show(i)
  }
  function pick(key) {
    draft = key
    for (const el of rows) el.setAttribute('aria-pressed', el.dataset.point === key)
    const label = key === 'saved' ? custom.name : targets.get(key)
    $('#begin span').textContent = '从' + label + '出发'
  }
  function open() {
    if (panel.open) return
    $('#back').hidden = !begun
    $('#again').hidden = !begun
    $('#saveHere').disabled = !handlers.capture()
    marker.hidden = !custom
    if (custom) marker.title = custom.name
    show(selected)
    pick(anchor)
    panel.showModal()
    $('#begin').focus({ preventScroll: true })
  }
  function persist() {
    try {
      localStorage.setItem(saveKey, JSON.stringify({ look: selected, anchor, custom }))
    } catch {
      notify('浏览器未允许保存，本次漫游中仍可使用')
    }
  }
  function respawn() {
    if (anchor === 'saved' && custom) handlers.restore(custom)
    else if (anchor === 'pool' || anchor === 'car' || anchor === 'bike') handlers.special(anchor)
    else handlers.jump(Number(anchor))
  }
  function wear() {
    selected = choice
    dress(walker.root, choice)
    panel.close()
    begun = true
  }
  function pin() {
    const here = handlers.capture()
    if (!here) {
      notify('请在步行状态下设置锚点')
      return
    }
    if (panel.open) wear()
    custom = here
    anchor = 'saved'
    persist()
    notify('已设为出生锚点 · ' + custom.name)
  }
  $('#personal').onclick = open
  $('#begin').onclick = () => {
    anchor = draft
    wear()
    respawn()
    persist()
  }
  $('#outfit').onclick = () => {
    wear()
    persist()
    notify('已换装 · ' + looks[selected].name)
  }
  $('#saveHere').onclick = pin
  $('#back').onclick = () => panel.close()
  panel.oncancel = (e) => {
    if (!begun) {
      e.preventDefault()
      $('#begin').click()
    }
  }
  panel.onkeydown = (e) => {
    if (e.code === 'KeyC' && begun && !e.repeat) {
      e.stopPropagation()
      panel.close()
    }
    if (e.code === 'Enter' && e.target === $('#begin')) {
      e.preventDefault()
      $('#begin').click()
    }
  }
  return { open, pin, respawn, draw: viewer.draw }
}
