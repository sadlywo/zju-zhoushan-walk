import { inside } from '../grounds.js'
import { forecourtRadius } from '../branchPerimeter.js'
import { tennisCourt } from '../tennisMatch.js'

export function mapFrame(points) {
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1])
  const left = Math.min(...xs),
    right = Math.max(...xs)
  const top = Math.min(...zs),
    bottom = Math.max(...zs)
  return {
    left,
    right,
    top,
    bottom,
    x: (left + right) / 2,
    z: (top + bottom) / 2,
    size: Math.max(right - left, bottom - top) * 1.1,
  }
}

export function segmentDistance(x, z, [a, b], [c, d]) {
  const u = c - a,
    v = d - b
  const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
  return Math.hypot(x - a - t * u, z - b - t * v)
}

export function edgeDistance(x, z, polygon) {
  let distance = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++)
    distance = Math.min(distance, segmentDistance(x, z, polygon[j], polygon[i]))
  return distance
}

export function prepareCampus(source) {
  const { data } = source
  const stops = [...source.stops]
  const site = data.sports.find(s => s.kind === 'tennis')
  if (site) {
    const court = tennisCourt(site)
    const p = court.place({}, 0, 0, court.length - .35)
    stops.push([site.name || '网球场', p.x, p.z, -court.angle, undefined, -.15, 'tennis'])
  }
  const frame = mapFrame([...data.boundary, ...stops.map(([, x, z]) => [x, z])])
  const water = data.water.map(({ points }) => ({ points, ...mapFrame(points) }))
  const wet = (x, z) =>
    water.some((a) => x >= a.left && x <= a.right && z >= a.top && z <= a.bottom && inside(x, z, a.points))
  // Include the approaches to gates on the public side of each boundary.
  const [, gateX, gateZ] = stops[0]
  const permitted = (x, z) =>
    (inside(x, z, data.boundary) || (x - gateX) ** 2 + (z - gateZ) ** 2 < forecourtRadius ** 2) &&
    (!wet(x, z) || !!source.onBridge?.(x, z))
  const stadiums = data.sports.filter((s) => s.kind === 'soccer')
  const drivable = (x, z) => permitted(x, z) && !source.pedestrianOnly?.(x, z) &&
    !stadiums.some((s) => inside(x, z, s.points))
  return { ...source, stops, frame, data: { ...data, drivable }, wet, permitted }
}

export function chooseCampus(search, branches) {
  const params = new URLSearchParams(search)
  const id = params.get('campus') || params.get('start')
  const source = branches.find((b) => b.id === id)
  return source ? prepareCampus(source) : null
}
