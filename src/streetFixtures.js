import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const dark = 0x283036,
  steel = 0x808b8e,
  zinc = 0xc0c1bc,
  cream = 0xece4d6

// All colours are baked into the shared prototype. A complete fixture takes
// one draw for every visible instance, with no external textures.
function assembly() {
  const parts = []
  function paint(geometry, hex) {
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    const c = new T.Color(hex)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geometry)
    return geometry
  }
  function box(x, y, z, w, h, d, c, roll = 0) {
    paint(new T.BoxGeometry(w, h, d).rotateZ(roll).translate(x, y, z), c)
  }
  function disc(x, y, z, r, h, c, n = 18) {
    paint(new T.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2).translate(x, y, z), c)
  }
  function bend(points, r, c) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    paint(new T.TubeGeometry(curve, points.length * 2, r, 6), c)
  }
  const finish = () => mergeGeometries(parts)
  return { paint, box, disc, bend, finish }
}

function acUnit() {
  const { box, disc, bend, paint, finish } = assembly()
  for (const s of [-1, 1]) {
    box(s * 0.345, -0.174, -0.07, 0.047, 0.42, 0.046, steel)
    box(s * 0.345, -0.33, 0.136, 0.044, 0.046, 0.461, zinc)
    box(s * 0.345, -0.29, 0.164, 0.081, 0.035, 0.243, dark)
  }
  box(0, 0, 0.166, 0.939, 0.558, 0.332, 0xb8bcba)
  box(0, 0.268, 0.185, 0.969, 0.043, 0.375, cream)
  box(0, 0.003, 0.337, 0.927, 0.528, 0.024, cream)
  disc(-0.154, 0, 0.354, 0.242, 0.016, dark, 30)
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5
    box(-0.154 + Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0.366, 0.162, 0.066, 0.01, 0x545d60, a - 0.26)
  }
  disc(-0.154, 0, 0.381, 0.052, 0.036, steel)
  for (const r of [0.237, 0.172, 0.104]) paint(new T.TorusGeometry(r, 0.005, 4, 22).translate(-0.154, 0, 0.386), zinc)
  for (let j = 0; j < 6; j++) box(-0.154, 0, 0.393, 0.476, 0.007, 0.008, zinc, (Math.PI * j) / 6)
  for (let i = 0; i < 7; i++) box(0.293, -0.204 + i * 0.032, 0.352, 0.228, 0.014, 0.009, steel)
  box(0.29, 0.145, 0.358, 0.201, 0.056, 0.02, 0x27647d)
  box(0.29, 0.08, 0.356, 0.201, 0.018, 0.013, 0xb39279)
  bend(
    [
      [0.452, -0.18, 0.203],
      [0.577, -0.182, 0.185],
      [0.585, -0.032, 0.018],
      [0.552, 0.37, -0.12],
    ],
    0.022,
    cream,
  )
  return finish()
}

// Sixteen-metre nominal pipe. The rain head and clamps follow the eave.
function downpipe() {
  const { box, bend, paint, finish } = assembly()
  const copper = 0x736457
  paint(new T.CylinderGeometry(0.072, 0.072, 15.16, 10).translate(0, 8, 0.12), copper)
  bend(
    [
      [0, 0.5, 0.12],
      [0, 0.347, 0.139],
      [0, 0.211, 0.29],
      [0, 0.177, 0.389],
    ],
    0.073,
    copper,
  )
  box(0, 15.76, 0.136, 0.34, 0.382, 0.354, copper)
  box(0, 15.944, 0.136, 0.413, 0.091, 0.406, 0xb8aa90)
  for (let j = 0; j < 6; j++) {
    const y = 0.79 + j * 2.846
    paint(new T.CylinderGeometry(0.089, 0.089, 0.067, 8).translate(0, y, 0.12), 0x423731)
    box(0, y, -0.072, 0.212, 0.053, 0.308, steel)
  }
  return finish()
}

// Normalised opening. The middle mullion and transom exist on the shell.
function casement() {
  const { box, finish } = assembly()
  for (const s of [-1, 1]) {
    box(0.478 * s, 0, 0, 0.02, 0.994, 0.058, 0x574b44)
    box(0.469 * s, 0, 0.032, 0.006, 0.992, 0.012, 0xc3b9a9)
    box(0, 0.479 * s, 0, 0.964, 0.026, 0.055, dark)
    box(s * 0.247, -0.125, 0.002, 0.014, 0.68, 0.052, 0x3e3835)
    box(s * 0.364, -0.116, 0.009, 0.216, 0.012, 0.05, 0x584f48)
    box(s * 0.228, -0.033, 0.044, 0.019, 0.016, 0.046, zinc)
    box(s * 0.228, -0.058, 0.065, 0.008, 0.067, 0.026, cream)
  }
  return finish()
}

function fireCabinet() {
  const { box, disc, bend, paint, finish } = assembly()
  const red = 0xb62219,
    light = 0xf9ece0
  box(0, 0, 0, 0.595, 0.842, 0.233, red)
  box(0, -0.057, 0.126, 0.519, 0.644, 0.038, 0x453639)
  for (const s of [-1, 1]) {
    box(0.271 * s, -0.051, 0.154, 0.018, 0.656, 0.019, 0xf65335)
    box(0.232 * s, -0.292, 0.188, 0.026, 0.113, 0.038, zinc)
  }
  // Hose reel, valve, nozzle and cylinder sit forward of the recess.
  for (const radius of [0.203, 0.177, 0.151, 0.125])
    paint(new T.TorusGeometry(radius, 0.0135, 5, 24).translate(0, 0.031, 0.166), 0xe5dbc1)
  disc(0, 0.031, 0.173, 0.071, 0.056, red)
  disc(0, 0.031, 0.203, 0.025, 0.018, zinc)
  bend(
    [
      [-0.047, -0.122, 0.19],
      [-0.178, -0.193, 0.185],
      [-0.153, -0.319, 0.174],
      [0.003, -0.321, 0.17],
    ],
    0.015,
    light,
  )
  box(0.075, -0.32, 0.186, 0.165, 0.041, 0.046, steel)
  box(0.144, -0.32, 0.185, 0.048, 0.058, 0.068, dark)
  for (let i = -2; i <= 2; i++) box(i * 0.057, 0.341, 0.13, 0.029, 0.078, 0.013, light, -0.49)
  box(0, 0.432, 0.013, 0.643, 0.031, 0.314, 0x8a251e)
  return finish()
}

function wallLight() {
  const { box, finish } = assembly()
  box(0, 0, 0.04, 0.19, 0.291, 0.132, dark)
  for (const s of [-1, 1]) box(0, 0.154 * s, 0.047, 0.225, 0.033, 0.17, steel)
  box(0, 0, 0.114, 0.161, 0.105, 0.053, 0xc6b598)
  return finish()
}

function manhole() {
  const { paint, disc, box, finish } = assembly()
  disc(0, 0, 0, 0.418, 0.012, 0x474444, 40)
  disc(0, 0, 0.007, 0.377, 0.003, dark, 40)
  disc(0, 0, 0.009, 0.358, 0.004, 0x555659, 40)
  for (const radius of [0.12, 0.34, 0.389])
    paint(new T.TorusGeometry(radius, 0.008, 4, 36).scale(1, 1, 0.51).translate(0, 0, 0.012), steel)
  for (let j = 0; j < 24; j++) {
    const a = (Math.PI * j) / 12
    for (const r of [0.162, 0.259]) {
      box(r * Math.cos(a), r * Math.sin(a), 0.014, 0.065, 0.014, 0.006, 0x787776, a + 0.42)
    }
    if (j % 6 === 0) disc(0.365 * Math.cos(a), 0.365 * Math.sin(a), 0.014, 0.014, 0.008, zinc, 6)
  }
  for (const s of [-1, 1]) {
    box(s * 0.287, 0, 0.017, 0.034, 0.076, 0.008, dark)
    box(0, 0.029 * s, 0.014, 0.152, 0.008, 0.006, steel)
  }
  // Raised 井 motif, upright in the local direction of travel.
  for (const s of [-1, 1]) box(0.025 * s, 0, 0.015, 0.013, 0.064, 0.009, zinc)
  box(0, 0, 0.015, 0.101, 0.013, 0.009, zinc)
  return finish().rotateX(-Math.PI / 2)
}

function grate() {
  const { box, finish } = assembly()
  box(0, 0.004, 0, 0.351, 0.009, 0.676, 0x242928)
  for (const s of [-1, 1]) box(0.163 * s, 0.011, 0, 0.024, 0.013, 0.676, steel)
  for (let j = -6; j <= 6; j++) box(0, 0.011, j * 0.054, 0.311, 0.013, 0.031, 0x737979)
  box(0, 0.012, 0, 0.026, 0.016, 0.676, steel)
  return finish()
}

// Chamfered tactile guide bars and raised attention studs, laid flush with
// pavement grade. Different tiles keep the texture clear at walking height.
function tile(stop) {
  const { box, paint, finish } = assembly()
  box(0, 0.003, 0, 0.314, 0.006, 0.314, 0xc99749)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.074
    if (stop)
      for (let j = 0; j < 4; j++)
        paint(new T.CylinderGeometry(0.014, 0.02, 0.01, 6).translate(x, 0.011, (j - 1.5) * 0.074), 0xe9b755)
    else box(x, 0.011, 0, 0.036, 0.01, 0.277, 0xe9b755)
  }
  return finish()
}

function leaf() {
  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0.005, 0.062, -0.026, 0.009, 0.017, -0.016, 0.004, -0.027, 0, 0.014, -0.071, 0.015, 0.007, -0.026, 0.028,
        0.012, 0.017, 0, 0.002, 0, 0.003, 0.005, 0.079,
      ],
      3,
    ),
  )
  g.setIndex([0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0, 0, 5, 7])
  g.computeVertexNormals()
  return g
}

export function streetFixtures() {
  const painted = new T.MeshLambertMaterial({ vertexColors: true })
  const warm = new T.MeshLambertMaterial({ color: 0xffe4ba, emissive: 0xffca7d, emissiveIntensity: 0 })
  return {
    ac: [acUnit(), painted],
    rainPipe: [downpipe(), painted],
    frame: [casement(), painted],
    fire: [fireCabinet(), painted],
    sconce: [wallLight(), painted],
    light: [new T.BoxGeometry(0.149, 0.082, 0.047), warm],
    access: [manhole(), painted],
    grate: [grate(), painted],
    guide: [tile(false), painted],
    attention: [tile(true), painted],
    leaf: [leaf(), new T.MeshLambertMaterial({ side: T.DoubleSide })],
  }
}
