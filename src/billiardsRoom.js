import * as T from 'three'
import { canvasMap, random } from './kit.js'
import { radius as r, halfX as X, halfZ as Z, pockets, cueGuide } from './billiards.js'
import { gymStage } from './gymStage.js'

const PI = Math.PI,
  sides = [-1, 1],
  cloth = 0.8
const walnut = 0x753f26,
  slate = 0x0e2228,
  trim = 0xc49a5d,
  baize = 0x096851,
  ink = 0x10151e
const colors = ['#fff6dd', '#ffd346', '#2168e3', '#f32c31', '#9c47d2', '#f97525', '', '', '#171826']
function ballMap(n) {
  return canvasMap(256, 128, (g, w, h) => {
    g.fillStyle = colors[n]
    g.fillRect(0, 0, w, h)
    for (const cx of [w * 0.25, w * 0.75]) {
      g.beginPath()
      g.arc(cx, 64, n ? 20 : 3.4, 0, 2 * PI)
      g.fillStyle = n ? '#fffbee' : '#dd4236'
      g.fill()
      if (n) {
        g.fillStyle = '#0e161c'
        g.font = 'bold 30px Arial'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(n, cx, 65)
      }
    }
  })
}
function drawTable({ add, box, tube, stamp }, offset = 0, playing = false) {
  const B = (c, x, y, z, ...size) => box(c, x + offset, y, z, ...size)
  B(slate, 0, 0.608, 0, 2.76, 0.21, 1.467)
  B(walnut, 0, 0.716, 0, 2.788, 0.134, 1.498)
  B(trim, 0, 0.652, 0, 2.8, 0.009, 1.51)
  B(baize, 0, 0.785, 0, 2 * X, 0.028, 2 * Z)
  if (playing) {
    const map = canvasMap(1024, 512, (g, w, h) => {
      const rand = random(11)
      const grad = g.createRadialGradient(w * 0.47, h * 0.4, 0, w * 0.47, h * 0.4, 655)
      grad.addColorStop(0, '#129779')
      grad.addColorStop(1, '#045948')
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 74000; i++) {
        g.fillStyle = i % 2 ? '#fff9d612' : '#001e3614'
        g.fillRect(rand() * w, rand() * h, 1, 1)
      }
      g.fillStyle = '#e8f0e097'
      g.fillRect(w * 0.25, 0, 1.2, h)
      g.beginPath()
      g.arc(w * 0.25, h * 0.5, 78, PI * 0.5, PI * 1.5)
      g.lineWidth = 1.2
      g.strokeStyle = '#e8f0e097'
      g.stroke()
      g.beginPath()
      g.arc(w * 0.756, h * 0.5, 5, 0, 2 * PI)
      g.fill()
      g.fillStyle = '#e0f5e33c'
      g.font = 'bold 31px Arial'
      g.textAlign = 'center'
      g.fillText('ZJU   /   ZHOUSHAN', w * 0.5, h * 0.84)
    })
    add(new T.PlaneGeometry(2 * X, 2 * Z), new T.MeshLambertMaterial({ map }), 0, cloth, 0).rotation.x = -PI / 2
  }
  for (const side of sides) {
    for (const end of sides) {
      const x = side * (X - 0.22),
        z = end * (Z - 0.21)
      tube(walnut, offset + x, 0.331, z, 0.086, 0.446)
      for (const y of [0.081, 0.132, 0.475, 0.533]) tube(trim, offset + x, y, z, 0.1, 0.022)
      tube(slate, offset + x, 0.044, z, 0.112, 0.084)
    }
    // Raised noses and six gaps, with inlaid diamond sights.
    B(walnut, side * (X + 0.071), 0.808, 0, 0.118, 0.07, 2 * Z - 0.021)
    B(baize, side * (X + 0.02), 0.811, 0, 0.042, 0.043, 2 * Z - 0.147)
    B(trim, side * (X + 0.129), 0.827, 0, 0.004, 0.014, 2 * Z - 0.023)
    for (const i of [-1, 0, 1]) B(0xfbe8c5, side * (X + 0.083), 0.844, Z * i * 0.5, 0.019, 0.003, 0.019, 0, PI * 0.25)
    for (const j of sides) {
      B(walnut, X * 0.5 * j, 0.808, side * (Z + 0.076), X - 0.079, 0.07, 0.119)
      B(baize, X * 0.5 * j, 0.811, side * (Z + 0.019), X - 0.148, 0.043, 0.042)
      B(trim, X * 0.5 * j, 0.827, side * (Z + 0.135), X - 0.082, 0.014, 0.003)
      for (const i of [1, 2, 3])
        B(0xfbe8c5, i * X * 0.25 * j, 0.844, side * (Z + 0.085), 0.019, 0.003, 0.019, 0, PI * 0.25)
    }
  }
  const rim = new T.TorusGeometry(0.073, 0.008, 7, 32)
  for (const p of pockets) {
    tube(slate, p.x + offset, 0.772, p.z, 0.089, 0.103)
    tube(0x040609, p.x + offset, 0.822, p.z, 0.073, 0.016)
    stamp(rim, trim, p.x + offset, 0.831, p.z, 1, 1, 1, PI * 0.5)
  }
  if (!playing) {
    const ball = new T.SphereGeometry(r, 12, 8)
    for (let j = 0; j < 6; j++) {
      stamp(ball, colors[j], offset + Math.cos(12 * j) * 0.69, 0.831, 0.42 * Math.sin(j * 6.8), 1, 1, 1)
    }
  }
}
function billiardsHall(stage) {
  const { root, box, tube, sign, lit } = stage
  for (let j = 0; j < 38; j++) box(j % 2 ? 0x61402b : 0x76543d, 0, 0.009, -4.06 + j * 0.217, 13, 0.018, 0.216)
  box(0x283535, 0, 3.71, 0, 13, 0.07, 8.3)
  for (const s of sides) {
    box(0x18383c, 0, 1.85, 4.1 * s, 13, 3.7, 0.16)
    box(0x264347, 6.45 * s, 1.85, 0, 0.14, 3.7, 8.2)
    box(walnut, 0, 0.518, 3.98 * s, 13, 1, 0.069)
    box(trim, 0, 1.027, 3.969 * s, 13, 0.033, 0.12)
    for (let j = -30; j <= 30; j++) box(j % 2 ? 0x42565a : 0x365257, 0.2 * j, 2.24, 4 * s, 0.074, 2.33, 0.1)
    sign('浙 大  ·  台 球 室', 'ZHOUSHAN     /     CUE SPORTS', 0, 2.17, s * 3.917, 3.63, 0.938, s === 1 ? PI : 0)
    for (const t of sides) {
      const x = 3.45 * t,
        z = s * 3.76
      // Cue stand and wall-mounted rests.
      box(ink, x, 0.195, z, 1.44, 0.13, 0.29)
      box(walnut, x, 1.434, z, 1.428, 0.088, 0.246)
      for (let j = -4; j <= 4; j++) {
        tube(j % 2 ? 0xe1c492 : 0xcfa365, x + 0.152 * j, 0.978, z, 0.016, 1.592)
        tube(j % 2 ? 0x335b54 : 0x79292d, x + 0.152 * j, 0.463, z, 0.022, 0.515)
        tube(trim, x + 0.152 * j, 0.666, z, 0.024, 0.029)
      }
      box(0x263238, x, 0.587, 3.79 * s, 1.547, 0.16, 0.354)
    }
    sign('舟山校区', 'B I L L I A R D S     /     0 1', s * 6.35, 1.98, 0, 3.51, 1.11, -s * PI * 0.5)
    box(trim, s * 6.387, 1.98, 0, 0.04, 1.17, 3.57)
    for (const y of [0.37, 0.612]) box(0x956644, 0, y, 3.568 * s, 3.05, 0.07, 0.55)
    for (const x of [-1.26, 0, 1.26]) box(slate, x, 0.304, 3.58 * s, 0.067, 0.574, 0.465)
    box(walnut, 0, 0.91, 3.797 * s, 3.06, 0.57, 0.11)
  }
  for (const j of [-1, 0, 1]) {
    const x = j * 4.33
    drawTable(stage, x, !j)
    for (const s of sides) {
      const h = j ? 2.38 : 3.636
      box(ink, x, h, 0, 2.376, 0.078, 0.396)
      box(0xffebc4, x, h - 0.046, 0, 2.237, 0.019, 0.342, 0, 0, 0, lit)
      tube(slate, x + 0.752 * s, (3.7 + h) * 0.5, 0, 0.013, 3.7 - h)
    }
  }
  const light = new T.PointLight(0xfff3db, 4.6, 4.9)
  light.position.set(0.34, 2.88, 0.23)
  root.add(light)
  stage.finish()
}
export function billiardsRoom(scene, entry) {
  const stage = gymStage(scene, entry, false)
  const { root, add, view } = stage
  billiardsHall(stage)
  const shadowMap = canvasMap(96, 96, (g) => {
    const gr = g.createRadialGradient(48, 48, 4, 48, 48, 47)
    gr.addColorStop(0, '#000b')
    gr.addColorStop(0.62, '#0006')
    gr.addColorStop(1, '#0000')
    g.fillStyle = gr
    g.fillRect(0, 0, 96, 96)
  })
  const shade = new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false })
  const balls = []
  const cue = new T.Group()
  root.add(cue)
  for (const [from, to, r1, r2, c] of [
    [0, 0.012, 0.006, 0.006, 0x35729d],
    [0.012, 0.038, 0.006, 0.006, 0xffffea],
    [0.038, 0.938, 0.006, 0.012, 0xe9ca92],
    [0.938, 0.961, 0.012, 0.012, 0xffe0a6],
    [0.961, 1.202, 0.012, 0.014, 0x1c2027],
    [1.202, 1.411, 0.014, 0.016, 0x7b3528],
    [1.411, 1.449, 0.016, 0.016, slate],
  ]) {
    const g = new T.CylinderGeometry(r1, r2, to - from, 18).rotateZ(-PI / 2)
    add(g, new T.MeshPhongMaterial({ color: c }), -(to + from) * 0.5, 0, 0, cue)
  }
  const marker = add(new T.RingGeometry(0.026, 0.031, 36), new T.MeshBasicMaterial({ color: 0xfaffd9 }), 0, 0, 0)
  marker.rotation.x = -PI / 2
  function line(color) {
    const g = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()])
    g.setAttribute('lineDistance', new T.Float32BufferAttribute([0, 0], 1))
    const item = new T.Line(g, new T.LineDashedMaterial({ color, gapSize: 0.016, dashSize: 0.034 }))
    item.frustumCulled = false
    root.add(item)
    return item
  }
  const path = line(0xfff9cc),
    out = line(0x66ffea)
  function updateLine(item, x, z, tx, tz) {
    const pos = item.geometry.attributes.position
    pos.setXYZ(0, x, cloth + 0.043, z)
    pos.setXYZ(1, tx, cloth + 0.043, tz)
    pos.needsUpdate = true
    const dist = item.geometry.attributes.lineDistance
    dist.setX(1, Math.hypot(tx - x, tz - z))
    dist.needsUpdate = true
  }
  const axis = new T.Vector3(),
    aim = new T.Vector3(),
    eye = new T.Vector3()
  const ray = new T.Raycaster()
  const surface = new T.Plane(new T.Vector3(0, 1, 0), -(root.position.y + cloth + r))
  const pointer = new T.Vector2(),
    pos = new T.Vector3()
  function aimAt(s, camera, x, y) {
    if (!camera || s.phase !== 'ready') return
    ray.setFromCamera(pointer.set(2 * x - 1, 1 - 2 * y), camera)
    if (!ray.ray.intersectPlane(surface, pos)) return
    root.worldToLocal(pos)
    const b = s.balls[0]
    if (Math.hypot(pos.z - b.z, pos.x - b.x) > 0.02) s.angle = Math.atan2(pos.z - b.z, pos.x - b.x)
  }
  function render(s, camera, dt, mode) {
    const b = s.balls[0],
      cos = Math.cos(s.angle),
      sin = Math.sin(s.angle)
    for (const [i, v] of s.balls.entries()) {
      if (!balls[i]) {
        const mat = new T.MeshPhongMaterial({ map: ballMap(v.n), shininess: 78, specular: 0xc2c7d1 })
        const mesh = add(new T.SphereGeometry(r, 32, 20), mat, 0, 0, 0)
        const shadow = add(new T.PlaneGeometry(0.098, 0.098), shade, 0, 0, 0)
        shadow.rotation.x = -PI / 2
        balls.push({ mesh, shadow })
      }
      const { mesh, shadow } = balls[i]
      mesh.visible = v.sink < 1
      shadow.visible = !v.down
      shadow.position.set(v.x, cloth + 0.002, v.z + 0.002)
      mesh.position.set(v.x, cloth + r + 0.0006 - v.sink * 0.088, v.z)
      const speed = Math.hypot(v.vx, v.vz)
      if (speed > 0.001) mesh.rotateOnWorldAxis(axis.set(v.vz, 0, -v.vx).normalize(), (speed * dt) / r)
      else if (!s.shots) mesh.rotation.set(-PI / 2, 0, 0)
    }
    const ready = s.phase === 'ready' || s.phase === 'charging'
    cue.visible = marker.visible = path.visible = ready
    out.visible = false
    if (ready) {
      const pull = 0.055 + 0.25 * s.power
      cue.rotation.set(0, -s.angle, -0.106, 'YXZ')
      cue.position.set(b.x - cos * pull, cloth + 0.035 + 0.08 * pull, b.z - sin * pull)
      const goal = cueGuide(s)
      marker.position.set(goal.x, cloth + 0.042, goal.z)
      updateLine(path, b.x, b.z, goal.x, goal.z)
      if (goal.target) {
        out.visible = true
        updateLine(out, goal.target.x, goal.target.z, goal.tx, goal.tz)
      }
    }
    const portrait = camera.aspect < 0.87
    if (mode === 1 && ready) {
      eye.set(b.x - cos * 1.12, 1.46, b.z - sin * 1.12)
      aim.set(b.x + cos * 0.695, cloth + 0.05, b.z + sin * 0.695)
      view(camera, 60, eye, aim)
    } else {
      if (portrait) eye.set(-0.186, 3.388, 0.001)
      else eye.set(0, 3.306, 0.955)
      aim.set(0, 0.79, 0)
      const half = portrait ? Math.max(2.35, 0.898 / camera.aspect) : Math.max(1.125, 1.688 / camera.aspect)
      view(camera, (2 * Math.atan(half / eye.distanceTo(aim)) * 180) / PI, eye, aim)
    }
  }
  return { root, render, aimAt }
}
