import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { loft, profiles } from './fishProfiles.js'
import { skin } from './fishSkin.js'

const { PI, sin, cos, sqrt, abs } = Math
const V = (x, y, z) => new T.Vector3(x, y, z)
const C = (color) => new T.Color(color)

// A closed body and a collection of thin, double-sided fin membranes use
// separate surfaces but the same longitudinal deformation field.
function grid(columns, rows, at, uv = false, loop = false) {
  const positions = [], values = [], indices = []
  const stride = loop ? rows : rows + 1
  for (let i = 0; i <= columns; i++) {
    for (let j = 0; j < stride; j++) {
      const [p, data] = at(i / columns, j / rows)
      positions.push(p.x, p.y, p.z)
      values.push(...data)
      if (i > 0 && j < rows) {
        const a = (i - 1)*stride + j, b = (i - 1)*stride + (j+1)%stride
        indices.push(a, a+stride, b, b, a+stride, b+stride)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute(uv ? 'uv' : 'color', new T.Float32BufferAttribute(values, uv ? 2 : 4))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function flank(s, u, v, side = 1) {
  const { x, top, bottom, width } = loft(s, u)
  const y = T.MathUtils.lerp(bottom, top, .5 + v*.5)
  const z = side * width * sqrt(Math.max(0, 1 - v*v))
  return V(x, y, z)
}

function body(s) {
  return grid(82, 44, (a, t) => {
    const u = T.MathUtils.clamp((a*82-1)/80, 0, 1)
    const v = cos(2*PI*t)
    const p = flank(s, u, v, sin(2*PI*t) > 0 ? 1 : -1)
    if (u > .93) p.x -= (u-.93)*.28*(1-v*v)
    if (a === 0 || a === 1) {
      p.z = 0
      p.y = a ? 0 : s.mouth * s.depth * .5
    }
    return [p, [u * (1 - s.tail), .5 + 2*p.y]]
  }, true, true)
}

// Dorsal outlines: first/last insertion, ray height, sweep and ray count.
// Duplicate entries form separated spinous and soft dorsal fins.
const dorsals = {
  short: [[.43,.61,.105,.075,10]],
  bream: [[.48,.64,.131,.066,10]],
  carp: [[.35,.79,.102,.072,21]],
  round: [[.36,.71,.091,.053,15]],
  cat: [[.31,.46,.118,.062,8],[.7,.84,.042,.031,6]],
  silurus: [[.26,.34,.052,.037,7]],
  ribbon: [[.25,.96,.058,.07,39]],
  double: [[.30,.49,.072,.038,8],[.52,.82,.073,.052,12]],
  comb: [[.27,.86,.089,.083,28]],
  spiny: [[.3,.59,.096,.043,11],[.58,.835,.105,.062,13]],
}

function fins(id, s) {
  const parts = []
  const fin = C(s.rays), base = C(s.flank).lerp(fin, .65)
  function fan(count, point, serrated = false, caudal = false) {
    parts.push(grid(count*4, 10, (t, a) => {
      const mid = sin(t*count*PI)**2
      const p = point(t, a*(1 - mid*(serrated ? .17 : .034)))
      const ink = base.clone().lerp(fin, Math.min(1, a*2))
      const ray = (1 - mid)**2
      ink.multiplyScalar(.87 + .24*a + .68*ray)
      if (a > .8) ink.lerp(C(s.belly), .11 * ray)
      if (id === 'tilapia' && caudal && sin(29*a + 2*sin(t*PI)) > .07) ink.multiplyScalar(.48)
      if ((id === 'mandarin' || id === 'sleeper') && cos(26*a + 3*mid) > .36) ink.multiplyScalar(.48)
      if (s.fin === 'ribbon' && a > .96) ink.lerp(C(0xffd39b), .5)
      if (id === 'koi' && caudal && t < .31) ink.lerp(C(0xe04412), .6)
      const alpha = 1 - (.28 + .12*a) * (1 - ray)
      return [p, [...ink.toArray(), alpha]]
    }))
  }
  const spread = .063 + s.depth*.194 + s.tail*.145
  // Forked tails extend their outer lobes. Rounded tails peak at midline.
  fan(23, (t, a) => {
    const v = 2*t - 1
    const l = 1 + (s.fork > 0 ? s.fork*(Math.pow(abs(v), .75) - 1) : s.fork*v*v)
    const edge = flank(s, .975, .94*v)
    edge.z = 0
    const y = spread*v*(s.fork > 0 ? 1 : 1-.18*v*v)
    return edge.lerp(V(-.5 + s.tail*(1-l), y, .006*sin(PI*t*2)), a)
  }, false, true)
  function median([from,to,h,sweep,rays], dorsal, spiny = false) {
    const sign = dorsal ? 1 : -1
    const rounded = spiny || to-from > .36 || ['round','double','ribbon'].includes(s.fin)
    fan(rays, (t, a) => {
      const root = flank(s, T.MathUtils.lerp(from,to,t), sign)
      const arc = rounded ? .52 + .48*sin(t*PI)**.5 : .26 + .74*(1-t)**1.5
      const arch = spiny ? (1-.35*t) : 1
      root.y += sign * (h*arc*arch*a - .004)
      root.x -= sweep*a*(.74 + .26*t)
      root.z += .005*a*sin(PI*t)
      return root
    }, spiny)
  }
  dorsals[s.fin].forEach((f,i) => median(f, true, s.fin === 'comb' || (i === 0 && s.fin === 'spiny')))
  const extended = s.fin === 'ribbon' || s.fin === 'silurus'
  const anal = extended ? [s.fin === 'silurus' ? .38 : .55,.958,.052,.075,33]
    : [s.fin === 'bream' ? .59 : .67, .83, s.depth*.19+.025,.069,12]
  median(anal, false)
  for (const side of [-1,1]) {
    // Paired fins project laterally so they remain legible from the boat.
    for (const pec of [true,false]) {
      const u = pec ? s.gill ?? .225 : s.shape === 'bass' ? .34 : .51
      const span = pec ? .135 : .084
      fan(pec ? 13 : 9, (t, a) => {
        const root = flank(s, u + (pec ? .022*t : .059*t), pec ? -.13-.21*t : -.88-.09*t, side)
        const reach = (.81+.21*sin(t*PI))*(1-.42*t)
        root.x -= span * reach * a
        root.y -= a * ((pec ? .003 : .018) + t * (pec ? .058 : .035)) + .011*sin(a*PI)
        root.z += side * (.0004 + a * (.038 + .016*sin(t*PI)))
        return root
      })
    }
  }
  return mergeGeometries(parts)
}

function features(s) {
  const parts = []
  function add(geo, color) {
    geo.deleteAttribute('uv')
    const c = C(color)
    const count = geo.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) c.toArray(colors, i*3)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo)
  }
  function globe(point, radius, depth, color) {
    const geo = new T.SphereGeometry(1, 20, 12)
    geo.scale(radius, radius, depth)
    geo.translate(...point.toArray())
    add(geo, color)
  }
  function cord(points, radius, color) {
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points), 18, radius, 6), color)
  }
  const radius = s.eye ?? .013 + s.depth * .033
  const eyeU = s.lowEye ? .15 : s.shape === 'bass' ? .134 : s.jaw ? .12 : .099
  const eyeV = s.lowEye ? -.24 : s.shape === 'flat' ? .54 : .285
  for (const side of [-1, 1]) {
    const eye = flank(s, eyeU, eyeV, side)
    const at = (x,y,z) => eye.clone().add(V(x*radius, y*radius, side*z*radius))
    globe(at(0,0,-.045), radius*1.18, radius*.61, 0x322b22)
    globe(at(0,0,.132), radius, radius*.58, s.iris)
    globe(at(.076,0,.428), radius*.674, radius*.41, 0x0c1216)
    globe(at(.29,.24,.809), radius*.128, radius*.07, 0xfffaff)
    const nose = flank(s, eyeU*.45, .28, side)
    globe(nose, .0029, .002, 0x39302b)
    const jaw = s.jaw ?? .064
    const lip = Array.from({ length: 9 }, (_, i) => {
      const t = i/8
      const p = flank(s, t*jaw, -.47*t, side)
      p.z += side*.0009
      return p
    })
    cord(lip, .0026, 0x331f18)
    const lower = lip.slice(0, 7).map((p) => p.clone().add(V(0, -.004, 0)))
    cord(lower, .0037, C(s.belly).lerp(C(0x703c28), .5))
    for (let j = 0; j < (s.barbels || 0); j++) {
      const long = s.scales === 0 && j === 0
      const start = flank(s, .052 - j*.012, -.26 - j*.187, side)
      const len = long ? .24 : .041 + .008*j
      const lift = long ? .025 : -.012
      const end = long ? -.042 : -.061
      cord([start, start.clone().add(V(-len*.2, lift, side*.06)),
        start.clone().add(V(-len*.62, lift+.01, side*.084)),
        start.clone().add(V(-len, end, side*.097))], long ? .00226 : .00152, s.rays)
    }
  }
  return mergeGeometries(parts)
}

function swimmer(geo, material) {
  const pos = geo.getAttribute('position')
  geo.morphTargetsRelative = true
  geo.morphAttributes.position = [0, Math.PI/2].map((offset) => {
    const values = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const d = Math.max(0, .32 - pos.getX(i))
      values[3*i+2] = .22*d*d*sin(offset - 4.8*d)
    }
    return new T.BufferAttribute(values, 3)
  })
  return new T.Mesh(geo, material)
}

// Local +X is the snout. One metre total length in the neutral pose. The
// caller scales the group for the actual catch and owns its resources.
export function createFishModel(species) {
  const s = profiles[species.id]
  const root = new T.Group()
  root.name = 'fish/' + species.id
  root.userData.mouthY = s.mouth * s.depth * .5
  const { map = null, bumpMap = null } = skin(species.id, s)
  const flankMat = new T.MeshPhongMaterial({
    map, bumpMap, bumpScale: .65, color: map ? 0xffffff : s.flank, shininess: 46, specular: 0x525d61,
  })
  const finMat = new T.MeshPhongMaterial({
    side: T.DoubleSide, vertexColors: true, shininess: 31, specular: 0x303333,
    transparent: true, depthWrite: false,
  })
  finMat.forceSinglePass = true
  const faceMat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 64, specular: 0x484540 })
  const parts = [
    swimmer(body(s), flankMat),
    swimmer(fins(species.id, s), finMat),
    swimmer(features(s), faceMat),
  ]
  root.add(...parts)
  root.userData.swim = (phase, amplitude = 1) => {
    for (const part of parts) {
      part.morphTargetInfluences[0] = amplitude * cos(phase)
      part.morphTargetInfluences[1] = amplitude * sin(phase)
    }
  }
  root.userData.dispose = () => {
    map?.dispose()
    bumpMap?.dispose()
    for (const part of parts) {
      part.geometry.dispose()
      part.material.dispose()
    }
  }
  return root
}
