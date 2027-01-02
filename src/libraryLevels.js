import { local } from './kit.js'

// Each floor shares the facade's threshold and the same 4.85 m storey rise.
// Independent collision lists let a reader walk above the ground-floor stacks.
const levels = new WeakMap()
export const libraryStarts = {
  1: [-8.48, -3.45, -Math.PI / 2],
  2: [0, -1.63, 0],
  4: [0, -2.07, 0],
  bridge: [0, -17.72, Math.PI],
}

export const librarySeats = [
  [-6.2, -8.18, Math.PI],
  [-3.42, -8.18, Math.PI],
  [3.42, -8.18, Math.PI],
  [6.2, -8.18, Math.PI],
  [0, -15.64, Math.PI],
]

export function libraryFloor(e, level) {
  if (e?.kind !== 'library') return
  if (!levels.has(e)) {
    const group = { 1: e }
    for (const n of [2, 4]) {
      group[n] = { ...e, base: e.base + 4.85 * (n - 1), d: 18.9, libraryLevel: n, floorWalls: [] }
      levels.set(group[n], group)
    }
    levels.set(e, group)
  }
  return [1, 2, 4].includes(level) ? levels.get(e)[level] : undefined
}

export function libraryAt(entry, pos) {
  if (!entry || !Number.isFinite(pos.x+pos.y+pos.z)) return
  const [x, z] = local(0, 0, -entry.rot, pos.x - entry.x, pos.z - entry.z)
  if (Math.abs(x) >= entry.half || z < -18.9 || z > -0.6) return
  for (const n of [2, 4]) {
    const e = libraryFloor(entry, n)
    if (e && Math.abs(e.base - pos.y) < 0.27) return { e, x, z }
  }
}

export function librarySpot(room) {
  if (room?.e.kind !== 'library') return
  const { e, x, z } = room
  const lift = x < -6.41 && Math.abs(z + 3.45) < 1.59
  const move = (level) => ({ id: 'libraryLift', level, name: level === 2 ? '二楼 · 共享大堂' : '四楼 · 自习室' })
  if (!e.libraryLevel) return lift ? move(2) : undefined
  if (e.libraryLevel === 2) {
    return lift ? move(4) : { id: 'toBridge', name: '海创空间 · 连廊' }
  }
  if (lift) return move(2)
  const distance = ([u, v]) => Math.hypot(x - u, z - v)
  const index = librarySeats.reduce((best, p, i) => (distance(p) < distance(librarySeats[best]) ? i : best), 0)
  return { id: 'study', service: true, e, index, name: '四楼 · 选座自习' }
}
