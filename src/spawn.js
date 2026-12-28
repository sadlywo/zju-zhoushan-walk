import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { dress, looks } from './appearance.js'
import { faces, defaultFace, updatePortrait } from './faces.js'
import { $, icon, notify } from './ui.js'
import { stops as homeStops } from './locations.js'

const outfitKey = 'zju.explorer.outfit.1'
function portrait(walker) {
  const canvas = $('#preview')
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, Math.max(1.35, devicePixelRatio)))
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(28, 1, 0.05, 20)
  const person = clone(walker.root)
  const head = person.getObjectByName('head')
  const focus = new T.Vector3()
  const straight = 0.1
  person.position.set(0, 0, 0)
  person.rotation.set(0, straight, 0)
  person.visible = true
  const mixer = new T.AnimationMixer(person)
  mixer.clipAction(walker.clips.idle).play()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const main = new T.DirectionalLight(0xfff2e8, 2.37),
    rim = new T.DirectionalLight(0xbeeaff, 2.6)
  main.position.set(3.3, 5, 5)
  main.target.position.set(0, 1.51, 0)
  main.castShadow = true
  main.shadow.mapSize.set(1024, 1024)
  Object.assign(main.shadow.camera, { left: -0.4, right: 0.4, bottom: -0.47, top: 0.33, near: 5, far: 9 })
  main.shadow.camera.updateProjectionMatrix()
  main.shadow.normalBias = 0.0012
  main.shadow.bias = -0.00023
  main.shadow.intensity = 0.59
  rim.position.set(-3, 2, -2)
  scene.add(person, main, main.target, rim, new T.HemisphereLight(0xf3fbff, 0xdabfbb, 1.54))
  let angle = straight,
    drag,
    close = true,
    zoom = 1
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
  function frameFace(enabled) {
    close = enabled
    $('#inspect').textContent = close ? '全身' : '近景'
  }
  canvas.ondblclick = $('#inspect').onclick = () => frameFace(!close)
  canvas.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      angle += e.key === 'ArrowLeft' ? -0.24 : 0.24
      e.preventDefault()
    }
  }
  let width = 0,
    height = 0
  return {
    reset() {
      person.rotation.y = angle = straight
      zoom = 1
    },
    show(look, face, near) {
      dress(person, look, { face })
      frameFace(near)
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
      updatePortrait(person, dt)
      person.rotation.y = T.MathUtils.damp(person.rotation.y, angle, 13, dt)
      zoom = T.MathUtils.damp(zoom, close ? 1 : 0, 9, dt)
      // Keep the face centred while the idle clip shifts weight from side to side.
      head.getWorldPosition(focus)
      focus.x *= zoom
      focus.y = T.MathUtils.lerp(0.91, focus.y + 0.06, zoom)
      focus.z *= zoom
      const near = Math.max(0.765, 0.604 / camera.aspect)
      camera.position.set(
        focus.x,
        T.MathUtils.lerp(1.28, focus.y, zoom),
        focus.z + T.MathUtils.lerp(4.13, near, zoom),
      )
      camera.lookAt(focus)
      renderer.render(scene, camera)
    },
  }
}

export function createSpawn(walker, map, handlers, campus) {
  const saveKey = (campus?.id ?? 'zhoushan') + '.explorer.3'
  const stops = campus?.stops ?? homeStops
  let pref = {}
  try {
    pref = JSON.parse(localStorage.getItem(saveKey)) || {}
    const outfit = JSON.parse(localStorage.getItem(outfitKey) || localStorage.getItem('zhoushan.explorer.3'))
    if (outfit) {
      pref.look = outfit.look
      pref.face = outfit.face
    }
  } catch {}
  let custom = handlers.valid(pref.custom) ? pref.custom : null
  let selected = Number.isInteger(pref.look) && looks[pref.look] ? pref.look : 0,
    face = Number.isInteger(pref.face) && faces[pref.face] ? pref.face : defaultFace(selected),
    anchor = pref.anchor ?? '0'
  let draft,
    choice,
    draftFace,
    begun = false
  const panel = $('#start'),
    viewer = portrait(walker)
  const targets = new Map()
  const rows = []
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
      map.placePin(pin, pt[1], pt[2])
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
  if (!campus) add('pool', '圆池馆', '#special', icon('pin') + '圆池馆')
  add('car', '郭少的 M4 旁', '#special', icon('car') + '郭少的 M4')
  add('bike', '单车旁', '#special', icon('bike') + '单车旁')
  const marker = add('saved', '自定锚点', '#special', icon('pin') + '自定锚点')
  if (!targets.has(anchor) || (anchor === 'saved' && !custom)) anchor = '0'
  const swatches = looks.map((look, i) => {
    const btn = document.createElement('button')
    btn.dataset.look = i
    btn.innerHTML = '<i style="background:' + look.color + '"></i>' + look.name
    btn.onclick = () => show(i, draftFace, false)
    $('#looks').append(btn)
    return btn
  })
  const portraits = faces.map(({ name }, i) => {
    const btn = document.createElement('button')
    const img = new Image()
    img.alt = ''
    img.draggable = false
    btn.dataset.face = i
    btn.append(img, name)
    btn.onclick = () => show(choice, i, true)
    $('#faces').append(btn)
    return btn
  })
  function show(lookIndex, faceIndex, near) {
    if (choice !== lookIndex) {
      portraits.forEach((btn, j) => (btn.querySelector('img').src = faces[j].thumb(lookIndex)))
    }
    choice = lookIndex
    draftFace = faceIndex
    swatches.forEach((btn, j) => btn.setAttribute('aria-pressed', choice === j))
    portraits.forEach((btn, j) => btn.setAttribute('aria-pressed', draftFace === j))
    viewer.show(choice, draftFace, near)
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
    viewer.reset()
    show(selected, face, true)
    pick(anchor)
    panel.showModal()
    panel.scrollTop = 0
    $('#begin').focus({ preventScroll: true })
  }
  function persist() {
    try {
      localStorage.setItem(outfitKey, JSON.stringify({look: selected, face}))
      localStorage.setItem(saveKey, JSON.stringify({ look: selected, face, anchor, custom }))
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
    face = draftFace
    dress(walker.root, choice, { face })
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
  $('#personal').onclick = $('#campusMenu').onclick = open
  for (const button of document.querySelectorAll('#campuses button')) {
    const id = button.dataset.campus
    const current = id === (campus?.id ?? 'zhoushan')
    button.setAttribute('aria-pressed', current)
    button.onclick = () => {
      if (current) return
      // Recreate only the selected world. A full navigation also releases
      // WebGL textures on small devices and works in the single-file edition.
      try {
        localStorage.setItem(outfitKey, JSON.stringify({look: choice, face: draftFace}))
      } catch {}
      const url = new URL(location.href)
      url.searchParams.delete('start')
      const time = handlers.time()
      if (time === 'day') url.searchParams.delete('time')
      else url.searchParams.set('time', time)
      url.searchParams.set('campus', id)
      location.assign(url.href)
    }
  }
  $('#begin').onclick = () => {
    anchor = draft
    wear()
    respawn()
    persist()
  }
  $('#outfit').onclick = () => {
    wear()
    persist()
    notify('已应用 · ' + faces[face].name + ' · ' + looks[selected].name)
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
    // Focus can linger on the start button until the next layout after close.
    if (!panel.open) return
    if (e.code === 'KeyC' && begun && !e.repeat) {
      e.stopPropagation()
      panel.close()
    }
    if (e.code === 'Enter' && e.target === $('#begin')) {
      e.preventDefault()
      $('#begin').click()
    }
  }
  function startAt(index) {
    anchor = String(index)
    begun = true
    dress(walker.root, selected, { face })
    respawn()
  }
  return { open, pin, respawn, startAt, draw: viewer.draw }
}
