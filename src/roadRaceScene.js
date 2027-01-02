import * as T from 'three'
import { canvasMap } from './kit.js'

const ink = 0x102835,
  silver = 0xc9d8db,
  mint = 0x28e1c7,
  amber = 0xffad42,
  white = 0xfaffff
const sides = [-1, 1]
const { PI, sin, cos } = Math

// One draw call per material for the trussing, pads, signs and road markings.
function fixtures(parent) {
  const boxGeo = new T.BoxGeometry()
  const groups = [[], []]
  const local = new T.Object3D()
  function box(x, y, z, w, h, d, col, rot = 0, tilt = 0, lit = false) {
    local.position.set(x, y, z)
    local.scale.set(w, h, d)
    local.rotation.set(0, rot, tilt, 'YXZ')
    local.updateMatrix()
    groups[+lit].push([local.matrix.clone(), new T.Color(col)])
  }
  function flush() {
    groups.forEach((items, i) => {
      if (!items.length) return
      const mat = i ? new T.MeshBasicMaterial({ toneMapped: false }) : new T.MeshLambertMaterial()
      const mesh = new T.InstancedMesh(boxGeo, mat, items.length)
      items.forEach(([m, c], j) => {
        mesh.setMatrixAt(j, m)
        mesh.setColorAt(j, c)
      })
      mesh.receiveShadow = !i
      parent.add(mesh)
    })
  }
  return { box, flush }
}
function banner(finish) {
  const map = canvasMap(1536, 224, (g, w, h) => {
    g.fillStyle = '#102639'
    g.fillRect(0, 0, w, h)
    g.fillStyle = finish ? '#ffb74a' : '#3de7c8'
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++)
        if ((i + j) % 2 === 0) {
          g.fillRect(i * 45, j * 45, 45, 45)
          g.fillRect(w - (i + 1) * 45, j * 45, 45, 45)
        }
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 48px Arial'
    g.fillText('ZHOUSHAN    /    PORT SPRINT', w / 2, 46)
    g.font = 'bold 106px "Microsoft YaHei", sans-serif'
    g.fillStyle = 'white'
    g.fillText(finish ? '惠民桥码头   FINISH' : '浙大南门    START', w / 2, 146, 1000)
  })
  const cloth = new T.Mesh(new T.PlaneGeometry(8.55, 1.24), new T.MeshBasicMaterial({ map, toneMapped: false }))
  cloth.position.set(0, 4.86, -0.47)
  cloth.rotation.y = PI
  return cloth
}
function gantry(finish) {
  const group = new T.Group()
  const { box, flush } = fixtures(group)
  const accent = finish ? amber : mint
  box(0, 4.86, 0, 8.66, 1.33, 0.913, ink)
  group.add(banner(finish))
  for (const side of sides) {
    for (const j of sides) {
      box(0, 4.86 + side * 0.728, j * 0.427, 10.22, 0.092, 0.091, silver)
      box(side * 4.93, 2.85, j * 0.429, 0.106, 5.54, 0.106, silver)
      box(side * 4.338, 2.85, j * 0.429, 0.106, 5.54, 0.106, silver)
      for (let i = 0; i < 8; i++)
        box(side * 4.634, 0.48 + i * 0.656, j * 0.429, 0.071, 0.859, 0.061, silver, 0, side * (i % 2 ? 1 : -1) * 0.731)
    }
    box(side * 4.637, 0.34, 0, 1.09, 0.56, 1.34, ink)
    box(side * 4.638, 0.745, 0, 0.998, 0.287, 1.31, accent)
    for (let i = 0; i < 6; i++) {
      box(side * 4.64, 1.067 + i * 0.836, 0, 0.695, 0.078, 0.958, silver)
    }
    box(side * 4.628, 2.64, -0.531, 0.781, 2.841, 0.092, ink)
    for (let i = 0; i < 5; i++)
      box(side * 4.627, 1.643 + i * 0.492, -0.594, 0.474, 0.108, 0.038, accent, 0, side * 0.39, true)
    for (let i = 0; i < 7; i++) {
      const x = side * (4.725 + 0.05 * i),
        z = 2.21 + 1.839 * i
      box(x, 0.367, z, 0.377, 0.567, 1.775, i % 2 ? white : accent)
      box(x, 0.105, z, 0.544, 0.136, 1.83, ink)
      box(x, 0.681, z, 0.39, 0.086, 1.782, ink)
    }
  }
  for (let i = 0; i < 22; i++)
    for (let j = 0; j < 3; j++) {
      box((i - 10.5) * 0.358, 0.111, (j - 1) * 0.362, 0.358, 0.017, 0.362, (i + j) % 2 ? ink : white, 0, 0, true)
    }
  box(0, 5.556, -0.489, 8.62, 0.066, 0.082, accent, 0, 0, true)
  const lights = []
  if (!finish) {
    box(0, 3.76, 0, 3.635, 0.708, 0.55, ink)
    const lightGeo = new T.CylinderGeometry(0.211, 0.211, 0.098, 24).rotateX(PI / 2)
    for (let j = -2; j <= 2; j++) {
      const light = new T.Mesh(lightGeo, new T.MeshBasicMaterial({ color: 0x622023, toneMapped: false }))
      light.position.set(j * 0.675, 3.72, -0.322)
      group.add(light)
      lights.push(light)
      box(j * 0.675, 3.998, -0.425, 0.487, 0.03, 0.345, silver)
    }
  }
  flush()
  return { group, lights }
}
function checkpoint() {
  const group = new T.Group(),
    { box, flush } = fixtures(group)
  for (const s of sides) {
    box(s * 4.13, 0.204, 0, 0.648, 0.263, 0.843, ink)
    box(s * 4.178, 1.853, 0, 0.092, 3.18, 0.09, silver)
    box(s * 4.48, 2.2, 0, 0.652, 2.52, 0.088, mint, 0, 0, true)
    box(s * 4.43, 2.52, -0.056, 0.491, 1.66, 0.027, ink)
    for (let j = 0; j < 3; j++) box(s * 4.435, 1.963 + j * 0.522, -0.083, 0.362, 0.103, 0.035, mint, 0, s * 0.455, true)
    for (let j = 0; j < 3; j++) box(s * 4.13, 0.494 + j * 0.138, 0, 0.417, 0.133, 0.416, j === 1 ? white : amber)
  }
  for (let j = -7; j <= 7; j++) box(j * 0.51, 0.12, 0, 0.457, 0.016, 0.22, mint, 0, 0, true)
  flush()
  return group
}
function guide(road) {
  const group = new T.Group(),
    { box, flush } = fixtures(group)
  for (let s = 13; s < road.length - 3; s += 10.5) {
    const { x, z, rot } = road.at(s)
    const braking = road.bends.some((b) => b.s > s && b.s - s < Math.max(25, Math.abs(b.angle) * 40))
    for (const a of sides) {
      box(
        x + a * 0.54 * cos(rot),
        0.102,
        z - a * 0.54 * sin(rot),
        1.377,
        0.014,
        0.207,
        braking ? amber : mint,
        rot + a * 0.512,
        0,
        true,
      )
    }
  }
  flush()
  return group
}
// Reuse the game's wheel, shell and spoiler geometry; the ghost has no
// collision shape, drivetrain ownership or network identity of its own.
function ghost(scene) {
  const source = scene.children.find((o) => o.name === 'traffic/fulmine')
  if (!source) return
  const root = new T.Group()
  const body = source.children[0].clone()
  const far = source.children[1].clone()
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    toneMapped: false,
  })
  root.add(body, far)
  root.traverse((o) => {
    if (o.isMesh) {
      o.material = mat
      o.castShadow = false
      o.receiveShadow = false
    }
  })
  const tag = canvasMap(320, 72, (g, w, h) => {
    g.fillStyle = '#153042'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#ffca64'
    g.fillRect(0, 0, 9, h)
    g.fillStyle = 'white'
    g.font = 'bold 36px "Microsoft YaHei", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('领航幻影  /  01', w / 2, h / 2)
  })
  const label = new T.Sprite(new T.SpriteMaterial({ map: tag, transparent: true, depthWrite: false }))
  label.position.y = 2.19
  root.add(label)
  const hubs = body.children.slice(0, 4)
  function draw(road, d, player) {
    const p = road.at(d)
    // The ghost starts in its own lane. Hide it during overlap so the view
    // from the player's windscreen is never inside another car.
    const lane = Math.max(0, 1 - d / 145) * 2.93
    const x = p.x + lane * cos(p.rot),
      z = p.z - lane * sin(p.rot)
    const gap = Math.hypot(player.x - x, player.z - z)
    root.visible = d < road.length && gap < 175 && (gap > 4.9 || lane > 2.27)
    if (!root.visible) return
    root.position.set(x, 0.099, z)
    root.rotation.y = p.rot
    body.visible = gap < 41
    far.visible = !body.visible
    const turn = road.at(d + 1.4).rot - road.at(d - 1.4).rot
    for (const hub of hubs) {
      if (hub.position.z > 0) hub.rotation.y = Math.atan2(sin(turn), cos(turn))
      hub.children.at(-1).rotation.x = d / 0.35
    }
    const w = Math.max(1.32, gap * 0.097)
    label.scale.set(w, w * 0.225, 1)
    label.position.y = 1.78 + w * 0.15
  }
  return { root, draw }
}
export function roadRaceScene(scene) {
  const group = new T.Group()
  group.name = '惠民桥 · 码头竞速'
  const start = gantry(false),
    finish = gantry(true)
  const pace = ghost(scene)
  if (pace) group.add(pace.root)
  const gates = Array.from({ length: 3 }, () => checkpoint())
  group.add(start.group, finish.group, ...gates)
  scene.add(group)
  const routes = new Map()
  function locate(obj, p) {
    obj.rotation.y = p.rot
    obj.position.set(p.x, 0, p.z)
  }
  function show(road) {
    if (!routes.has(road)) {
      const line = guide(road)
      routes.set(road, line)
      group.add(line)
    }
    for (const [route, line] of routes) line.visible = road === route
    locate(start.group, road.at(14.4))
    locate(finish.group, road.at(road.length))
    group.visible = true
  }
  function render(s) {
    const road = s.road
    start.group.scale.x = s.lane ? 1.58 : 1
    start.group.visible = s.here.s < 148
    finish.group.visible = road.length - s.here.s < 199
    for (const [i, light] of start.lights.entries()) {
      light.material.color.setHex(!s.count ? 0x33ff87 : i < (3.54 - s.count) * 1.7 ? 0xff3428 : 0x51252a)
    }
    for (const [index, obj] of gates.entries()) {
      const i = s.passed + index
      obj.visible = i < road.gates.length - 1 && road.gates[i].s - s.here.s < 197
      if (!obj.visible) continue
      locate(obj, road.gates[i])
      obj.scale.x = road.gates[i].width / 8
    }
    if (s.lane && pace) pace.root.visible = false
    else pace?.draw(road, s.rival.progress(s.t), s.here)
  }
  return {
    show,
    render,
    hide() {
      group.visible = false
    },
  }
}
