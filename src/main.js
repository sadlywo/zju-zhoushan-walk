import * as T from 'three'
import { asset } from './assets.js'
import { createPedestrians } from './pedestrians.js'
import data from './osm.json'
import { makeKit } from './kit.js'
import { architecture } from './architecture.js'
import { grounds, ground, inside } from './grounds.js'
import { createSports } from './sports.js'
import { createWalker, moveWithCollisions } from './walker.js'
import { stops } from './locations.js'
import { setupMap, $, icon, notify } from './ui.js'

const clamp = T.MathUtils.clamp
const canvas = $('#world')
const loading = $('#loading')
function failed(message) {
  loading.classList.remove('done')
  loading.querySelector('p').textContent = message
}
async function start() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(56, 1, 0.19, 2700)
  const mobile = matchMedia('(pointer:coarse)').matches
  function resize() {
    const ratio = Math.min(Math.max(1.2, devicePixelRatio), mobile ? 1.34 : 1.65, 2060 / innerWidth)
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()
  const resources = new Promise((resolve, reject) => {
    T.DefaultLoadingManager.onLoad = resolve
    T.DefaultLoadingManager.onProgress = (_, done, total) =>
      (loading.querySelector('b').style.width = 15 + (done / total) * 78 + '%')
    T.DefaultLoadingManager.onError = (url) => reject(new Error('资源加载失败 ' + url))
  })
  const sky = new T.TextureLoader().load(asset('textures/sky.jpg'))
  sky.colorSpace = T.SRGBColorSpace
  sky.mapping = T.EquirectangularReflectionMapping
  const dusk = new T.TextureLoader().load(asset('textures/dusk.jpg'))
  dusk.colorSpace = T.SRGBColorSpace
  dusk.mapping = T.EquirectangularReflectionMapping
  const kit = makeKit(scene, sky)
  const sun = new T.DirectionalLight(),
    ambient = new T.HemisphereLight()
  sun.castShadow = true
  const resolution = mobile ? 1536 : 3072
  sun.shadow.mapSize.set(resolution, resolution)
  sun.shadow.normalBias = 0.032
  sun.shadow.bias = -0.000075
  scene.add(ambient, sun, sun.target)
  let evening = false,
    mode = 0
  function light() {
    sun.color.set(evening ? 0xffad6a : 0xfff0da)
    sun.intensity = evening ? 2.5 : 2.84
    ambient.color.set(evening ? 0xffdfd5 : 0xe1efff)
    ambient.groundColor.set(evening ? 0x967970 : 0xaca199)
    ambient.intensity = evening ? 1.28 : 1.49
    scene.fog = new T.FogExp2(evening ? 0xe9b594 : 0xc3d8e5, evening ? 0.00185 : 0.00146)
    scene.background = evening ? dusk : sky
    kit.glass.envMap = scene.background
    kit.glass.emissive.set(evening ? 0x623411 : 0x000000)
    scene.backgroundRotation.y = evening ? 1.75 : 2.78
    scene.backgroundIntensity = evening ? 1.12 : 1.13
    $('#time').innerHTML =
      '<i>' + icon(evening ? 'sunset' : 'sun') + '</i><span>' + (evening ? '黄昏' : '晴昼') + '</span>'
    $('#time').title = (evening ? '切换至晴昼' : '切换至黄昏') + '（T）'
  }
  $('#time').onclick = () => {
    evening = !evening
    light()
  }
  light()
  const walker = createWalker(scene)
  architecture(kit, data, ground)
  createSports(scene, data.sports, kit.colliders)
  const waterUpdate = grounds(scene, kit, data)
  kit.finish()
  const pos = walker.root.position,
    fly = new T.Vector3(),
    focus = new T.Vector3()
  const keys = new Set(),
    joy = new T.Vector2()
  let yaw = 0,
    pitch = 0,
    distance = 5.65,
    drone = 805,
    bodyAngle = 0,
    walkingYaw = 0
  let showedGateTip = false,
    speed = 0,
    run = false,
    photo = false,
    lastMove = 0
  function setMode(to) {
    if (to === 2 && mode !== 2) {
      walkingYaw = yaw
      fly.set(64, 0, -38)
      drone = 833
      yaw = 0.11
      pitch = -1.22
    } else if (to !== 2) {
      if (mode === 2) yaw = walkingYaw
      pitch = to === 0 ? -0.096 : 0
    }
    mode = to
    const span = mode === 2 ? 530 : 81
    Object.assign(sun.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 1,
      far: mode === 2 ? 2000 : 620,
    })
    sun.shadow.camera.updateProjectionMatrix()
    document
      .querySelectorAll('[data-mode]')
      .forEach((el) => el.setAttribute('aria-pressed', Number(el.dataset.mode) === mode))
    camera.near = mode === 2 ? 1.4 : 0.19
    camera.fov = mode === 1 ? 69 : mode === 2 ? 56 : 52
    camera.updateProjectionMatrix()
  }
  function jump(i) {
    const [name, x, z, a] = stops[i]
    keys.clear()
    setMode(0)
    yaw = bodyAngle = a
    pos.set(x, ground(x, z) + 0.042, z)
    speed = 0
    distance = i === 0 ? 6.55 : 6.15
    pitch = [-0.064, 0.068, -0.32, 0.063, 0.027, -0.063, 0, 0.04, 0.02, -0.048][i]
    if (i === 3 && camera.aspect < 0.85) {
      yaw = bodyAngle = -0.77
      pitch = 0.14
      camera.fov = 65
      camera.updateProjectionMatrix()
    }
    if (i === 0 && camera.aspect < 0.85) {
      camera.fov = 68
      camera.updateProjectionMatrix()
      distance = 5.3
    }
    map(x, z, yaw, true)
    if (loading.classList.contains('done')) notify('已到达 · ' + name)
  }
  const map = setupMap(data, jump)
  jump(0)
  document.querySelectorAll('[data-mode]').forEach((el) => (el.onclick = () => setMode(+el.dataset.mode)))
  $('#full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('当前浏览器不支持全屏')
    }
  }
  $('#shot').onclick = () => {
    photo = true
  }
  $('#run').onclick = () => {
    $('#run').setAttribute('aria-pressed', (run = !run))
  }
  const active = () => !document.querySelector('dialog[open]')
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (!active()) {
      if (e.code === 'KeyM' && !e.repeat && $('#atlas').open) $('#atlas').close()
      return
    }
    if (e.repeat) return
    if (e.code.startsWith('Arrow')) e.preventDefault()
    keys.add(e.code)
    switch (e.code) {
      case 'KeyV':
        setMode((mode + 1) % 3)
        break
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
        setMode(Number(e.code.at(-1)) - 1)
        break
      case 'KeyM':
        $('#map').click()
        break
      case 'KeyT':
        $('#time').click()
        break
      case 'KeyP':
        photo = true
        break
      case 'KeyF':
        $('#full').click()
        break
      case 'KeyH':
        $('#hud').classList.toggle('off')
        break
      case 'KeyR':
        jump(0)
        break
      case 'Slash':
        $('#help').click()
        break
      case 'Escape':
        $('#hud').classList.remove('off')
        break
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  const stick = $('#joystick')
  function handleStick(e) {
    const rect = stick.getBoundingClientRect()
    joy
      .set((e.clientX - rect.left - rect.width / 2) / 39, (e.clientY - rect.top - rect.height / 2) / 39)
      .clampLength(0, 1)
    stick.firstElementChild.style.transform = 'translate(' + joy.x * 32 + 'px,' + joy.y * 32 + 'px)'
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    handleStick(e)
  }
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) handleStick(e)
  }
  stick.onlostpointercapture = () => {
    joy.set(0, 0)
    stick.firstElementChild.style.transform = ''
  }
  const touches = new Map()
  window.addEventListener('blur', () => {
    keys.clear()
    touches.clear()
    stick.onlostpointercapture()
  })
  function zoom(delta) {
    if (mode === 2) drone = clamp(drone * Math.exp(delta), 86, 945)
    if (mode === 0) distance = clamp(distance * Math.exp(delta), 2.9, 12)
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(e.deltaY * 0.00125)
    },
    { passive: false },
  )
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
  }
  canvas.onlostpointercapture = (e) => touches.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const p = touches.get(e.pointerId)
    if (!p) return
    if (touches.size > 1) {
      const q = Array.from(touches.values()).find((point) => point !== p)
      const prev = q.distanceTo(p)
      p.set(e.clientX, e.clientY)
      zoom((prev - q.distanceTo(p)) * 0.006)
    } else {
      yaw += (e.clientX - p.x) * (mobile ? 0.0065 : 0.0042)
      pitch = clamp(
        pitch - (e.clientY - p.y) * 0.0039,
        mode === 2 ? -1.54 : -1.21,
        mode === 2 ? -0.31 : mode === 0 ? 0.51 : 1.31,
      )
      p.set(e.clientX, e.clientY)
    }
  }
  // Shorten the camera boom before a wall, gatepost or slope hides the player.
  function boomLength(sz, co) {
    const dx = -sz * Math.cos(pitch),
      dz = co * Math.cos(pitch),
      dy = -Math.sin(pitch)
    let max = distance
    for (const b of kit.colliders) {
      const x = pos.x - b.x,
        z = pos.z - b.z
      if (b.w < 0.5 || b.h < 1 || Math.abs(x) + Math.abs(z) > b.w + b.d + distance * 1.5) continue
      const c = Math.cos(b.rot || 0),
        s = Math.sin(b.rot || 0)
      const px = c * x - s * z,
        pz = s * x + c * z,
        vx = c * dx - s * dz,
        vz = s * dx + c * dz
      const slab = (p, v, w) =>
        Math.abs(v) < 1e-7
          ? Math.abs(p) < w
            ? [-Infinity, Infinity]
            : [Infinity, -Infinity]
          : [(-Math.sign(v) * w - p) / v, (Math.sign(v) * w - p) / v]
      const xx = slab(px, vx, b.w / 2 + 0.19),
        zz = slab(pz, vz, b.d / 2 + 0.19)
      const start = Math.max(0, xx[0], zz[0])
      if (start < Math.min(max, xx[1], zz[1]) && focus.y + dy * start < b.h + 0.26) max = start
    }
    return Math.max(0.1, max)
  }
  function permitted(x, z) {
    return inside(x, z, data.boundary) || (z >= 290 && z < 324 && x > -42 && x < 36)
  }
  const has = (a, b) => Number(keys.has(a) || keys.has(b))
  function update(dt, time) {
    let u = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + joy.x
    let v = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') - joy.y
    if (!active()) {
      keys.clear()
      u = v = 0
    }
    const n = Math.hypot(u, v),
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    const fast = keys.has('ShiftLeft') || keys.has('ShiftRight') || run
    const t = (dt * (mode === 2 ? (fast ? 175 : 78) : fast ? 5.25 : 2.05)) / Math.max(1, n)
    const dx = (u * c + v * s) * t,
      dz = (u * s - v * c) * t
    if (n > 0.04 && active()) {
      lastMove = time
      if (mode === 2) {
        fly.x = clamp(fly.x + dx, -280, 452)
        fly.z = clamp(fly.z + dz, -470, 321)
      } else {
        const x = pos.x,
          z = pos.z
        moveWithCollisions(pos, dx, dz, kit.colliders)
        if (!permitted(pos.x, pos.z)) {
          if (permitted(x, pos.z)) pos.x = x
          else if (permitted(pos.x, z)) pos.z = z
          else pos.set(x, pos.y, z)
        }
        speed = Math.hypot(pos.x - x, pos.z - z) / dt
        if (!showedGateTip && pos.z > 292 && pos.z < 293 && Math.abs(pos.x + 3) < 13 && dz < 0) {
          notify('请从校名石墙两侧的通道入校')
          showedGateTip = true
        }
        const turn = Math.atan2(dx, -dz) - bodyAngle
        bodyAngle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 20))
      }
    } else speed = 0
    pos.y = ground(pos.x, pos.z) + 0.048
    if (Math.abs(pos.x + 4) < 6.5 && Math.abs(pos.z - 126) < 4.5)
      pos.y = Math.abs(pos.x + 4) < 5 && Math.abs(pos.z - 126) < 3.5 ? 0.36 : 0.264
    if (Math.abs(pos.x - 226) < 13 && pos.z > 123.04 && pos.z < 126.3)
      pos.y = 0.11 + 0.06 * Math.round((126 - pos.z) / 0.54)
    const target = mode === 2 ? fly : pos
    if (mode === 2) {
      const altitude = Math.max(86, -drone * Math.sin(pitch))
      camera.near = altitude * 0.15
      camera.updateProjectionMatrix()
      camera.position.set(fly.x - s * drone * Math.cos(pitch), altitude, fly.z + c * drone * Math.cos(pitch))
      speed = 0
    } else if (mode === 1) {
      camera.position.set(pos.x, pos.y + 1.62, pos.z)
    } else {
      focus.copy(pos)
      focus.y += 2.12
      let len = boomLength(s, c)
      if (pitch > 0.04) len = Math.min(len, 1.59 / Math.sin(pitch))
      camera.position.set(
        pos.x - s * len * Math.cos(pitch),
        focus.y - len * Math.sin(pitch),
        pos.z + c * len * Math.cos(pitch),
      )
      camera.position.y = Math.max(ground(camera.position.x, camera.position.z) + 0.48, camera.position.y)
    }
    camera.rotation.set(pitch, -yaw, 0, 'YXZ')
    if (mode === 2) camera.lookAt(fly)
    if (mode === 0 && camera.position.y > focus.y - Math.sin(pitch) * distance + 0.01) {
      camera.lookAt(focus)
    }
    walker.update(
      dt,
      speed,
      bodyAngle,
      mode === 1 || (mode === 0 && Math.hypot(camera.position.x - pos.x, camera.position.z - pos.z) < 0.94),
    )
    const mult = mode === 2 ? 3.6 : 1
    sun.target.position.set(Math.round(target.x / 4) * 4, 0, Math.round(target.z / 4) * 4)
    sun.position
      .set(evening ? -192 : 178, evening ? 66 : 143, evening ? 79 : 83)
      .multiplyScalar(mult)
      .add(sun.target.position)
    pedestrians(dt, camera)
    scene.fog.density = (evening ? 0.00185 : 0.00146) * (mode === 2 ? clamp(300 / drone, 0.36, 1) : 1)
    waterUpdate(time, camera)
    map(target.x, target.z, yaw)
    $('.tip').classList.toggle('fade', (time - lastMove < 3.3 && lastMove > 0) || mode === 2)
  }
  await Promise.all([walker.ready, resources])
  const pedestrians = createPedestrians(scene, walker)
  let previous = performance.now(),
    tick = 0,
    elapsed = 0
  function frame(now) {
    const dt = clamp((now - previous) / 1000, 0.001, 0.1)
    previous = now
    elapsed += dt
    update(dt, elapsed)
    renderer.render(scene, camera)
    if (photo) {
      photo = false
      const a = document.createElement('a')
      a.download = '浙大舟山校区-' + $('#place').textContent + '.png'
      a.href = canvas.toDataURL('image/png')
      a.click()
      notify('已保存校园照片')
    }
    if (++tick === 2) loading.classList.add('done')
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch((e) => {
  console.error(e)
  failed(
    e.message.includes('WebGL')
      ? '无法启动 WebGL 2。请打开浏览器硬件加速并使用新版 Edge 或 Chrome。'
      : e.message,
  )
})
