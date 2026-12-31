import * as T from 'three'
import { vesselKit, decal } from './zijinVesselKit.js'

const pi = Math.PI,
  across = [pi / 2, 0, 0],
  steel = 0xc0d3dc,
  gray = 0x657e90,
  gold = 0xffb526
const red = 0xfa5a33,
  rubber = 0x172633,
  navy = 0x204875,
  ivory = 0xf3f3e5,
  blue = 0x1276aa
const radial = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)]
function tag(root, txt, point, w, yaw = 0) {
  decal(root, 240, 72, (ctx) => {
    ctx.fillStyle = '#0d243a'
    ctx.fillRect(0, 0, 240, 72)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 46px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(txt, 120, 53, 224)
  })(point, w, w * 0.3, [0, yaw, 0])
}

// Sea-Bird SBE 32, full size, 12 x 5 L. Ø .991 m × 1.234 m including the sensor stand.
// https://www.seabird.com/hubfs/Product%20Assets/SBE%2032/Datasheets/datasheet-32-Jul16.pdf
function ctd(root) {
  const k = vesselKit(root),
    { ring, rod, path, metal, box } = k
  for (const y of [0.019, 0.387, 1.215]) ring([0, y, 0], 0.478, 0.0175, steel, across, metal)
  for (const y of [0.533, 1.012]) ring([0, y, 0], 0.24, 0.015, gray, across, metal)
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * pi) / 3
    path(
      [radial(a, 0.46, 0.02), radial(a, 0.464, 0.38), radial(a, 0.466, 1.19), radial(a, 0.438, 1.215)],
      0.014,
      steel,
      metal,
      12,
    )
    rod(radial(a, 0.466, 0.115), radial(a, 0.466, 0.238), 0.019, navy, metal, 12)
    rod(radial(a, 0.475, 0.386), radial(a, 0.158, 0.386), 0.014, gray, metal)
    rod(radial(a, 0.24, 0.532), radial(a, 0.24, 1.01), 0.012, steel, metal)
    if (i % 2 === 0)
      path([radial(a, 0.478, 1.215), radial(a, 0.38, 1.215), radial(a, 0.064, 1.304)], 0.011, steel, metal)
    for (const y of [0.052, 0.356, 1.17]) rod(radial(a, 0.464, y - 0.015), radial(a, 0.464, y + 0.015), 0.018, gold)
  }
  // Electronic release head, numbered Niskin bottles, drains and individual trigger lines.
  rod([0, 0.392, 0], [0, 1.198, 0], 0.118, gray, metal, 32)
  rod([0, 1.102, 0], [0, 1.175, 0], 0.148, navy, metal, 32)
  rod([0, 1.165, 0], [0, 1.19, 0], 0.156, steel, metal, 32)
  rod([0, 1.19, 0], [0, 1.304, 0], 0.061, steel, metal, 20)
  ring([0, 1.354, 0], 0.05, 0.012, gold)
  const lid = new T.Group(),
    l = vesselKit(lid)
  l.rod([0, 0, -0.06], [0, 0.017, -0.06], 0.062, 0x273946, l.rubber, 24)
  l.rod([0, 0.017, -0.06], [0, 0.024, -0.06], 0.053, gray, l.metal, 24)
  l.rod([-0.02, 0, 0], [0.02, 0, 0], 0.008, steel, l.metal)
  l.rod([0, 0.024, -0.06], [0, 0.037, -0.06], 0.01, gold)
  l.finish()
  const caps = []
  // Only the first Niskin bottle fires in this cast. Batch the other 22 open
  // end caps, retaining their named hinges for inspection and alignment.
  const parked = lid.children.map((mesh) => new T.InstancedMesh(mesh.geometry, mesh.material, 22))
  root.add(...parked)
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6,
      r = 0.322,
      at = (y, dr = 0) => radial(a, r + dr, y)
    const shell = i === 0 ? gold : 0x9cafb8
    rod(at(0.51), at(1.038), 0.061, shell, k.paint, 24)
    for (const y of [0.514, 1.031]) {
      rod(at(y - 0.018), at(y + 0.018), 0.065, rubber, k.rubber, 24)
      rod(at(y - 0.019), at(y + 0.019), 0.055, 0x081320, k.rubber, 24)
    }
    for (const y of [0.57, 0.96]) {
      rod(at(y - 0.012), at(y + 0.012), 0.064, steel, metal, 24)
      box(at(y, -0.074), [0.036, 0.036, 0.042], gray, [0, a, 0], metal)
    }
    for (const y of [0.682, 0.937]) rod(at(y - 0.009), at(y + 0.009), 0.062, i === 0 ? red : blue, k.paint, 24)
    rod(at(0.61, 0.058), at(0.61, 0.097), 0.008, ivory)
    rod(at(0.61, 0.098), at(0.57, 0.098), 0.006, ivory)
    rod(at(0.61, 0.102), at(0.631, 0.102), 0.006, red)
    tag(root, String(i + 1).padStart(2, '0'), at(0.835, 0.062), 0.101, a)
    for (const s of [-1, 1]) {
      const cap = i === 0 ? lid.clone() : new T.Group()
      cap.position.fromArray(at(s === 1 ? 1.05 : 0.495, 0.06))
      cap.rotation.order = 'YXZ'
      cap.rotation.y = a
      if (s < 0) cap.rotation.z = pi
      cap.name = '采水瓶 ' + (i + 1) + (s === 1 ? ' 上盖' : ' 下盖')
      if (i === 0) caps.push({ cap, s })
      else {
        cap.rotation.x = s * 1.47
        cap.updateMatrix()
        for (const batch of parked) batch.setMatrixAt(2 * i - (s < 0 ? 2 : 1), cap.matrix)
      }
      root.add(cap)
    }
    // Horizontal runners keep release lines clear of the bottle mouths.
    rod(radial(a, 0.14, 1.189), radial(a, 0.153, 1.219), 0.008, gold, k.paint)
    path(
      [radial(a, 0.15, 1.21), radial(a + 0.18, 0.246, 1.198), radial(a + 0.185, r, 1.144), at(1.048, 0.057)],
      0.002,
      ivory,
    )
  }
  // Horizontal electronics pressure housing with a small pump, sensor ducts and wet connectors.
  for (const x of [-0.19, 0.19]) {
    rod([x, 0.02, -0.371], [x, 0.02, 0.371], 0.013, steel, metal)
    rod([x, 0.04, 0], [x, 0.234, 0], 0.114, gray, metal, 16)
    ring([x, 0.185, 0], 0.123, 0.013, steel, [0, pi / 2, 0], metal)
  }
  rod([-0.34, 0.205, 0], [0.195, 0.205, 0], 0.113, navy, metal, 28)
  for (const x of [-0.338, -0.247, 0.118, 0.194])
    rod([x - 0.009, 0.205, 0], [x + 0.009, 0.205, 0], 0.12, steel, metal, 28)
  for (const y of [0.133, 0.241]) {
    rod([0.2, y, 0.033], [0.395, y, 0.033], 0.033, gray, metal, 16)
    rod([0.3, y, 0.033], [0.423, y, 0.033], 0.019, steel, metal, 12)
    rod([0.424, y, 0.033], [0.44, y, 0.033], 0.013, rubber)
  }
  rod([-0.19, 0.177, 0.175], [0.084, 0.177, 0.175], 0.032, red, metal, 16)
  path(
    [
      [-0.2, 0.177, 0.175],
      [-0.25, 0.177, 0.175],
      [-0.25, 0.252, 0.175],
      [0.18, 0.252, 0.175],
      [0.31, 0.252, 0.085],
      [0.31, 0.241, 0.044],
    ],
    0.009,
    ivory,
  )
  for (let i = 0; i < 3; i++)
    path(
      [
        [-0.34, 0.208, 0.034 * i],
        [-0.37, 0.208, 0.043 * i],
        [-0.34, 0.332, 0.04 * i],
        [-0.11, 0.364, 0.025 * i],
        [-0.11, 0.62, 0.025 * i],
      ],
      0.007,
      rubber,
    )
  tag(root, 'CTD', [-0.065, 0.102, 0.126], 0.143)
  k.finish()
  function close(value) {
    for (const { cap, s } of caps) cap.rotation.x = s * (1 - value) * 1.47
  }
  close(0)
  return { height: 1.416, close }
}

// Sentinel direct-reading head. The four face normals and the animated beam axes
// are both generated from the same 20° convex Janus geometry.
// https://www.teledynemarine.com/en-us/products/SiteAssets/RD%20Instruments/wh_ii_datasheet_04_2023.pdf
export const dopplerAxes = Array.from({ length: 4 }, (_, i) => {
  const a = (i * pi) / 2 + pi / 4,
    tilt = (20 * pi) / 180
  return new T.Vector3(...radial(a, Math.sin(tilt), -Math.cos(tilt)))
})
function current(root) {
  const k = vesselKit(root),
    { rod, path, metal, ring } = k
  rod([0, 0.047, 0], [0, 0.398, 0], 0.104, ivory, k.paint, 48)
  for (const y of [0.05, 0.391]) rod([0, y - 0.018, 0], [0, y + 0.018, 0], 0.114, navy, k.paint, 48)
  for (const y of [0.099, 0.331]) rod([0, y - 0.007, 0], [0, y + 0.007, 0], 0.106, steel, metal, 48)
  rod([0, 0.022, 0], [0, 0.054, 0], 0.032, 0x174885, k.paint, 48, 3.46)
  rod([0, 0.397, 0], [0, 0.42, 0], 0.097, navy, k.paint, 40)
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4
    rod(radial(a, 0.1, 0.395), radial(a, 0.1, 0.414), 0.005, steel, metal, 6)
    rod(radial(a, 0.1, 0.032), radial(a, 0.1, 0.025), 0.005, steel, metal, 6)
  }
  for (const axis of dopplerAxes) {
    const origin = new T.Vector3(axis.x * 0.181, 0.028, axis.z * 0.181)
    const p = (l) => origin.clone().addScaledVector(axis, l).toArray()
    rod(p(-0.025), p(0.013), 0.0465, navy, k.paint, 36)
    rod(p(0.013), p(0.014), 0.042, 0x461b1b, k.rubber, 36)
    rod(p(0.014), p(0.015), 0.0395, 0xa83724, k.paint, 36)
    const edge = new T.Vector3(-axis.z, 0, axis.x).normalize()
    for (const s of [-1, 1]) {
      const loc = (d) =>
        origin
          .clone()
          .addScaledVector(axis, d)
          .addScaledVector(edge, 0.0425 * s)
          .toArray()
      rod(loc(0.012), loc(0.016), 0.0022, steel, metal, 6)
    }
  }
  tag(root, 'ADCP', [0, 0.227, 0.105], 0.119)
  ring([0, 0.434, 0], 0.016, 0.004, steel, [0, pi / 2, 0], metal)
  for (const s of [-1, 1])
    path(
      [
        [s * 0.074, 0.418, 0],
        [s * 0.074, 0.475, 0],
        [s * 0.025, 0.528, 0],
        [s * 0.025, 0.559, 0],
      ],
      0.005,
      gray,
      metal,
    )
  rod([-0.025, 0.552, 0], [0.025, 0.552, 0], 0.006, steel, metal, 12)
  path(
    [
      [0.033, 0.418, 0.025],
      [0.033, 0.466, 0.025],
      [0, 0.518, 0.019],
      [0, 0.573, 0],
    ],
    0.005,
    rubber,
  )
  k.finish()
  return { height: 0.555 }
}

// KC Denmark 13.540 form, 101.6 mm barrel, 1.5 m liner and weight stack.
// The front half of the casing is removable for the section view.
// https://www.kc-denmark.dk/products/sediment-samplers/gravity-corer/gravity-corer-oe101%2C6-mm.aspx
function core(root) {
  const k = vesselKit(root),
    { rod, path, metal, ring } = k
  for (let i = 0; i < 5; i++) {
    const y = 1.612 + i * 0.064
    rod([0, y - 0.031, 0], [0, y + 0.031, 0], 0.128, gray, metal, 32)
    rod([0, y - 0.021, 0], [0, y + 0.021, 0], 0.129, 0x3b5261, metal, 32)
  }
  for (const y of [1.561, 1.927]) {
    rod([0, y - 0.017, 0], [0, y + 0.017, 0], 0.134, gold, k.paint, 40)
    ring([0, y, 0], 0.133, 0.007, gray, across, metal)
  }
  rod([0, 1.51, 0], [0, 2.098, 0], 0.054, steel, metal, 40)
  rod([0, 2.01, 0], [0, 2.092, 0], 0.069, gray, metal, 40)
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3
    path([radial(a, 0.116, 1.52), radial(a, 0.116, 1.974), radial(a, 0.061, 2.117), [0, 2.152, 0]], 0.006, steel, metal)
    rod(radial(a, 0.116, 1.944), radial(a, 0.116, 1.966), 0.011, rubber, metal, 6)
    if (i % 2 === 0) {
      const corners = [radial(a, 0.053, 2.05), radial(a, 0.137, 2.087), radial(a, 0.11, 1.958), radial(a, 0.053, 1.938)]
      k.face(corners, steel, metal)
    }
  }
  ring([0, 2.17, 0], 0.027, 0.007, steel, undefined, metal)
  // Spring fingers let sediment enter on impact and fold across the liner on retrieval.
  const fingers = []
  for (let i = 0; i < 12; i++) {
    const finger = new T.Group()
    finger.position.fromArray(radial((i * pi) / 6, 0.042, 0.024))
    finger.rotation.order = 'YXZ'
    finger.rotation.y = (i * pi) / 6
    const blade = new T.BufferGeometry()
    blade.setAttribute('position', new T.Float32BufferAttribute([-0.011, 0, 0, 0.011, 0, 0, 0, 0.043, 0], 3))
    blade.computeVertexNormals()
    finger.add(new T.Mesh(blade, new T.MeshStandardMaterial({ color: steel, side: T.DoubleSide })))
    fingers.push(finger)
    root.add(finger)
  }
  const cutter = new T.Mesh(
    new T.CylinderGeometry(0.054, 0.045, 0.068, 36, 1, true),
    new T.MeshStandardMaterial({
      color: gray,
      side: T.DoubleSide,
      metalness: 0.5,
      roughness: 0.33,
    }),
  )
  cutter.position.y = 0.034
  root.add(cutter)
  rod([0, 0.068, 0], [0, 0.08, 0], 0.054, gold, k.paint, 32)
  for (let i = 0; i < 16; i++) {
    const a = (i * pi) / 8
    const r = i % 2 === 0 ? 0.01 : 0.006
    k.box(radial(a, 0.052, 0.109), [r, 0.055, 0.004], gray, [0, a, 0], metal)
  }
  for (let i = 1; i <= 14; i++) {
    const y = 0.08 + i * 0.1
    k.box([0.046, y, 0.023], [i % 5 === 0 ? 0.032 : 0.016, 0.004, 0.006], gold)
  }
  const tubeMat = new T.MeshStandardMaterial({ color: 0xabbfc6, roughness: 0.25, metalness: 0.48, side: T.DoubleSide })
  const shell = []
  for (const a of [pi / 2, -pi / 2]) {
    const tube = new T.Mesh(new T.CylinderGeometry(0.0508, 0.0508, 1.5, 30, 1, true, a, pi), tubeMat)
    tube.position.y = 0.83
    root.add(tube)
    shell.push(tube)
  }
  const sample = new T.Group()
  sample.position.y = 0.076
  const layers = []
  const earth = [0x684536, 0xc58144, 0xd7ac72]
  for (let i = 0; i < 3; i++) {
    const layer = new T.Group(),
      c = vesselKit(layer)
    c.rod([0, 0, 0], [0, 1, 0], 0.045, earth[i], c.paint, 32)
    for (let j = 0; j < 5; j++) c.ring([0, 0.12 + j * 0.18, 0], 0.044, 0.0015, j % 2 ? 0x745c44 : 0xe2b273, across)
    c.finish()
    layers.push(layer)
    sample.add(layer)
  }
  root.add(sample)
  tag(root, 'CORE', [0, 1.753, 0.132], 0.173)
  k.finish()
  function fill(length, reveal, catcher = 0) {
    shell[1].visible = length <= 0
    cutter.geometry.setDrawRange(0, length > 0 ? 108 : 216)
    cutter.rotation.y = length > 0 ? pi / 2 : 0
    for (const finger of fingers) finger.rotation.x = -catcher * 1.28
    const column = Math.max(0, length - 0.076)
    sample.visible = column > 0
    const parts = [Math.max(0, column - 0.64), T.MathUtils.clamp(column - 0.3, 0, 0.34), Math.min(column, 0.3)]
    let offset = 0
    for (let i = 0; i < 3; i++) {
      layers[i].position.y = offset
      layers[i].visible = parts[i] > 0
      layers[i].scale.y = Math.max(0.0001, parts[i])
      offset += parts[i]
    }
    sample.position.x = 0.24 * reveal
  }
  fill(0, 0)
  return { height: 2.2, fill }
}
export function instrument(id) {
  const root = new T.Group()
  root.name = { ctd: 'CTD · 12 瓶采水架', current: 'ADCP · 四波束流速计', core: '重力取样器 · 内衬剖面' }[id]
  return { root, ...{ ctd, current, core }[id](root) }
}
