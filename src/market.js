import { coffeeBar } from './serviceRooms.js'
// One open shop floor in the Longquan student residence. All dimensions
// are relative to the glass threshold, with the cold cabinets at the back.
export function buildMarket(k, m, entry) {
  const { box: B, cylinder: C, obstacle: hit, poster: print } = k
  const green = 0x096553,
    leaf = 0x96be47,
    steel = 0x243b40,
    cream = 0xfff7de,
    white = 0xfaf9ee
  const sides = [-1, 1]
  const paint = [0xd73f3e, 0xffbc38, 0x559e76, 0x3299c6, 0xb487be, 0xea7929, 0x4973ac, 0xefeee1]
  function sign(x, y, z, w, h, cn, en, flip = false) {
    print(x, y, z, w, h, flip ? Math.PI : 0, (g, W, H) => {
      g.fillStyle = '#086250'
      g.fillRect(0, 0, W, H)
      g.fillStyle = '#e7c762'
      g.fillRect(0, H * 0.92, W, H * 0.08)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = 'white'
      g.font = 'bold ' + Math.min(W / (cn.length + 1), H * 0.46) + 'px Microsoft YaHei'
      g.fillText(cn, W * 0.5, H * 0.34)
      g.font = 'bold ' + H * 0.18 + 'px Arial'
      g.fillStyle = '#cfecbe'
      g.fillText(en, W * 0.5, H * 0.73, W * 0.9)
    })
  }
  // The recessed sign sits below the second-floor balcony.
  const span = entry.half * 2
  B(0, -0.057, 2.22, span, 0.09, 4.55, 0xacaca0)
  B(0, 3.45, 0.63, span, 0.8, 1.43, green)
  B(0, 3.048, 0.67, span, 0.049, 1.45, leaf)
  B(0, 3.865, 0.69, span, 0.05, 1.49, cream)
  B(0, 3.101, 1.34, span, 0.05, 0.046, 0xffcc56)
  print(0, 3.474, 1.354, 8.2, 0.706, 0, (g, w, h) => {
    g.fillStyle = '#086250'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff7db'
    g.font = 'bold ' + h * 0.833 + 'px Microsoft YaHei'
    g.textBaseline = 'middle'
    g.fillText('教 育 超 市', w * 0.18, h * 0.49, w * 0.415)
    g.strokeStyle = '#c1df56'
    g.lineWidth = h * 0.066
    g.beginPath()
    g.arc(w * 0.103, h * 0.376, h * 0.195, Math.PI, 2 * Math.PI)
    g.stroke()
    g.fillStyle = '#c1df56'
    g.fillRect(w * 0.073, h * 0.365, w * 0.06, h * 0.478)
    g.fillStyle = '#086250'
    g.fillRect(w * 0.084, h * 0.56, w * 0.038, 0.075 * h)
    g.fillStyle = 'white'
    g.font = 'bold ' + h * 0.273 + 'px Arial'
    g.fillText('CAMPUS  MARKET', w * 0.645, h * 0.39, w * 0.342)
    g.fillStyle = '#dbf4ba'
    g.font = h * 0.21 + 'px Microsoft YaHei'
    g.fillText('浙 大 舟 山 校 区    /    龙 泉 楼', w * 0.645, h * 0.7, w * 0.342)
  })
  for (let i = -4; i <= 4; i++) {
    B(i * 1.95, 3.004, 0.67, 0.46, 0.039, 0.19, m.lit)
  }
  for (const s of sides) {
    B(s * 5.39, 1.194, 0.14, 6.9, 0.147, 0.012, green)
    B(s * 5.39, 1.298, 0.14, 6.9, 0.035, 0.012, leaf)
    B(s * 8.6, 1.527, 0.67, 0.35, 3.056, 0.4, green)
    B(s * 8.6, 0.156, 0.67, 0.46, 0.312, 0.56, steel)
    hit(s * 8.6, 0.67, 0.46, 0.56, 0, 3.056)
    for (let i = 0; i < 4; i++)
      B(s * (4.89 + i * 0.398), 3.48, 1.355, 0.17, 0.52, 0.041, i === 0 ? 0xffcb43 : leaf)
  }
  for (let x = -6; x <= 6; x += 3)
    for (let i = 0; i < 5; i++) {
      const z = -1.8 - 2.836 * i
      B(x, 3.793, z, 0.48, 0.105, 2.03, 0xbac5be)
      B(x, 3.725, z, 0.433, 0.031, 1.938, m.lit)
    }
  // Four double-sided aisles. Both the central path and cross aisles
  // are continuous, with extra room at the front for the checkout queue.
  const names = [
    ['方便速食', 'INSTANT FOOD'],
    ['休闲零食', 'SNACKS'],
    ['文具书写', 'STATIONERY'],
    ['日用洗护', 'HOUSEHOLD'],
  ]
  for (const [i, x] of [-5.61, -1.87, 1.87, 5.61].entries()) {
    const z = -8.284
    B(x, 0.865, z, 0.079, 1.73, 6.4, 0xb8bdba)
    B(x, 0.117, z, 1.06, 0.234, 6.4, steel)
    hit(x, z, 1.075, 6.4, 0, 1.83)
    for (const s of sides) {
      B(x, 0.922, z + 3.16 * s, 1.05, 1.83, 0.084, cream)
      B(x, 0.935, z + 3.218 * s, 0.962, 1.716, 0.044, green)
      sign(x, 1.06, z + 3.25 * s, 0.9, 0.59, '0' + (i + 1), 'AISLE', s < 0)
      B(x + 0.638 * s, 3.321, -5.43, 0.021, 0.871, 0.021, steel)
      sign(x, 2.69, -5.43 + 0.038 * s, 2.663, 0.626, ...names[i], s < 0)
    }
    B(x, 2.69, -5.43, 2.694, 0.647, 0.055, green)
    for (let r = 0; r < 5; r++) {
      const y = 0.238 + r * 0.313
      B(x, y, z, 1.06, 0.044, 6.32, white)
      for (const s of sides) {
        B(x + s * 0.526, y, z, 0.021, 0.066, 6.32, green)
        for (let j = 0; j < 25; j++) {
          const p = z + (j - 12) * 0.248
          const tint = paint[(Math.floor(j / 4) + i * 3 + r * 5) % paint.length]
          const h = 0.153 + 0.027 * ((i + r + Math.floor(j / 4)) % 4)
          const u = x + s * 0.338
          const base=y+.024
          if(i===0) {
            // Paper noodle cups with flared rims and a foil edge.
            C(u,base+.083,p,.108,.074,.166,tint,10)
            C(u,base+.166,p,.115,.116,.018,cream,10)
            C(u,base+.181,p,.094,.096,.01,tint,10)
            B(u+s*.095,base+.097,p,.009,.048,.089,cream)
          } else if (i===1) {
            // Crimped packets with a stripe and flavour panel.
            B(u,base+.122,p,.119,.205,.203,tint)
            for(const v of [.023,.23])B(u,base+v,p,.052,.029,.217,cream)
            B(u+s*.061,base+.152,p,.008,.048,.179,cream)
            B(u+s*.064,base+.093,p,.008,.044,.081,0xf2bd55)
          } else if (i===2) {
            for(let n=0;n<3;n++) {
              B(u,base+.036+n*.069,p,.25,.059,.194,white)
              B(u,base+.068+n*.069,p,.262,.009,.199,tint)
              B(u+s*.129,base+.036+n*.069,p,.012,.065,.199,tint)
              B(u+s*.136,base+.037+n*.069,p-.051,.011,.026,.047,cream)
            }
          } else {
            C(u,base+.093,p,.071,.075,.186,tint,10)
            C(u,base+.197,p,.033,.071,.034,tint,10)
            C(u,base+.226,p,.026,.026,.03,green,8)
            B(u+s*.019,base+.245,p,.091,.016,.028,cream)
            B(u+s*.072,base+.098,p,.008,.074,.077,cream)
          }
          if (j % 3 === 1) B(x + s * 0.54, y, p, 0.016, 0.052, 0.114, 0xffcf66)
        }
      }
    }
  }
  // Backlit fridges with glazed doors, shelf lips, cartons and bottles.
  coffeeBar(k,m)
  for (const [i, x] of [-7.1, -4.9, -2.7,-.5].entries()) {
    const z = -19.1
    B(x, 1.241, z, 2.16, 2.482, 1.095, steel)
    B(x, 1.294, z + 0.455, 2.016, 1.804, 0.264, 0xe0eeec)
    B(x, 0.258, z + 0.559, 2.087, 0.264, 0.064, 0x192e3c)
    for (let j = 0; j < 5; j++) B(x, 0.166 + j * 0.04, z + 0.596, 1.923, 0.01, 0.013, 0x73868a)
    B(x, 2.127, z + 0.682, 2.04, 0.04, 0.235, m.lit)
    for (let row = 0; row < 5; row++) {
      const y = 0.444 + 0.334 * row
      B(x, y, z + 0.69, 2, 0.04, 0.256, white)
      for (let j = 0; j < 12; j++) {
        const a = x + (j - 5.5) * 0.162
        const tint = paint[(i + row + Math.floor(j / 4)) % paint.length]
        if(i<2){
          C(a,y+.128,z+.7,.065,.063,.216,tint,12)
          C(a,y+.248,z+.7,.034,.06,.044,tint,10)
          C(a,y+.28,z+.7,.034,.036,.026,cream,10)
          C(a,y+.129,z+.7,.067,.067,.074,cream,12)
        } else {
          B(a, y + 0.133, z + 0.7, 0.113, 0.216, 0.14, tint)
          B(a, y + 0.135, z + 0.7, 0.12, 0.085, 0.15, cream)
          B(a, y + 0.26, z + 0.7, 0.064, 0.04, 0.064, tint)
        }
      }
    }
    for (const s of sides) {
      B(x + 0.517 * s, 1.273, z + 0.844, 1.013, 1.81, 0.022, m.window)
      B(x + 0.026 * s, 1.275, z + 0.868, 0.042, 1.849, 0.086, steel)
      B(x + 0.107 * s, 1.275, z + 0.917, 0.027, 0.37, 0.045, white)
    }
    B(x, 2.323, z + 0.723, 2.155, 0.322, 0.37, green)
    hit(x, z + 0.186, 2.172, 1.546, 0, 2.48)
  }
  sign(-3.88, 2.937, -18.845, 6.8, 0.77, '冷 藏 饮 品   ·   鲜 奶', 'COLD DRINKS    /    DAIRY')
  B(-3.88, 2.937, -18.913, 6.86, 0.79, 0.125, green)
  for (const x of [-5.88,-1.88]) B(x, 3.56, -18.913, 0.022, 0.56, 0.022, steel)
  // Fruit bins and a stack of nesting hand baskets.
  for (const [i, x] of [3.62, 5.19, 6.76].entries()) {
    B(x, 0.456, -2.863, 1.497, 0.912, 1.82, m.wood)
    hit(x, -2.863, 1.497, 1.82, 0, 1.158)
    for (const s of sides) {
      B(x + 0.737 * s, 0.948, -2.863, 0.057, 0.17, 1.807, steel)
      B(x, 0.948, -2.863 + 0.873 * s, 1.452, 0.17, 0.079, steel)
    }
    for (let a = -3; a <= 3; a++)
      for (let b = -3; b <= 3; b++) {
        const u = x + a * 0.189,
          v = -2.863 + b * 0.225
        C(u, 0.978, v, 0.085, 0.066, 0.156, [0xed9132, 0xb4c750, 0xc54134][i], 9)
        C(u, 1.074, v, 0.035, 0.077, 0.047, [0xf5a532, 0xa8c346, 0xe0452c][i], 9)
      }
    B(x, 0.778, -1.934, 0.427, 0.18, 0.028, cream)
  }
  for (let j = 0; j < 10; j++) B(2.354, 0.144 + 0.074 * j, -0.738, 0.601, 0.058, 0.434, j % 2 ? green : leaf)
  hit(2.354, -0.738, 0.62, 0.44, 0, 0.9)
  // Staff-side register, customer-facing display and payment reader.
  B(-4.79, 0.521, -2.8, 4.688, 1.042, 1.293, green)
  B(-4.79, 1.072, -2.8, 4.81, 0.115, 1.416, cream)
  hit(-4.79, -2.8, 4.83, 1.42, 0, 1.52)
  for (let i = 0; i < 36; i++) B(-7 + 0.126 * i, 0.433, -2.138, 0.055, 0.786, 0.069, m.wood)
  for (const x of [-5.99, -3.653]) {
    B(x, 1.236, -2.8, 0.116, 0.283, 0.105, steel)
    B(x, 1.521, -2.8, 0.609, 0.39, 0.065, steel)
    B(x, 1.539, -2.84, 0.54, 0.304, 0.012, 0x488fa5)
    B(x, 1.53, -2.765, 0.528, 0.289, 0.018, 0x178287)
    B(x, 1.156, -2.444, 0.437, 0.052, 0.207, steel)
    B(x + 0.515, 1.23, -2.56, 0.164, 0.21, 0.126, steel)
    B(x + 0.515, 1.24, -2.49, 0.129, 0.115, 0.025, 0xc3eed5)
  }
  B(-4.79, 2.584, -2.8, 3.235, 0.651, 0.1, green)
  for (const s of sides) {
    B(-4.79 + s, 3.379, -2.8, 0.018, 0.977, 0.018, steel)
    sign(-4.79, 2.584, -2.8 + s * 0.069, 3.169, 0.641, '收 银 台', 'CHECKOUT', s < 0)
  }
}
