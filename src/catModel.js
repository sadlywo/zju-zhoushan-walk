import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { asset } from './assets.js'
import { random } from './kit.js'

export const breeds = ['中华田园猫', '英国短毛猫', '暹罗猫', '缅因猫']
export const coats = ['橘白', '银狸花', '奶牛', '三花', '海豹重点色']
export const builds = ['纤瘦', '匀称', '圆胖']
const fullnessByBuild = [-0.53, 0, 1]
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

// Shape the torso in bind space after applying the breed key. Z runs from
// nose to tail. Taper the waist into the chest and haunches, keeping the
// paws, eyes and crown fixed for planting, blinking and petting.
function sculpt(position, build) {
  const { smoothstep } = T.MathUtils
  const fullness = fullnessByBuild[build]
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    if (y < 0.04 || y > 0.33 || z < -0.26 || z > 0.19) continue
    const torso = smoothstep(z, -0.192, -0.1) * smoothstep(-z, -0.19, -0.094)
    const waist = Math.exp(-(((z - 0.014) / 0.098) ** 2))
    const cheek =
      smoothstep(Math.abs(x), 0.038, 0.062) *
      smoothstep(-z, 0.135, 0.205) *
      smoothstep(z, -0.26, -0.225) *
      smoothstep(y, 0.196, 0.25) *
      smoothstep(-y, -0.33, -0.275)
    const body = torso * smoothstep(y, 0.065, 0.15) * smoothstep(-y, -0.33, -0.27)
    const width = (0.24 + 0.26 * waist) * body + 0.12 * cheek
    const belly = smoothstep(-y, -0.21, -0.116) * smoothstep(y, 0.04, 0.109)
    const back = smoothstep(y, 0.198, 0.275)
    const lift = 0.011 * back * body - 0.04 * belly * waist * torso
    position.setXYZ(i, x * (1 + width * fullness), y + lift * fullness, z)
  }
}

// Resolve the static breed and build once per combination and share the positions,
// normals and weights between coats. Only bones move during play.
function variants(mesh) {
  const forms = new Map()
  const skins = new Map()
  const base = mesh.geometry
  for (let i = 1; i < coats.length; i++)
    if (!base.getAttribute('color_' + i)) throw Error('缺少猫咪花色')
  for (const name of shapes.slice(1))
    if (!Object.hasOwn(mesh.morphTargetDictionary, name)) throw Error('缺少猫咪体型')
  return (breed, coat, build) => {
    const formKey = breed * builds.length + build
    const key = formKey * coats.length + coat
    if (skins.has(key)) return skins.get(key)
    const g = new T.BufferGeometry()
    g.setIndex(base.index)
    if (!forms.has(formKey)) {
      const position = base.attributes.position
      if (breed === 0 && build === 1) {
        forms.set(formKey, { position, normal: base.attributes.normal })
      } else {
        const changed = position.clone()
        if (breed) {
          const delta = base.morphAttributes.position[mesh.morphTargetDictionary[shapes[breed]]]
          for (let i = 0; i < changed.array.length; i++) changed.array[i] += delta.array[i]
        }
        if (build !== 1) sculpt(changed, build)
        g.setAttribute('position', changed)
        g.computeVertexNormals()
        forms.set(formKey, { position: changed, normal: g.attributes.normal })
      }
    }
    const form = forms.get(formKey)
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

// Fin-based fur rendering reference: https://github.com/piellardj/fur-threejs
// Short, tapered guard hairs. The existing Blender groom supplies the
// undercoat and direction map. Generate extra strands only for the close-up
// and bind all three vertices to their root so they follow the skin.
function groom(body, breed) {
  const source = body.geometry.attributes
  const rand = random(862 + breed)
  const coatLength = [0.0085, 0.01, 0.0058, 0.014][breed]
  const geo = new T.BufferGeometry()
  const roots = []
  for (let i = 0; i < source.position.count; i++) {
    const y = source.position.getY(i)
    if (y < 0.044) continue
    // Eyes, nose, whiskers and lips map to a single unpainted atlas texel.
    if (source.uv.getX(i) === 3 / 384 && source.uv.getY(i) === 1 - 3 / 384) continue
    const z = source.position.getZ(i)
    if (z < -0.25 && y > 0.247 && y < 0.325 + 0.02 * (breed === 3)) continue
    roots.push(i)
  }
  const count = roots.length * 3
  function attr(name, size, Type = Float32Array) {
    const a = new T.BufferAttribute(new Type(size * count), size)
    geo.setAttribute(name, a)
    return a
  }
  const positions = attr('position', 3),
    normals = attr('normal', 3),
    tint = attr('color', 3)
  const joints = attr('skinIndex', 4, Uint8Array),
    weights = attr('skinWeight', 4)
  const start = new T.Vector3(),
    tip = new T.Vector3(),
    face = new T.Vector3()
  const across = new T.Vector3(),
    flow = new T.Vector3()
  roots.forEach((i, n) => {
    start.fromBufferAttribute(source.position, i)
    face.fromBufferAttribute(source.normal, i)
    const { x, y, z } = start
    const tail = z > 0.19
    const jaw = z < -0.173 && y > 0.2
    const chest = z < -0.115 && y > 0.14 && y < 0.27
    if (tail) flow.set(0, 0.87, 0.46)
    else if (jaw) flow.set(x * 12, (y - 0.29) * 15, 0.69)
    else flow.set(0.1 * x, y < 0.14 || chest ? -1 : -0.25, y < 0.14 ? 0.17 : 0.93)
    flow.addScaledVector(face, -face.dot(flow)).normalize()
    across.crossVectors(flow, face).normalize()
    // Offset the root over the local tangent plane to break up sampling rows.
    start.addScaledVector(across, (rand() - 0.5) * 0.003).addScaledVector(flow, (rand() - 0.5) * 0.002)
    const length =
      coatLength * (0.42 + rand()) * (chest || tail ? 1.26 : y > 0.32 && z < -0.14 ? 0.56 : 1)
    tip
      .copy(start)
      .addScaledVector(flow, length)
      .addScaledVector(face, length * (0.19 + 0.34 * rand()))
      .addScaledVector(across, (rand() - 0.5) * length * 0.45)
    start.addScaledVector(face, -0.00042)
    across.multiplyScalar(0.00018 + 0.00044 * rand())
    const tone = 0.68 + rand() * 0.56
    for (let j = 0; j < 3; j++) {
      const id = n * 3 + j
      if (j === 2) positions.setXYZ(id, tip.x, tip.y, tip.z)
      else {
        const side = j === 0 ? -1 : 1
        positions.setXYZ(
          id,
          start.x + side * across.x,
          start.y + side * across.y,
          start.z + side * across.z,
        )
      }
      normals.setXYZ(id, face.x, face.y, face.z)
      const light = tone * (j === 2 ? 1.29 : 0.68)
      tint.setXYZ(
        id,
        source.color.getX(i) * light,
        source.color.getY(i) * light,
        source.color.getZ(i) * light,
      )
      joints.copyAt(id, source.skinIndex, i)
      weights.copyAt(id, source.skinWeight, i)
    }
  })
  const fur = new T.SkinnedMesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.84,
    }),
  )
  fur.name = '近景绒毛'
  fur.bind(body.skeleton, body.bindMatrix)
  fur.boundingSphere = body.boundingSphere
  body.add(fur)
  return fur
}

// Distinguish the moist cornea from the surrounding fur in the same draw.
function coatMaterial(material) {
  material.onBeforeCompile = (shader) => {
    const vary = 'varying float vEye;\n'
    shader.vertexShader =
      vary +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vEye = float(distance(uv,vec2(.0078125,.9921875)) < .00001
        && position.y > .283 && position.y < .339 && abs(position.x) < .054);`,
      )
    shader.fragmentShader =
      vary +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor,.42,vEye);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 sky = reflect(-normalize(vViewPosition),normal);
      vec2 offset = sky.xy - vec2(.32,.42);
      float glint = exp(-dot(offset,offset)*70.) * smoothstep(.33,.73,sky.z);
      outgoingLight += vEye * vec3(.72,.86,1.) * (.72*glint+.056*smoothstep(.05,.9,sky.y));
      #include <opaque_fragment>`,
        )
  }
}

function rig(scene, skin, shade, breed, build) {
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
  let guard = null
  function portrait(show) {
    if (show && !guard) guard = groom(body, breed)
    if (!show && guard) {
      guard.removeFromParent()
      guard.geometry.dispose()
      guard.material.dispose()
      guard = null
    }
  }
  const contact = shade.clone()
  contact.scale.x = [0.89, 1, 1.22][build]
  root.add(model, contact)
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
    const fold = touch * (0.25 + 0.08 * cos(time * 7.3))
    EarL.rotation.set(fold - 0.24 * flick, 0.13 * sin(time * 1.96), -0.34 * touch)
    EarR.rotation.set(fold, -0.14 * cos(time * 1.57), 0.34 * touch + 0.19 * flick)
    for (let i = 0; i < tail.length; i++) {
      const t = time * (1.66 + 0.55 * touch) - i * 0.42
      tail[i].rotation.set(
        0.043 * cos(t) + 0.105 * pace - 0.035 * touch,
        0.11 * sin(t),
        0.065 * sin(t + 0.64) + (i > 5 ? 0.158 * cos(time * 3.56 - i) : 0),
      )
    }
  }
  return { root, animate, portrait }
}

// A failed optional download must not prevent a cat encounter or its save.
function fallback(breed, coat, shade, build) {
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
  const fullness = fullnessByBuild[build]
  const width = 0.076 + 0.034 * fullness
  part(root, 0, 0.19 - 0.015 * fullness, 0, width, 0.087 + 0.026 * fullness, 0.19, color)
  part(root, 0, 0.216, -0.135, 0.061 + 0.014 * fullness, 0.091, 0.063, 0xf7efe2)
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
    for (const v of [-1, 1])
      paws.push(part(root, s * 0.043, 0.09, v * 0.123, 0.023, 0.098, 0.026, color))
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
    const response = await fetch(asset('models/campus-cats.glb'), {
      signal: AbortSignal.timeout(20000),
    })
    if (!response.ok) throw Error(response.statusText)
    const loader = new GLTFLoader(new T.LoadingManager())
    const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
    const mesh = scene.getObjectByName('CampusCat')
    if (!mesh?.isSkinnedMesh || mesh.skeleton.bones.length !== 29) throw Error('猫咪骨架不完整')
    if (mesh.material.map) mesh.material.map.anisotropy = 4
    coatMaterial(mesh.material)
    const getSkin = variants(mesh)
    return (breed = 0, coat = 0, build = 1) => rig(scene, getSkin(breed, coat, build), shade, breed, build)
  } catch (error) {
    console.warn('校园猫模型加载失败，使用备用外观', error)
    return (breed = 0, coat = 0, build = 1) => fallback(breed, coat, shade, build)
  }
}
