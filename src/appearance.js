import * as T from 'three'
import { faces, defaultFace, wearFace, fittedHair, bindHair } from './faces.js'
import { studentOutfit } from './studentOutfits.js'
import { hairFor, fringeFor } from './hair.js'
import {wearFrom} from './wardrobeBook.js'
import { sculptBody } from './physique.js'

export const builds = ['匀称', '运动', '纤细']
export const looks = [
  { name: '晴海', color: '#3982b9' },
  { name: '松风', color: '#39746a' },
  { name: '落樱', color: '#dc8f96' },
]

const styles = [
  {
    shirt: '#e8eeec',
    trim: '#2a5781',
    pants: '#293c54',
    pack: ['#20344d', '#35618e', '#182537', '#467eaa', '#e9ad5e'],
  },
  {
    shirt: '#35695f',
    trim: '#d4dbb1',
    pants: '#41434a',
    pack: ['#343538', '#484e50', '#1c2226', '#657069', '#ef983d'],
  },
  {
    shirt: '#e19498',
    trim: '#fff7e0',
    pants: '#5b5e79',
    pack: ['#866152', '#d2b597', '#563c35', '#e2c8ac', '#b74456'],
  },
]
const color = (hex) => new T.Color(hex)
const vec = (x, y, z) => new T.Vector3(x, y, z)
const { PI, sin, cos, abs, exp } = Math
const { smoothstep, lerp } = T.MathUtils
const bell = (x) => exp(-x * x)

// The GLB uses a single skinned mesh, with duplicate positions at UV seams.
// Label connected pieces once in bind space. Keep all skin/sole vertex indices.
function components({ attributes: { position }, index }) {
  const ids = Uint16Array.from({ length: position.count }, (_, i) => i)
  function find(i) {
    while (i !== ids[i]) {
      ids[i] = ids[ids[i]]
      i = ids[i]
    }
    return i
  }
  function join(a, b) {
    a = find(a)
    b = find(b)
    ids[Math.max(a, b)] = Math.min(a, b)
  }
  const positions = new Map()
  for (let i = 0; i < ids.length; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].join(',')
    if (positions.has(key)) join(i, positions.get(key))
    else positions.set(key, i)
  }
  const triangles = index.array
  for (let i = 0; i < triangles.length; i += 3) {
    join(triangles[i], triangles[i + 1])
    join(triangles[i], triangles[i + 2])
  }
  return ids.map((_, i) => find(i))
}

const parts = {
  head: 120,
  hands: [1996, 2838],
  ankles: [3690, 3767],
  shoes: [4309, 5258],
  trousers: 6197,
  sweater: 10278,
  hood: 15848,
  cords: [16410, 16573],
  hair: 16761,
  eyes: [19059, 19267],
}
// Bake fingertip colour once, in each phalanx's bind frame. The same vertex
// colours then follow the fingers through gestures, grips and clothing changes.
function handDetail(body, attributes, labels) {
  const source = attributes.color, color = new T.BufferAttribute(new Float32Array(labels.length*3),3)
  const p = new T.Vector3(), rgb = new T.Color()
  const {bones,boneInverses} = body.skeleton
  for(let i=0;i<labels.length;i++){
    rgb.fromBufferAttribute(source,i)
    if (parts.hands.includes(labels[i])){
      const id = attributes.skinIndex.getX(i)
      const name = bones[id].name
      p.fromBufferAttribute(attributes.position,i).applyMatrix4(body.bindMatrix).applyMatrix4(boneInverses[id])
      p.multiplyScalar(1000)
      if (name.includes('_0')) {
        const crease = bell((p.y-1.5)/3.5)
        rgb.multiplyScalar(1-.095*crease)
        rgb.g *= 1-.105*crease
        if (name.includes('_03')) {
          const scale = name.startsWith('thumb')?1.32:name.startsWith('pinky')?.88:1
          p.divideScalar(scale)
          const nail = smoothstep(p.z,3.4,5.7)*(1-smoothstep(abs(p.x),3,5.2))*smoothstep(p.y,5.8,7.2)
          const tip = smoothstep(p.y,13.6,16.8)
          rgb.r *= 1+.11*nail
          rgb.g *= 1+.015*nail+.33*tip*nail
          rgb.b *= 1+.16*nail+.4*tip*nail
        }
      }
    }
    color.setXYZ(i,rgb.r,rgb.g,rgb.b)
  }
  return color
}
const originals = new WeakMap()
const uniforms = new WeakMap()

function tailor(body) {
  const { geometry, material } = body
  // SkeletonUtils.clone shares attributes, even when the cloned visitor is
  // already wearing a different outfit. Cache both the source and fitted bone attributes.
  const key = geometry.attributes.skinIndex
  if (originals.has(key)) return originals.get(key)
  const labels = components(geometry)
  const removed = new Set([0, parts.head, parts.hair, ...parts.eyes])
  const index = new T.BufferAttribute(
    geometry.index.array.filter((i) => !removed.has(labels[i])),
    1,
  )
  const cloth = material.clone()
  cloth.color.setScalar(1)
  cloth.roughness = 0.88
  const attributes = fitInseam(geometry.attributes, index, labels)
  attributes.color = handDetail(body,attributes,labels)
  knit(cloth, attributes, labels)
  const source = { labels, index, cloth, attributes, fits: [] }
  originals.set(attributes.skinIndex, source)
  originals.set(key, source)
  return source
}

// Smooth the denim gusset across duplicate UV vertices. Otherwise neighbouring
// triangles pull apart as the two knees swing in opposite directions.
function fitInseam(attributes, index, labels) {
  const lookup = new Map(),
    nodes = []
  const p = attributes.position
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] !== parts.trousers) continue
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    if (abs(x) > 0.15 || y < -0.4 || y > 0.08) continue
    const key = [x, y, z].join(',')
    if (!lookup.has(key)) {
      const a =
        smoothstep(-y, 0.01, 0.1) * (1 - smoothstep(-y, 0.26, 0.36)) * (1 - smoothstep(abs(x), 0.04, 0.126))
      lookup.set(key, { v: [x, y, z, 0, 0], a, near: new Set() })
    }
    const node = lookup.get(key)
    for (let j = 0; j < 4; j++) {
      const id = attributes.skinIndex.getComponent(i, j)
      if (id === 47 || id === 51) node.v[id === 47 ? 3 : 4] = attributes.skinWeight.getComponent(i, j)
    }
    nodes[i] = node
  }
  for (let j = 0; j < index.count; j += 3) {
    for (let k = 0; k < 3; k++) {
      const a = nodes[index.array[j + k]],
        b = nodes[index.array[j + ((k + 1) % 3)]]
      if (a && b) {
        a.near.add(b)
        b.near.add(a)
      }
    }
  }
  const inner = [...lookup.values()].filter((n) => n.a > 0 && n.near.size)
  for (let pass = 0; pass < 16; pass++) {
    for (const n of inner) {
      n.next = n.v.map((v, k) => {
        let sum = 0
        for (const other of n.near) sum += other.v[k]
        return lerp(v, sum / n.near.size, n.a * (k > 2 ? 0.7 : 0.36))
      })
    }
    for (const n of inner) n.v = n.next
  }
  const position = new T.BufferAttribute(new Float32Array(labels.length * 3), 3)
  const skinIndex = new T.BufferAttribute(new Uint8Array(labels.length * 4), 4)
  const skinWeight = new T.BufferAttribute(new Float32Array(labels.length * 4), 4)
  for (let i = 0; i < labels.length; i++) {
    if (nodes[i]?.a > 0) {
      const [x, y, z, l, r] = nodes[i].v
      position.setXYZ(i, x, y, z)
      skinIndex.setXYZW(i, 47, 51, 0, 0)
      skinWeight.setXYZW(i, l, r, 1 - l - r, 0)
    } else {
      position.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i))
      for (let j = 0; j < 4; j++) {
        skinIndex.setComponent(i, j, attributes.skinIndex.getComponent(i, j))
        skinWeight.setComponent(i, j, attributes.skinWeight.getComponent(i, j))
      }
    }
  }
  // Keep brightly coloured seam allowances in the albedo atlas from
  // bleeding through between the legs at grazing angles.
  const uv = new T.BufferAttribute(new Float32Array(labels.length * 2), 2)
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] === parts.trousers) uv.setXY(i, 0.121 + 0.074 * p.getX(i), 0.7 + 0.212 * p.getY(i))
    else uv.setXY(i, attributes.uv.getX(i), attributes.uv.getY(i))
  }
  return { ...attributes, position, skinIndex, skinWeight, uv }
}

// Use unposed coordinates so knitted borders and pocket seams follow the
// fabric through all animations. No extra draw calls or per-frame uploads.
function knit(material, attributes, labels) {
  const zone = (id) => id === parts.sweater ? 1 : id === parts.trousers ? 2 : parts.hands.includes(id) ? 3 : 0
  attributes.region = new T.Uint8BufferAttribute(labels.map(zone), 1)
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec4 vGarment;\n'
    shader.vertexShader = varying + 'attribute float region;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGarment = vec4(position, region);')
    shader.fragmentShader = varying + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 g = vGarment.xyz;
        float x = abs(g.x);
        float section = vGarment.w;
        if (section > 2.5) {
          diffuseColor.rgb = vec3(1.);
        } else if (section > .5 && section < 1.5) {
          float grain = .5 + .5 * sin(1900.*g.x + 870.*g.z)*cos(1480.*g.y);
          float filterWidth = max(fwidth(g.x),fwidth(g.y));
          diffuseColor.rgb *= 1. - .105*grain*(1.-smoothstep(.0004,.0025,filterWidth));
          float wrist = (x - g.y + .812) * .5;
          float hem = x > .32 ? .604 - wrist : g.y - .072;
          float rib = x > .32 ? x + g.y : g.x;
          float edge = max(.0005,fwidth(hem));
          float fade = 1.-smoothstep(.001,.004,fwidth(rib));
          float stripe = 1.-smoothstep(.002, .002+edge,abs(hem+.012));
          diffuseColor.rgb *= 1. - .19 * stripe - (1.-smoothstep(-edge,edge,hem)) *
            (.1 + .09 * fade * cos(rib * 1760.));
          float front = smoothstep(.01,.056,g.z);
          float panel = max(max(g.y-.262,.103-g.y),max(x-.131,x+.36*g.y-.182));
          float seam = abs(panel);
          float width = max(.0007,fwidth(panel));
          float pocket = 1.-smoothstep(.001,.001+width,seam);
          float lip = 1.-smoothstep(.001,.001+width,abs(panel+.004));
          diffuseColor.rgb *= 1. + front * (.08*lip - .23*pocket - .04*(1.-smoothstep(-width,width,panel)));
        } else if (section > 1.5) {
          float side = abs(g.z + .025);
          float welt = (1.-smoothstep(.002,.002+fwidth(side)+.0001,side))*smoothstep(.14,.18,x);
          float weave = sin(1260.*g.x + 570.*g.y) * (1.-smoothstep(.001,.004,fwidth(g.x)));
          diffuseColor.rgb *= 1. + .34*welt+.108*weave;
        }`)
      .replace('#include <normal_fragment_maps>', `vec3 skinNormal = normal;
        #include <normal_fragment_maps>
        if (section > 2.5) normal = skinNormal;`)
  }
}

function outfit(body, look, shirt, tone, build) {
  const source = tailor(body)
  const { labels, cloth, fits } = source
  let geometry = uniforms.get(body)
  if (!geometry) {
    geometry = new T.BufferGeometry()
    Object.assign(geometry.attributes, source.attributes)
    geometry.setIndex(source.index)
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(labels.length * 3), 3))
    uniforms.set(body, geometry)
  }
  const fit = (fits[build] ??= sculptBody(source, parts, build))
  geometry.setAttribute('position', fit.position)
  geometry.setAttribute('normal', fit.normal)
  geometry.boundingSphere = null
  const data = geometry.attributes.color
  const style = styles[look]
  const jacket = (shirt?.clone() ?? color(style.shirt)).multiplyScalar(4.85)
  const trim = color(style.trim).multiplyScalar(4.85)
  const pants = color(style.pants).multiply(new T.Color(38, 19.5, 7))
  const skin = color(tone)
  const palm = new T.Color()
  const tint = color('#ffffff')
  const old = source.attributes.position
  for (let i = 0; i < labels.length; i++) {
    const part = labels[i],
      x = abs(old.getX(i)),
      y = old.getY(i),
      z = old.getZ(i)
    tint.setScalar(1)
    if (parts.ankles.includes(part)) tint.copy(pants)
    else if (part === parts.sweater || part === parts.hood) {
      tint.copy(jacket)
      const wrist = (x - y + 0.812) / 2
      const cuff = x > 0.28 && wrist > 0.577
      if (cuff || (x < 0.26 && y < 0.021)) tint.multiplyScalar(0.86)
      if (part === parts.hood) tint.multiplyScalar(0.87)
    } else if (part === parts.trousers) tint.copy(pants)
    else if (parts.cords.includes(part)) tint.copy(y < 0.506 ? color(style.trim) : color('#f9f0da'))
    else if (parts.hands.includes(part)) {
      // Original colour attribute stores the baked knuckle and fingertip tint.
      tint.copy(skin).multiply(palm.fromBufferAttribute(source.attributes.color, i))
    }
    else if (
      parts.shoes.includes(part) &&
      y > -0.96 &&
      (z < -0.083 || (z > 0.013 && z < 0.061 && y < -0.922))
    )
      tint.copy(look === 2 ? jacket : trim).multiplyScalar(0.23)
    data.setXYZ(i, tint.r, tint.g, tint.b)
  }
  data.needsUpdate = true
  body.geometry = geometry
  body.material = cloth
  embroidery(body, source, look, build)
  return source
}

// Additional meshes use millimetres in head/bag local coordinates. Swap their
// shared geometry without attaching duplicate children to cloned skeletons.
function attach(bone, name, geometry, material) {
  let node = bone.children.find((child) => child.name === name)
  if (!node) {
    node = new T.Mesh(geometry, material)
    node.name = name
    node.scale.setScalar(0.001)
    node.castShadow = node.receiveShadow = true
    bone.add(node)
  }
  node.geometry = geometry
  node.material = material
  return node
}

// Fit the shoulder straps without overriding the walk and run tracks for the bag.
const bagFit = [[.92, .93, .94], [.96, .95, .96], [.88, .92, .90]]
const collections = new Map()
const luggageColors={
 cliff:['#243544','#c56734','#5c2e1e','#eb8f44','#fef2aa'],
 spruce:['#433829','#416d57','#342b20','#658677','#d4b68b'],
 night:['#10192b','#1c2838','#50d6dd','#1c2838','#befff7'],
 cream:['#945b64','#e0cdb2','#6d4047','#efe6cc','#a6626d']
}
const sneakerColors={
 jade:['#7bcdc1','#174f60','#f1ffd6'],carbon:['#26334a','#fc9245','#97968b'],
 cider:['#b54c3a','#fbebcc','#fff8c8'],ice:['#c9d7f3','#354695','#fdfaff']
}
function sneakers(body,source,id){
   const swatches=sneakerColors[id].map(color)
   const {position}=source.attributes,tint=body.geometry.attributes.color
   if(!source.shoes)source.shoes=Array.from(source.labels.keys()).filter(i=>parts.shoes.includes(source.labels[i]))
   for(const i of source.shoes){
      const y=position.getY(i),z=position.getZ(i)
      const patch=z<-.061||abs(z+.16*y+.158)<.024&&y<-.895
      const c=swatches[y<-.966?2:patch?1:0]
      tint.setXYZ(i,c.r,c.g,c.b)
   }
   tint.needsUpdate=true
}
const cuts={trim:[0,0],sweep:[1,1],bob:[0,3],long:[1,4],tail:[2,2]}
export function dress(root, index, options = {}) {
  const body = root.getObjectByName('casual-walker')
  if (!body) return
  const look = styles[index] ? index : 0
  const hat = options.npc && ['cap', 'both'].includes(options.gear)
  const cap = root.getObjectByName('Baseball_cap')
  const bag = root.getObjectByName('Daypack')
  cap.visible = !!hat
  cap.scale.set(.92, .9, .94)
  cap.position.y = .008
  bag.visible = options.npc ? ['bag', 'both'].includes(options.gear) : options.pack !== false
  bag.userData.equipped = bag.visible
  const face = Number.isInteger(options.face) && faces[options.face] ? options.face : defaultFace(look)
  const tone = faces[face].tone
  const build = Number.isInteger(options.build) && builds[options.build] ? options.build : look
  bag.scale.fromArray(bagFit[build])
  const wear=wearFrom(options.wear)
  const source = outfit(body, look, options.shirt, tone, build)
  const studentStyle = !options.npc && face >= 2 ? ['varsity', 'sailor', 'cardigan'][look] : undefined
  studentOutfit(body, source, parts, options.outfit ?? wear.top ?? studentStyle)
  if(wear.shoes)sneakers(body,source,wear.shoes)
  const key = [look, face, build].join(':')
  let set = collections.get(key)
  if (!set) {
    set = collection(look, tone, build)
    collections.set(key, set)
  }
  const head = root.getObjectByName('head')
  head.scale.setScalar(face >= 2 ? 1.031 : 1.026)
  wearFace(root, head, face)
  attach(root.getObjectByName('neck'), 'Collar', set.neck, set.solid)
  const [cutIndex,cutFace]=cuts[wear.hair]??[look,face]
  const cut = (!hat && fittedHair(cutIndex, cutFace)) || hairFor(cutIndex, !!hat, cutFace)
  bindHair(root, attach(head, 'Hair', cut.geometry, cut.material))
  if (!hat && (cutFace >= 2 || cutIndex !== 2)) {
    const layer = fringeFor(cutIndex, cutFace)
    attach(head, 'Fringe', layer.geometry, layer.material).visible = true
  } else {
    const layer = head.getObjectByName('Fringe')
    if (layer) layer.visible = false
  }
  attach(head, 'Jewellery', set.detail, set.solid).visible = look !== 0
  luggage(bag, cap, look,wear.bag)
}

// Parametric surfaces share one draw call per opaque accessory group.
class Surface {
  p = []
  c = []
  uv = []
  indices = []
  grid(cols, rows, sample) {
    const start = this.p.length / 3
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const [p, col, u = 0, v = 0] = sample(i / cols, j / rows)
        this.p.push(p.x, p.y, p.z)
        this.c.push(col.r, col.g, col.b)
        this.uv.push(u, v)
        if (i && j) {
          const b = start + j * (cols + 1) + i,
            a = b - cols - 1
          this.indices.push(a - 1, a, b, b, b - 1, a - 1)
        }
      }
    }
    return this
  }

  oval(hex, x, y, z, rx, ry, rz) {
    const base = color(hex)
    this.grid(16, 10, (u, v) => {
      const a = u * PI * 2,
        b = (v - 0.5) * PI
      return [vec(x + rx * sin(a) * cos(b), y + ry * sin(b), z + rz * cos(a) * cos(b)), base]
    })
  }

  stroke(hex, r, points, steps = 20) {
    const line = new T.CatmullRomCurve3(points.map((p) => vec(...p)))
    const { normals, binormals } = line.computeFrenetFrames(steps, false)
    const base = color(hex)
    this.grid(7, steps, (u, v) => {
      const a = u * PI * 2,
        i = Math.round(v * steps)
      return [
        line
          .getPointAt(v)
          .addScaledVector(normals[i], r * cos(a))
          .addScaledVector(binormals[i], r * sin(a)),
        base,
      ]
    })
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

// Interpolate the neck profile from the collar to the jaw.
function section(rows, y) {
  const i = Math.max(
    1,
    rows.findIndex((row) => row[0] >= y),
  )
  const b = rows[i - 1],
    c = rows[i],
    a = rows[i - 2] || b,
    d = rows[i + 1] || c
  const t = (y - b[0]) / (c[0] - b[0])
  return b.slice(1).map((v, j) => {
    const k = j + 1
    const m = ((c[k] - a[k]) / (c[0] - a[0])) * (c[0] - b[0])
    const n = ((d[k] - b[k]) / (d[0] - b[0])) * (c[0] - b[0])
    return lerp(v, c[k], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m - t * n)
  })
}

const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 })
function collection(look, tone, build) {
  const neck = new Surface()
  const profile = [
    [-19, 124, 3, 75],
    [16, 108, 8, 77],
    [49, 73, 11, 66],
    [82, 48, 10, 51],
    [125, 44, 8, 48],
    [179, 48, 8, 48],
  ]
  const skin = color(tone)
  neck.grid(54, 32, (u, v) => {
    const y = lerp(-19, 179, v),
      a = PI * 2 * (u - 0.5)
    const [r, c, d] = section(profile, y)
    const tendon = bell((abs(a) - 0.18 - y * .0078) / .2) * bell((y - 95) / 58)
    const larynx = bell(a / .27) * bell((y - 109) / 15)
    const width = [.972, 1.053, .905][build]
    const skinAO = .21 * bell((y - 135) / 36) + .25 * bell((y - 50) / 20)
    const tint = skin.clone().multiplyScalar(.78 + .081 * cos(a) - skinAO + .082 * tendon - .048 * larynx)
    return [vec((r * width + 2.5 * tendon) * sin(a), y, c + (d + 2.2*tendon + 3*larynx) * cos(a)), tint]
  })
  const detail = new Surface()
  for (const s of [-1, 1]) {
    const mirror = (pts) => pts.map(([x, y, z]) => [s * x, y, z])
    if (look === 2) {
      detail.oval('#f9edd3', 79 * s, 16, 14, 3.2, 3.5, 3.4)
      detail.oval('#dab77b', 79 * s, 10, 15, 1.9, 4, 1.8)
    }
    if (look === 1) {
      const frame = []
      for (let j = 0; j <= 28; j++) {
        const t = (j * PI) / 14,
          x = 33 + 24 * cos(t) * (1 + 0.1 * sin(t))
        frame.push([x * s, 47 + 20 * sin(t), 111 - 0.17 * (x - 35)])
      }
      detail.stroke('#342c2b', 1.5, frame, 36)
      detail.stroke(
        '#4c4131',
        1.4,
        mirror([
          [56, 52, 107],
          [65, 52, 99],
          [76, 53, 40],
          [78, 57, 6],
          [78, 43, -8],
        ]),
      )
      detail.oval('#cba974', 58 * s, 52, 106, 3.2, 1.7, 1.8)
    }
  }
  if (look === 1)
    detail.stroke('#674e34', 1.3, [
      [-10, 51, 115],
      [0, 55, 117],
      [10, 51, 115],
    ])
  return {
    neck: neck.geometry(),
    detail: detail.geometry(),
    solid,
  }
}

function graphic(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  paint(ctx)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.92,
    alphaTest: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
}

function waveMark(ctx, x, y, k) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  for (let j = 0; j < 3; j++) {
    ctx.fill(new Path2D('M-38 3 Q-24 -12 0 -3 T38 -5 Q25 13 0 5 T-38 3'))
    ctx.translate(0, 13)
  }
  ctx.restore()
}

// A skinned screen-print follows the chest and upper sleeves. Sharing the
// original joint influences makes it lie flat through all gait transitions.
function embroidery(body, source, look, build) {
  const id = look * builds.length + build
  const patches = (source.patches ??= [])
  if (!patches[id]) {
    const geometry = new T.BufferGeometry()
    const { labels, attributes, index } = source
    const style = styles[look]
    const map = new T.BufferAttribute(new Float32Array(labels.length * 2), 2)
    const p = attributes.position
    for (let i = 0; i < labels.length; i++) {
      const x = p.getX(i),
        y = p.getY(i)
      if (abs(x) < 0.2) map.setXY(i, 0.25 + x * 1.98, (y - 0.26) * 3.52)
      else map.setXY(i, 0.75, 0.5 - ((abs(x) - y + 0.812) / 2 - 0.319) * 6)
    }
    const triangles = []
    for (let j = 0; j < index.count; j += 3) {
      const [a, b, c] = index.array.subarray(j, j + 3)
      if (labels[a] !== parts.sweater) continue
      const sleeve = abs(p.getX(a)) > 0.2
      if (
        [a, b, c].some((i) => (sleeve ? abs(p.getX(i)) <= 0.2 : abs(p.getX(i)) > 0.154 || p.getZ(i) < 0.01))
      )
        continue
      if ([a, b, c].every((i) => map.getY(i) < 0) || [a, b, c].every((i) => map.getY(i) > 1)) continue
      triangles.push(a, b, c)
    }
    geometry.setIndex(triangles)
    for (const key of ['skinIndex', 'skinWeight']) geometry.setAttribute(key, attributes[key])
    geometry.setAttribute('position', source.fits[build].position)
    geometry.setAttribute('normal', source.fits[build].normal)
    geometry.setAttribute('uv', map)
    const prints = (source.prints ??= [])
    const material = (prints[look] ??= graphic(1024, 512, (c) => {
      c.fillStyle = style.trim
      c.textAlign = 'center'
      c.font = 'italic 900 112px Georgia, serif'
      c.fillText(['ZJU', '1897', 'ZJU'][look], 256, 221)
      waveMark(c, 256, 260, 1.18)
      c.font = 'bold 23px Arial, sans-serif'
      c.fillText(['ZHOUSHAN', 'ZHEJIANG', 'OCEAN'][look], 256, 339)
      c.fillRect(573, 197, 360, 78)
      c.fillStyle = look === 0 ? '#5c9baf' : style.trim
      c.fillRect(573, 286, 360, 19)
    }))
    patches[id] = { geometry, material }
  }
  const { geometry, material } = patches[id]
  let decal = body.children.find((c) => c.name === 'Varsity')
  if (!decal) {
    decal = new T.SkinnedMesh(geometry, material)
    decal.name = 'Varsity'
    decal.frustumCulled = false
    decal.receiveShadow = true
    decal.bind(body.skeleton, body.bindMatrix)
    body.add(decal)
  }
  decal.geometry = geometry
  decal.material = material
}

const bags = new WeakMap()
function luggage(bag, cap, look,variant) {
  const key = bag.geometry.attributes.normal
  if (!bags.has(key)) bags.set(key, { bag: bag.geometry, cap: cap.geometry, variants: [] })
  const original = bags.get(key)
  const style = styles[look]
  const [strap, body, seam, pocket, tag] = luggageColors[variant]??style.pack
  const keyStyle=variant||look
  if (!original.variants[keyStyle]) {
    const swatches = [
      '#162638',
      '#234573',
      '#101929',
      '#2c5a8b',
      '#f6b65b',
      '#e4d4ae',
      '#bdae8c',
      '#baac8a',
    ].map(color)
    const palette = [strap, body, seam, pocket, tag, body, pocket, seam].map(color)
    function dye(source, isBag) {
      const g = new T.BufferGeometry()
      Object.assign(g.attributes, source.attributes)
      g.setIndex(source.index)
      const p = source.attributes.position
      const rgb = source.attributes.color
      const pos = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
      const attr = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
      const v = new T.Color()
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(rgb, i)
        const match = swatches.findIndex((c) => abs(c.r - v.r) + abs(c.g - v.g) + abs(c.b - v.b) < 0.006)
        if (match >= 0) v.copy(palette[match])
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i)
        // Keep the straps above the hood as the shoulders rotate.
        const lift = isBag ? -0.004 * smoothstep(y, 0.177, 0.294) * smoothstep(abs(x), 0.062, 0.097) : 0
        pos.setXYZ(i, x, y + lift, z)
        if (isBag) v.multiplyScalar(0.91 + 0.13 * smoothstep(y, -0.18, 0.19))
        attr.setXYZ(i, v.r, v.g, v.b)
      }
      g.setAttribute('position', pos)
      g.setAttribute('color', attr)
      return g
    }
    const label = graphic(512, 240, (c) => {
      c.fillStyle = seam
      c.fillRect(0, 0, 512, 240)
      c.fillStyle = look === 2 ? '#fff4de' : '#f0ead6'
      c.fillRect(13, 12, 486, 216)
      c.strokeStyle = strap
      c.lineWidth = 2
      c.setLineDash([11, 6])
      c.strokeRect(25, 24, 462, 192)
      c.fillStyle = body
      waveMark(c, 116, 96, 1.68)
      c.fillStyle = seam
      c.textAlign = 'center'
      c.font = '900 106px Georgia, serif'
      c.fillText('ZJU', 325, 137)
      c.font = 'bold 26px Arial, sans-serif'
      c.fillText('O C E A N   •   1 8 9 7', 318, 178)
    })
    const detail = new Surface()
    // Edge binding, zipper pulls and a small enamel pin on the outer pocket.
    for (const s of [-1, 1]) {
      detail.stroke(seam, 1.5, [
        [136 * s, -166, -270],
        [134 * s, -54, -268],
        [112 * s, -34, -275],
        [0, -35, -279],
      ])
      detail.stroke(strap, 2.2, [
        [93 * s, 151, -262],
        [102 * s, 88, -266],
        [102 * s, -32, -266],
      ])
      detail.stroke('#baad92', 1.2, [
        [28 * s, -181, -310],
        [83 * s, -181, -310],
        [100 * s, -170, -309],
        [100 * s, -103, -309],
      ])
    }
    detail.oval('#dcd4bd', -72, -129, -310, 20, 20, 3)
    detail.oval(tag, -72, -129, -313, 16, 16, 2)
    detail.oval('#fff2c6', -72, -127, -315, 8, 8, 1.5)
    detail.stroke(strap, 2.3, [
      [102, -102, -312],
      [57, -102, -312],
      [51, -93, -312],
    ])
    detail.stroke('#caa269', 2.3, [
      [82, -70, -317],
      [84, -90, -321],
      [78, -101, -318],
      [78, -87, -318],
    ])
    original.variants[keyStyle] = {
      bag: dye(original.bag, true),
      cap: dye(original.cap, false),
      label,
      patch: new T.PlaneGeometry(133, 61).rotateY(PI).translate(0, 81, -289),
      detail: detail.geometry(),
    }
  }
  const set = original.variants[keyStyle]
  bag.geometry = set.bag
  cap.geometry = set.cap
  attach(bag, 'Canvas label', set.patch, set.label).castShadow = false
  attach(bag, 'Binding', set.detail, solid)
}
