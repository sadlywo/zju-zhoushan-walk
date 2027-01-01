import { decal } from './zijinVesselKit.js'

// Cockpit arrangement reference https://www.thepaper.cn/newsDetail_forward_24747999
function displays(root) {
  const radar = decal(root, 512, 384, (c) => {
    c.fillStyle = '#062635'
    c.fillRect(0, 0, 512, 384)
    c.strokeStyle = '#39a49e'
    c.lineWidth = 2
    for (const r of [46, 92, 138, 180]) {
      c.beginPath()
      c.arc(199, 192, r, 0, 2 * Math.PI)
      c.stroke()
    }
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18
      c.beginPath()
      c.moveTo(199 + Math.cos(a) * (i % 9 ? 160 : 1), 192 + Math.sin(a) * (i % 9 ? 160 : 1))
      c.lineTo(199 + Math.cos(a) * 180, 192 + Math.sin(a) * 180)
      c.stroke()
    }
    c.fillStyle = '#9ce679'
    c.beginPath()
    c.moveTo(199, 192)
    c.lineTo(265, 22)
    c.lineTo(273, 26)
    c.fill()
    c.font = 'bold 22px monospace'
    ;['X-BAND', 'N ↑', 'SCAN', '2 NM', 'GYRO', 'GPS'].forEach((str, i) => c.fillText(str, 398, 59 + i * 50))
  })
  const engines = decal(root, 512, 384, (c) => {
    c.fillStyle = '#152637'
    c.fillRect(0, 0, 512, 384)
    for (const x of [127, 385]) {
      c.strokeStyle = '#88a6c3'
      c.lineWidth = 6
      c.beginPath()
      c.arc(x, 152, 102, Math.PI * 0.8, Math.PI * 2.2)
      c.stroke()
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI * (0.8 + (i * 1.4) / 24)
        c.beginPath()
        c.moveTo(x + Math.cos(a) * (i % 4 ? 89 : 76), 152 + Math.sin(a) * (i % 4 ? 89 : 76))
        c.lineTo(x + Math.cos(a) * 102, 152 + Math.sin(a) * 102)
        c.strokeStyle = i > 19 ? '#f87053' : '#d2e7ee'
        c.stroke()
      }
      c.font = 'bold 27px monospace'
      c.textAlign = 'center'
      c.fillStyle = '#97d1e7'
      c.fillText(x < 250 ? 'PORT' : 'STBD', x, 215)
      c.fillStyle = '#77bebf'
      for (let i = 0; i < 4; i++) c.fillRect(x - 81, 263 + i * 23, 112 + i * 13, 12)
    }
  })
  return { radar, engines }
}

export function bridgeInterior(root, k, pivot) {
  const { box, rod, soft, ball, ring, metal, lights } = k
  const cream = 0xe2ddc9,
    chrome = 0xadbabf,
    panel = 0x80aeb2,
    black = 0x15202e,
    navy = 0x23456c
  const { radar, engines } = displays(root)
  // Floor, cabinets and paired sprung seats.
  box([0, 4.107, -1.736], [4.482, 0.068, 3.126], navy)
  soft([0, 4.273, -3.046], [4.159, 0.53, 0.93], panel, 0.047)
  for (const x of [0, 1.253]) {
    rod([x, 4.117, -1.69], [x, 4.328, -1.69], 0.075, chrome, metal)
    soft([x, 4.347, -1.695], [0.571, 0.121, 0.547], cream, 0.06)
    soft([x, 4.656, -1.441], [0.556, 0.692, 0.159], cream, 0.065, [-0.149, 0, 0])
    soft([x, 5.061, -1.348], [0.319, 0.188, 0.149], cream, 0.046)
    for (const s of [-1, 1]) {
      rod([x + s * 0.289, 4.294, -1.566], [x + s * 0.31, 4.522, -1.684], 0.028, chrome, metal)
      soft([x + s * 0.31, 4.535, -1.748], [0.086, 0.081, 0.336], cream, 0.038)
    }
  }
  const needles = []
  for (const s of [-1, 1]) {
    box([s * 0.442, 4.595, -3.127], [0.497, 0.365, 0.087], black, [-0.53, 0, 0])
    const draw = s < 0 ? radar : engines
    draw([s * 0.442, 4.622, -3.085], 0.438, 0.321, [-0.53, 0, 0])
    const needle = pivot(root, '转速表', [0.442 + s * 0.1104, 4.655, -3.096], (b) => {
      b.rod([0, 0, 0], [0, 0.081, 0], 0.0049, 0xff853a, b.lights, 6, 0.33)
      b.rod([0, 0, -0.002], [0, 0, 0.003], 0.008, 0xf1dd9c, b.lights)
    })
    needle.rotation.x = -0.53
    needles.push(needle)
    for (let i = 0; i < 9; i++) {
      box(
        [s * (0.197 + i * 0.06), 4.558, -2.944],
        [0.039, 0.026, 0.051],
        i === 0 ? 0xf19e47 : i % 3 ? black : 0x88e3a4,
        undefined,
        lights,
      )
    }
    for (const x of [0.265, 0.369, 0.473])
      rod([s * x, 4.52, -2.778], [s * x, 4.583, -2.778], 0.035, black, metal, 12)
    box([s * 0.662, 4.34, -2.572], [0.484, 0.321, 0.025], 0x719699)
    k.path(
      [
        [s * 0.494, 4.444, -2.56],
        [s * 0.494, 4.444, -2.494],
        [s * 0.798, 4.444, -2.494],
        [s * 0.798, 4.444, -2.56],
      ],
      0.017,
      black,
      metal,
    )
    box([s * 0.673, 4.313, -2.554], [0.267, 0.095, 0.016], black)
    for (let i = 0; i < 3; i++)
      box([s * 0.673, 4.282 + i * 0.028, -2.542], [0.243, 0.013, 0.007], chrome, undefined, metal)
    box([s * 0.822, 4.548, -2.765], [0.255, 0.024, 0.268], black)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++) {
        box(
          [s * (0.747 + i * 0.076), 4.569, -2.847 + j * 0.058],
          [0.058, 0.027, 0.044],
          j === 3 ? 0xcb5d38 : chrome,
        )
      }
    box([s * 0.834, 4.551, -3.084], [0.218, 0.19, 0.091], black, [-0.39, 0, 0])
    for (let i = 0; i < 5; i++)
      box([s * 0.834, 4.49 + i * 0.026, -3.007 - i * 0.01], [0.158, 0.01, 0.014], 0x6095a7)
  }
  soft([0, 4.552, -2.788], [0.329, 0.143, 0.439], panel, 0.029)
  ball([0, 4.623, -2.884], [0.105, 0.053, 0.105], black, metal)
  ring([0, 4.649, -2.884], 0.097, 0.012, chrome, [Math.PI / 2, 0, 0], metal)
  for (let i = 0; i < 4; i++)
    box([-0.084 + i * 0.055, 4.632, -2.681], [0.034, 0.038, 0.041], i % 2 ? black : 0xcf4833)
  const wheel = pivot(root, '舵轮', [0, 4.41, -2.481], (b) => {
    b.ring([0, 0, 0], 0.184, 0.019, 0xc46b2a)
    b.rod([0, 0, -0.171], [0, 0, 0.032], 0.042, black, b.metal, 16)
    b.ring([0, 0, 0.033], 0.032, 0.009, 0xc67133)
    b.rod([0, 0, 0.032], [0, 0, 0.038], 0.015, chrome, b.metal, 12)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      b.rod([0, 0, 0], [0.237 * Math.cos(a), 0.237 * Math.sin(a), 0], 0.012, black, b.metal)
    }
  })
  const levers = pivot(root, '双机车钟', [0.284, 4.541, -2.644], (b) => {
    for (const x of [0, 0.076]) {
      b.rod([x, 0, 0], [x, 0.125, 0], 0.014, chrome, b.metal)
      b.rod([x - 0.032, 0.125, 0], [x + 0.032, 0.125, 0], 0.031, black)
    }
  })
  return (speed, rudder) => {
    wheel.rotation.z = -rudder * 2.8
    levers.rotation.x = -speed * 0.092
    for (const needle of needles) needle.rotation.z = 2.2 - 0.51 * Math.min(8, Math.abs(speed))
  }
}
