import * as T from 'three'
import { local, random } from '../kit.js'
import { inside } from '../grounds.js'

// Follow each surveyed edge instead of filling the bounding rectangle.
// Flip clockwise rings so local +Z always faces out of the building.
function facades({ points }) {
  const edges = points.map(([x, z], i) => {
    const [u, v] = points[(i + 1) % points.length]
    return {
      x: (x + u) / 2,
      z: (z + v) / 2,
      width: Math.hypot(x - u, z - v),
      rot: Math.atan2(z - v, u - x),
      area: x * v - z * u,
    }
  })
  if (edges.reduce((s, e) => s + e.area, 0) > 0) for (const e of edges) e.rot += Math.PI
  return edges.filter((e) => e.width > 0.05).sort((a, b) => b.width - a.width)
}

function useFor(name, id) {
  if (/图书馆(?!裙)/.test(name)) return 'reading'
  if (/食堂/.test(name)) return 'canteen'
  if (/宾馆/.test(name)) return 'hotel'
  if (/医院/.test(name)) return 'medical'
  if (/体育馆/.test(name)) return 'sport'
  if (/行政楼/.test(name)) return 'office'
  if (/教学楼|艺术楼|培训楼|大楼|科技馆/.test(name)) return id === 'xixi' ? 'humanities' : 'agriculture'
}

// The shared first-floor kit needs a 21.2 m wide hall, two rooms and
// clear paving outside. Reject narrow wings, courtyards and blocked exits.
function fits(edge, b, campus) {
  if (edge.width < 22.1) return false
  const at = (u, v) => local(edge.x, edge.z, edge.rot, u, v)
  for (const u of [-10.75, -5, 0, 5, 10.75]) {
    for (const v of [-0.4, -4, -8, -12, -15.55]) {
      if (!inside(...at(u, v), b.points)) return false
    }
    if (Math.abs(u) > 5) continue
    for (const v of [1, 3, 5, 7]) {
      const p = at(u, v)
      if (!campus.permitted(...p) || campus.data.buildings.some((other) => inside(...p, other.points)))
        return false
    }
  }
  return true
}

export function buildDistrict(kit, scene, campus, detailed = false) {
  const rand = random(107)
  const { box, roof, glass, brick, stone, obstacle } = kit
  const entries = []
  const cap = new T.MeshLambertMaterial({ color: 0x868985, side: T.DoubleSide })
  const xixi = campus.id === 'xixi'
  for (const b of campus.data.buildings) {
    if (b.custom) continue
    const edges = facades(b)
    const floors = Math.max(1, Math.min(16, b.floors || 4))
    const kind = useFor(b.name, campus.id)
    const door = kind && edges.find((e) => fits(e, b, campus))
    const library = kind === 'reading'
    const residential = !b.name || /宿舍|名苑|宾馆/.test(b.name)
    const old = !library && floors <= 6 && (xixi ? !residential || rand() < 0.3 : rand() < 0.22)
    const height = library ? 4.08 : residential ? 3.22 : 3.63
    const h = 4.2 + (floors - 1) * height
    const wall = old ? brick : stone
    const tint = old
      ? xixi
        ? 0xffe4d5
        : 0xe6bead
      : [0xfff4da, 0xfbf1dd, 0xe9e4db, 0xe5ddd1, 0xf7edda][Math.floor(rand() * 5)]
    const band = old ? 0xd4c8b0 : 0xdddacf
    const frame = old ? 0x665646 : 0x546066
    if (door)
      entries.push({
        id: b.id,
        name: b.name,
        x: door.x,
        z: door.z,
        rot: door.rot,
        half: 10.6,
        base: 0.067,
        d: 15.25,
        kind,
      })
    const pitched = b.points.length === 4 && !library && floors < 8 && Math.min(b.w, b.d) < 28
    if (pitched) {
      roof(b.x, h + 0.22, b.z, b.w + 1.12, b.d + 1.12, Math.min(b.w, b.d) * 0.12, b.angle, old)
    } else {
      const shape = new T.Shape(b.points.map(([x, z]) => new T.Vector2(x, -z)))
      kit.grouped(new T.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, h, 0), cap)
      if (inside(b.x, b.z, b.points) && Math.min(b.w, b.d) > 12) {
        box(b.x, h + 0.96, b.z, 7, 1.92, 4.8, stone, b.angle)
        box(b.x, h + 2, b.z, 7.4, 0.21, 5.2, 0x878680, b.angle)
        for (let i = 0; i < 4; i++) box(b.x, h + 0.54 + i * 0.23, b.z, 7.05, 0.085, 4.84, 0x59656a, b.angle)
      }
    }
    for (const e of edges) {
      const { x, z, rot, width: w } = e
      const at = (u, v) => local(x, z, rot, u, v)
      function part(u, y, v, W, H, D, material, tone, cast = false) {
        const [a, b] = at(u, v)
        box(a, y, b, W, H, D, material, rot, tone, cast)
      }
      function solid(u, width) {
        const [a, c] = at(u, -0.16)
        obstacle(a, c, width + 0.12, 0.36, rot, h)
        part(u, 2, -0.16, width + 0.11, 4, 0.33, wall, tint, true)
        part(u, 0.31, 0.04, width + 0.12, 0.62, 0.22, 0x8c897e)
      }
      if (e === door) {
        const wing = w / 2 - 10.6
        for (const side of [-1, 1]) solid(side * (10.6 + wing / 2), wing)
        part(0, 4.13, 1.62, 11, 0.32, 3.8, 0xdcd6c4, undefined, true)
        part(0, 4.24, 3.54, 11.08, 0.32, 0.12, frame)
        for (const u of [-5, 5]) {
          const [a, c] = at(u, 3)
          part(u, 2, 3, 0.46, 4, 0.46, stone, undefined, true)
          obstacle(a, c, 0.46, 0.46, rot, 4)
        }
      } else solid(0, w)
      part(0, (h + 4) / 2, -0.16, w + 0.1, h - 4, 0.33, wall, tint, true)
      part(0, h + 0.05, 0, w + 0.32, 0.46, 0.62, band, undefined, true)
      if (!pitched) part(0, h + 0.41, 0, w + 0.18, 0.34, 0.26, 0xa09e96)
      if (w < 2.65) continue
      const count = Math.max(1, Math.floor(w / (residential ? 3.35 : 3.62)))
      const step = (w - 0.8) / count
      const pane = Math.min(3.08, step * (library ? 0.84 : old ? 0.56 : 0.71))
      const winH = height * (residential ? 0.52 : 0.59)
      for (let f = 0; f < floors; f++) {
        const base = f === 0 ? 0 : 4.2 + (f - 1) * height
        const y = base + (f === 0 ? 2.12 : height * 0.53)
        if (f > 0 && (!old || f === 1)) part(0, base - 0.13, 0.06, w + 0.2, 0.23, 0.39, band)
        for (let i = 0; i < count; i++) {
          const u = (i - (count - 1) / 2) * step
          if (!f && e === door && Math.abs(u) < 10.65 + pane / 2) continue
          part(u, y, 0.052, pane, winH, 0.077, glass)
          part(u, y - winH / 2, 0.117, pane + 0.21, 0.12, 0.32, band)
          part(u, y, 0.105, 0.068, winH, 0.038, frame)
          if (b.name) part(u, y + winH * 0.22, 0.11, pane, 0.063, 0.045, frame)
          if (old && b.name) part(u, y + winH / 2, 0.08, pane + 0.2, 0.17, 0.25, band)
          if (residential && f && i % 3 === 1) {
            part(u, base + 0.42, 0.26, 1.04, 0.58, 0.49, 0xc2c3b7)
            for (let j = 0; j < 3; j++) part(u, base + 0.3 + j * 0.11, 0.512, 0.81, 0.045, 0.02, 0x6f7775)
          }
        }
      }
      if (library && e === door && floors > 1) {
        const high = h - 4.2
        const mullion = xixi ? 0x695746 : 0x275049
        const stonework = xixi ? 0xdfccb0 : 0xe6e4d9
        for (let j = -3; j <= 3; j++) {
          part(j * 1.6, 4.2 + high / 2, 0.59, 1.59, high, 0.16, glass)
          for (const s of [-1, 1]) part(j * 1.6 + s * 0.78, 4.2 + high / 2, 0.71, 0.052, high, 0.1, mullion)
        }
        for (let i = 1; i < (floors - 1) * 3; i++)
          part(0, 4.2 + (i * height) / 3, 0.73, 11.2, i % 3 === 0 ? 0.29 : 0.06, 0.13, mullion)
        for (const s of [-1, 1]) {
          part(s * 5.87, 4.2 + high / 2, 0.52, 0.57, high, 1.31, stonework, undefined, true)
          part(s * 5.87, 4.2 + high / 2, 1.2, 0.16, high, 0.08, mullion)
        }
        part(0, h + 0.36, 0.43, 12.8, 0.67, 2, stonework, undefined, true)
        part(0, h + 0.77, 0.43, 13.08, 0.18, 2.13, mullion, undefined, true)
      }
      if (library || (!residential && b.name && e === edges[0])) {
        for (let j = 0; j <= count; j++) {
          const u = (j - count / 2) * step
          part(u, (h + 4.1) / 2, 0.17, library ? 0.37 : 0.28, h - 4.1, 0.6, band, undefined, true)
        }
      }
      if ((e === door || (!door && e === edges[0])) && b.name && w > 12) {
        const width = Math.min(w * 0.8, 12, b.name.length * 1.62 + 2)
        // Mount the lettering at the lip of the canopy so it is legible from the path.
        const offset = e === door ? 3.65 : 0.53
        const y = e === door ? 4.59 : 4.78
        const plate = old ? 0x654237 : library && !xixi ? 0x20463a : 0x244b51
        part(0, y, offset, width, 1.25, 0.22, plate)
        for (const s of [-1, 1]) part(0, y + s * 0.58, offset + 0.114, width, 0.044, 0.025, 0xe2c895)
        const [X, Z] = at(0, offset + 0.13)
        kit.sign(b.name, X, y, Z, width - 0.9, 0.95, rot, old ? 'gold' : 'white')
      }
    }
  }
  campus.build?.(kit, scene, detailed)
  return entries
}
