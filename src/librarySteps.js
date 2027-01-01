import {eastApproach} from './eastApproach.js'
import * as T from 'three'
import { random } from './kit.js'

export const LIBRARY_RISE = 4.2
const facade = 34, top = 39.2, foot = 51.4
const halfWidth = 10.25, cheekWidth = 1.18
const grade = 0.023, count = 14, tread = 0.36
const run = count * tread, rise = (LIBRARY_RISE - grade) / (2 * count)
const landing = grade + count * rise
// Each flight starts with a riser at its lower end. Measure the two facades
// outwards, so the actual stonework and the walking surface share one profile.
const flights = [
  [top, LIBRARY_RISE],
  [foot - run, landing],
]

export const eastAxis=4.5
const eastOffset=1.6
const eastLower=foot-eastOffset
export function libraryHeight(x, z) {
  if (x>32.5&&x<=eastLower&&Math.abs(z-eastAxis)<=5.95) return libraryHeight(0,x+eastOffset)
  const u = Math.abs(x), d = Math.abs(z)
  if (d <= facade && u <= 32.5) return LIBRARY_RISE
  if (u > halfWidth + cheekWidth || d > foot) return
  if (d <= top) return LIBRARY_RISE
  if (d > top + run && d <= foot - run) return landing
  const [start, y] = flights[+(d > top + run)]
  const step = Math.min(count - 1, Math.floor((d - start) / tread))
  return y - step * rise
}

export function buildLibrarySteps(kit) {
  const { box, obstacle, grouped, stone } = kit
  eastApproach(kit,eastAxis,libraryHeight)
  const limestone = 0xd7d3c9, joint = 0x888581, iron = 0x3b484a, bronze = 0xb79967
  const paint = new T.MeshLambertMaterial({ vertexColors: true })
  const rand = random(193604)
  function detail(geo, color) {
    const rgb = new T.Color(color), colors = []
    for (let i = 0; i < geo.attributes.position.count; i++) colors.push(rgb.r, rgb.g, rgb.b)
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    grouped(geo, paint)
  }
  function flowers(x, y, z, length) {
    for (let i = 0; i < 3 * Math.ceil(length * 3); i++) {
      const a = x + (i % 3 - 1) * 0.24, b = z + (rand() - 0.5) * (length - 0.3)
      const h = y + rand() * 0.11
      detail(new T.IcosahedronGeometry(0.205).scale(1, 0.87, 1.28).translate(a, h, b),
        [0x375926, 0x57742a, 0x4c652b][i % 3])
      for (const s of [-1, 1])
        detail(new T.IcosahedronGeometry(0.073).translate(a + s * 0.08, h + 0.15, b + s * 0.08),
          [0xcf394e, 0xffbc65, 0xef6359, 0xfff4cd][i % 4])
    }
  }

  for (const side of [-1, 1]) {
    const slab = (x, y, z, w, h, d, mat, cast = true) =>
      box(x, y, z * side, w, h, d, mat, 0, undefined, cast)
    function paving(start, end, y, step) {
      const d = end - start, z = start + d / 2
      slab(0, (y - 0.08) / 2, z, halfWidth * 2, y - 0.08, d, 0x8d8983)
      const trim = step ? 0.022 : 0
      slab(0, y - 0.04, z - trim / 2, halfWidth * 2, 0.08, d - trim, stone)
      // Light bullnose and recessed anti-slip strip against each grey riser.
      if (step) {
        slab(0, y - 0.04, end - trim / 2, halfWidth * 2, 0.08, trim, limestone, false)
        slab(0, y + 0.002, end - 0.052, halfWidth * 2, 0.004, 0.034, 0x696662, false)
      } else {
        for (let k = 1; k < Math.ceil(d); k++)
          slab(0, y + 0.001, start + d * k / Math.ceil(d), halfWidth * 2, 0.002, 0.014, joint, false)
      }
      for (let j = -4; j <= 4; j++)
        slab(j * 2.05, y + 0.001, z, 0.014, 0.002, d, joint, false)
    }
    paving(facade, top, LIBRARY_RISE, false)
    paving(top + run, foot - run, landing, false)
    for (const [start, y] of flights)
      for (let i = 0; i < count; i++)
        paving(start + i * tread, start + (i + 1) * tread, y - i * rise, true)

    for (const s of [-1, 1]) {
      const x = s * (halfWidth + cheekWidth / 2)
      const rail = s * (halfWidth + 0.15)
      // Continuous collision on both sides prevents a step up from the grass.
      // Split the wall at each landing to let the camera see over its low end.
      function parapet(start, end, a, b) {
        const length = end - start, z = (start + end) / 2
        obstacle(x, z * side, cheekWidth, length, 0, a + 1.14)
        // Shear the top row of vertices. Bottoms remain level against the plaza.
        function block(width, low, high, color, followsGrade) {
          const geo = new T.BoxGeometry(width, high - low, length)
          const p = geo.attributes.position
          for (let i = 0; i < p.count; i++) {
            const upper = p.getY(i) > 0
            const floor = p.getZ(i) * side > 0 ? b : a
            p.setY(i, upper ? high + floor : followsGrade ? low + floor : low)
          }
          geo.computeVertexNormals()
          detail(geo.translate(x, 0, z * side), color)
        }
        block(cheekWidth - 0.11, -0.025, 0.245, 0xa6a19b, false)
        block(cheekWidth - 0.06, 0.245, 0.281, 0x645f5a, true)
        block(cheekWidth, 0.281, 0.392, limestone, true)
        const intervals = Math.ceil(length / 1.38)
        for (let i = 0; i < intervals; i++) {
          const t = i / intervals, v = start + length * t, y = a + (b - a) * t
          slab(rail, y + 0.735, v, 0.055, 0.69, 0.055, iron)
          slab(rail, y + 0.425, v, 0.132, 0.07, 0.132, bronze)
          for (const sign of [-1, 1])
            slab(x + sign * (cheekWidth - 0.11) / 2, (y + 0.22) / 2, v, 0.009, y + 0.22, 0.017, joint, false)
        }
        for (const [offset, radius, color] of [[0.685, 0.016, iron], [1.07, 0.039, bronze]]) {
          const tube = new T.CylinderGeometry(radius, radius, Math.hypot(length, a - b) + 0.02, 9)
          tube.rotateX(Math.atan2(length * side, b - a))
          detail(tube.translate(rail, offset + (a + b) / 2, z * side), color)
        }
      }
      parapet(facade, top, LIBRARY_RISE, LIBRARY_RISE)
      parapet(top, top + run, LIBRARY_RISE, landing)
      parapet(top + run, foot - run, landing, landing)
      parapet(foot - run, foot, landing, grade)
      for (const [y, z, length] of [[LIBRARY_RISE, 36.75, 4.35], [landing, (top + foot) / 2, 1.95]]) {
        slab(x + s * 0.1, y + 0.556, z, 0.85, 0.33, length, 0xbcb6ac)
        slab(x + s * 0.1, y + 0.72, z, 0.91, 0.056, length + 0.04, limestone)
        slab(x + s * 0.1, y + 0.751, z, 0.78, 0.016, length - 0.09, 0x4d3726)
        flowers(x + s * 0.1, y + 0.8, z * side, length)
      }
      // Terminal pier and recessed warm light below its coping.
      slab(x, 0.526, foot - 0.35, 1.07, 1.052, 0.76, stone)
      slab(x, 1.08, foot - 0.35, 1.1, 0.072, 0.79, iron)
      slab(x, 1.17, foot - 0.35, 1.035, 0.124, 0.71, 0xffdf9d)
      slab(x, 1.27, foot - 0.35, 1.18, 0.089, 0.88, limestone)
    }
  }
}
