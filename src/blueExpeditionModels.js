import * as T from 'three'
import { parts } from './blueModels.js'
import { random } from './kit.js'

const { sin, cos, PI } = Math
const ochre = 0xffb11f,
  orange = 0xec571b,
  cream = 0xeaf4e8,
  ink = 0x122435,
  steel = 0x8baeb3
const sides = [-1, 1]
export function group(root, x = 0, y = 0, z = 0) {
  const child = new T.Group()
  child.position.set(x, y, z)
  root.add(child)
  return child
}

function fin(k, color, path) {
  for (let i = 1; i < path.length - 1; i++)
    k.piece(
      color,
      new T.BufferGeometry().setAttribute(
        'position',
        new T.Float32BufferAttribute([...path[0], ...path[i], ...path[i + 1]], 3),
      ),
    )
}

export function creature(id, material) {
  const root = new T.Group(),
    k = parts(root, material)
  root.name = id
  const rand = random(649)
  const tail = group(root),
    f = parts(tail, material)
  tail.name = 'fin'
  if (id === 'bell') {
    k.piece(0x8ae5fc, new T.SphereGeometry(0.766, 36, 14, 0, 2 * PI, 0, PI * 0.5), 0, 0.78, 0, 1, 0.66, 1)
    for (let j = 0; j < 4; j++) {
      const a = j * PI * 0.5
      k.ring(0xb18bd3, cos(a) * 0.24, 1.225, sin(a) * 0.24, 0.128, 0.034, PI * 0.5, 0.09)
    }
    k.ring(0xbce2ff, 0, 0.788, 0, 0.75, 0.033, PI * 0.5)
    for (let j = 0; j < 42; j++) {
      const a = (j * PI) / 21,
        r = 0.68
      k.rod(
        0xecffff,
        0.01,
        [r * cos(a), 0.78, r * sin(a)],
        [r * 0.95 * cos(a), 0.59 + 0.084 * sin(j), r * 0.95 * sin(a)],
      )
    }
    tail.position.y = 0.77
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4
      f.tube(
        i % 2 ? 0x96cbda : 0xcdc6ff,
        0.041,
        Array.from({ length: 8 }, (_, j) => [
          0.17 * cos(a) + 0.061 * cos(a + j * 1.5),
          -0.092 * j,
          0.17 * sin(a) + 0.061 * sin(a + j * 1.5),
        ]),
      )
    }
  } else if (id === 'cuttle') {
    k.oval(0xceb892, 0, 0.53, 0, 0.39, 0.282, 0.68)
    k.oval(0xd3894a, 0, 0.677, 0, 0.36, 0.21, 0.646)
    k.oval(0xd9b78c, 0, 0.55, 0.638, 0.309, 0.25, 0.246)
    for (const d of sides) {
      for (let i = 0; i < 20; i++) {
        const z = i * 0.061 - 0.56,
          w = Math.sqrt(1 - (z * z) / 0.47)
        k.oval(0xe9af7c, d * 0.39 * w, 0.554 + 0.03 * sin(i * 0.68), z, 0.131 * w, 0.024, 0.11)
        if (i % 2 === 0)
          k.rod(
            0x8e553f,
            0.019,
            [d * 0.027, 0.904 - 0.28 * (1 - w), z],
            [d * 0.25 * w, 0.806 - 0.24 * (1 - w), z - 0.05],
          )
      }
      k.oval(0xe2d793, d * 0.229, 0.621, 0.698, 0.12, 0.123, 0.14)
      k.small(ink, d * 0.294, 0.64, 0.789, 0.067, 0.034, 0.064)
    }
    tail.position.set(0, 0.536, 0.814)
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 0.047
      f.tube(i % 2 ? 0xb98055 : 0xf6be8b, 0.032, [
        [x, 0, -0.114],
        [x * 1.34, -0.066, 0.12],
        [x * 1.56, -0.162 + sin(i) * 0.06, 0.31],
        [x * 1.64, -0.08 + sin(i) * 0.08, 0.44 + 0.072 * cos(i)],
      ])
    }
  } else {
    const dark = id === 'bream',
      width = dark ? 0.256 : 0.378
    k.oval(dark ? 0xa1b5c9 : 0xe4c24d, 0, 0.56, 0, width, 0.43, 0.754)
    k.oval(cream, 0, 0.408, 0.083, width * 0.94, 0.317, 0.671)
    k.oval(dark ? 0x667f8d : 0x808b39, 0, 0.75, -0.08, width * 0.82, 0.271, 0.626)
    for (const d of sides) {
      k.oval(dark ? 0x91bec0 : 0xe0a243, d * width * 0.41, 0.594, 0.34, width * 0.602, 0.24, 0.207)
      k.oval(0xf2c658, d * width * 0.66, 0.683, 0.491, 0.066, 0.078, 0.082)
      k.small(ink, d * width * 0.72, 0.682, 0.527, 0.054)
      k.small(0xfffdeb, d * width * 0.84, 0.718, 0.54, 0.014)
      fin(k, 0xcdad52, [
        [d * width, 0.54, 0.222],
        [d * (width + 0.265), 0.366, -0.064],
        [d * (width + 0.178), 0.523, -0.128],
      ])
      if (dark) {
        for (let j = 0; j < 6; j++) {
          const z = 0.146 - j * 0.112
          k.oval(0x3b566a, d * width * 0.993 * Math.sqrt(1 - (z * z) / 0.58), 0.62, z, 0.022, 0.185, 0.026, 0.28)
        }
        for (let j = 0; j < 14; j++) k.small(0xd6e4e0, d * width * (0.99 - j * 0.013), 0.58, 0.06 - 0.031 * j, 0.011)
      } else {
        for (let j = 0; j < 45; j++) {
          const z = rand() * 0.96 - 0.54,
            y = rand() * 0.45
          const x = width * Math.sqrt(Math.max(0, 1 - (z * z) / 0.57 - (y * y) / 0.188))
          k.small(0x263f37, d * x, 0.565 + y, z, 0.03 + 0.017 * rand())
        }
      }
    }
    for (let j = 0; j < (dark ? 13 : 5); j++) {
      const z = 0.28 - 0.064 * j
      const height = 0.972 - 0.33 * z * z
      k.rod(dark ? 0x496472 : 0xd6b039, 0.05, [0, height - 0.07, z], [0, height + 0.115, z - 0.078], true)
    }
    k.oval(ink, 0, 0.493, 0.753, 0.102, 0.017, 0.016)
    tail.position.set(0, 0.55, -0.61)
    for (const d of sides)
      fin(f, dark ? 0x446473 : 0xe6b046, [
        [0, 0, 0],
        [0, d * 0.11, 0],
        [0, d * 0.315, -0.48],
        [0, 0, -0.362],
      ])
  }
  k.finish()
  f.finish()
  return root
}

export function passenger(root, mat, vest) {
  const k = parts(root, mat)
  k.oval(ink, 0, 0, 0, 0.23, 0.38, 0.169)
  k.oval(vest, 0, 0.088, 0.014, 0.27, 0.29, 0.185)
  for (const side of sides) {
    k.rod(ink, 0.073, [side * 0.17, 0.185, 0], [side * 0.453, 0.042, 0.072])
    k.rod(0xeab57c, 0.056, [side * 0.447, 0.042, 0.072], [side * 0.47, 0.25, 0.25])
    k.oval(cream, side * 0.13, 0.21, 0.16, 0.05, 0.088, 0.018)
    k.rod(ink, 0.034, [side * 0.061, -0.06, 0.19], [side * 0.184, -0.06, 0.15])
  }
  k.oval(0xdfa47b, 0, 0.54, 0, 0.165, 0.207, 0.151)
  k.oval(ochre, 0, 0.686, 0, 0.192, 0.123, 0.173)
  k.oval(ochre, 0, 0.634, 0.075, 0.187, 0.028, 0.17)
  k.finish()
}

export function pilot(root, mat, sub) {
  const shell = group(root),
    k = parts(shell, mat)
  const screws = [],
    rescued = []
  if (sub) {
    k.oval(cream, 0, 0, 0, 0.872, 0.72, 1.51)
    k.oval(ochre, 0, 0.159, -0.013, 0.874, 0.682, 1.435)
    k.oval(ink, 0, 0.153, -1.011, 0.662, 0.598, 0.648)
    k.ring(steel, 0, 0.179, -1.355, 0.543, 0.054)
    k.oval(0x196989, 0, 0.175, -1.26, 0.517, 0.48, 0.437)
    k.oval(0x76bdd4, -0.148, 0.381, -1.627, 0.132, 0.063, 0.037)
    for (const d of sides) {
      k.rod(steel, 0.073, [d * 0.512, -0.724, -1.16], [d * 0.512, -0.724, 1.044])
      for (const z of [-0.79, 0.69]) {
        k.rod(steel, 0.052, [d * 0.512, -0.748, z], [d * 0.521, -0.21, z])
        k.rod(cream, 0.2, [d * 0.682, -0.253, z], [d * 0.821, -0.224, z])
      }
      k.rod(ink, 0.26, [d * 0.85, 0.016, 0.27], [d * 0.85, 0.016, 0.966])
      k.ring(ochre, d * 0.85, 0.016, 0.982, 0.256, 0.049)
      const spin = group(shell, d * 0.85, 0.016, 1.004)
      const screw = parts(spin, mat)
      for (let j = 0; j < 3; j++) {
        const a = (j * 2 * PI) / 3
        screw.oval(0x7e8f9e, 0.117 * cos(a), 0.117 * sin(a), 0, 0.137, 0.055, 0.021, 0.19, 0.13, a)
      }
      screw.small(cream, 0, 0, 0.014, 0.065)
      screw.finish()
      screws.push(spin)
      k.rod(ink, 0.151, [d * 0.598, 0.543, -0.634], [d * 0.598, 0.543, -1.017])
      k.rod(0xdfffff, 0.116, [d * 0.598, 0.543, -1.019], [d * 0.598, 0.543, -1.053])
      k.ring(0x495255, d * 0.824, 0.198, -0.252, 0.209, 0.038, 0, PI * 0.5)
      k.oval(0x074869, d * 0.849, 0.198, -0.252, 0.035, 0.191, 0.191)
    }
    k.box(ochre, 0, 0.783, 0.391, 0.48, 0.381, 0.553)
    k.rod(ink, 0.045, [0, 0.677, 0.339], [0, 1.38, 0.339])
    k.small(orange, 0, 1.42, 0.339, 0.089)
    k.box(ochre, 0, 0.609, 1.115, 0.054, 0.664, 0.663, -0.42)
    k.ring(steel, 0, 0.843, -0.286, 0.238, 0.036, PI * 0.5)
  } else {
    k.box(steel, 0, 0.094, 0.085, 1.94, 0.216, 3.72)
    for (const d of sides) {
      k.rod(orange, 0.314, [d * 0.891, 0.286, -1.68], [d * 0.891, 0.286, 2])
      k.rod(orange, 0.318, [d * 0.904, 0.286, -1.53], [0, 0.45, -2.34])
      k.rod(ink, 0.047, [d * 1.19, 0.293, -1.51], [d * 1.19, 0.293, 1.97])
      for (const z of [-1.45, -0.44, 0.517, 1.602]) k.ring(cream, d * 0.891, 0.286, z, 0.316, 0.046)
      const human = group(shell, d * 0.491, 0.59, 1.06)
      passenger(human, mat, d < 0 ? orange : ochre)
      rescued.push(human)
    }
    k.box(ink, 0, 0.431, 1.953, 0.594, 0.842, 0.623)
    k.box(cream, 0, 0.38, 2.25, 0.41, 0.156, 0.045)
    k.box(cream, 0, 0.544, -0.576, 0.759, 0.708, 0.616)
    k.box(0x34536c, 0, 0.974, -0.834, 0.935, 0.27, 0.066, -0.23)
    k.ring(ink, 0, 0.836, -0.189, 0.194, 0.027, -0.58)
    k.rod(ink, 0.031, [-0.46, 0.472, 0.559], [-0.46, 1.885, 0.559])
    k.small(0xdb2233, -0.46, 1.93, 0.559, 0.085)
    const driver = group(shell, 0, 0.72, 0.306)
    passenger(driver, mat, ochre)
    driver.rotation.y = PI
  }
  k.finish()
  return {
    root,
    animate(s, dt) {
      shell.rotation.x = 0.039 * sin(1.91 * s.sceneTime) + (sub ? 0.049 * s.vy : 0.011 * s.speed)
      shell.rotation.z = 0.053 * cos(1.98 * s.sceneTime)
      shell.position.y = 0.078 * sin(1.58 * s.sceneTime)
      for (const prop of screws) prop.rotation.z += dt * (4 + s.speed * 8)
      rescued[0] && (rescued[0].visible = !!s.notes.first)
      rescued[1] && (rescued[1].visible = !!s.notes.second)
    },
  }
}
