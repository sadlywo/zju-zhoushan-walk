import { MathUtils } from 'three'

const { sin, cos, PI, abs, max, min, sqrt, exp, sign } = Math
const { lerp, smoothstep } = MathUtils
const black = 0x0a0e14,
  carbon = 0x191e25,
  steel = 0x505963,
  ice = 0xe9faff
const sides = [-1, 1]
const range = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))

// Longitudinal stations. The first two columns are fractions of half the
// length and width. The last two are actual beltline and centreline heights.
const curves = [
  [-1, 0.878, 0.704, 0.813],
  [-0.91, 0.955, 0.764, 0.81],
  [-0.636, 1, 0.82, 0.81],
  [-0.483, 0.977, 0.799, 0.782],
  [-0.29, 0.924, 0.736, 0.742],
  [-0.075, 0.9, 0.685, 0.71],
  [0.25, 0.916, 0.706, 0.685],
  [0.413, 0.957, 0.737, 0.67],
  [0.584, 0.988, 0.771, 0.626],
  [0.735, 0.987, 0.716, 0.557],
  [0.907, 0.96, 0.598, 0.484],
  [1, 0.88, 0.464, 0.435],
]
const wedge = [
  [-1, 0.944, 0.765, 0.806],
  [-0.89, 0.973, 0.803, 0.816],
  [-0.61, 1, 0.824, 0.819],
  [-0.426, 0.985, 0.806, 0.807],
  [-0.235, 0.938, 0.76, 0.749],
  [0.035, 0.903, 0.712, 0.687],
  [0.276, 0.918, 0.687, 0.651],
  [0.47, 0.959, 0.757, 0.631],
  [0.593, 0.983, 0.777, 0.589],
  [0.74, 0.976, 0.706, 0.542],
  [0.857, 0.951, 0.585, 0.482],
  [1, 0.886, 0.419, 0.405],
]
// The rear tapers for another metre behind the axle, with the centre of
// the nose scooped out between pronounced wheel shoulders.
const tapered = [
  [-1, 0.749, 0.719, 0.779],
  [-0.875, 0.899, 0.765, 0.797],
  [-0.678, 0.98, 0.809, 0.818],
  [-0.53, 1, 0.837, 0.8],
  [-0.348, 0.94, 0.775, 0.757],
  [-0.087, 0.893, 0.669, 0.683],
  [0.215, 0.919, 0.689, 0.687],
  [0.419, 0.968, 0.756, 0.63],
  [0.538, 0.993, 0.776, 0.553],
  [0.674, 0.988, 0.728, 0.48],
  [0.836, 0.952, 0.632, 0.424],
  [1, 0.806, 0.448, 0.395],
]
function stations(spec) {
  if (spec.longtail) return tapered
  if (spec.racer) return wedge.map(([z, w, h, c]) => [z, 1 - 0.76 * (1 - w), h + 0.012, c - 0.01])
  return spec.sharp ? wedge : curves
}

function profile(stations, x) {
  const i = max(
    1,
    stations.findIndex((row) => x <= row[0]),
  )
  const b = stations[i - 1],
    c = stations[i],
    a = stations[i - 2] || b,
    d = stations[i + 1] || c
  const w = c[0] - b[0],
    t = (x - b[0]) / w
  const at = (n) => {
    const l = ((c[n] - a[n]) * w) / (c[0] - a[0])
    const r = ((d[n] - b[n]) * w) / (d[0] - b[0])
    return lerp(b[n], c[n], t * t * (3 - 2 * t)) + t * (1 - t) * lerp(l, -r, t)
  }
  return [at(1), at(2), at(3)]
}

// Use the same shoulder stations at a distance. The roof, glasshouse, deck
// and tiny silhouette of the fixed wing survive the switch to two draw calls.
export function distantShell(b, m, spec, paint) {
  const { panel, box } = b
  const { coat, trim } = m
  const { sharp } = spec
  const length = spec.d / 2,
    shape = stations(spec)
  const outer = (u, t, side) => {
    const [w, h] = profile(shape, u)
    return [side * spec.w * w * 0.495, lerp(0.14, h, t), u * length]
  }
  for (const s of sides) {
    panel(coat, paint, 10, 1, (u, v) => outer(2 * u - 1, v, s))
    panel(coat, paint, 2, 1, (u, v) => outer(s, v, 2 * u - 1))
  }
  panel(coat, paint, 10, 2, (u, v) => outer(2 * u - 1, 1, 2 * v - 1))
  const dome = (u, t, side) => [
    side * lerp(0.798, 0.574, t),
    lerp(0.685, spec.h, t),
    lerp(lerp(spec.longtail ? -1.98 : -1.69, 1.17, u), lerp(-0.7, 0.12, u), t),
  ]
  if (spec.roadster) {
    panel(trim, 0x22303c, 2, 1, (u, v) => dome(1, v, 2 * u - 1))
    box(trim, black, 0, 0.736, -0.173, 1.45, 0.052, 1.26)
    for (const s of sides) {
      box(trim, carbon, 0.365 * s, 0.884, -0.59, 0.41, 0.357, 0.19)
      box(coat, paint, 0.365 * s, 0.905, -1.115, 0.441, 0.197, 0.973, 0, -0.198)
    }
  } else {
    for (const s of sides) {
      panel(trim, 0x22303c, 2, 1, (u, v) => dome(u, v, s))
      panel(trim, 0x22303c, 2, 1, (u, v) => dome((s + 1) / 2, v, 2 * u - 1))
    }
    panel(sharp || spec.longtail ? trim : coat, sharp || spec.longtail ? carbon : paint, 2, 1, (u, v) =>
      dome(u, 1, 2 * v - 1),
    )
  }
  if (spec.racer) {
    box(trim, black, 0, 1.164, -2.2, 1.992, 0.046, 0.314)
    box(trim, carbon, 0, 0.942, -1.56, 0.05, 0.383, 1.33)
  } else if (sharp) box(trim, black, 0, 1.026, -2.15, 1.82, 0.046, 0.244)
  const tailWidth = spec.w * shape[0][1]
  box(trim, black, 0, 0.536, -length - 0.008, tailWidth * 0.94, 0.354, 0.024)
  box(trim, 0xc72731, 0, 0.648, -length - 0.027, tailWidth * 0.88, 0.065, 0.021)
}

// Each open seat has its own tapered fairing and exposed rollover hoop.
function fairing(b, m, paint, s, rear, deck) {
  const arch = (t, v) => {
    const a = PI * v,
      z = rear - t * 1.204
    const r = 1 - smoothstep(t, 0, 1)
    const [, y] = deck(z, s * 0.411)
    return [s * (0.365 + (0.237 * r + 0.039) * cos(a)), y - 0.028 + 0.353 * r * sin(a), z]
  }
  b.panel(m.coat, paint, 18, 14, arch)
  b.panel(m.trim, carbon, 16, 1, (u, v) => {
    const [x, y, z] = arch(0, u)
    return [x, lerp(0.725, y, v), z]
  })
  const hoop = (u) => [s * (0.365 + 0.228 * cos(PI * u)), 0.758 + 0.321 * sin(PI * u), rear + 0.033]
  b.line(m.trim, 0xaabcca, 0.023, range(18, hoop))
  b.line(
    m.trim,
    black,
    0.01,
    range(12, (t) => arch(t * 0.87, 0.5)),
  )
}

export function buildShell(b, m, spec, paint) {
  const { panel, line, rod, box, patch } = b
  const { coat, trim, glass, led } = m
  const L = spec.d / 2,
    W = spec.w / 2,
    shape = stations(spec)
  const { sharp, roadster, racer, longtail, accent } = spec
  const floor = 0.137,
    radius = spec.wheel + 0.042
  const cut = (z, u) => {
    const inset = sharp ? 0.054 * u + 0.154 * max(0, u - 0.57) * 4 : 0.31 * u ** 3.45
    return z - sign(z) * inset * smoothstep(abs(z) / L, 0.761, 1) * (z < 0 ? 0.55 : longtail ? 1.12 : 1)
  }
  const station = (z) => profile(shape, min(1, max(-1, z / L)))
  const deck = (z, u, lift = 0) => {
    const [width, high, center] = station(z)
    const t = abs(u),
      rake = smoothstep(z / L, 0.18, 0.59)
    const crest = sharp
      ? 0.092 * max(0, 1 - abs(t - 0.811) * 5.2)
      : 0.096 * exp(-(((t - 0.802) / 0.188) ** 2))
    const brow =
      crest * (0.42 + 0.58 * rake) * (1 - smoothstep(t, 0.92, 1)) * (1 - smoothstep(abs(z) / L, 0.81, 1))
    const y = lerp(center, high, t ** 2.2) + brow
    return [u * width * W, y + lift, cut(z, t)]
  }
  const waist = (width, h, y) => {
    const t = (y - floor) / (h - floor)
    const inset = sharp
      ? 0.064 * (1 - t) + 0.031 * max(0, 1 - abs(t - 0.34) * 3)
      : 0.08 * (1 - t) ** 2 + 0.044 * sin(t * PI) ** 3
    return W * width - inset
  }
  const flank = (s, z, y, lift = 0) => {
    const [width, h] = station(z)
    return [s * (waist(width, h, y) + lift), y, cut(z, 1)]
  }
  const canopy = sharp
    ? [
        [-1.672, 0.754, 0.823],
        [-0.72, 0.554, 1.131],
        [-0.246, 0.547, 1.17],
        [0.12, 0.6, 1.134],
        [1.177, 0.775, 0.671],
      ]
    : [
        [-1.58, 0.745, 0.824],
        [-0.68, 0.593, 1.146],
        [-0.246, 0.574, 1.21],
        [0.17, 0.587, 1.158],
        [1.09, 0.771, 0.669],
      ]
  if (roadster) {
    canopy[0] = [-0.686, 0.756, 0.77]
    canopy[3] = [0.245, 0.65, 1.113]
  }
  if (longtail) {
    canopy[0] = [-1.98, 0.745, 0.812]
    canopy[1] = [-0.773, 0.542, 1.13]
    canopy[3] = [0.093, 0.553, 1.165]
    canopy[4] = [1.257, 0.751, 0.642]
  }
  const rear = canopy[0][0],
    front = canopy[4][0],
    bPost = canopy[1][0],
    aPost = canopy[3][0]
  const sill = 0.815
  const roof = (z, u) => {
    const [width, h] = profile(canopy, z)
    // Tuck the edges of each pane into the rising wheel shoulders.
    const blend = z > aPost ? (z - aPost) / (front - aPost) : z < bPost ? (bPost - z) / (bPost - rear) : 0
    const end = z > aPost ? front : rear
    const [x0, y0] = deck(end, u * sill)
    const [, w0, h0] = z > aPost ? canopy[4] : canopy[0]
    const k = blend * blend
    return [width * u + k * (x0 - w0 * u), h - 0.046 * u * u + k * (y0 - h0 + 0.046 * u * u), z]
  }
  const sideGlass = (s, z, t) => {
    const bottom = deck(z, s * sill)
    const [x, y] = roof(z, s)
    return [lerp(bottom[0], x, t), lerp(bottom[1], y, t), z]
  }
  // The top of the body is open under the windscreen. Keep the surround,
  // hood and side panes on a common cross-section for a clear in-car view.
  for (const [a, d] of [
    [-L, rear],
    [front, L],
  ])
    panel(coat, paint, 22, 32, (u, v) => deck(lerp(a, d, u), v * 2 - 1))
  const windows = [[aPost, front]]
  if (!roadster) windows.push([rear, bPost])
  for (const [a, d] of windows) {
    panel(glass, 0xaaccde, 16, 16, (u, v) => roof(lerp(a, d, u), v * 2 - 1))
    for (const z of [a, d])
      line(
        trim,
        black,
        0.016,
        range(16, (u) => roof(z, u * 2 - 1)),
      )
  }
  if (roadster) {
    line(
      coat,
      paint,
      0.031,
      range(18, (u) => roof(aPost, 2 * u - 1)),
    )
    box(trim, carbon, 0, 0.521, rear, 1.46, 0.481, 0.08)
  } else {
    const blackRoof = sharp || longtail
    panel(blackRoof ? trim : coat, blackRoof ? carbon : paint, 14, 12, (u, v) =>
      roof(lerp(bPost, aPost, u), v * 2 - 1),
    )
  }
  box(trim, black, 0, floor + 0.009, 0, 1.37, 0.088, L * 1.78)
  box(trim, black, 0, 0.505, -1.09, 1.37, 0.521, 0.322, 0.044)
  for (const s of sides) {
    panel(coat, paint, 36, 6, (u, v) => deck(lerp(rear, front, u), s * lerp(sill, 1, v)))
    const cPost = (v) => lerp(sharp ? -0.99 : longtail ? -1.477 : -1.19, bPost, v)
    if (roadster) {
      line(
        trim,
        black,
        0.016,
        range(19, (u) => deck(lerp(rear, front, u), s * sill)),
      )
      panel(glass, 0x8ca5b2, 12, 3, (u, v) => sideGlass(s, lerp(aPost, front, u), v))
      line(
        trim,
        black,
        0.014,
        range(5, (v) => sideGlass(s, aPost, v)),
      )
      fairing(b, m, paint, s, rear, deck)
    } else {
      panel(glass, 0x8ca5b2, 27, 4, (u, v) => sideGlass(s, lerp(cPost(v), front, u), v))
      panel(coat, paint, 12, 4, (u, v) => sideGlass(s, lerp(rear, cPost(v), u), v))
      line(
        trim,
        black,
        0.018,
        range(10, (v) => sideGlass(s, cPost(v), v)),
      )
      line(
        longtail ? trim : coat,
        longtail ? carbon : paint,
        0.036,
        range(25, (t) => roof(lerp(rear, aPost, t), s)),
      )
      line(
        trim,
        black,
        0.016,
        range(30, (t) => sideGlass(s, lerp(cPost(0), front, t), 0)),
      )
      line(
        trim,
        black,
        0.017,
        range(24, (t) => roof(lerp(bPost, front, t), s * 0.961)),
      )
      line(
        trim,
        black,
        0.015,
        range(6, (v) => sideGlass(s, -0.55 + v * 0.04, v)),
      )
    }
    line(
      sharp || longtail ? trim : coat,
      sharp || longtail ? carbon : paint,
      0.031,
      range(14, (t) => roof(lerp(aPost, front, t), s)),
    )
    // Wing mirrors on thin carbon stalks.
    rod(trim, black, [s * 0.804, 0.739, 0.645], [s * 0.991, 0.837, 0.559], 0.022)
    box(trim, black, s * 1.004, 0.857, 0.545, 0.218, 0.108, 0.14, 0.049, 0, -0.29 * s)
    box(coat, paint, s * 1.006, 0.881, 0.557, 0.226, 0.07, 0.146, 0.034, 0, -0.29 * s)
    box(trim, 0x94acbf, s * 1.019, 0.856, 0.476, 0.167, 0.073, 0.011, 0.005, 0, -0.29 * s)
    rod(m.turn[s], ice, [s * 1.016, 0.857, 0.623], [s * 1.093, 0.857, 0.642], 0.005)

    // Three uninterrupted lower bodywork sections and two independent arches.
    const body = (a, d, n, rise) => {
      panel(coat, paint, n, 5, (u, v) => {
        const z = lerp(a, d, u),
          top = station(z)[1]
        const y = lerp(rise ? rise(z) : floor, top, v)
        return flank(s, z, y)
      })
    }
    const A = spec.axle
    body(-L, -A - radius, 14)
    body(-A + radius, A - radius, 32)
    body(A + radius, L, 14)
    for (const f of sides) {
      const center = f * A
      body(
        center - radius,
        center + radius,
        36,
        (z) => spec.wheel + sqrt(max(0, radius ** 2 - (z - center) ** 2)),
      )
      const arch = (a) => flank(s, center + radius * cos(a), spec.wheel + radius * sin(a))
      // Follow the inboard slope of the fender so the liner never pierces
      // the bonnet, even between the high shoulders and the low nose.
      panel(trim, black, 32, 4, (u, v) => {
        const [x, y, z] = arch(PI * u)
        const inner = x - s * v * 0.334
        const ceiling = deck(z, inner / (W * station(z)[0]), -0.019 * v)
        return [inner, min(y, ceiling[1]), z]
      })
      const lip = range(27, (t) => arch(PI * t))
      for (const end of sides) {
        const z = center + end * radius
        const start = flank(s, z, floor)
        if (end > 0) lip.unshift(start)
        else lip.push(start)
        box(trim, black, 0.75 * s, 0.243, z, 0.335, 0.211, 0.016)
      }
      line(coat, paint, 0.0125, lip)
      box(trim, black, 0.61 * s, 0.317, center, 0.036, 0.432, 0.787)
    }
    const door = (z, t, lift = 0.006) => flank(s, z, lerp(floor, station(z)[1], t), lift)
    line(
      trim,
      black,
      0.004,
      [
        [0.859, 1],
        [0.842, 0.71],
        [0.76, 0.241],
        [0.645, 0.179],
        [-0.21, 0.17],
        [-0.383, 0.208],
        [-0.496, 0.585],
        [-0.556, 1],
      ].map(([z, t]) => door(z, t)),
    )
    line(
      coat,
      paint,
      0.012,
      range(21, (t) => door(lerp(-0.72, 0.91, t), 0.901 - 0.177 * t)),
    )
    const side = (z, t, depth = 0.012) => door(z, t, depth)
    // Small wheel-well pressure-relief blades and rear quarter marker.
    for (let i = 0; i < 3; i++) {
      const z = -A - radius - 0.069 - 0.047 * i
      line(
        trim,
        carbon,
        0.009,
        range(5, (t) => side(z - 0.042 * t, 0.34 + 0.237 * t, 0.009)),
      )
    }
    line(
      trim,
      0x97191d,
      0.011,
      range(6, (u) => side(-L + 0.263 - 0.207 * u, 0.718 + 0.042 * u, 0.006)),
    )
    const intake = sharp
      ? [
          [-0.933, 0.832],
          [-0.71, 0.816],
          [0.12, 0.218],
          [-0.697, 0.207],
          [-0.91, 0.486],
        ]
      : [
          [-0.863, 0.854],
          [-0.576, 0.793],
          [-0.44, 0.425],
          [-0.738, 0.294],
          [-0.822, 0.415],
        ]
    if (longtail) {
      // A curved, inset scoop with a bright return around the door edge.
      const inlet = (u, v) => {
        const z = -0.927 + u * 1.209
        const lip = 0.208 + 0.532 * (1 - u) ** 1.88
        return side(z, lerp(0.19, lip, v), 0.018)
      }
      panel(trim, black, 18, 4, inlet)
      line(
        trim,
        accent,
        0.011,
        range(18, (u) => inlet(u, 1)),
      )
      for (const k of [0.21, 0.53])
        line(
          trim,
          steel,
          0.009,
          range(11, (u) => inlet(u * 0.64, k)),
        )
    } else patch(trim, black, intake, side)
    if (sharp) {
      patch(
        trim,
        carbon,
        [
          [-0.89, 0.433],
          [-0.23, 0.251],
          [-0.673, 0.251],
        ],
        (z, t) => side(z, t, 0.025),
      )
      rod(trim, steel, side(-0.89, 0.82, 0.031), side(-0.699, 0.806, 0.03), 0.007)
    } else if (!longtail) {
      line(
        trim,
        carbon,
        0.009,
        intake.flatMap(([z, t], i) => {
          const [z2, t2] = intake[(i + 1) % intake.length]
          return [side(z, t, 0.015), side((z + z2) / 2, (t + t2) / 2, 0.015)]
        }),
        true,
      )
      for (let i = 0; i < 3; i++) {
        const t = 0.44 + i * 0.113
        line(
          trim,
          0x3c414a,
          0.009,
          range(5, (v) => side(lerp(-0.809, -0.51 - 0.03 * i, v), t + 0.047 * v, 0.028)),
        )
      }
    }
    rod(trim, carbon, door(-0.431, 0.828, 0.01), door(-0.273, 0.812, 0.01), 0.017)
    rod(trim, steel, door(-0.414, 0.83, 0.022), door(-0.287, 0.82, 0.022), 0.006)
    panel(trim, carbon, 14, 2, (u, v) => door(lerp(-A + 0.393, A - 0.393, u), v * 0.13, 0.082 - 0.07 * v))
    line(
      trim,
      black,
      0.024,
      range(16, (t) => door(lerp(-A + 0.395, A - 0.395, t), 0.012, 0.084)),
    )
    line(
      racer ? trim : coat,
      racer ? accent : paint,
      0.018,
      range(11, (t) => door(lerp(-0.742, 0.931, t), 0.12 + 0.026 * (1 - t), 0.024)),
    )

    // Recessed hood lines and ram-air slots.
    const hood = (x, t, lift = 0.006) => deck(t * L, s * x, lift)
    line(
      trim,
      0x321f22,
      0.004,
      range(18, (t) => hood(lerp(0.58, 0.388, t), lerp(front / L, 0.957, t))),
    )
    const vent = sharp
      ? [
          [0.16, 0.588],
          [0.494, 0.53],
          [0.369, 0.69],
          [0.215, 0.706],
        ]
      : [
          [0.265, 0.594],
          [0.484, 0.565],
          [0.383, 0.664],
          [0.248, 0.671],
        ]
    if (longtail || racer) {
      const stripe = (u, v) => {
        const w = racer ? lerp(0.21, 0.057, u) : 0.136
        return hood(lerp(0.019, w, v), lerp(front / L, 1, u), 0.006)
      }
      panel(trim, carbon, 22, 2, stripe)
      line(
        trim,
        accent,
        0.011,
        range(22, (u) => stripe(u, 1)),
      )
    }
    if (racer) {
      line(
        trim,
        accent,
        0.011,
        range(14, (u) => deck(lerp(-L, rear, u), s * 0.637, 0.011)),
      )
      line(
        trim,
        accent,
        0.01,
        range(15, (u) => side(lerp(-0.856, 0.061, u), 0.817 - 0.559 * u, 0.026)),
      )
      for (let j = 0; j < 3; j++)
        panel(trim, carbon, 6, 2, (u, v) => {
          const [x, y, z] = side(
            lerp(1.862, 2.323, u),
            0.177 + 0.169 * j + 0.156 * (1 - u),
            0.096 * v * sin(u * PI),
          )
          return [x, y - 0.021 * v, z]
        })
    }
    if (!longtail && !roadster) {
      patch(trim, black, vent, hood)
      for (let j = 0; j < 3; j++) {
        const t = (sharp ? 0.602 : 0.609) + j * (sharp ? 0.035 : 0.02)
        line(
          trim,
          steel,
          0.006,
          range(6, (u) => hood(lerp(sharp ? 0.222 : 0.284, 0.399 - 0.014 * j, u), t - 0.009 * u, 0.014)),
        )
      }
    }
    if (sharp) {
      for (let j = 0; j < 3; j++) {
        const t = 0.51 + 0.03 * j
        line(
          trim,
          black,
          0.0125,
          range(8, (u) => hood(0.858 + 0.103 * u, t + 0.017 * u, 0.007)),
        )
      }
    }
    // Painted buttresses framing the visible engine cover.
    line(
      coat,
      paint,
      0.022,
      range(16, (u) => deck(lerp(-L + 0.12, rear, u), s * (0.652 + 0.153 * u), 0.01)),
    )
  }

  // Carbon louvres run across the rear glass, leaving space between the fins.
  for (let i = 0; i < (roadster || longtail ? 0 : sharp ? 6 : 4); i++) {
    const z = rear + 0.062 + i * (sharp ? 0.138 : 0.128)
    panel(trim, carbon, 15, 1, (t, v) => {
      const [x, y] = roof(z, t * 1.87 - 0.935)
      return [x, y + 0.05 - v * 0.016, z - 0.069 + v * 0.134]
    })
    line(
      trim,
      black,
      0.011,
      range(13, (t) => {
        const [x, y] = roof(z, t * 1.87 - 0.935)
        return [x, y + 0.046, z - 0.068]
      }),
    )
  }
  const deckStart = longtail ? 0.802 : roadster ? 0.789 : 0.73
  panel(trim, carbon, 24, 5, (u, v) => deck(-L * lerp(deckStart, 0.949, v), (u * 2 - 1) * 0.593, 0.01))
  for (const s of sides)
    for (let j = 0; j < 6; j++)
      line(
        trim,
        steel,
        0.008,
        range(9, (u) => deck(-L * lerp(deckStart, 0.949, (j + 1) / 7), s * (0.081 + 0.433 * u), 0.021)),
      )
  if (racer) trackKit(b, m, accent, paint)
  fascia(b, m, paint, spec, L, W, station, cut, waist, deck)
}

function trackKit(b, m, accent, paint) {
  const { box, line, panel, rod } = b,
    { trim, coat } = m
  // Roof scoop flows into a centre fin between two swan-neck wing mounts.
  box(trim, carbon, 0, 1.182, -0.562, 0.301, 0.131, 0.753, 0.062, -0.049)
  box(trim, black, 0, 1.205, -0.184, 0.221, 0.044, 0.008, 0.003)
  const spine = (u, v) => [0, lerp(0.795, 1.233 - 0.079 * u, v), lerp(-0.63, -2.126, u)]
  panel(trim, carbon, 1, 1, spine)
  line(trim, accent, 0.013, [spine(0, 1), spine(1, 1)])
  for (const s of sides) {
    box(trim, carbon, s * 0.423, 0.978, -2.026, 0.04, 0.39, 0.117, 0.014, 0.387)
    rod(trim, carbon, [s * 0.423, 1.14, -1.96], [s * 0.423, 1.19, -2.237], 0.023)
    box(coat, paint, 0.985 * s, 1.147, -2.226, 0.026, 0.202, 0.401, 0.011, 0.081)
    rod(trim, accent, [s * 1.001, 1.089, -2.063], [s * 1.001, 1.114, -2.402], 0.011)
  }
  for (const tier of [0, 1]) {
    const wing = (u, v) => [
      1.97 * (u - 0.5),
      1.081 + 0.09 * tier + 0.036 * v,
      -2.037 - 0.311 * v - 0.042 * tier,
    ]
    panel(trim, carbon, 2, 1, wing)
    line(trim, tier ? accent : carbon, 0.012, [wing(0, 1), wing(1, 1)])
  }
}

function headlamps(b, m, spec, s, hood) {
  const { panel, line, rod, patch } = b
  const { trim, led } = m
  const { sharp, racer, roadster, longtail } = spec
  const lamp = sharp
    ? [
        [0.411, 0.959],
        [0.735, 0.838],
        [0.941, 0.825],
        [0.882, 0.926],
        [0.598, 0.978],
      ]
    : [
        [0.448, 0.936],
        [0.636, 0.882],
        [0.834, 0.79],
        [0.885, 0.825],
        [0.851, 0.927],
        [0.702, 0.949],
      ]
  const blade = (pts, material, r) =>
    line(
      material,
      ice,
      r,
      pts.map(([x, t]) => hood(x, t, 0.026)),
    )
  if (roadster) {
    const oval = (u, v, lift = 0.013) => {
      const a = u * 2 * PI,
        x = cos(a) * v,
        z = sin(a) * v
      return hood(0.742 + x * 0.137 - z * 0.049, 0.876 + z * 0.073, lift)
    }
    panel(trim, black, 22, 4, oval)
    line(
      led,
      ice,
      0.013,
      range(18, (u) => oval(0.32 + 0.837 * u, 0.847, 0.03)),
    )
    line(
      m.turn[s],
      ice,
      0.009,
      range(6, (u) => oval(0.173 + 0.132 * u, 0.847, 0.03)),
    )
    for (const x of [0.699, 0.782]) {
      rod(trim, steel, hood(x, 0.879, 0.011), hood(x, 0.879, 0.042), 0.04, 14)
      rod(led, ice, hood(x, 0.879, 0.043), hood(x, 0.879, 0.047), 0.027, 14)
    }
    return
  }
  if (longtail) {
    const lens = (u, v, lift = 0.011) =>
      hood(0.826 - 0.372 * u * u + v * (0.082 + 0.22 * u), 0.728 + 0.221 * u, lift)
    panel(trim, black, 16, 5, lens)
    for (const v of [0.18, 0.823])
      line(
        v < 0.5 ? led : m.turn[s],
        ice,
        0.011,
        range(17, (u) => lens(0.025 + 0.942 * u, v, 0.024)),
      )
    for (let j = 0; j < 5; j++)
      line(
        led,
        ice,
        0.009,
        range(5, (v) => lens(0.564 + j * 0.08, 0.345 + 0.275 * v, 0.025)),
      )
    return
  }
  if (racer) {
    patch(trim, black, lamp, hood)
    for (let i = 0; i < 4; i++) {
      const x = 0.521 + i * 0.091,
        t = 0.946 - 0.027 * i
      blade(
        [
          [x, t],
          [x + 0.082, t + 0.014],
          [x + 0.087, t - 0.026],
        ],
        led,
        0.012,
      )
    }
    blade(
      [
        [0.634, 0.961],
        [0.749, 0.935],
        [0.86, 0.916],
      ],
      m.turn[s],
      0.009,
    )
    return
  }
  patch(trim, black, lamp, hood)
  if (sharp) {
    blade(
      [
        [0.48, 0.952],
        [0.656, 0.916],
        [0.856, 0.858],
      ],
      led,
      0.015,
    )
    blade(
      [
        [0.656, 0.916],
        [0.698, 0.872],
      ],
      led,
      0.011,
    )
    blade(
      [
        [0.613, 0.962],
        [0.768, 0.93],
        [0.86, 0.908],
      ],
      m.turn[s],
      0.008,
    )
  } else {
    blade(
      [
        [0.485, 0.935],
        [0.65, 0.933],
        [0.805, 0.91],
        [0.855, 0.825],
      ],
      led,
      0.012,
    )
    blade(
      [
        [0.656, 0.887],
        [0.747, 0.853],
        [0.832, 0.808],
      ],
      m.turn[s],
      0.008,
    )
  }
  for (const [x, t] of sharp
    ? [
        [0.746, 0.877],
        [0.84, 0.851],
      ]
    : [
        [0.671, 0.91],
        [0.766, 0.883],
      ]) {
    rod(trim, steel, hood(x, t, 0.01), hood(x, t, 0.029), 0.036, 14)
    rod(led, ice, hood(x, t, 0.03), hood(x, t, 0.036), 0.022, 14)
  }
}

function grille(b, m, spec, paint, nose) {
  const { panel, line, rod, patch } = b
  const { trim, coat } = m
  const { sharp, longtail, accent } = spec
  const duct = sharp
    ? [
        [0.358, 0.182],
        [0.68, 0.366],
        [0.924, 0.391],
        [0.946, 0.299],
        [0.865, 0.152],
        [0.412, 0.152],
      ]
    : [
        [0.39, 0.314],
        [0.576, 0.408],
        [0.89, 0.422],
        [0.9, 0.322],
        [0.743, 0.18],
        [0.574, 0.183],
      ]
  if (longtail) {
    const inlet = (u, v) => nose(0.948 * u, lerp(0.152 + 0.084 * u ** 5, 0.354 + 0.032 * u, v), 0.015)
    panel(trim, black, 18, 4, inlet)
    line(
      trim,
      accent,
      0.012,
      range(18, (u) => inlet(u, 0)),
    )
    for (let j = 0; j < 9; j++) {
      const x = 0.073 + 0.096 * j
      rod(trim, steel, inlet(x, 0.056), inlet(x + 0.05, 0.889), 0.007, 5)
    }
    rod(coat, paint, inlet(0.445, 0.01), inlet(0.312, 1.066), 0.027)
    return
  }
  patch(trim, black, duct, nose)
  for (let i = 0; i < 3; i++) {
    const y = 0.222 + 0.049 * i
    line(
      trim,
      steel,
      0.007,
      range(7, (u) => nose(lerp(0.554 + 0.043 * i, 0.794 + 0.026 * i, u), y + 0.014 * u, 0.034)),
    )
  }
  if (sharp) {
    rod(trim, carbon, nose(0.715, 0.164, 0.039), nose(0.837, 0.381, 0.046), 0.017)
    rod(trim, carbon, nose(0.67, 0.164, 0.039), nose(0.783, 0.359, 0.046), 0.012)
  }
  const mouth = sharp
    ? [
        [0, 0.307],
        [0.381, 0.298],
        [0.287, 0.236],
        [0.221, 0.154],
        [0, 0.154],
      ]
    : [
        [0, 0.333],
        [0.266, 0.336],
        [0.487, 0.156],
        [0, 0.156],
      ]
  patch(trim, black, mouth, nose)
  for (let i = 0; i < 4; i++) {
    const y = 0.177 + 0.032 * i
    rod(trim, carbon, nose(0, y, 0.024), nose(sharp ? 0.208 + 0.018 * i : 0.385 - 0.038 * i, y, 0.025), 0.006)
  }
}

function fascia(b, m, paint, spec, L, W, station, cut, waist, deck) {
  const { panel, line, rod, patch, box } = b
  const { coat, trim, led, brake } = m
  const { sharp, racer, roadster, longtail, accent } = spec
  const at = (f, s, u, y, lift = 0.012) => {
    const [w, h] = station(L * f)
    return [s * u * waist(w, h, y), y, cut(L * f, abs(u)) + lift * f]
  }
  for (const f of sides) {
    const [w, h] = station(L * f)
    panel(coat, paint, 52, 7, (u, v) => {
      const x = u * 2 - 1,
        y = lerp(0.137, deck(L * f, x)[1], v)
      return [waist(w, h, y) * x, y, cut(L * f, abs(x))]
    })
    panel(trim, black, 42, 2, (u, v) => {
      const x = u * 2 - 1
      return [
        x * lerp(w * W, waist(w, h, 0.155), v),
        0.104 + 0.052 * v,
        cut(L * f, abs(x)) + f * (0.054 - 0.04 * v),
      ]
    })
    line(
      trim,
      racer && f > 0 ? accent : carbon,
      0.021,
      range(32, (u) => [w * W * (u * 2 - 1), 0.112, cut(L * f, abs(u * 2 - 1)) + f * 0.049]),
    )
    for (const s of sides) {
      const z0 = f * L,
        z1 = f * (L - 0.51)
      const skirt = (u, v) => {
        const z = lerp(z0, z1, u),
          [width, high] = station(z)
        return [
          s * lerp(width * W, waist(width, high, 0.155), v),
          0.104 + 0.052 * v,
          cut(z, 1) + f * (1 - u) * (0.054 - 0.04 * v),
        ]
      }
      panel(trim, black, 12, 2, skirt)
      line(
        trim,
        carbon,
        0.021,
        range(12, (u) => skirt(u, 0)),
      )
    }
  }
  for (const s of sides) {
    const nose = (x, y, lift) => at(1, s, x, y, lift)
    const tail = (x, y, lift) => at(-1, s, x, y, lift)
    const hood = (x, t, lift = 0.008) => deck(t * L, s * x, lift)
    headlamps(b, m, spec, s, hood)
    grille(b, m, spec, paint, nose)
    const lightwell = [
      [0, 0.724],
      [0.616, 0.739],
      [0.95, 0.694],
      [0.92, 0.531],
      [0.711, 0.517],
      [0, 0.538],
    ]
    patch(trim, black, lightwell, tail)
    if (roadster || longtail) {
      const ribbon = (u, v) => {
        const x = u * 0.868
        return tail(x, 0.648 + 0.053 * u ** 3 - v * (0.032 + 0.064 * u), 0.044)
      }
      line(
        brake,
        0xffffff,
        0.013,
        range(20, (u) => ribbon(u, 0)),
      )
      if (longtail) {
        line(
          brake,
          0xffffff,
          0.011,
          range(20, (u) => ribbon(u, 1)),
        )
        rod(brake, 0xffffff, ribbon(1, 0), ribbon(1, 1), 0.013)
      } else
        for (let j = 0; j < 7; j++) {
          const u = 0.551 + 0.067 * j
          rod(brake, 0xffbbbb, ribbon(u, 0.226), ribbon(u - 0.042, 0.984), 0.009)
        }
    } else if (racer) {
      for (let j = 0; j < 3; j++) {
        const x = 0.361 + 0.168 * j
        line(brake, 0xffffff, 0.018, [
          tail(x, 0.699, 0.036),
          tail(x + 0.129, 0.645, 0.04),
          tail(x + 0.013, 0.586, 0.036),
        ])
      }
    } else if (sharp) {
      for (const d of [0, 0.084]) {
        const x = 0.612 + d
        rod(brake, 0xffffff, tail(0.052 + d, 0.65, 0.037), tail(x, 0.657, 0.037), 0.011)
        const fork = tail(x, 0.657, 0.037)
        rod(brake, 0xffffff, fork, tail(x + 0.154, 0.703, 0.051), 0.013)
        rod(brake, 0xffffff, fork, tail(x + 0.191, 0.582, 0.051), 0.013)
      }
    } else {
      for (const x of [0.562, 0.794]) {
        const loop = (rad, lift, color, mat, r) =>
          line(
            mat,
            color,
            r,
            range(19, (t) => {
              const a = t * 2 * PI * 0.95
              return tail(x + rad * sin(a) * 1.21, 0.63 + rad * cos(a), lift)
            }),
            true,
          )
        loop(0.076, 0.039, 0x460317, trim, 0.023)
        loop(0.068, 0.051, 0xffffff, brake, 0.013)
        loop(0.035, 0.044, 0x9f1a2f, trim, 0.011)
      }
      line(
        brake,
        0xffafaf,
        0.008,
        range(8, (t) => tail(0.04 + t * 0.387, 0.66, 0.032)),
      )
    }
    line(
      m.turn[s],
      0xffffff,
      0.007,
      range(9, (t) => tail(0.591 + 0.291 * t, 0.55, 0.036)),
    )
    // Rear diffuser, vertical strakes and separate chromed exhaust throats.
    patch(
      trim,
      black,
      [
        [0, 0.349],
        [0.523, 0.355],
        [0.844, 0.429],
        [0.965, 0.281],
        [0.884, 0.12],
        [0, 0.12],
      ],
      tail,
    )
    for (const u of [0.105, 0.219, 0.409, 0.782]) {
      const [x, , z] = tail(u, 0.204, 0.006)
      box(trim, carbon, x, 0.202, z, 0.021, 0.194, 0.122, 0.005, -0.29)
    }
    for (const x of sharp ? [0.364] : longtail ? [0.539] : [0.531, 0.686]) {
      const y = sharp ? 0.392 : 0.297,
        r = sharp ? 0.089 : 0.062
      rod(trim, steel, tail(x, y, -0.01), tail(x, y, 0.067), r, sharp ? 6 : 20)
      rod(trim, 0x040509, tail(x, y, 0.068), tail(x, y, 0.072), r * 0.83, sharp ? 6 : 20)
    }
    // High fixed wing with end plates on the track car, a swept lip on the GT.
    if (sharp && !racer) {
      box(trim, carbon, s * 0.481, 0.921, -2.076, 0.036, 0.246, 0.164, 0.012, 0.32)
      box(trim, carbon, s * 0.921, 1.043, -2.157, 0.018, 0.149, 0.364, 0.008, 0.14)
    }
  }
  if (longtail || roadster) {
    const lip = (t, v) => {
      const x = (2 * t - 1) * 0.863
      return deck(-L + 0.156 * (1 - v), x, 0.009 + v * (longtail ? 0.039 : 0.048))
    }
    panel(coat, paint, 22, 3, lip)
    line(
      trim,
      carbon,
      0.014,
      range(22, (u) => lip(u, 1)),
    )
  } else if (!racer) {
    panel(trim, carbon, 36, 3, (t, v) => {
      const u = 2 * t - 1
      return sharp
        ? [0.926 * u, 1.036 + 0.034 * v - 0.037 * u * u, -2.03 - 0.241 * v + 0.078 * u * u]
        : [0.772 * u, 0.803 + 0.067 * v - 0.014 * u * u, -2.183 - 0.148 * v + 0.084 * u * u]
    })
    line(
      trim,
      black,
      0.014,
      range(28, (t) => {
        const u = 2 * t - 1
        return sharp
          ? [0.926 * u, 1.07 - 0.037 * u * u, -2.271 + 0.078 * u * u]
          : [0.772 * u, 0.87 - 0.014 * u * u, -2.331 + 0.084 * u * u]
      }),
    )
  }
  const badge = deck(L * 0.953, 0, 0.012)
  box(trim, black, ...badge, 0.083, 0.017, 0.119, 0.008, 0.23)
  box(
    led,
    sharp ? 0xffbf30 : 0xffe5bb,
    badge[0],
    badge[1] + 0.012,
    badge[2],
    0.033,
    0.008,
    0.069,
    0.003,
    0.23,
  )
}
