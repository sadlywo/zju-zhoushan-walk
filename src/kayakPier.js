import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PI, canvasMap, local, random } from './kit.js'
import { halfGate } from './kayakCourses.js'

const steel = 0x324756,
  alloy = 0xc7d5d6,
  rubber = 0x253039

// Keep the curved fittings in a single batch, with the same paint on both
// sides of each reflective band. All the primitives here are indexed.
function painted(shape, tint) {
  const colors = new Float32Array(3 * shape.attributes.position.count)
  const color = new T.Color(tint)
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
  shape.setAttribute('color', new T.BufferAttribute(colors, 3))
  return shape
}

function boards(g, w, h) {
  const rand = random(425)
  g.fillStyle = '#403933'
  g.fillRect(0, 0, w, h)
  for (let row = 0; row < 22; row++) {
    const y = (h / 22) * row
    for (let x = -(row % 3) * 205; x < w; x += 615) {
      g.fillStyle = ['#a58060', '#aa8868', '#ae8966', '#a68465'][Math.floor(rand() * 4)]
      g.fillRect(x, y, 613, 35.5)
      g.fillStyle = '#ffe9bf85'
      g.fillRect(x, y, 613, 1.7)
      for (let i = 0; i < 104; i++) {
        g.fillStyle = rand() < 0.5 ? '#3618051f' : '#ffedcd25'
        g.fillRect(x + rand() * 460, y + 2 + rand() * 31, rand() * 150, 0.5 + rand())
      }
      for (const u of [12, 601])
        for (const v of [9, 26]) {
          g.fillStyle = '#413c35'
          g.beginPath()
          g.arc(x + u, y + v, 1.8, 0, 2 * PI)
          g.fill()
        }
    }
  }
  // The outer tread and coloured boarding pads are part of the plank
  // texture, keeping lettering flush with the deck even at distant LODs.
  g.fillStyle = '#202e38'
  g.fillRect(0, 0, w, 48)
  g.fillStyle = '#f8bd3c'
  for (let x = -24; x < w; x += 92) {
    g.beginPath()
    g.moveTo(x, 42)
    g.lineTo(x + 28, 6)
    g.lineTo(x + 74, 6)
    g.lineTo(x + 46, 42)
    g.fill()
  }
  for (const [x, id, tint] of [
    [231.7, '02', '#27c5d9'],
    [234.6, '01', '#ff821c'],
    [237.5, '03', '#ffcf2c'],
  ]) {
    g.save()
    g.translate(((x - 230.1) * w) / 9, 0)
    g.fillStyle = '#203445'
    g.fillRect(-123, 0, 246, 224)
    g.fillStyle = tint
    g.fillRect(-123, 0, 246, 45)
    g.fillRect(-108, 72, 6, 125)
    g.fillRect(102, 72, 6, 125)
    g.fillStyle = '#f4f3e9'
    g.textAlign = 'center'
    g.font = 'bold 127px Arial'
    g.fillText(id, 0, 180)
    g.restore()
  }
}

function stationSign(g, w, h) {
  g.scale(w / 720, h / 320)
  g.fillStyle = '#0b344d'
  g.fillRect(0, 0, 720, 320)
  g.fillStyle = '#117c87'
  g.fillRect(0, 0, 224, 320)
  g.fillStyle = '#fff8eb'
  g.font = '700 116px "Microsoft YaHei", sans-serif'
  g.fillText('皮划艇', 276, 162)
  g.font = '700 45px Arial'
  g.fillText('K A Y A K I N G', 280, 239)
  g.fillStyle = '#ffbd43'
  g.fillRect(276, 272, 350, 7)
  // Side-view paddler pictogram.
  g.strokeStyle = '#fff8eb'
  g.lineCap = 'round'
  g.lineWidth = 16
  g.beginPath()
  g.moveTo(32, 185)
  g.quadraticCurveTo(113, 222, 192, 185)
  g.moveTo(92, 172)
  g.lineTo(106, 126)
  g.lineTo(136, 149)
  g.stroke()
  g.fillStyle = '#fff8eb'
  g.beginPath()
  g.arc(113, 91, 22, 0, PI * 2)
  g.fill()
  g.strokeStyle = '#ffbd43'
  g.lineWidth = 10
  g.beginPath()
  g.moveTo(48, 99)
  g.lineTo(176, 186)
  g.stroke()
}

export function buildPier(kit, surfaces) {
  // The shore collider stays intact beneath the front tread. The exact same
  // triangle strip is used to draw and walk the flat deck and approach ramp.
  const deck = new T.PlaneGeometry(9, 3.56, 1, 2)
  const { position, uv } = deck.attributes
  for (let i = 0; i < position.count; i++) {
    const z = [228.04, 230.8, 231.6][Math.floor(i / 2)]
    position.setXYZ(i, 234.6 + position.getX(i), z > 230.8 ? -0.008 : 0.235, z)
    uv.setY(i, (231.6 - z) / 3.56)
  }
  deck.computeVertexNormals()
  surfaces.add(deck)
  kit.mesh(deck, new T.MeshLambertMaterial({ map: canvasMap(2048, 814, boards) }), false)
  const fittings = new T.MeshLambertMaterial({ vertexColors: true })
  const part = (shape, color) => kit.grouped(painted(shape, color), fittings)
  kit.box(234.6, 0.095, 229.42, 9, 0.26, 2.76, 0x795644)
  const ramp = new T.BoxGeometry(9, 0.25, 0.8).translate(234.6, 0.1, 231.2)
  const p = ramp.attributes.position
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > 231.2 && p.getY(i) > 0) p.setY(i, -0.019)
  ramp.computeVertexNormals()
  part(ramp, 0x795644)
  kit.box(234.6, 0.133, 228.026, 9.02, 0.16, 0.056, rubber)
  for (const x of [230.27, 233.15, 236.05, 238.93]) {
    kit.box(x, 0.251, 228.33, 0.34, 0.034, 0.16, steel)
    for (const d of [-0.075, 0.075])
      part(new T.CylinderGeometry(0.032, 0.048, 0.106, 10).translate(x + d, 0.302, 228.33), alloy)
    part(new T.CylinderGeometry(0.031, 0.031, 0.44, 10).rotateZ(PI / 2).translate(x, 0.36, 228.33), alloy)
  }
  for (const [x, color] of [
    [231.7, 0x25c7df],
    [234.6, 0xff841f],
    [237.5, 0xf7c133],
  ]) {
    kit.box(x, 0.15, 227.985, 1.08, 0.104, 0.036, color)
    for (const s of [-1, 1]) kit.box(x + s * 0.64, 0.127, 227.99, 0.17, 0.171, 0.103, rubber)
  }

  const turn = 0.64
  const board = (u, v) => local(230.44, 229.74, turn, u, v)
  for (const u of [-0.635, 0.635]) {
    const [x, z] = board(u, 0)
    kit.box(x, 1.025, z, 0.078, 1.85, 0.079, steel, turn)
    kit.box(x, 0.237, z, 0.193, 0.062, 0.187, alloy, turn)
  }
  const [x, z] = board(0, 0.075)
  kit.box(230.44, 1.51, 229.74, 1.84, 0.84, 0.131, steel, turn)
  kit.box(230.44, 1.946, 229.74, 1.9, 0.04, 0.231, alloy, turn)
  kit.poster(x, 1.51, z, 1.78, 0.79, turn, stationSign)
  kit.obstacle(230.44, 229.74, 1.84, 0.156, turn, 1.97)

  // Freestanding life ring with four white tape bands and perimeter line.
  const pole = 238.82
  kit.box(pole, 0.8, 229.71, 0.095, 1.19, 0.094, steel)
  kit.box(pole, 0.254, 229.71, 0.244, 0.048, 0.225, alloy)
  kit.obstacle(pole, 229.64, 0.816, 0.22, -0.52, 1.45)
  function ring(r, tube, colour, angle = 0, span = 2 * PI) {
    const shape = new T.TorusGeometry(r, tube, 8, Math.ceil(span * 7), span)
    part(shape.rotateZ(angle).rotateY(-0.52).translate(pole, 1.04, 229.84), colour)
  }
  ring(0.309, 0.079, 0xfa491b)
  ring(0.406, 0.012, 0xe6e5d6)
  for (let i = 0; i < 4; i++) ring(0.309, 0.083, 0xfff8e7, PI * (0.19 + i * 0.5), 0.374)
}

function buoy(color) {
  const shapes = []
  function band(y, top, bottom, height, tint) {
    shapes.push(painted(new T.CylinderGeometry(top, bottom, height, 16).translate(0, y, 0), tint))
  }
  band(0.015, 0.275, 0.19, 0.25, color)
  band(0.07, 0.268, 0.269, 0.054, rubber)
  band(0.192, 0.198, 0.275, 0.108, color)
  band(0.305, 0.178, 0.198, 0.123, 0xffffff)
  band(0.444, 0.062, 0.178, 0.156, color)
  band(0.533, 0.057, 0.078, 0.033, steel)
  band(0.865, 0.019, 0.02, 0.67, alloy)
  band(1.206, 0.032, 0.032, 0.034, color)
  // A creased two-sided pennant gives the markers a silhouette at low angles.
  const flag = new T.PlaneGeometry(0.43, 0.266, 5, 1).translate(0.221, 1.036, 0)
  const p = flag.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i)
    p.setY(i, 1.036 + (p.getY(i) - 1.036) * (1 - 1.67 * u) - 0.11 * u)
    p.setZ(i, 0.055 * Math.sin(15 * u))
  }
  flag.computeVertexNormals()
  shapes.push(painted(flag, color))
  return mergeGeometries(shapes)
}

export function createGates(scene, capacity) {
  const markers = []
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const dummy = new T.Object3D()
  for (const side of [-1, 1]) {
    const group = new T.InstancedMesh(buoy(side < 0 ? 0xff542b : 0x00cdb3), mat, capacity)
    group.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.frustumCulled = false
    group.name = side < 0 ? '航门左浮标' : '航门右浮标'
    scene.add(group)
    markers.push(group)
  }
  const ripple = new T.InstancedMesh(
    new T.RingGeometry(0.71, 0.78, 40).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ color: 0xffde78, transparent: true, opacity: 0.8, depthWrite: false }),
    2,
  )
  // The two luminous rings jump to a new pair as the paddler clears a gate.
  ripple.frustumCulled = false
  scene.add(ripple)
  function update(time, activeIndex, gates) {
    ripple.visible = activeIndex >= 0 && activeIndex < gates.length
    const radius = 0.92 + 0.24 * Math.sin(time * 4)
    for (let i = 0; i < gates.length; i++) {
      const { x, z, yaw } = gates[i]
      for (let j = 0; j < 2; j++) {
        const d = j === 0 ? -halfGate : halfGate
        const phase = time * 2.9 + i * 2.7 + j * 1.1
        dummy.position.set(x + d * Math.cos(yaw), 0.072 + 0.023 * Math.sin(phase), z + d * Math.sin(yaw))
        dummy.rotation.set(0.064 * Math.sin(phase), -yaw + (j === 0 ? PI : 0), 0.053 * Math.cos(phase))
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        markers[j].setMatrixAt(i, dummy.matrix)
        if (i === activeIndex) {
          dummy.rotation.set(0, 0, 0)
          dummy.position.y = 0.087
          dummy.scale.setScalar(radius)
          dummy.updateMatrix()
          ripple.setMatrixAt(j, dummy.matrix)
        }
      }
    }
    for (const group of markers) {
      group.count = gates.length
      group.instanceMatrix.needsUpdate = true
    }
    if (ripple.visible) ripple.instanceMatrix.needsUpdate = true
  }
  return update
}
