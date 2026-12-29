import { inside } from './grounds.js'

// The playable part of a campus includes a small forecourt outside its gate.
// Keep the fence along the land boundary except where it meets this forecourt.
export const forecourtRadius = 24
export function branchPerimeter({ id, data, stops, gateway }) {
  const [, x, z] = stops[0]
  const ring = data.boundary
  const paths = [], rails = [], gates = []
  let entry, exit
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length]
    const dx = b[0] - a[0], dz = b[1] - a[1], n = dx * dx + dz * dz
    if (!n) continue
    const offset = ((x - a[0]) * dx + (z - a[1]) * dz) / n
    const at = t => [a[0] + t * dx, a[1] + t * dz]
    const [u, v] = at(offset)
    const height = forecourtRadius ** 2 - (u - x) ** 2 - (v - z) ** 2
    const reach = Math.sqrt(Math.max(0, height) / n)
    const start = Math.max(0, offset - reach), end = Math.min(1, offset + reach)
    if (start >= end) {
      paths.push([a, b])
      continue
    }
    if (start > 0) {
      entry = at(start)
      paths.push([a, entry])
    }
    if (end < 1) {
      exit = at(end)
      paths.push([exit, b])
    }
  }
  if (entry && exit) {
    const bearing = ([u, v]) => Math.atan2(v - z, u - x)
    const from = bearing(entry)
    const onCircle = a => [x + forecourtRadius * Math.cos(a), z + forecourtRadius * Math.sin(a)]
    let turn = (bearing(exit) - from + 2 * Math.PI) % (2 * Math.PI)
    if (inside(...onCircle(from + turn / 2), ring)) turn -= 2 * Math.PI
    const count = Math.ceil(Math.abs(turn) * forecourtRadius / 3)
    rails.push(Array.from({length: count + 1}, (_, i) => onCircle(from + turn * i / count)))
  }
  // The named gates are inset from the mapped property line.
  gates.push(gateway ?? (id === 'xixi' ? [[25, 370.2], [65, 367.8]] : [[-412.5, -183], [-409, -153]]))
  return { paths, gates, rails }
}
