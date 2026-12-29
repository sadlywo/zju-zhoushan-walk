// Courses use the campus XZ grid. The +Z axis points south. Keep the
// original gate angles for existing six-gate records and the regatta quest.
export const gates = [
  { x: 234.6, z: 205, yaw: 0 },
  { x: 234.6, z: 166, yaw: -0.16 },
  { x: 224, z: 144, yaw: -Math.PI / 2 },
  { x: 212, z: 166, yaw: Math.PI },
  { x: 210, z: 207, yaw: Math.PI },
  { x: 204, z: 240, yaw: Math.PI + 0.14 },
]
export const halfGate = 3.8
const pier = [234.6, 225.47]

function heading(a, b) {
  return Math.atan2(b[0] - a[0], a[1] - b[1])
}

// At a bend, bisect the incoming and outgoing bearings so either line
// through the middle of the gate leaves clearance on both sides.
function turns(path) {
  return path.map(([x, z], i) => {
    const a = heading(path[i - 1] ?? pier, path[i])
    const b = path[i + 1] ? heading(path[i], path[i + 1]) : a
    return { x, z, yaw: Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b)) }
  })
}

// Place the set pieces at fractions along each leg. Both physics and
// rendering use these exact positions, including the sideways offset.
function course(id, title, route, medals, features = []) {
  const path = [pier, ...route.map(({ x, z }) => [x, z])]
  const posts = route.flatMap((g) => [-halfGate, halfGate].map((d) => ({
    x: g.x + Math.cos(g.yaw) * d,
    z: g.z + Math.sin(g.yaw) * d,
  })))
  const pieces = features.map(([kind, leg, t, side = 0, strength = 1]) => {
    const a = path[leg - 1], b = path[leg]
    const yaw = heading(a, b)
    const dx = Math.cos(yaw), dz = Math.sin(yaw)
    return {
      kind, leg, yaw, dx, dz, strength,
      x: a[0] + (b[0] - a[0]) * t + side * dx,
      z: a[1] + (b[1] - a[1]) * t + side * dz,
    }
  })
  return { id, title, gates: route, posts, medals, pieces }
}

export const courses = [
  course('six', '六门', gates, [49, 60, 78]),
  course('sprint', '追浪', turns([
    [234.6, 205], [245, 185], [232, 165], [226, 146], [213, 138],
  ]), [27, 33, 45], [
    ['boost', 1, 0.48], ['wood', 2, 0.56], ['boost', 3, 0.52, -0.9],
    ['wood', 4, 0.52, 0, -1], ['boost', 5, 0.48],
  ]),
  course('loop', '环湖', turns([
    [234.6, 205], [221, 183], [239, 161], [237, 140], [215, 146],
    [217, 173], [204, 196], [211, 221], [194, 241], [210, 244], [218, 216],
  ]), [66, 80, 102], [
    ['wood', 1, 0.58, 0, -1], ['boost', 2, 0.42], ['current', 3, 0.5],
    ['wood', 4, 0.5], ['boost', 5, 0.52, -1], ['current', 6, 0.5, 0, -1],
    ['wood', 7, 0.45, 0, -1], ['boost', 8, 0.52, 1], ['current', 9, 0.5],
    ['wood', 10, 0.49], ['boost', 11, 0.55],
  ]),
]

export function medal(course, time) {
  const tier = course.medals.findIndex((limit) => time <= limit)
  return ['金牌', '银牌', '铜牌'][tier] ?? '完赛'
}
