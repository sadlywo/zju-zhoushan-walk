import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { asset } from './assets.js'

export const breeds = ['中华田园猫', '英国短毛猫', '暹罗猫', '缅因猫']
export const coats = ['橘白', '银狸花', '奶牛', '三花', '海豹重点色']
const shapes = [null, 'BritishShorthair', 'Siamese', 'MaineCoon']
const { sin, cos, PI } = Math

function shadow() {
  const g = new T.PlaneGeometry(0.44, 0.76, 8, 14).rotateX(-PI / 2)
  const uv = g.attributes.uv
  const colors = []
  for (let i = 0; i < uv.count; i++) {
    const r = Math.hypot(uv.getX(i) - 0.5, uv.getY(i) - 0.5)
    colors.push(0.015, 0.012, 0.009, 0.42 * Math.max(0, 1 - 4 * r * r) ** 3)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true })
  const mesh = new T.Mesh(g, m)
  mesh.position.y = 0.013
  return mesh
}

// Resolve the static breed key once per build and share the positions,
// normals and weights between coats. Only bones move during play.
function variants(mesh) {
  const forms = new Map()
  const skins = new Map()
  const base = mesh.geometry
  for (let i = 1; i < coats.length; i++) if (!base.getAttribute('color_' + i)) throw Error('缺少猫咪花色')
  for (const name of shapes.slice(1))
    if (!Object.hasOwn(mesh.morphTargetDictionary, name)) throw Error('缺少猫咪体型')
  return (breed, coat) => {
    const key = breed * coats.length + coat
    if (skins.has(key)) return skins.get(key)
    const g = new T.BufferGeometry()
    g.setIndex(base.index)
    if (!forms.has(breed)) {
      const position = base.attributes.position
      if (breed === 0) {
        forms.set(breed, { position, normal: base.attributes.normal })
      } else {
        const delta = base.morphAttributes.position[mesh.morphTargetDictionary[shapes[breed]]]
        const changed = position.clone()
        for (let i = 0; i < changed.array.length; i++) changed.array[i] += delta.array[i]
        g.setAttribute('position', changed)
        g.computeVertexNormals()
        forms.set(breed, { position: changed, normal: g.attributes.normal })
      }
    }
    const form = forms.get(breed)
    g.setAttribute('position', form.position)
    g.setAttribute('normal', form.normal)
    g.setAttribute('uv', base.attributes.uv)
    g.setAttribute('skinIndex', base.attributes.skinIndex)
    g.setAttribute('skinWeight', base.attributes.skinWeight)
    g.setAttribute('color', base.attributes[coat ? 'color_' + coat : 'color'])
    skins.set(key, g)
    return g
  }
}

function leg(nodes, name, side, hind) {
  const chain = ['', 'Bend', 'Wrist', 'Paw'].map((suffix) => nodes[name + suffix])
  const links = chain.slice(1).map((b) => b.position)
  const rest = chain[0].position.clone()
  const offset = (side ? 0.5 : 0) + (hind ? 0.24 : 0)
  return (phase, pace, bounce) => {
    // Feet slide backwards relative to the shoulder while in contact with
    // the ground, then lift for the shorter recovery portion of the stride.
    const t = (phase + offset) % 1
    const swing = Math.max(0, (t - 0.61) / 0.39)
    const lift = sin(PI * swing) ** 2 * pace
    const stride = (t < 0.61 ? (2 * t) / 0.61 - 1 : cos(PI * swing)) * pace
    const bend = (hind ? 1 : -1) * lift
    const a = -0.28 * stride + 0.32 * bend
    const b = -0.3 * stride - 0.59 * bend
    const c = -0.19 * stride + 0.37 * bend
    chain[0].rotation.x = a
    chain[1].rotation.x = b - a
    chain[2].rotation.x = c - b
    chain[3].rotation.x = -c
    // Compensate the small difference in reach at the shoulder blade, not
    // by stretching the ankle. At rest every sole stays on the same plane.
    const shoulder = chain[0].position.copy(rest)
    shoulder.y += 0.033 * lift - bounce
    // At a walking pace of .68 and 61% ground contact, this gives .42 m/s.
    shoulder.z += 0.067 * (pace > 0 ? stride / Math.sqrt(pace) : 0)
    for (let i = 0; i < 3; i++) {
      const angle = i === 0 ? a : i === 1 ? b : c
      const { y, z } = links[i]
      shoulder.y += y * (1 - cos(angle)) + z * sin(angle)
      shoulder.z += z * (1 - cos(angle)) - y * sin(angle)
    }
  }
}

function rig(scene, skin, shade, breed) {
  const root = new T.Group()
  const model = clone(scene)
  const body = model.getObjectByName('CampusCat')
  body.geometry = skin
  body.castShadow = body.receiveShadow = true
  body.boundingSphere = new T.Sphere(new T.Vector3(0, 0.22, 0.04), 0.57)
  const bones = Object.fromEntries(body.skeleton.bones.map((b) => [b.name, b]))
  const { Spine, Head, EarL, EarR, Eyes } = bones
  const tail = Array.from({ length: 8 }, (_, i) => bones['Tail' + i])
  const legs = ['FrontL', 'FrontR', 'HindL', 'HindR'].map((n, i) => leg(bones, n, i % 2, i >= 2))
  const chest = Spine.position.y
  const neck = Head.position.clone()
  let time = Math.random() * 12
  let phase = Math.random()
  let touch = 0
  root.add(model, shade.clone())
  function animate(dt, pace = 0, pet = 0) {
    time += dt
    touch = T.MathUtils.damp(touch, T.MathUtils.clamp(pet, 0, 1), 9, dt)
    pace = T.MathUtils.clamp(pace, 0, 1) * (1 - touch)
    phase = (phase + (1.1 + pace * 1.78) * dt) % 1
    const bounce = -0.0045 * pace * (0.5 + 0.5 * cos(phase * PI * 4)) + 0.00165 * sin(time * 2.9)
    Spine.position.y = chest + bounce
    for (const step of legs) step(phase, pace, bounce)
    const nuzzle = sin(time * 4.77) * touch
    Head.position.x = neck.x + 0.017 * nuzzle
    Head.position.y = neck.y + (0.002 * sin(time * 2.9) + 0.004 * touch)
    Head.rotation.set(
      0.038 * sin(time * 1.14) + touch * (0.164 + 0.085 * cos(time * 4.77)),
      0.136 * sin(time * 0.93) * (1 - pace) - 0.21 * nuzzle,
      0.044 * cos(time * 1.33) + 0.23 * nuzzle,
    )
    // The cornea recedes under a fixed curved lash line. Each breed has a
    // different brow height, so compensate for that relative to the eye bone.
    const close = Math.max(touch, T.MathUtils.smoothstep(cos(time * 1.92), 0.964, 0.998))
    Eyes.scale.set(1, 1 - 0.97 * close, 1 - 0.79 * close)
    Eyes.position.y = 0.034 + close * (breed === 3 ? 0.019 : breed === 2 ? 0.009 : 0)
    const flick = Math.max(0, cos(time * 1.79)) ** 32
    EarL.rotation.set(-0.18 * touch - 0.24 * flick, 0.13 * sin(time * 1.96), -0.21 * touch)
    EarR.rotation.set(-0.18 * touch, -0.14 * cos(time * 1.57), 0.21 * touch + 0.19 * flick)
    for (let i = 0; i < tail.length; i++) {
      const t = time * (1.66 + 0.55 * touch) - i * 0.42
      tail[i].rotation.set(
        0.043 * cos(t) + 0.105 * pace - 0.035 * touch,
        0.11 * sin(t),
        0.065 * sin(t + 0.64) + (i > 5 ? 0.158 * cos(time * 3.56 - i) : 0),
      )
    }
  }
  return { root, animate }
}

// A failed optional download must not prevent a cat encounter or its save.
function fallback(breed, coat, shade) {
  const root = new T.Group()
  const sphere = new T.SphereGeometry(1, 14, 10)
  const color = [0xd18a45, 0x908a83, 0x292830, 0xb97547, 0xe3cba8][coat]
  const mask = coat === 4 ? 0x55433e : color
  function part(parent, x, y, z, w, h, d, c, geo = sphere) {
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color: c }))
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }
  root.add(shade.clone())
  part(root, 0, 0.19, 0, 0.076, 0.087, 0.19, color)
  part(root, 0, 0.216, -0.135, 0.061, 0.091, 0.063, 0xf7efe2)
  const head = new T.Group()
  head.position.set(0, 0.292, -0.211)
  root.add(head)
  part(head, 0, 0, 0, 0.078, 0.066, 0.067, mask)
  part(head, 0, -0.021, -0.056, 0.038, 0.022, 0.023, 0xf9ebda)
  part(head, 0, -0.013, -0.079, 0.008, 0.006, 0.004, 0xc66a77)
  const paws = []
  for (const s of [-1, 1]) {
    part(head, s * 0.029, 0.005, -0.061, 0.013, 0.012, 0.007, 0x182526)
    part(head, s * 0.045, 0.064, 0, 0.027, 0.076, 0.025, mask, new T.ConeGeometry(1, 1, 6))
    for (const v of [-1, 1]) paws.push(part(root, s * 0.043, 0.09, v * 0.123, 0.023, 0.098, 0.026, color))
  }
  const brush = part(root, 0, 0.284, 0.226, 0.022, 0.156, 0.022, mask)
  brush.rotation.x = 0.78
  if (breed === 3) head.scale.setScalar(1.12)
  let time = 0
  function animate(dt, pace = 0, pet = 0) {
    time += dt
    head.rotation.set(0.24 * pet, 0.12 * sin(time), 0.22 * pet * sin(time * 4))
    brush.rotation.z = 0.46 * sin(time * 2)
    paws.forEach((paw, i) => {
      paw.rotation.x = 0.33 * pace * sin(time * 10 + i * 1.57)
    })
  }
  return { root, animate }
}

export async function loadCats() {
  const shade = shadow()
  try {
    const response = await fetch(asset('models/campus-cats.glb'), { signal: AbortSignal.timeout(20000) })
    if (!response.ok) throw Error(response.statusText)
    const loader = new GLTFLoader(new T.LoadingManager())
    const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
    const mesh = scene.getObjectByName('CampusCat')
    if (!mesh?.isSkinnedMesh || mesh.skeleton.bones.length !== 29) throw Error('猫咪骨架不完整')
    if (mesh.material.map) mesh.material.map.anisotropy = 4
    const getSkin = variants(mesh)
    return (breed = 0, coat = 0) => rig(scene, getSkin(breed, coat), shade, breed)
  } catch (error) {
    console.warn('校园猫模型加载失败，使用备用外观', error)
    return (breed = 0, coat = 0) => fallback(breed, coat, shade)
  }
}
