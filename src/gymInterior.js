import * as T from 'three'
import { canvasMap } from './kit.js'
import { gym } from './gym.js'
import { groundFloor } from './gymFloor.js'

const navy = 0x163c60, blue = 0x255f8d, gold = 0xe7a540, steel = 0x445565, ivory = 0xece7dc
const both = [-1, 1]
const { rise: floor, half, front, back, center } = gym

export function gymScoreboard(scene, court, angle) {
  const texture = canvasMap(1024, 384, () => {})
  const board = new T.Mesh(new T.PlaneGeometry(7.95, 2.98), new T.MeshBasicMaterial({ map: texture, toneMapped: false }))
  board.name = '二楼篮球场 · 计分牌'
  board.position.copy(court.point(0, 4.64, -12.46))
  board.rotation.y = angle
  scene.add(board)
  const g = texture.image.getContext('2d')
  return (points, made, shots, streak) => {
    g.fillStyle = '#0b1622'
    g.fillRect(0, 0, 1024, 384)
    g.fillStyle = '#173f61'
    g.fillRect(10, 10, 1004, 76)
    g.textAlign = 'center'
    g.fillStyle = '#ffdfa0'
    g.font = 'bold 44px Microsoft YaHei'
    g.fillText('舟 山 校 区     /     投 篮 训 练', 512, 63)
    const values = [points, made + ' / ' + shots, streak]
    for (const [i, title] of ['得 分', '命 中', '连 中'].entries()) {
      const x = 512 + (i - 1) * 338
      g.fillStyle = '#bcd6ed'
      g.font = 'bold 40px Microsoft YaHei'
      g.fillText(title, x, 172)
      g.fillStyle = i === 1 ? '#6cdec1' : '#ffc764'
      g.font = 'bold 107px Consolas,monospace'
      g.fillText(values[i], x, 308, 300)
    }
    texture.needsUpdate = true
  }
}

// All components are batched with the existing interior. Only the score display
// changes during play.
export function buildGym(k, m, label) {
  groundFloor(k, m, label)
  const { box: b, obstacle: hit } = k
  const metal = new T.MeshLambertMaterial({ color: steel })
  function strut(x, y, z, endX, endY, endZ, width) {
    if (!k.grouped) return
    const axis = new T.Vector3(endX - x, endY - y, endZ - z)
    const beam = new T.BoxGeometry(width, axis.length(), width)
    beam.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    beam.translate((x + endX) / 2, (y + endY) / 2, (z + endZ) / 2)
    k.grouped(beam, metal, false)
  }
  const { flight, foot, landing, steps, top } = gym
  const tread = flight / steps
  const step = floor / (steps * 2)
  for (const i of [0, 1]) {
    const z = -foot - i * (flight + landing)
    const y = i * floor / 2
    for (let j = 0; j < steps; j++) {
      const level = y + (j + 1) * step
      const nose = z - j * tread
      b(0, level / 2, nose - tread / 2, 4.42, level, tread, 0xc6c1b4)
      b(0, level - 0.028, nose - tread / 2, 4.43, 0.055, tread + 0.024, m.tile)
      b(0, level + 0.002, nose - 0.021, 4.4, 0.005, 0.044, j === 0 || j === steps - 1 ? gold : steel)
    }
    for (const s of both) {
      const x = s * 2.04
      strut(x, y + 1.03, z, x, y + 1.03 + floor / 2, z - flight, 0.073)
      for (let j = 0; j <= steps; j += 3) {
        b(x, y + j * step + 0.51, z - j * tread, 0.05, 1.02, 0.05, steel)
        b(x, y + j * step + 0.31, z - j * tread, 0.058, 0.079, 0.081, m.lit)
      }
    }
  }
  const rest = -foot - flight - landing / 2
  b(0, floor / 4, rest, 4.42, floor / 2, landing, m.tile)
  b(0, floor / 2, -(top + front) / 2, 4.42, floor, front - top, m.wood)
  b(0, 3.9, -foot - 0.095, 4.42, 0.1, 0.24, steel)
  b(0, 6, -foot + 0.1, 4.48, 4.3, 0.2, ivory)
  b(0, 8.19, -(foot + front) / 2, 4.57, 0.22, front - foot + 0.2, ivory)
  for (const s of both) {
    b(s * 2.04, floor / 2 + 1.03, rest, 0.073, 0.073, landing, steel)
    b(s * 2.31, 6.02, -(foot + front) / 2, 0.18, 4.33, front - foot, m.plaster)
    hit(s * 2.31, -(foot + front) / 2, 0.18, front - foot, 0, 8.1)
    b(s * 2.17, 7.88, -(foot + front) / 2, 0.12, 0.1, front - foot, m.lit)
    b(s * 2.17, 7.69, -(foot + front) / 2, 0.12, 0.12, front - foot, navy)
  }
  b(0, 3.38, -foot + 0.03, 4.54, 0.95, 0.22, navy)
  label(0, 3.38, -foot + 0.15, 4.34, 0.84, '↑  二楼篮球场', '2F  /  BASKETBALL', 0, navy)
  label(0, 5.49, -foot - 0.04, 3.76, 0.93, '↓  一楼门厅', '1F  /  LOBBY', Math.PI, navy)
  label(0, 7.49, -front + 0.03, 4.4, 0.95, '2F  ·  篮球场', 'BASKETBALL  COURT', 0, blue)
  label(0, 7.49, -front - 0.35, 4.4, 0.95, '一楼出口  ↓', '1F  /  EXIT', Math.PI, 0x146a58)

  // The middle of the parquet is painted by the shared sports atlas. Its
  // surface sits slightly above this slab to keep the court lines crisp.
  const depth = back - front
  b(0, floor - 0.134, center, 2 * half, 0.24, depth, m.wood)
  b(0, 12.37, center, 2 * half, 0.35, depth, 0xd9d6ca)
  b(0, 8.12, -back + 0.13, 2 * half, 8.22, 0.26, ivory)
  hit(0, -back + 0.13, 2 * half, 0.26, 0, 12.3)
  b(0, 9.52, -front - 0.13, 4.5, 5.08, 0.26, ivory)
  for (const s of both) {
    const wing = half - 2.21
    b(s * (half - wing / 2), 8.12, -front - 0.13, wing, 8.22, 0.26, ivory)
    hit(s * (half - wing / 2), -front - 0.13, wing, 0.26, 0, 12.3)
    b(s * half, 8.12, center, 0.42, 8.22, depth, ivory)
    hit(s * half, center, 0.42, depth, 0, 12.3)
    const near = s * 10.68
    b(near, 5.03, -front - 0.31, 16.8, 2, 0.13, blue)
    b(near, 6.09, -front - 0.33, 16.8, 0.12, 0.14, gold)
    // Padded end walls, wall battens and clerestory windows above the baskets.
    for (let i = -15; i <= 15; i++) b(s * 19.19, 5.15, center + 0.82 * i, 0.22, 2.24, 0.79, navy)
    b(s * 19.12, 6.38, center, 0.23, 0.135, depth, gold)
    for (let i = -4; i <= 4; i++) {
      const z = center + i * 2.75
      b(s * 19.21, 9.51, z, 0.2, 2.73, 2.65, steel)
      for (let j = -1; j <= 1; j++)
        b(s * 19.08, 9.52, z + j * 0.82, 0.088, 2.49, 0.766, m.skyPanel)
      b(s * 19.02, 10.02, z, 0.076, 0.055, 2.52, steel)
      b(s * 19.21, 7.23, z, 0.22, 1.34, 2.65, m.wood)
    }
    label(s * 18.94, 7.2, center, 9.25, 1.28, s > 0 ? '求 是' : '创 新', 'ZHEJIANG  UNIVERSITY', -s * Math.PI / 2, navy)
    label(near, 8.23, -front - 0.29, 9.8, 1.38, '浙江大学   舟山校区', 'ZHOUSHAN  CAMPUS', Math.PI, navy)
    // Sideline benches and a pair of water coolers.
    for (const x of [s * 5.5, s * 11.5]) {
      b(x, floor + 0.44, -17.2, 4.95, 0.11, 0.64, 0xdea464)
      b(x, floor + 0.8, -16.92, 4.95, 0.51, 0.08, 0xdea464)
      for (const a of [-2.2, 0, 2.2]) b(x + a, floor + 0.21, -17.2, 0.092, 0.42, 0.54, steel)
      hit(x, -17.2, 4.95, 0.66, 0, floor + 1.08)
    }
    b(s * 15, floor + 0.48, -17.2, 0.61, 0.96, 0.61, ivory)
    k.cylinder(s * 15, floor + 1.23, -17.2, 0.208, 0.21, 0.54, 0x679abb)
    hit(s * 15, -17.2, 0.61, 0.61, 0, floor + 1.52)
  }
  // Five blocks of bleachers with contrasting stair aisles.
  for (let row = 0; row < 4; row++) {
    const z = -37.61 - row * 0.89, y = floor + 0.35 * row
    b(0, (y + floor) / 2, z, 37, y - floor + 0.09, 0.91, 0xa1a7a7)
    b(0, y, z + 0.46, 37, 0.077, 0.058, gold)
    for (let block = -2; block <= 2; block++) {
      const u = block * 7.2
      b(u, y + 0.25, z, 6.11, 0.21, 0.25, steel)
      for (let i = 0; i < 10; i++) {
        const x = u + (i - 4.5) * 0.61
        const col = row === 2 ? 0xe0a14c : (block + row) % 2 ? 0x3779a9 : 0x22517c
        b(x, y + 0.38, z, 0.55, 0.11, 0.51, col)
        b(x, y + 0.64, z - 0.213, 0.55, 0.5, 0.09, col)
      }
    }
  }
  hit(0, -38.98, 37, 3.7, 0, floor + 2.1)
  b(0, floor + 4.64, -40.88, 8.26, 3.3, 0.26, steel)
  for (let i = -15; i <= 15; i++) {
    if (Math.abs(i) <= 3) continue
    b(i * 1.2, 8.61, -40.92, 1.15, 4.83, 0.19, i % 3 ? m.wood : navy)
  }
  for (const s of both) label(s * 10.9, 8.92, -40.77, 8.7, 1.53, '浙 江 大 学', 'ZHEJIANG  UNIVERSITY', 0, blue)
  // Open steel trusses and strip lights above the maximum shot arc.
  for (let i = -3; i <= 3; i++) {
    const z = center + i * 4
    for (const y of [11.36, 12.11]) b(0, y, z, 38.5, 0.15, 0.16, steel)
    for (let j = -12; j < 12; j++)
      strut(j * 1.6, j % 2 ? 11.36 : 12.11, z, (j + 1) * 1.6, j % 2 ? 12.11 : 11.36, z, 0.075)
    for (let j = -3; j <= 3; j++) {
      b(j * 5.6, 11.21, z, 2.86, 0.14, 0.71, steel)
      b(j * 5.6, 11.12, z, 2.75, 0.058, 0.64, m.lit)
    }
  }
}
