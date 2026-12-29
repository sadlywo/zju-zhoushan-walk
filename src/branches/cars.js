import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { asset } from '../assets.js'
import { canvasMap } from '../kit.js'
import { gearFor, tune } from '../drivetrain.js'

// Keep the six parking slots and legacy launch links stable. Each paint pair is
// ordered west-to-east by campus (Xixi, Huajiachi).
const designs = [
  ['m4', '宝马 M4', 'M4', 0x1470ce, 0x72ab46, 'm4'],
  ['carrera', '保时捷 911 Carrera', '911', 0xffb721, 0xc21223, 'veloce'],
  ['g63', '奔驰 AMG G 63', 'G 63', 0x45535a, 0xe7e5db, 'fulmine'],
  ['mx5', '马自达 MX-5', 'MX-5', 0xd3192a, 0x4387b9, 'brezza'],
  ['su7', '小米 SU7', 'SU7', 0x67cdd0, 0xb4a8ce, 'ombra'],
  ['mini', 'MINI Cooper', 'MINI', 0x11644c, 0xc43225, 'lunga'],
]

export function parkingTypes(id) {
  return designs.map(([type, label, , west, east]) => [label, type, id === 'xixi' ? west : east])
}

export function branchStart(start, detailed) {
  const entry = designs.find(([type, , , , , legacy]) => start === type || start === legacy)
  return entry ? entry[detailed ? 0 : 5] : start
}

// Pool geometry across traffic and parking. Only paint, windows and
// switchable lamps need separate material state per instance.
export async function loadCampusCars(campus) {
  try {
    const response = await fetch(asset('models/campus-cars.glb'), { signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw Error('HTTP ' + response.status)
    const loader = new GLTFLoader(new T.LoadingManager())
    const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
    const fleet = {}
    for (const [id, label, badge] of designs) {
      const source = scene.getObjectByName(id)
      const meta = source?.userData
      if (!meta?.eye || !meta.cluster || !meta.plates || !meta.navigation || !meta.wheel ||
          source.children.filter((o) => o.userData.part === 'wheel').length !== 4 ||
          ['shell_paint', 'shell_glass', 'shell_lamp', 'shell_brake', 'steer_detail', 'driver_detail']
            .some((key) => !source.getObjectByName(id + '_' + key))) throw Error(id + ' 车辆数据不完整')
      fleet[id] = {
        ...meta, label, badge,
        // Include the G-Class spare wheel behind the rear bumper.
        d: meta.d + (id === 'g63' ? 0.48 : 0),
        create: (world, kit, car) => mount(world, kit, car, source.clone(), campus),
      }
    }
    return fleet
  } catch (error) {
    console.warn('车辆模型加载失败，使用原有车队', error)
    return null
  }
}

function panel(root, map, x, y, z, w, h, nose = false) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }))
  mesh.position.set(x, y, z)
  mesh.rotation.y = nose ? 0 : Math.PI
  root.add(mesh)
  return mesh
}

// A heading-up display on the actual dashboard, using the same roads as
// the atlas. Rasterise only in the occupied cockpit and only after movement.
function dashboardMap(root, car, campus) {
  if (!campus) return () => {}
  const wide = ['g63', 'su7'].includes(car.type)
  const w = car.type === 'mini' ? 0.195 : wide ? 0.308 : 0.236
  const map = canvasMap(400, 230, () => {})
  const screen = panel(root, map, ...car.model.navigation, w, w * 0.52)
  let lastX = Infinity, lastZ = Infinity, lastAngle = 0
  return (active) => {
    screen.visible = active
    if (!active) return
    const { x, z, rot } = car.body
    if (Math.hypot(x - lastX, z - lastZ) < 1 && Math.abs(lastAngle - rot) < 0.03) return
    lastX = x
    lastZ = z
    lastAngle = rot
    const g = map.image.getContext('2d')
    g.fillStyle = '#102230'
    g.fillRect(0, 0, 400, 230)
    g.save()
    g.translate(200, 132)
    g.scale(1.55, 1.55)
    g.rotate(rot - Math.PI)
    g.translate(-x, -z)
    function trace(points) {
      g.beginPath()
      for (const [u, v] of points) g.lineTo(u, v)
    }
    g.fillStyle = '#254968'
    for (const lake of campus.data.water) {
      trace(lake.points)
      g.fill()
    }
    g.lineJoin = 'round'
    for (const road of campus.data.roads) {
      if (road.role === 'walk') continue
      g.lineWidth = road.width * 0.72
      g.strokeStyle = road.role === 'main' ? '#4f9da5' : '#385267'
      trace(road.points)
      g.stroke()
    }
    g.restore()
    trace([[200, 105], [216, 146], [200, 138], [184, 146]])
    g.fillStyle = '#6fe9ff'
    g.fill()
    g.fillStyle = '#08131dcc'
    g.fillRect(0, 0, 400, 44)
    g.fillStyle = '#e4f3fb'
    g.font = 'bold 27px sans-serif'
    g.fillText(campus.name, 12, 32)
    g.textAlign = 'right'
    g.fillText(car.model.badge, 383, 32)
    g.textAlign = 'left'
    map.needsUpdate = true
  }
}

function displays(root, car, campus) {
  if (typeof document === 'undefined') return () => {}
  const { badge, plates: [fy, fz, by, bz], cluster } = car.model
  const plates = canvasMap(512, 144, (ctx, w, h) => {
    ctx.fillStyle = '#e2e6e9'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#101419'
    ctx.fillRect(6, 6, w - 12, h - 12)
    ctx.fillStyle = '#f4f7fc'
    ctx.font = 'italic 900 100px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(badge, w / 2, 108, 425)
  })
  panel(root, plates, 0, fy, fz + 0.012, 0.442, 0.125, true)
  panel(root, plates, 0, by, bz - 0.012, 0.442, 0.125)
  const lcd = canvasMap(512, 184, () => {})
  const screen = panel(root, lcd, ...cluster, 0.348, 0.126)
  const navigation = dashboardMap(root, car, campus)
  const limit = tune(car.type).limit
  const accent = '#' + new T.Color(car.paint).lerp(new T.Color(0xffffff), 0.22).getHexString()
  let previous
  return (cockpit) => {
    screen.visible = cockpit
    navigation(cockpit)
    if (!cockpit) return
    const speed = Math.round(Math.abs(car.speed) * 3.6)
    const gear = gearFor(car)
    const state = gear + '/' + speed
    if (state === previous) return
    previous = state
    const ctx = lcd.image.getContext('2d')
    ctx.fillStyle = '#080c12'
    ctx.fillRect(0, 0, 512, 184)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 82px Arial'
    ctx.fillText(speed, 256, 107)
    ctx.font = '26px Arial'
    ctx.fillText('km/h', 349, 136)
    ctx.fillStyle = accent
    ctx.font = 'italic bold 35px Arial'
    ctx.fillText(badge, 109, 110, 105)
    ctx.fillText(gear, 395, 110)
    for (let i = 0; i < 33; i++) {
      ctx.fillStyle = speed / limit > i / 33 ? accent : '#313947'
      ctx.fillRect(11 + i * 15, 12, 11, 12)
    }
    lcd.needsUpdate = true
  }
}

function mount(scene, kit, car, root, campus) {
  const materials = {}, hubs = [], inside = []
  let driver, steering
  for (const mesh of root.children) {
    const part = mesh.userData.part
    const name = mesh.material.name
    if (part === 'shell') {
      const key = name.endsWith('_paint') ? 'paint' : name
      const m = ['brake', 'left', 'right', 'lamp', 'glass', 'paint'].includes(key)
        ? mesh.material.clone() : mesh.material
      materials[key] = mesh.material = m
      if (key === 'paint') m.color.setHex(car.paint)
      if (key === 'glass') {
        m.transparent = true
        m.depthWrite = false
        m.forceSinglePass = true
      }
      if (['lamp', 'brake', 'left', 'right'].includes(key)) m.emissive.copy(m.color)
    } else if (part === 'wheel' || part === 'caliper') {
      const side = Math.sign(mesh.position.x)
      hubs.push({ mesh, front: mesh.position.z > 0, side, spins: part === 'wheel' })
    } else if (part === 'driver') driver = mesh
    else if (part === 'steer') steering = mesh
    if (part === 'cabin' || part === 'steer' || part === 'caliper') inside.push(mesh)
    mesh.castShadow = (part === 'shell' && name !== 'glass') || part === 'wheel'
    mesh.receiveShadow = true
  }
  const updateDash = displays(root, car, campus)
  scene.add(root)
  let sky
  return (time, camera, far = false, rotation) => {
    root.visible = !far
    if (far) return
    root.position.copy(car.position)
    if (rotation) root.rotation.copy(rotation)
    else root.rotation.y = car.body.rot
    const d2 = camera?.position?.distanceToSquared(car.position) ?? 0
    const cockpit = car.body.driven && d2 < 3.1
    const moving = car.body.driven || car.body.autonomous
    if (kit.glass?.envMap !== sky) {
      sky = kit.glass?.envMap
      for (const key of ['paint', 'glass', 'black', 'chrome']) {
        const mat = materials[key]
        if (!mat) continue
        mat.envMap = sky
        mat.envMapIntensity = key === 'glass' ? 0.86 : 0.56
        mat.needsUpdate = true
      }
    }
    for (const mesh of inside) mesh.visible = d2 < 55 ** 2
    driver.visible = moving && !cockpit && d2 < 55 ** 2
    materials.glass.opacity = cockpit ? 0.033 : 0.46
    materials.lamp.emissiveIntensity = moving ? 1.12 : 0.14
    materials.brake.emissiveIntensity = car.brake ? 3.2 : moving ? 0.56 : 0.12
    for (const side of [-1, 1]) {
      const lamp = materials[side === 1 ? 'left' : 'right']
      if (!lamp) continue
      const on = car.signal === side && time % 1 < 0.52
      lamp.emissiveIntensity = on ? 2.7 : 0
      lamp.color.setHex(on ? 0xffac21 : 0x634629)
    }
    for (const { mesh, side, front, spins } of hubs) {
      const angle = (side === 1 ? 0 : Math.PI) + (front ? car.steer : 0)
      mesh.rotation.set(spins ? side * car.spin : 0, angle, 0, 'YXZ')
    }
    steering.rotation.set(0.22, 0, car.steer * 2.28, 'XYZ')
    updateDash(cockpit)
    return root
  }
}
