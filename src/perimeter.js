import { northPoint } from './northGate.js'

// Preserve both approaches through each gate. The road outside the north
// gate, the south forecourt and the link to Donghai are playable too. Use
// street railings at their outer edges, not a wall through either junction.
export function zhoushanPerimeter(boundary) {
  const west = [-42, 299.43], east = [36, 299.81]
  const northWest = northPoint(-35.79, 0), northEast = northPoint(35.79, 0)
  const eastSouth = [447.9, 29], eastNorth = [447.56, -11]
  const paths = [
    [northWest, ...boundary.slice(12), boundary[0], west, [-42, 288], [-31.12, 288]],
    [[25.12, 288], [36, 288], east, boundary[3], eastSouth, [426, 29]],
    // The north gate is rotated slightly relative to the next survey leg.
    // Turn the last two metres into its end post instead of moving the wall.
    [[426, -11], eastNorth, ...boundary.slice(6, 9), [178.2, -276.37], northEast],
    [[-25, 352], [-70, 352], [-70, 491], [118, 491], [118, 352], [19, 352]],
  ]
  const gates = [
    [[-31.12, 288], [25.12, 288]],
    [northWest, northEast],
    [[426, -11], [426, 29]],
  ]
  const rails = [
    [west, [-42, 331], [-25, 331], [-25, 352]],
    [east, [36, 331], [19, 331], [19, 352]],
    [northPoint(-33, 0), northPoint(-33, -28), northPoint(33, -28), northPoint(33, 0)],
    [eastNorth, eastSouth],
  ]
  return { paths, gates, rails }
}

const iron = 0x31404a, limestone = 0xe2d9c8

// Each path is an open polyline. Ground-level geometry, collisions and
// proximity warnings all come from the same segments. The existing kit
// instances the masonry and ironwork in batches culled by neighbourhood.
export function buildPerimeter(kit, paths, gates = [], rails = [], heightAt) {
  const { brick, stone } = kit
  const box = heightAt
    ? (x, y, z, ...args) => kit.box(x, y + heightAt(x,z), z, ...args)
    : kit.box
  const spans = []
  const pillars = new Set()
  function post(x, z, angle, low) {
    const id = Math.round(x * 100) + ',' + Math.round(z * 100)
    if (pillars.has(id)) return
    pillars.add(id)
    if (low) {
      box(x, 0.57, z, 0.135, 1.21, 0.14, iron, angle)
      box(x, 0.135, z, 0.235, 0.3, 0.24, 0x737b7b, angle)
      box(x, 0.94, z, 0.15, 0.1, 0.157, 0xefaf39, angle)
      return
    }
    box(x, 1.14, z, 0.51, 1.97, 0.52, brick, angle)
    box(x, 0.275, z, 0.61, 0.65, 0.61, stone, angle)
    box(x, 0.62, z, 0.64, 0.085, 0.64, limestone, angle)
    box(x, 2.047, z, 0.565, 0.073, 0.565, 0xb8a997, angle)
    box(x, 2.154, z, 0.684, 0.14, 0.684, limestone, angle)
    box(x, 2.247, z, 0.551, 0.056, 0.551, 0xc2b9ab, angle)
  }
  function span([x, z], [X, Z], low, opening) {
    const length = Math.hypot(X - x, Z - z)
    if (length < 0.001) return
    // Follow the contours instead of drawing a single level beam through a hill.
    if (heightAt && !opening && length > 2.5) {
      const mid = [(x+X)/2, (z+Z)/2]
      if (length > 12 || Math.abs(heightAt(x,z)-heightAt(X,Z)) > .25) {
        span([x,z],mid,low,false)
        span(mid,[X,Z],low,false)
        return
      }
    }
    const dx = (X - x) / length, dz = (Z - z) / length
    const cx = (x + X) / 2, cz = (z + Z) / 2
    spans.push({ x, z, dx, dz, length, cx, cz, w: Math.abs(X - x) / 2, d: Math.abs(Z - z) / 2 })
    if (opening) return
    const angle = Math.atan2(-dz, dx)
    kit.obstacle(cx, cz, length + 0.075, low ? 0.21 : 0.56, angle, (low ? 1.18 : 2.27) + (heightAt?.(cx,cz) ?? 0))
    const count = Math.ceil(length / (low ? 2.9 : 4.65))
    const width = length / count
    for (let i = 0; i <= count; i++) post(x + i * width * dx, z + i * width * dz, angle, low)
    if (low) {
      box(cx, 0.096, cz, length, 0.25, 0.26, stone, angle)
      for (const y of [0.46, 0.73, 1.12]) box(cx, y, cz, length, 0.069, 0.094, iron, angle)
      return
    }
    box(cx, 0.216, cz, length, 0.5, 0.41, stone, angle)
    box(cx, 0.482, cz, length, 0.095, 0.47, 0xc8c0af, angle)
    for (const y of [0.675, 1.6, 1.81]) box(cx, y, cz, length, 0.063, 0.095, iron, angle)
    // Alternate raised pickets, matching the cadence of the north gate.
    const bars = Math.ceil((width - 0.55) / 0.225)
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < bars; j++) {
        const u = width * i + 0.275 + ((j + 0.5) * (width - 0.55)) / bars
        const h = j % 2 ? 1.395 : 1.46
        box(x + dx * u, 0.52 + h / 2, z + dz * u, 0.038, h, 0.049, iron, angle, undefined, false)
      }
    }
  }
  for (const [lines, low, opening] of [[paths, false, false], [rails, true, false], [gates, false, true]])
    for (const line of lines)
      for (let i = 1; i < line.length; i++) span(line[i - 1], line[i], low, opening)
  return function nearEdge(x, z, range = 6) {
    for (const s of spans) {
      if (Math.abs(x - s.cx) > s.w + range || Math.abs(z - s.cz) > s.d + range) continue
      const u = x - s.x, v = z - s.z
      const t = Math.max(0, Math.min(s.length, u * s.dx + v * s.dz))
      if ((u - t * s.dx) ** 2 + (v - t * s.dz) ** 2 <= range * range) return true
    }
    return false
  }
}

// The east roads meet the mapped boundary 24 metres apart. A glazed post
// in the median leaves both lanes and their turn-around apron unobstructed.
export function eastGate(kit) {
  const { box, obstacle, brick, stone, glass, roof, sign } = kit
  const x = 426, z = 9
  obstacle(x, z, 5.68, 4.3, 0, 4.52)
  box(x, 0.16, z, 5.75, 0.36, 4.32, stone)
  box(x, 0.64, z, 5.28, 0.65, 3.95, brick)
  box(x, 1, z, 5.51, 0.12, 4.16, limestone)
  box(x, 1.865, z, 5.23, 1.62, 3.9, glass)
  box(x, 3.04, z, 5.45, 0.82, 4.06, brick)
  box(x, 3.51, z, 6.08, 0.21, 4.52, limestone)
  roof(x, 4, z, 6.92, 5.32, 1.15)
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      box(x + side * 2.625, 1.83, z + i * 0.88, 0.085, 1.69, 0.067, iron)
      box(x + i * 1.22, 1.83, z + side * 1.95, 0.064, 1.69, 0.068, iron)
    }
    box(x + side * 2.77, 3.03, z, 0.12, 0.74, 3.9, 0x153b59)
    sign('东门', x + side * 2.84, 3.11, z, 1.8, 0.46, side * Math.PI / 2, 'white')
    sign('EAST GATE', x + side * 2.84, 2.8, z, 1.74, 0.135, side * Math.PI / 2, 'white')
    const pier = z + side * 20
    obstacle(x, pier, 1.39, 1.39, 0, 3.98)
    box(x, 1.77, pier, 1.15, 3.6, 1.15, brick)
    box(x, 0.38, pier, 1.37, 0.8, 1.37, stone)
    box(x, 3.7, pier, 1.54, 0.28, 1.54, limestone)
    box(x, 3.9, pier, 1.3, 0.14, 1.3, stone)
    for (const end of [-1, 1]) {
      box(x + 2.57 * end, 1.91, z + 1.9 * side, 0.28, 3.12, 0.29, limestone)
      box(x + 0.59 * end, 2.33, pier, 0.12, 1.21, 0.39, iron)
      box(x + 0.66 * end, 2.33, pier, 0.06, 1, 0.29, 0xffe1af)
    }
  }
}
