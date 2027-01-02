import * as T from 'three'
// Factory finishes are kept by vertex index so even a repeated repaint can
// restore the precise original colour of every spoke and seat insert.
export const catalogue = [
  [
    '车漆',
    [
      ['海湾蓝', 0, 0x1268d9],
      ['珊瑚红', 12, 0xce3026],
      ['极地白', 14, 0xdadfd9],
      ['松柏绿', 16, 0x075448],
    ],
  ],
  [
    '轮毂',
    [
      ['原厂双色', 0],
      ['香槟锻金', 9, 0xedb66e],
      ['哑光钛灰', 7, 0x6f757e],
    ],
  ],
  [
    '尾翼',
    [
      ['原装', 0],
      ['碳纤尾翼', 15],
    ],
  ],
  [
    '内饰',
    [
      ['浅沙皮革', 0, 0xd0b48d],
      ['酒红座舱', 8, 0xb62228],
      ['午夜蓝', 8, 0x183a69],
    ],
  ],
  [
    '调校',
    [
      ['原厂', 0],
      ['运动调校', 24],
    ],
  ],
]
export function m4Config(input) {
  return catalogue.map(([, a], i) => (Number.isInteger(input?.[i]) && a[input[i]] ? input[i] : 0))
}
// Replica bindings are held outside Object3D.userData. Three clones that
// field via JSON, which would otherwise duplicate the workshop's vertex lists.
const workshops = new WeakMap()
export function replicaWorkshop(original, replica) {
  return workshops.get(original)?.(replica)
}
function applySurfaces(surfaces, ids) {
  for (const { id, attr, coords, source } of surfaces || []) {
    const v = ids[id] ? new T.Color(catalogue[id][1][ids[id]][2]) : null
    for (let i = 0; i < coords.length; i++) {
      if (v) attr.setXYZ(coords[i], v.r, v.g, v.b)
      else attr.setXYZ(coords[i], source[i * 3], source[i * 3 + 1], source[i * 3 + 2])
    }
    attr.needsUpdate = true
  }
}

export function makeWorkshop(root, car, m, wheels) {
  const factoryPaint = car.paint
  let surfaces
  const wing = new T.Group()
  wing.name = 'M4 / Track wing'
  const carbon = new T.MeshStandardMaterial({ color: 0x1e2834, roughness: 0.35, metalness: 0.58 })
  function part(x, y, z, w, h, d, rot = 0) {
    const box = new T.Mesh(new T.BoxGeometry(w, h, d), carbon)
    box.rotation.x = rot
    box.position.set(x, y, z)
    wing.add(box)
  }
  for (const side of [-1, 1]) {
    part(0.57 * side, 1.032, -1.972, 0.038, 0.319, 0.085, -0.43)
    part(0.883 * side, 1.19, -2.055, 0.026, 0.107, 0.346, 0.083)
  }
  part(0, 1.18, -2.042, 1.769, 0.042, 0.262, 0.111)
  part(0, 1.208, -2.179, 1.737, 0.029, 0.039)
  wing.visible = false
  root.add(wing)
  function collect() {
    const list = []
    function match(o, colors, id) {
      const attr = o.geometry.attributes.color
      const palette = colors.map((hex) => new T.Color(hex))
      const coords = [],
        source = [],
        c = new T.Color()
      for (let i = 0; i < attr.count; i++) {
        c.fromBufferAttribute(attr, i)
        if (palette.some((v) => Math.abs(v.r - c.r) + Math.abs(v.g - c.g) + Math.abs(v.b - c.b) < 0.00002)) {
          coords.push(i)
          source.push(c.r, c.g, c.b)
        }
      }
      if (coords.length) list.push({ obj: o, attr, id, coords, source })
    }
    for (const obj of root.children) {
      if (obj.material === m.paint) match(obj, [factoryPaint], 0)
      if (obj.material === m.trim) match(obj, [0xd0b48d], 3)
    }
    for (const { rim } of wheels)
      for (const o of rim.children) if (o.material === m.trim) match(o, [0x313944, 0xb3b8be, 0xbfcad4, 0x303744], 1)
    return list
  }
  function set(values) {
    const ids = m4Config(values)
    if (ids[0] || ids[1] || ids[3]) surfaces ??= collect()
    applySurfaces(surfaces, ids)
    car.upgrades = ids
    car.paint = ids[0] ? catalogue[0][1][ids[0]][2] : factoryPaint
    wing.visible = !!ids[2]
    car.sport = !!ids[4]
  }
  workshops.set(root, (replica) => {
    // Clone only writable colour buffers. Body panels, wheel positions and
    // immutable factory colours are shared by all seven possible peers.
    surfaces ??= collect()
    const nodes = new Map(),
      list = []
    replica.traverse((o) => list.push(o))
    let ix = 0
    const materials = new Map()
    const lamps = [m.glass, m.stop, m.turn[-1], m.turn[1]]
    root.traverse((o) => {
      const clone = list[ix++]
      nodes.set(o, clone)
      if (o.material && lamps.includes(o.material)) {
        if (!materials.has(o.material)) materials.set(o.material, o.material.clone())
        clone.material = materials.get(o.material)
      }
    })
    const remote = surfaces.map((entry) => {
      const obj = nodes.get(entry.obj)
      const shared = obj.geometry
      const geometry = new T.BufferGeometry()
      geometry.index = shared.index
      geometry.attributes = { ...shared.attributes, color: entry.attr.clone() }
      geometry.groups = shared.groups
      geometry.boundingBox = shared.boundingBox
      geometry.boundingSphere = shared.boundingSphere
      obj.geometry = geometry
      return { ...entry, attr: geometry.attributes.color }
    })
    const hubs = wheels.map(({ hub, rim, front }) => ({ hub: nodes.get(hub), rim: nodes.get(rim), front }))
    const steering = replica.getObjectByName('Steering')
    const pane = materials.get(m.glass)
    if (pane) pane.opacity = 0.472
    let key = ''
    return (state) => {
      const ids = m4Config(state.upgrades)
      if (!state.upgrades)
        ids[0] = Math.max(
          0,
          catalogue[0][1].findIndex(([, , paint]) => paint === state.paint),
        )
      const version = ids.join('-')
      if (key !== version) {
        applySurfaces(remote, ids)
        nodes.get(wing).visible = !!ids[2]
        key = version
      }
      for (const { hub, rim, front } of hubs) {
        hub.rotation.y = front ? state.steer : 0
        rim.rotation.x = state.spin
      }
      if (steering) steering.rotation.z = state.steer * 2.18
      materials.get(m.stop)?.color.setHex(state.brake ? 0xff3943 : 0xaf0924)
      for (const s of [-1, 1])
        materials
          .get(m.turn[s])
          ?.color.setHex(state.signal === s && performance.now() % 1000 < 500 ? 0xff9815 : 0xcfeaff)
    }
  })
  return { root, set }
}

export function partsBook(student, storage) {
  const key = 'zhoushan.m4.1'
  let old
  try {
    old = JSON.parse(storage?.getItem(key))
  } catch {}
  const owned = new Set(Array.isArray(old?.owned) ? old.owned : [])
  let current = m4Config(old?.current)
  const cost = (i, j) => (owned.has(i + '-' + j) ? 0 : catalogue[i][1][j][1])
  function quote(a) {
    return m4Config(a).reduce((t, j, i) => t + cost(i, j), 0)
  }
  function install(a) {
    const config = m4Config(a),
      price = quote(config)
    if (price && !student.pay('M4 改装', price)) return false
    current = config
    current.forEach((v, i) => owned.add(i + '-' + v))
    try {
      storage?.setItem(key, JSON.stringify({ owned: [...owned], current }))
    } catch {}
    return true
  }
  return {
    cost,
    quote,
    install,
    get current() {
      return [...current]
    },
  }
}
