import { CanvasTexture, SRGBColorSpace } from 'three'
import { random } from './kit.js'
import { loft } from './fishProfiles.js'

// Paint the two flanks in physical coordinates. This keeps each scale round
// as the fish narrows, instead of stretching a tiled image onto the tail.
export function skin(id, s) {
  if (typeof document === 'undefined') return {}
  const canvas = document.createElement('canvas')
  const px = canvas.width = 1024
  canvas.height = px / 2
  const g = canvas.getContext('2d')
  g.setTransform(px, 0, 0, -px, 0, px / 4)
  // The relief texture is independent of pigment. Highlights roll over
  // the overlapping scales as the model turns, but not over its markings.
  const relief = document.createElement('canvas')
  relief.width = px
  relief.height = px / 2
  const b = relief.getContext('2d')
  b.fillStyle = '#888'
  b.fillRect(0, 0, px, px / 2)
  b.setTransform(px, 0, 0, -px, 0, px/4)
  const rand = random(791 + id.charCodeAt(0) * 17 + id.length)
  const len = 1 - s.tail, h = s.depth / 2
  function spot(color, x, y, a, b = a, angle = 0) {
    g.beginPath()
    g.ellipse(x, y, a, b, angle, 0, 2 * Math.PI)
    g.fillStyle = color
    g.fill()
  }
  function blot(color, x, y, a, b) {
    g.beginPath()
    for (let n = 0; n < 21; n++) {
      const angle = n / 21 * Math.PI * 2
      const r = .71 + .45 * rand()
      g.lineTo(x + a * r * Math.cos(angle), y + b * r * Math.sin(angle))
    }
    g.closePath()
    g.fillStyle = color
    g.fill()
  }
  function line(color, w, points) {
    g.beginPath()
    for (const [x,y] of points) g.lineTo(x, y)
    g.lineWidth = w
    g.strokeStyle = color
    g.stroke()
  }
  for (let i = 0; i <= Math.ceil(len * px); i += 3) {
    const r = loft(s, Math.min(1, i / px / len))
    const band = g.createLinearGradient(0, r.top, 0, r.bottom)
    band.addColorStop(0, s.back)
    band.addColorStop(.1, s.back)
    band.addColorStop(.48, s.flank)
    band.addColorStop(.65, s.flank)
    band.addColorStop(.94, s.belly)
    g.fillStyle = band
    g.fillRect(i / px, -.25, 4 / px, .5)
  }
  const stripe = (color, width, from, to, y) =>
    line(color, width, [[len*from, y], [len*.5, y-.04*h], [len*to, y]])
  if (id === 'koi') {
    for (const [x,y,r] of [[.12,.4,.09],[.35,.44,.11],[.63,.8,.09],[.81,.1,.064]]) {
      blot('#cc3315', x*len, h*y, r, r*.95)
      blot('#f04a16', x*len-.018, h*y, r*.76, r)
    }
    for (const [x,y,r] of [[.23,.08,.025],[.49,.58,.054],[.36,-.41,.039],[.67,.07,.031],[.921,.39,.03]])
      blot('#20242a', x*len, h*y, r, r*.87)
  } else if (id === 'bass' || id === 'gudgeon') {
    stripe('#13230fb8', h*.15, .19, 1, .04*h)
    for (let j = 0; j < 25; j++)
      blot('#1d2418ad', (.22 + j*.032)*len, h*(rand()-.5)*.12, .018, h*rand()*.29)
  } else if (['mandarin','bighead','sleeper','yellowCat','snakehead','catfish'].includes(id)) {
    const dense = id === 'bighead' || id === 'mandarin' || id === 'catfish'
    const dark = id === 'yellowCat' ? '#37210eb8' : '#10140f95'
    for (let j = 0; j < (dense ? 490 : 140); j++) {
      const x = rand()*len, y = (rand()*1.65 - .6)*h
      const size = (.0017 + rand()**3 * .012) * (id === 'catfish' ? .65 : 1)
      blot(rand() < .6 ? '#28200959' : '#fff2bf47', x, y, size*1.3, size)
    }
    if (id !== 'catfish') {
      const count = id === 'yellowCat' ? 4 : id === 'snakehead' ? 12 : 8
      for (let j = 0; j < count; j++) {
        const x = (.21 + j*.79/count)*len
        blot(dark, x, h * (.49 + .25 * rand()), len*.35/count, h*.46)
        blot(dark, x + .032, h * (.45 * rand() - .21), len*.42/count, h*(.16 + .24*rand()))
      }
    }
    if (id === 'mandarin') {
      for (let j = 0; j < 76; j++)
        spot('#191211bf', rand()*len, h*(rand()*1.66-.72), rand()*.008+.002)
      line('#131211c9', .025, [[0,-.012],[.102,.061],[.24,.17]])
    }
    if (id === 'snakehead') {
      line(dark, .012, [[0,.008],[.119,.017],[.17,.032],[.266,.013]])
      line(dark, .009, [[.02,0],[.17,-.024],[.29,.017]])
    }
  } else if (id === 'chub' || id === 'tilapia') {
    for (let i = 0; i < 10; i++) {
      const x = len * (.26 + .074 * i)
      blot(id === 'chub' ? '#167075a2' : '#151f237b', x, .037, .017, h * (.52 + .52*rand()))
    }
    if (id === 'chub') stripe('#fa784186', .028, .19, 1, -.013)
  } else if (id === 'bitterling') {
    stripe('#14709c', .016, .57, 1, .01)
    const flush = g.createRadialGradient(.324, -.022, 0, .324, -.022, .13)
    flush.addColorStop(0, '#dc698ace')
    flush.addColorStop(1, '#dc698a00')
    spot(flush, .324, -.022, .13, .105)
    spot('#064957', .164, .025, .016, .029)
  } else if (id === 'mudCarp') {
    blot('#093b3cd1', len*.3, .017, .037, .017)
  } else if (id === 'bleak' || id === 'predator' || id === 'culter') {
    stripe('#41505b67', .007, .19, 1, .013)
    stripe('#fffff386', .008, .19, 1, .005)
  }
  // Stagger the scales. Highlight the lower edge of each one so that the
  // rows can still be read when the fish turns away from the key light.
  if (s.scales) {
    const dx = len / s.scales, dy = dx * .78
    const strong = s.scales < 40 && id !== 'koi'
    for (let row = -Math.ceil(h/dy); row <= Math.ceil(h/dy); row++) {
      const y = row * dy
      for (let x = .19 * len + (row & 1) * dx/2; x < len+dx; x += dx) {
        if (x < (s.gill ?? .225)*len - y*y*2) continue
        const r = dx * .63
        spot(rand() < .55 ? '#fbf8ee0d' : '#140f0b11', x, y, dx*.52, dy*.52)
        g.beginPath()
        g.arc(x - dx*.12, y, r, -.76, .76)
        g.strokeStyle = strong ? '#1b170d6a' : '#202c373f'
        g.lineWidth = Math.max(.00075, dx*.081)
        g.stroke()
        g.beginPath()
        g.arc(x - dx*.12, y, r*.81, -.76, .06)
        g.strokeStyle = rand() < .63 ? '#fff7ce45' : '#d5edff3a'
        g.lineWidth = dx * .082
        g.stroke()
        b.beginPath()
        b.arc(x - dx*.12, y, r, -.76, .76)
        b.strokeStyle = '#333'
        b.lineWidth = Math.max(.0014, dx*.14)
        b.stroke()
        b.beginPath()
        b.arc(x - dx*.12, y, r*.78, -.75, .68)
        b.strokeStyle = '#c2c2c2'
        b.lineWidth = Math.max(.0013, dx*.14)
        b.stroke()
      }
    }
    for (let x = .25 * len; x < len; x += dx) {
      const y = -h*.091*Math.sin((x/len-.18)*Math.PI)
      spot('#342414a1', x, y, .0014)
      spot('#fff9d998', x, y-.002, .0011)
    }
  }
  const gill = len * (s.gill ?? .225)
  // Pearlescent cheek and dark crease where the gill plate meets the flank.
  const gleam = g.createRadialGradient(gill*.69, -.016, 0, gill*.69, -.016, h*.63)
  gleam.addColorStop(0, '#f6e0a687')
  gleam.addColorStop(.7, '#aafff321')
  gleam.addColorStop(1, '#badefb00')
  g.fillStyle = gleam
  g.fillRect(0, -h, gill, h*2)
  for (const [shift, col, w] of [[0,'#2c140f7b',.005],[-.005,'#fff8e55e',.004],[-.043,'#523e2530',.002]]) {
    for (const brush of [g,b]) {
      brush.beginPath()
      brush.moveTo(gill*.52+shift, h*.55)
      brush.bezierCurveTo(gill*1.04+shift, h*.55, gill*1.28+shift, -h*.32, gill*.62+shift, -h*.86)
      brush.strokeStyle = brush === g ? col : shift === 0 ? '#222' : '#cacaca'
      brush.lineWidth = w
      brush.stroke()
    }
  }
  for (let i = 0; i < 1600; i++)
    spot(rand() > .5 ? '#1813104a' : '#ffffff59', len*rand(), (rand()*2-1)*h, .0003 + rand()*.0012)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const bumpMap = new CanvasTexture(relief)
  bumpMap.anisotropy = 4
  return { map, bumpMap }
}
