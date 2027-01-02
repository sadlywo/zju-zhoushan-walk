import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { wardrobeBook, wearFrom } from './wardrobeBook.js'
import { dress, looks, builds } from './appearance.js'
import { faces, defaultFace, updatePortrait } from './faces.js'
import { $, icon, notify } from './ui.js'
import { stops as homeStops } from './locations.js'
import { readProfile, saveOutfit, saveProfile } from './explorerProfile.js'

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
  const straight = 0.16
  person.position.set(0, 0, 0)
  person.rotation.set(0, straight, 0)
  person.visible = true
  const mixer = new T.AnimationMixer(person)
  const motions = ['idle', 'walk', 'run'].map((name) => mixer.clipAction(walker.clips[name]))
  let pose = 0
  motions[0].play()
  function changePose(next) {
    if (pose !== next) motions[next].reset().play().crossFadeFrom(motions[pose], .22, false)
    pose = next
    $('#motion').textContent = ['预览走路', '预览跑步', '恢复站立'][pose]
  }
  $('#motion').onclick = () => {
    frameFace(false)
    changePose((pose + 1) % motions.length)
  }
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const main = new T.DirectionalLight(0xfff2e8, 2.25),
    rim = new T.DirectionalLight(0xc8ebff, 3.12)
  main.position.set(3.6, 4.65, 5)
  main.target.position.set(0, 1.51, 0)
  main.castShadow = true
  main.shadow.mapSize.set(1024, 1024)
  Object.assign(main.shadow.camera, { left: -0.4, right: 0.4, bottom: -0.47, top: 0.33, near: 5, far: 9 })
  main.shadow.camera.updateProjectionMatrix()
  main.shadow.normalBias = 0.0012
  main.shadow.bias = -0.00023
  main.shadow.intensity = 0.59
  rim.position.set(-3, 2, -2)
  scene.add(person, main, main.target, rim, new T.HemisphereLight(0xf3fbff, 0xf2dacf, 1.77))
  let angle = straight,
    drag,
    focusMode='',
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
    if (close) changePose(0)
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
    frame(kind){focusMode=kind;angle=kind==='bag'?3.22:kind==='shoes'?.66:straight;frameFace(kind==='hair')},
    reset() {
      focusMode=''
      person.rotation.y = angle = straight
      zoom = 1
      changePose(0)
      mixer.update(.24)
    },
    show(look, face, near, build, pack, wear) {
      dress(person, look, { face, build, pack,wear })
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
      updatePortrait(person, dt, false, .18)
      person.rotation.y = T.MathUtils.damp(person.rotation.y, angle, 13, dt)
      zoom = T.MathUtils.damp(zoom, close ? 1 : 0, 9, dt)
      // Keep the face centred while the idle clip shifts weight from side to side.
      head.getWorldPosition(focus)
      focus.x *= zoom
      focus.y = T.MathUtils.lerp(0.91, focus.y + 0.042, zoom)
      focus.z *= zoom
      const near = Math.max(0.788, 0.606 / camera.aspect)
      camera.position.set(
        focus.x,
        T.MathUtils.lerp(1.16, focus.y + .026, zoom),
        focus.z + T.MathUtils.lerp(4.13, near, zoom),
      )
      if(!close && focusMode){
        const [y,d]=focusMode==='shoes'?[.108,Math.max(1.06,1.31/camera.aspect)]:focusMode==='bag'?[1.22,2.21]:[1.185,2.92]
        focus.set(0,y,0)
        camera.position.set(0,y+.19,d)
      }
      camera.lookAt(focus)
      renderer.render(scene, camera)
    },
  }
}

export function createSpawn(walker, map, handlers, campus) {
  const campusId = campus?.id ?? 'zhoushan'
  const stops = campus?.stops ?? homeStops
  let pref = {}
  try {
    pref = readProfile(localStorage, campusId, stops)
  } catch {}
  let custom = handlers.valid(pref.custom) ? pref.custom : null
  let selected = Number.isInteger(pref.look) && looks[pref.look] ? pref.look : 0,
    face = Number.isInteger(pref.face) && faces[pref.face] ? pref.face : defaultFace(selected),
    build = Number.isInteger(pref.build) && builds[pref.build] ? pref.build : selected,
    pack = pref.pack !== false,
    anchor = pref.anchor ?? '0'
  let wardrobe=wardrobeBook().wear
  let draft,
    choice,
    draftFace,
    draftBuild,
    draftPack,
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
  const home = !campus && add('home','我的宿舍','#special',icon('pin')+'我的宿舍')
  const mainCar = campus ? '宝马 M4' : '郭少的 M4'
  add('car', mainCar + ' 旁', '#special', icon('car') + mainCar)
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
  const sizes = builds.map((name, i) => {
    const btn = document.createElement('button')
    btn.dataset.build = i
    btn.textContent = name
    btn.onclick = () => show(choice, draftFace, false, i)
    $('#builds').append(btn)
    return btn
  })
  function show(lookIndex, faceIndex, near, buildIndex = draftBuild) {
    if (choice !== lookIndex) {
      portraits.forEach((btn, j) => (btn.querySelector('img').src = faces[j].thumb(lookIndex)))
    }
    choice = lookIndex
    draftFace = faceIndex
    swatches.forEach((btn, j) => {
      btn.setAttribute('aria-pressed', choice === j)
      const outfit = draftFace >= 2
        ? ['短发 · 蓝白棒球外套', '长发 · 圆框眼镜 · 绿边卫衣', '马尾 · 粉色针织开衫']
        : ['短发 · 浅色卫衣', '侧分 · 圆框眼镜 · 绿色卫衣', '马尾 · 粉色卫衣']
      btn.title = looks[j].name + ' · ' + outfit[j]
    })
    portraits.forEach((btn, j) => btn.setAttribute('aria-pressed', draftFace === j))
    draftBuild = buildIndex
    sizes.forEach((btn, j) => btn.setAttribute('aria-pressed', draftBuild === j))
    $('#pack').setAttribute('aria-pressed', draftPack)
    viewer.show(choice, draftFace, near, draftBuild, draftPack,wardrobe)
  }
  $('#pack').onclick = () => {
    draftPack = !draftPack
    show(choice, draftFace, false)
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
    if (home) {
      home.hidden = !handlers.hasHome()
      if (home.hidden && anchor === 'home') anchor = '0'
    }
    if (custom) marker.title = custom.name
    viewer.reset()
    draftPack = pack
    show(selected, face, true, build)
    pick(anchor)
    panel.showModal()
    panel.scrollTop = 0
    $('#begin').focus({ preventScroll: true })
  }
  function persist() {
    try {
      saveProfile(localStorage, campusId, stops, { look: selected, face, build, pack }, anchor, custom)
    } catch {
      notify('浏览器未允许保存，本次漫游中仍可使用')
    }
  }
  function respawn() {
    if (anchor === 'saved' && custom) handlers.restore(custom)
    else if (['pool','car','bike','home'].includes(anchor)) handlers.special(anchor)
    else handlers.jump(Number(anchor))
  }
  function wear() {
    selected = choice
    face = draftFace
    build = draftBuild
    pack = draftPack
    dress(walker.root, choice, { face, build, pack,wear:wardrobe })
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
    const current = id === campusId
    button.setAttribute('aria-pressed', current)
    button.onclick = () => {
      if (current) return
      // Recreate only the selected world. A full navigation also releases
      // WebGL textures on small devices and works in the single-file edition.
      try {
        saveOutfit(localStorage, { look: choice, face: draftFace, build: draftBuild, pack: draftPack })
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
    notify('已应用 · ' + faces[face].name + ' · ' + builds[build] + ' · ' + looks[selected].name)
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
    dress(walker.root, selected, { face, build, pack,wear:wardrobe })
    respawn()
  }
  return { open, pin, respawn, startAt, viewer, draw: viewer.draw, get outfit() { return {look:selected,face,build,pack, wear:{...wardrobe}} }, setWear(value,carry=pack){
    wardrobe=wearFrom(value)
    const changed=pack!==carry
    pack=carry
    dress(walker.root,selected,{face,build,pack,wear:wardrobe})
    if(changed)persist()
  } }
}
