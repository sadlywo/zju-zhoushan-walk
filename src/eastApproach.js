import * as T from 'three'

export function eastApproach({ box: B, sign, stone, obstacle, grouped }, z, libraryHeight) {
  const brass = 0xc59c61,
    basalt = 0x5a6060,
    iron = 0x22393f,
    cream = 0xe5ded0
  const copper = new T.MeshStandardMaterial({ color: brass, metalness: 0.5, roughness: 0.44 })
  const start = 37.6,
    pitch = 0.36,
    mid = start + 14 * pitch,
    lower = 49.8 - 14 * pitch

  function tread(a, b, n) {
    const cx = (a + b) * 0.5,
      y = libraryHeight(cx, z),
      depth = b - a
    B(cx, y * 0.5 - 0.039, z, depth, y - 0.078, 10.5, basalt)
    B(cx, y - 0.04, z, depth - 0.002, 0.08, 10.5, stone)
    for (let i = -2; i <= 2; i++) B(cx, y + 0.001, z + i * 1.92, 0.998 * depth, 0.003, 0.013, basalt)
    if (n) {
      B(b - 0.01, y - 0.042, z, 0.019, 0.072, 10.5, cream)
      for (const t of [0.048, 0.08]) B(b - t, y + 0.002, z, 0.013, 0.004, 10.5, basalt)
    } else {
      for (let i = 1; i < depth; i++) B(a + i, y + 0.001, z, 0.013, 0.003, 10.51, basalt)
    }
  }
  tread(32.5, start, false)
  tread(mid, lower, false)
  for (const x of [start, lower]) for (let j = 0; j < 14; j++) tread(x + j * pitch, x + (j + 1) * pitch, true)
  for (const side of [-1, 1]) {
    const edge = z + 5.55 * side
    obstacle(41.15, edge, 0.74, 17.32, Math.PI / 2, 5.35)
    const rail = edge - side * 0.31
    for (const [a, b, u, v] of [
      [32.5, start, 4.2, 4.2],
      [start, mid, 4.2, 2.1115],
      [mid, lower, 2.1115, 2.1115],
      [lower, 49.8, 2.1115, 0.023],
    ]) {
      const length = b - a
      const n = Math.ceil(length / 0.38)
      for (let i = 0; i < n; i++) {
        const x = a + (length * (i + 0.5)) / n
        const h = u + ((v - u) * (i + 0.5)) / n
        B(x, (h + 0.26) / 2, edge, length / n + 0.003, h + 0.26, 0.7, stone)
        B(x, h + 0.29, edge, length / n + 0.013, 0.075, 0.78, cream)
      }
      const steps = Math.ceil(length / 1.45)
      for (let j = 0; j <= steps; j++) {
        const f = j / steps,
          y = u + (v - u) * f,
          x = a + length * f
        B(x, y + 0.66, rail, 0.056, 0.79, 0.056, iron)
        B(x, y + 0.39, rail, 0.13, 0.13, 0.12, brass)
        B(x, y + 0.51, edge - side * 0.359, 0.145, 0.1, 0.07, 0xffeab6)
      }
      for (const offset of [0.62, 1.05]) {
        const geo = new T.CylinderGeometry(0.038, 0.038, Math.hypot(length, u - v), 10)
        geo.rotateZ(Math.atan2(-length, v - u))
        grouped(geo.translate((a + b) / 2, offset + (u + v) / 2, rail), copper)
      }
    }
    B(49.46, 0.65, edge, 0.814, 1.3, 0.83, stone)
    B(49.46, 1.37, edge, 0.78, 0.14, 0.794, 0xffdb8a)
    B(49.46, 1.49, edge, 0.9, 0.098, 0.9, iron)
    const w = z + side * 4.37
    for (let i = 0; i < 6; i++) {
      const x = 17.2 + 2.8 * i
      B(x, 6.15, w, 0.441, 3.91, 0.289, 0x8f604c)
      B(x, 4.48, w, 0.554, 0.56, 0.404, basalt)
      B(x, 7.25, w - side * 0.17, 0.146, 1.21, 0.107, 0xffdb91)
      B(x, 8, z, 0.277, 0.27, 8.7, basalt)
      B(x, 7.84, z, 0.115, 0.045, 5.17, 0xffe0a2)
    }
  }
  B(24, 4.183, z, 15.99, 0.052, 8.68, stone)
  B(32.69, 7.655, z, 0.31, 1.033, 8.96, iron)
  sign('图书馆', 32.86, 7.71, z, 4.35, 0.78, Math.PI / 2, 'gold')
  B(33.62, 8.228, z, 3.14, 0.16, 10.4, basalt)
  B(35.2, 8.234, z, 0.07, 0.12, 10.4, brass)
  const front = 50.26
  for (const side of [-1, 1]) {
    const edge = z + side * 6.52
    B(front, 1.22, edge, 0.112, 2.44, 0.112, iron)
    B(front, 2, edge, 0.166, 0.766, 4.38, 0x164552)
    sign(side > 0 ? '← 智海楼' : '麦斯威咖啡 →', front + 0.09, 2, edge, 3.84, 0.426, Math.PI / 2, 'white')
    obstacle(front, edge, 0.17, 0.17, 0, 2.4)
  }
}
