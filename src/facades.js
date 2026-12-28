// All offsets are measured from the block's own face. These use the same
// regional instance batches as the structure, even on the rotated wings.
const dark = 0x403c3c
const ochre = 0x945847
const chalk = 0xe8e1d6

export function libraryFace(front, width, height, count, bay, floor, floors, through) {
  const span = bay * 0.69
  for (let j = 0; j < floors; j++) {
    const y = j * floor
    for (let i = 0; i < count; i++) {
      const u = bay * (i - (count - 1) * 0.5)
      if (!j && through && Math.abs(u) < 12.15) continue
      const mid = y + (j ? floor * 0.5 + 0.22 : 2.42)
      const paneHeight = j ? 2.99 : 4.75
      // Four lights with a low operable section and a recessed dark reveal.
      const windowDepth = j ? 0.19 : 0.32
      for (const side of [-1, 1])
        front(u + side * bay * 0.155, mid, windowDepth, 0.055, paneHeight, 0.06, dark, undefined, false)
      front(u, mid - 0.254 * paneHeight, windowDepth, span - 0.26, 0.07, 0.065, dark, undefined, false)
      front(u, y + floor - 0.68, 0.65, span, 0.13, 1.04, 0x643b35, undefined, false)
      if (j) front(u, y + 0.695, 0.73, span, 0.12, 0.99, ochre)
    }
  }
  // Continuous solid brick parapet conceals the shallow equipment enclosure.
  front(0, height + 0.74, 0.73, width + 0.08, 1.24, 0.87, 0x8f4d40)
  front(0, height + 1.39, 0.75, width + 0.17, 0.09, 1.03, 0x67403c)
}

export function eaves(front, width, height, count, bay, brick) {
  front(0, height - 0.45, 0.29, width + 0.27, 0.35, 0.53, brick)
  front(0, height + 0.095, 0.47, width + 0.5, 0.13, 0.49, 0xf2ece0)
  front(0, height + 1.67, 1.32, width + 2.34, 0.11, 1.26, 0x413830)
  for (let i = 0; i <= count; i++) {
    const u = (i - count / 2) * bay
    front(u, height + 1.39, 0.98, 0.32, 0.49, 0.49, 0xaea295)
    front(u, height + 1.54, 1.28, 0.39, 0.21, 0.89, 0xd8cebb)
  }
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) * bay
    front(u, height + 1.21, 0.094, bay - 0.28, 0.075, 0.14, dark, undefined, false)
    for (const s of [-1, 0, 1])
      front(u + s * bay / 4, height + 0.91, 0.088, 0.083, 1.33, 0.14, dark, undefined, false)
  }
}

// The pale central screen facing the lake sits above the entrance canopy.
// Narrow recessed bands stand in for the carved surface in the photographs.
export function lakeScreen({ box, stone, glass }, x, z) {
  const front = (u, y, v, w, h, d, mat) => box(x + u, y, z + v, w, h, d, mat)
  front(0, 10.18, 1.07, 23, 9, 2.65, stone)
  for (const h of [5.62, 6.4, 13.83, 14.65]) {
    front(0, h, 2.46, 23.18, 0.13, 0.37, chalk)
    front(0, h - 0.12, 2.425, 23.04, 0.056, 0.19, 0x887f79)
  }
  for (const s of [-1, 1]) {
    front(s * 7.13, 10.15, 2.54, 0.75, 9.25, 0.42, dark)
    for (let i = 0; i < 7; i++)
      front(s * 7.13, 6.2 + i * 1.315, 2.79, 0.51, 1.205, 0.08, glass)
    for (let i = 0; i < 5; i++)
      front(s * (7.59 + i * 0.94), 10.14, 2.41, 0.025, 9.06, 0.046, 0x9f9994)
  }
  for (let row = 0; row < 6; row++) {
    const y = 6.95 + row * 1.23
    front(0, y, 2.421, 13.44, 1.185, 0.1, 0xddd8d0)
    for (let i = 0; i < 23; i++) {
      const u = (i - 11) * 0.551
      const rise = Math.cos(i * 0.83 + row) * 0.111
      front(u, y + rise, 2.477, 0.47, 0.063, 0.045, 0xc7bfb2)
    }
  }
}

// The existing six stone treads meet the lake at z=126.3. Face the
// waterline with short courses, without extending into the paddling area.
export function terrace({ box, stone }) {
  for (let i = 0; i < 6; i++) {
    const z = 126.31 - 0.54 * i
    const y = 0.1 + i * 0.12
    box(226, y - 0.032, z, 26.03, 0.062, 0.087, 0xe6e1d6)
    for (let j = -6; j <= 6; j++)
      box(226 + j * 2, y + 0.002, z - 0.238, 0.022, 0.006, 0.536, 0x938d81, 0, undefined, false)
  }
  for (let i = -12; i <= 12; i++) {
    const x = 226 + i * 1.024
    box(x, 0.046, 126.466, 0.994, 0.137, 0.198, stone)
    box(x, 0.083, 126.582, 0.69, 0.062, 0.081, 0x958c7f)
  }
}
