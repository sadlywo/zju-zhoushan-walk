import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// No texture or second download. Keep the same silhouette, markings and
// animation controls on slow connections and when the GLB is unavailable.
export function previewCat(breed, coat, fullness, shade) {
  const root = new T.Group()
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.79 })
  const colors = [
    [0xdf8e37, 0xa3511e, 0x96bd64],
    [0xb5aa9c, 0x504a43, 0xdead4c],
    [0x39353d, 0x28262a, 0x81c5a2],
    [0xf5ecdc, 0xe78f36, 0xdab249],
    [0xe5cfb1, 0x574139, 0x72c9ea],
  ]
  const [fur, dark, iris] = colors[coat]
  const ivory = 0xf8efe2
  const mask = coat === 4 ? dark : fur
  const muzzle = coat === 4 ? 0x826557 : ivory
  const white = coat === 1 ? fur : coat === 4 ? dark : ivory
  const tone = new T.Color()
  let parts = []
  function paint(g, color) {
    const p = g.attributes.position
    const c = new T.BufferAttribute(new Float32Array(3 * p.count), 3)
    for (let i = 0; i < p.count; i++) {
      if (typeof color === 'function') tone.set(color(p.getX(i), p.getY(i), p.getZ(i)))
      else tone.set(color)
      c.setXYZ(i, tone.r, tone.g, tone.b)
    }
    g.setAttribute('color', c)
    parts.push(g)
  }
  function oval(x, y, z, w, h, d, color, tilt = 0, n = 12) {
    paint(
      new T.SphereGeometry(1, n, n * 0.7).scale(w, h, d).rotateZ(tilt).translate(x, y, z),
      color,
    )
  }
  function line(points, r, color, n = 5) {
    const curve = new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a)))
    paint(new T.TubeGeometry(curve, n, r, 6), color)
  }
  function finish(parent) {
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    parts = []
    return mesh
  }
  const { sin, cos } = Math
  const size = [1, 1.15, 0.89, 1.16][breed]
  const width = (0.075 + 0.032 * fullness) * size
  const rise = [0, 0.004, 0.009, 0.019][breed]
  const height = 0.196 + rise
  const band = (x, y, z) => {
    if (coat < 2 && cos(92 * z + 4 * sin(y * 12) + 11 * x) > 0.25) return dark
    if (coat === 3) {
      const spot = sin(x * 39 + y * 23) + sin(z * 57 + y * 11)
      if (Math.abs(spot) > 0.75) return spot > 0 ? dark : 0x423b3d
    }
    return fur
  }
  oval(0, height - 0.014 * fullness, 0, width, 0.085 + 0.028 * fullness, 0.2, band, 0, 72)
  oval(
    0,
    height + 0.034,
    -0.133,
    width * 0.89,
    0.091,
    0.081,
    (x, y, z) => (z < -0.173 && coat !== 4 ? white : band(x, y, z)),
    0,
    24,
  )
  finish(root)
  const headWidth = size * (1 + fullness * 0.046)
  oval(
    0,
    0,
    0,
    0.076,
    0.066,
    0.068,
    (x, y, z) => {
      if (coat === 4) return z < -0.03 ? mask : fur
      if (Math.abs(x) < 0.011 - 0.36 * y || y < -0.023) return white
      if (coat < 2 && y > 0.024 && cos(274 * x) > 0.35) return dark
      return coat === 3 && x < -0.01 ? 0x413841 : mask
    },
    0,
    36,
  )
  for (const side of [-1, 1]) {
    const ear = [0.075, 0.062, 0.094, 0.103][breed]
    for (const inside of [false, true]) {
      const r = inside ? 0.02 : 0.031
      const g = new T.ConeGeometry(r, ear * (inside ? 0.73 : 1), 12)
      g.scale(1, 1, inside ? 0.39 : 0.68)
        .rotateX(inside ? 0.17 : 0)
        .rotateZ(-side * 0.28)
      paint(
        g.translate(side * 0.048, 0.028 + ear / 2, inside ? -0.021 : -0.012),
        inside ? 0xd68c80 : mask,
      )
    }
    oval(side * 0.014, -0.024, -0.057, 0.022, 0.014, 0.019, muzzle)
    for (let j = -1; j <= 1; j++) {
      const y = -0.024 + j * 0.003
      line(
        [
          [0.021 * side, y, -0.073],
          [side * 0.057, y + j * 0.006, -0.082],
          [side * 0.111, y + j * 0.013 - 0.009, -0.064],
        ],
        0.00035,
        ivory,
      )
    }
    line(
      [
        [0, -0.029, -0.076],
        [side * 0.007, -0.033, -0.075],
        [side * 0.014, -0.031, -0.073],
      ],
      0.00088,
      0x703733,
    )
    line(
      [
        [0.014 * side, 0.004, -0.067],
        [side * 0.029, 0.009, -0.064],
        [side * 0.044, 0.007, -0.056],
      ],
      0.00115,
      0x25151d,
    )
  }
  oval(0, -0.018, -0.076, 0.0085, 0.005, 0.004, coat === 4 ? 0x392823 : 0xc77175)
  line(
    [
      [0, -0.02, -0.077],
      [0, -0.024, -0.077],
      [0, -0.029, -0.076],
    ],
    0.00085,
    0x703733,
  )
  const head = finish(root)
  head.scale.x = headWidth
  head.position.set(0, 0.292 + rise, -0.211)
  for (const side of [-1, 1]) {
    const x = side * 0.029
    oval(x, 0, 0, 0.017, 0.014, 0.007, 0x221f22, side * 0.14, 20)
    oval(x, 0, -0.002, 0.015, 0.012, 0.006, iris, side * 0.14, 20)
    oval(x, 0, -0.007, 0.006, 0.011, 0.002, 0x171a1f)
    oval(x + 0.003, 0.005, -0.009, 0.0023, 0.0023, 0.001, 0xffffff)
  }
  const eyes = finish(head)
  const points = eyes.geometry.attributes.position
  for (let i = 0; i < points.count; i++) {
    const surface = 0.068 * Math.sqrt(1 - (points.getX(i) / 0.076) ** 2)
    points.setZ(i, points.getZ(i) - surface)
  }
  eyes.geometry.computeVertexNormals()
  eyes.position.y = 0.005
  const legs = []
  for (const s of [-1, 1]) {
    for (const v of [-1, 1]) {
      oval(0, -0.061, 0, 0.031, 0.096, v > 0 ? 0.044 : 0.031, fur)
      oval(0, 0.054 - height, 0, 0.019, 0.052, 0.02, mask)
      oval(0, 0.018 - height, -0.009, 0.023, 0.018, 0.032, white)
      const leg = finish(root)
      leg.position.set(s * 0.044 * size, height, v * 0.119)
      legs.push(leg)
    }
  }
  const brush = breed === 3 ? 0.026 : 0.017
  line(
    [
      [0, 0, 0],
      [0, 0.044, 0.105],
      [0, 0.14, 0.149],
      [0, 0.218, 0.122],
    ],
    brush,
    coat === 4 ? dark : band,
    22,
  )
  oval(0, 0.218, 0.122, brush, brush, brush, mask)
  const tail = finish(root)
  tail.position.set(0, height + 0.025, 0.155)
  root.add(shade.clone())
  let time = 1 + Math.random()
  function animate(dt, pace = 0, pet = 0) {
    time += dt
    head.rotation.set(0.18 * pet, 0.12 * sin(time), 0.18 * pet * sin(time * 4))
    const close = Math.max(pet, Math.max(0, cos(time * 1.9)) ** 48)
    eyes.scale.y = 1 - 0.91 * close
    eyes.visible = close < 0.8
    tail.rotation.z = 0.46 * sin(time * 2)
    legs.forEach((leg, i) => {
      const phase = time * 14.5 + (i * Math.PI) / 2
      leg.rotation.x = 0.35 * pace * sin(phase)
      leg.position.y = height * cos(leg.rotation.x) + 0.032 * pace * Math.max(0, cos(phase))
    })
  }
  function dispose() {
    root.removeFromParent()
    root.traverse((o) => {
      if (o.material === material) o.geometry.dispose()
    })
    material.dispose()
  }
  return { root, animate, dispose }
}
