import * as T from 'three'
import { canvasMap } from './kit.js'
import { gearFor, grandTourers, tune } from './drivetrain.js'

const sides = [-1, 1]
const black = 0x0d1015,
  graphite = 0x222a35,
  silver = 0xa6afba

function instruments(root, spec, type) {
  if (typeof document === 'undefined') return () => {}
  const accent = '#' + new T.Color(spec.accent).getHexString()
  const name = grandTourers[type].label.toUpperCase()
  function display(texture, x, y, z, w, h) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: texture, toneMapped: false }),
    )
    mesh.rotation.y = Math.PI
    mesh.position.set(x, y, z)
    root.add(mesh)
    return mesh
  }
  const plate = canvasMap(512, 120, (c) => {
    c.fillStyle = '#e9eef1'
    c.fillRect(0, 0, 512, 120)
    c.fillStyle = '#10161f'
    c.fillRect(5, 5, 502, 110)
    c.fillStyle = accent
    c.fillRect(13, 12, 19, 96)
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.fillStyle = 'white'
    c.font = 'italic 900 65px Arial'
    c.fillText(name, 267, 65, 414)
  })
  display(plate, 0, 0.449, -spec.d / 2 - 0.023, 0.453, 0.106)
  const lcd = canvasMap(768, 240, () => {})
  display(lcd, 0.365, 0.713, 0.459, 0.356, 0.132).rotation.x = 0.141
  const passenger = canvasMap(512, 92, (c) => {
    c.fillStyle = '#0a0f16'
    c.fillRect(0, 0, 512, 92)
    c.fillStyle = accent
    c.textAlign = 'center'
    c.font = 'italic bold 47px Arial'
    c.fillText(name.replace(' ', '    /    '), 256, 65, 466)
  })
  display(passenger, -0.32, 0.678, 0.488, 0.394, 0.071)
  let last = ''
  return (car) => {
    const speed = Math.round(Math.abs(car.speed) * 3.6)
    const gear = gearFor(car)
    const { limit, gears } = tune(car.type)
    const load =
      gear === 'P'
        ? 0
        : gear === 'R'
          ? speed / 20
          : (Math.abs(car.speed) * 3.6 * gears) / limit - (Number(gear.slice(1)) - 1)
    if (last === gear + speed) return
    last = gear + speed
    const c = lcd.image.getContext('2d')
    c.fillStyle = '#070d14'
    c.fillRect(0, 0, 768, 240)
    c.textAlign = 'center'
    for (let i = 0; i < 36; i++) {
      c.fillStyle = i > 3 + 32 * load ? '#33404d' : i > 28 ? '#ff242f' : accent
      c.fillRect(28 + i * 20, 18, 15, 23)
    }
    c.fillStyle = '#ffffff'
    c.font = 'italic 900 105px Arial'
    c.fillText(speed, 390, 158)
    c.font = 'bold 44px Arial'
    c.fillText(gear, 179, 146)
    c.fillStyle = accent
    c.font = 'bold 29px Arial'
    c.fillText(spec.sharp ? 'TRACK' : 'SPORT', 589, 146)
    c.fillStyle = '#b6c5d4'
    c.font = 'bold 27px Arial'
    c.fillText('km/h', 384, 199)
    lcd.needsUpdate = true
  }
}

export function cockpit(b, m, root, spec, { paint, type }) {
  const { box, rod, add, line, flush } = b,
    { trim, led } = m
  const { accent, roadster, racer, longtail, sharp } = spec
  const insert = roadster ? 0xda9863 : longtail ? 0x2b595e : sharp ? graphite : 0x74302a
  const bolster = roadster ? 0x773d25 : black
  // Fixed seat buckets, sill upholstery, dashboard and paddles.
  box(trim, black, 0, 0.22, -0.08, 1.52, 0.12, 1.92, 0.045)
  box(trim, black, 0, 0.482, 0.78, 1.55, 0.371, 0.511, 0.052)
  box(trim, roadster ? bolster : graphite, 0, 0.671, 0.667, 1.55, 0.123, 0.302, 0.038)
  box(trim, black, 0.365, 0.713, 0.512, 0.408, 0.169, 0.08, 0.023, 0.141)
  box(trim, black, -0.32, 0.679, 0.52, 0.432, 0.101, 0.051, 0.017)
  box(trim, black, 0, 0.473, 0.063, 0.237, 0.253, 0.946, 0.046, 0.085)
  box(trim, silver, 0, 0.631, 0.354, 0.109, 0.017, 0.173, 0.008)
  box(trim, black, 0, 0.647, 0.354, 0.096, 0.026, 0.151, 0.011)
  for (const s of sides) {
    const x = 0.365 * s
    box(trim, bolster, x, 0.333, -0.168, 0.528, 0.124, 0.557, 0.046)
    box(trim, insert, x, 0.684, -0.504, 0.444, 0.681, 0.132, 0.06, -0.223)
    box(trim, bolster, x, 0.943, -0.515, 0.302, 0.189, 0.121, 0.061)
    if (roadster) {
      box(trim, insert, x, 0.397, -0.131, 0.331, 0.039, 0.443, 0.015)
      for (let j = -2; j <= 2; j++)
        rod(trim, bolster, [x + j * 0.054, 0.449, -0.379], [x + j * 0.054, 0.809, -0.459], 0.005, 5)
    }
    for (const k of sides) {
      box(trim, bolster, x + k * 0.202, 0.661, -0.394, 0.108, 0.503, 0.18, 0.043, -0.249)
      rod(
        trim,
        roadster ? insert : accent,
        [x + k * 0.155, 0.426, -0.231],
        [x + k * 0.155, 0.881, -0.376],
        0.006,
      )
      if (racer) box(trim, accent, x + k * 0.103, 0.631, -0.396, 0.052, 0.415, 0.011, 0, -0.21)
      box(trim, silver, x + k * 0.105, 0.834, -0.438, 0.078, 0.048, 0.05, 0.016)
    }
    box(trim, bolster, s * 0.751, 0.48, -0.023, 0.101, 0.426, 1.413, 0.034)
    rod(trim, silver, [s * 0.696, 0.601, 0.185], [s * 0.701, 0.599, 0.337], 0.012)
    rod(led, accent, [s * 0.705, 0.66, -0.498], [s * 0.705, 0.61, 0.502], 0.004)
    box(trim, black, s * 0.643, 0.662, 0.492, 0.128, 0.112, 0.094, 0.023)
    for (let j = 0; j < 4; j++) box(trim, 0x606775, s * 0.644, 0.631 + 0.021 * j, 0.437, 0.099, 0.007, 0.016)
    box(trim, silver, 0.365 + s * 0.144, 0.748, 0.286, 0.043, 0.143, 0.013, 0.006, 0, 0, -0.18 * s)
    box(trim, black, 0.365 + s * 0.153, 0.748, 0.276, 0.024, 0.103, 0.009, 0.004, 0, 0, -0.18 * s)
  }
  rod(led, accent, [-0.711, 0.593, 0.484], [0.698, 0.593, 0.484], 0.004)
  box(trim, black, 0, 1.031, 0.239, 0.241, 0.071, 0.037, 0.018)
  box(trim, 0x677785, 0, 1.031, 0.215, 0.211, 0.054, 0.011)
  const mirrorMount = roadster ? [0, 1.113, 0.245] : longtail ? [0, 1.166, 0.093] : [0, 1.15, 0.121]
  rod(trim, black, [0, 1.035, 0.24], mirrorMount, 0.01)
  rod(trim, black, [0.365, 0.672, 0.246], [0.365, 0.563, 0.559], 0.047)
  flush(root)
  const steering = new T.Group()
  steering.name = 'Steering'
  steering.position.set(0.365, 0.709, 0.238)
  steering.rotation.x = 0.233
  const rim = Array.from({ length: 32 }, (_, i) => {
    const angle = (i * Math.PI) / 16
    return [
      0.173 * Math.cos(angle),
      Math.max(
        racer ? -0.12 : -0.138,
        Math.min(racer ? 0.142 : sharp ? 0.162 : 0.17, 0.17 * Math.sin(angle)),
      ),
      0,
    ]
  })
  line(trim, bolster, 0.022, rim, true)
  box(trim, accent, 0, rim[8][1], 0, 0.026, 0.044, 0.047, 0.008)
  box(trim, graphite, 0, -0.019, -0.005, 0.153, 0.108, 0.062, 0.023)
  box(trim, paint, 0, -0.013, -0.038, 0.054, 0.055, 0.009, 0.004)
  for (const s of sides) {
    rod(trim, black, [0.052 * s, -0.015, 0.003], [0.167 * s, 0, 0], 0.032)
    rod(trim, silver, [0.053 * s, -0.032, 0.006], [0.038 * s, -0.137, 0.007], 0.012)
    box(trim, graphite, 0.109 * s, -0.002, -0.014, 0.068, 0.049, 0.031, 0.013)
    box(trim, accent, 0.087 * s, 0.036, -0.009, 0.042, 0.027, 0.026, 0.008)
    for (let j = 0; j < 3; j++) box(led, silver, 0.114 * s, 0.011 - j * 0.011, -0.031, 0.022, 0.004, 0.003)
  }
  flush(steering)
  const driver = new T.Group()
  driver.name = 'Driver'
  const oval = (color, x, y, z, w, h, d) =>
    add(trim, new T.SphereGeometry(1, 12, 8).scale(w, h, d).translate(x, y, z), color)
  const shirt = 0x29415b,
    skin = 0xc58d69
  oval(shirt, 0.365, 0.649, -0.259, 0.206, 0.237, 0.143)
  oval(skin, 0.365, 0.978, -0.277, 0.083, 0.111, 0.098)
  oval(black, 0.365, 1.041, -0.299, 0.092, 0.072, 0.113)
  oval(black, 0.365, 0.987, -0.334, 0.091, 0.079, 0.088)
  rod(trim, skin, [0.365, 0.796, -0.246], [0.365, 0.964, -0.276], 0.058)
  if (roadster) {
    // Visible above the door even from behind the car.
    oval(skin, 0.365, 0.968, -0.18, 0.011, 0.013, 0.009)
    rod(trim, black, [0.348, 0.992, -0.174], [0.382, 0.992, -0.174], 0.004, 6)
    rod(trim, 0x6c3931, [0.348, 0.943, -0.185], [0.382, 0.943, -0.185], 0.003, 6)
  }
  for (const s of sides) {
    const arm = [0.365 + s * 0.204, 0.593, -0.029],
      hand = [0.365 + s * 0.166, 0.739, 0.243]
    rod(trim, shirt, [0.365 + s * 0.161, 0.784, -0.277], arm, 0.052)
    rod(trim, shirt, arm, hand, 0.044)
    oval(skin, ...hand, 0.039, 0.035, 0.034)
    if (roadster) {
      oval(0x111b25, 0.365 + s * 0.037, 0.989, -0.179, 0.032, 0.021, 0.009)
      rod(trim, black, [0.365 + s * 0.06, 0.994, -0.182], [0.365 + s * 0.086, 0.995, -0.286], 0.004, 6)
    } else oval(black, 0.365 + s * 0.034, 0.989, -0.184, 0.011, 0.004, 0.009)
  }
  flush(driver)
  root.add(steering, driver)
  const draw = instruments(root, spec, type)
  return (car, inside) => {
    driver.visible = !!car.body.driven && !inside
    steering.rotation.z = car.steer * 2.3
    draw(car)
  }
}
