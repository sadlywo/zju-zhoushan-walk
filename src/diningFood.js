import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Merge each serving into one reusable coloured mesh. Separate porcelain and
// food meshes let the portion shrink without shrinking the plates.
const cache = new Map()
const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54, metalness: 0.06 })
const porcelain = 0xfffaf1,
  rim = 0x317373,
  scallion = 0x68a73d,
  soy = 0x823411,
  egg = 0xffcc37,
  red = 0xda3621

function portions(key, build) {
  if (!cache.has(key)) {
    const parts = []
    function piece(geo, tint, x, y, z, rot = 0, pitch = 0) {
      const part = geo.index ? geo.toNonIndexed() : geo
      part.rotateZ(pitch).rotateY(rot).translate(x, y, z)
      const colors = new T.BufferAttribute(new Float32Array(part.attributes.position.count * 3), 3)
      const c = new T.Color(tint)
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b)
      part.setAttribute('color', colors)
      parts.push(part)
    }
    const oval = (x, y, z, w, h, d, tint, r = 0, p = 0) =>
      piece(new T.SphereGeometry(1, 10, 6).scale(w, h, d), tint, x, y, z, r, p)
    const cube = (x, y, z, w, h, d, tint, r = 0) => piece(new T.BoxGeometry(w, h, d), tint, x, y, z, r)
    const cup = (x, y, z, t, b, h, tint, n = 16) => piece(new T.CylinderGeometry(t, b, h, n), tint, x, y, z)
    const arc = (x, y, z, r, t, span, tint, rot = 0) =>
      piece(new T.TorusGeometry(r, t, 5, 13, span).rotateX(-Math.PI / 2), tint, x, y, z, rot)
    build({ oval, cube, cup, arc })
    const mesh = new T.Mesh(mergeGeometries(parts), surface)
    mesh.name = '知味馆 / ' + key
    mesh.receiveShadow = true
    cache.set(key, mesh)
  }
  return cache.get(key).clone()
}

export function plate() {
  return portions('小碟', ({ cup, arc }) => {
    cup(0, 0.004, 0, 0.059, 0.054, 0.007, porcelain)
    cup(0, 0.012, 0, 0.095, 0.072, 0.014, porcelain, 24)
    arc(0, 0.019, 0, 0.09, 0.002, Math.PI * 2, rim)
  })
}

export function serving(shape) {
  return portions(shape, ({ oval, cube, cup, arc }) => {
    const orbit = (n, r, f) => {
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n
        f(Math.cos(a) * r, -Math.sin(a) * r, a, i)
      }
    }
    const sprinkle = (count = 12, h = 0.042) => {
      for (let j = 0; j < count; j++) {
        const x = 0.059 * Math.sin(j * 1.81),
          z = 0.037 * Math.cos(j * 2.33)
        cube(x, h, z, 0.012, 0.005, 0.004, j % 4 === 1 ? red : scallion, j)
      }
    }
    if (shape === 'fish' || shape === 'sole') {
      cup(0, 0.004, 0, 0.078, 0.075, 0.006, shape === 'fish' ? soy : 0xd59741)
      for (let i = -1; i <= 1; i++) {
        oval(i * 0.044, 0.021, 0, 0.024, 0.018, 0.057, shape === 'fish' ? 0xbd5a23 : 0xecd2a3, i * 0.18)
        for (let j = -1; j <= 1; j++)
          cube(i * 0.044, 0.038, j * 0.017, 0.029, 0.002, 0.003, shape === 'fish' ? 0x913414 : 0xd7964c, 0.29)
      }
      sprinkle(14, 0.043)
    } else if (shape === 'clam' || shape === 'dumpling' || shape === 'buns') {
      const buns = shape === 'buns'
      orbit(buns ? 4 : 6, buns ? 0.043 : 0.051, (x, z, a) => {
        if (shape === 'clam') {
          oval(x, 0.011, z, 0.031, 0.009, 0.021, 0xb99c6c, a)
          oval(x, 0.021, z, 0.021, 0.007, 0.014, 0xffcc83, a)
          oval(x - 0.018 * Math.cos(a), 0.033, z + 0.018 * Math.sin(a), 0.027, 0.006, 0.021, 0xddd7bb, a, -0.89)
          for (let i = -1; i <= 1; i++)
            cube(x - 0.022 * Math.cos(a), 0.044, z + 0.022 * Math.sin(a) + i * 0.007, 0.013, 0.003, 0.002, 0xba9e75, a)
        } else {
          oval(x, 0.021, z, buns ? 0.029 : 0.018, 0.023, 0.028, porcelain, a)
          if (buns) cup(x, 0.044, z, 0.008, 0.024, 0.013, 0xffedcc, 7)
          else cube(x, 0.043, z, 0.008, 0.008, 0.034, 0xf8e6bc, a)
        }
      })
    } else if (shape === 'prawn') {
      orbit(5, 0.05, (x, z, a) => {
        arc(x, 0.017, z, 0.017, 0.01, 4.4, 0xff8038, a)
        for (let j = 0; j < 4; j++) {
          const b = a + j * 0.92
          oval(
            x + 0.017 * Math.cos(b),
            0.017,
            z - 0.017 * Math.sin(b),
            0.011,
            0.011,
            0.008,
            j % 2 ? 0xff9551 : 0xf96d29,
            b,
          )
        }
        oval(x + 0.015 * Math.cos(a), 0.03, z - 0.015 * Math.sin(a), 0.003, 0.002, 0.003, 0x38241b)
      })
      sprinkle(5, 0.031)
    } else if (shape === 'cake' || shape === 'toast') {
      const cake = shape === 'cake'
      for (let i = 0; i < 4; i++)
        cube(0, 0.012 + 0.014 * i, 0, 0.104, 0.016, 0.081, i % 2 ? (cake ? porcelain : 0xd39651) : 0xf3cb8d)
      if (cake)
        for (let i = -1; i <= 1; i++) {
          oval(0.03 * i, 0.074, 0, 0.015, 0.019, 0.016, red)
          cup(0.03 * i, 0.093, 0, 0.009, 0.012, 0.006, scallion, 6)
        }
    } else if (shape === 'tea') {
      cup(0, 0.071, 0, 0.04, 0.031, 0.132, 0xc98432)
      cup(0, 0.094, 0, 0.039, 0.037, 0.052, bone)
      cup(0, 0.142, 0, 0.043, 0.042, 0.01, rim)
      cube(0.009, 0.171, 0, 0.004, 0.064, 0.004, porcelain)
    } else if (shape === 'noodles' || shape === 'rice') {
      cup(0, 0.029, 0, 0.076, 0.034, 0.057, porcelain, 24)
      arc(0, 0.056, 0, 0.074, 0.002, Math.PI * 2, rim)
      if (shape === 'rice') {
        oval(0, 0.064, 0, 0.069, 0.022, 0.069, porcelain)
      } else {
        cup(0, 0.056, 0, 0.068, 0.065, 0.004, soy)
        for (let i = 0; i < 7; i++)
          arc(
            0.012 * Math.cos(i),
            0.061 + 0.001 * i,
            0.011 * Math.sin(i),
            0.028 + i * 0.003,
            0.003,
            4.9,
            0xffcf79,
            i * 2,
          )
        for (let i = 0; i < 3; i++) oval(0.034, 0.072, (i - 1) * 0.021, 0.022, 0.005, 0.016, 0xb46039, i * 0.3)
        sprinkle(16, 0.076)
      }
    } else {
      const shades = {
        hotpot: [0xba4123, 0xf0c69b, scallion, 0xe38322],
        pork: [0x903e15, 0xcb6628, 0xdf6f1d],
        tomato: [red, egg, 0xf94d27, 0xeab63f],
        greens: [scallion, 0x488e34, 0x85ae4f, 0xadcb58],
      }[shape] ?? [egg, red]
      for (let i = 0; i < 18; i++) {
        const a = i * 2.396,
          r = 0.013 * Math.sqrt(i)
        oval(
          r * Math.cos(a),
          0.015 + 0.012 * (1 - i / 18),
          r * Math.sin(a),
          0.023,
          0.014,
          0.016,
          shades[i % shades.length],
          a,
        )
      }
      sprinkle(7, 0.036)
    }
  })
}
const bone = 0xffefd4
export function placeSetting(shapes) {
  const root = new T.Group(),
    courses = []
  const tray = portions('餐盘', ({ cube }) => {
    cube(0, 0.004, 0, 0.64, 0.008, 0.31, 0x384c4c)
    cube(0, 0.011, 0, 0.62, 0.01, 0.289, 0x6c9187)
  })
  root.add(tray)
  shapes.forEach((shape, i) => {
    const x = (i - (shapes.length - 1) * 0.5) * 0.202
    const base = plate(),
      food = serving(shape)
    base.position.set(x, 0.017, 0)
    food.position.set(x, 0.036, 0)
    root.add(base, food)
    courses.push(food)
  })
  return {
    root,
    courses,
    remaining(fraction) {
      for (const [i, food] of courses.entries()) {
        const f = T.MathUtils.clamp(courses.length * fraction - (courses.length - 1 - i), 0, 1)
        food.visible = f > 0.001
        food.scale.set(Math.sqrt(f), Math.sqrt(f), Math.sqrt(f))
      }
    },
  }
}
export function cutlery() {
  return portions('筷子', ({ cube }) => {
    for (const x of [-0.004, 0.004]) cube(x, 0, -0.052, 0.005, 0.005, 0.222, 0x673515)
  })
}
export function wok() {
  return portions('铁锅', ({ cup, arc, cube }) => {
    cup(0, 0, 0, 0.219, 0.113, 0.081, 0x263338)
    arc(0, 0.042, 0, 0.212, 0.008, Math.PI * 2, 0x84959b)
    cube(0.326, 0.032, 0, 0.266, 0.046, 0.038, 0x332a26)
  })
}
