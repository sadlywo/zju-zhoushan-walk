import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { asset } from './assets.js'
import { eyeMaterial } from './eyes.js'

const url = (name) => asset('character/' + name) + (import.meta.env?.PROD && !globalThis.campusAssets ? '?v=41' : '')
export const faces = [
  { name: '清朗', tone: '#e5a583', brow: '004', skin: 'male3' },
  { name: '砚川', tone: '#db9270', brow: '008', skin: 'male' },
  { name: '知夏', tone: '#edb299', brow: '002', skin: 'female3' },
  { name: '沐晴', tone: '#ebb39d', brow: '001', skin: 'female' },
  { name: '清月', tone: '#e9aa90', brow: '004', skin: 'yue' },
].map((face, i) => ({ ...face, thumb: (look) => url('portrait-' + look + i + '.jpg') }))

export function defaultFace(look) {
  return look === 2 ? 2 : look === 1 ? 1 : 0
}

const atlas = []
const animation = new WeakMap()
const cuts = []
const cutsByLook = [[0, 1, null], [3, 4, 2]]
const styles = [
  ['short02', 0x817873], ['short01', 0xe4d0c3], ['ponytail01', 0x747d86],
  ['bob02', 0x403435], ['long01', 0x817b80],
]
export function fittedHair(look, face) {
  return cuts[cutsByLook[face >= 2 ? 1 : 0][look]]
}

// Movement falls off towards the roots. The ponytail pivots behind its tie,
// while loose hair starts bending at the nape. Only weights vary per actor.
function hairTargets(geometry, pony) {
  const p = geometry.attributes.position
  const side = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  const back = side.clone()
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i)
    const free = pony
      ? T.MathUtils.smoothstep(-z, 94, 128) * T.MathUtils.smoothstep(-y, -87, 171)
      : T.MathUtils.smoothstep(-y, 8, 345)
    side.setX(i, free * (pony ? 59 : 33))
    back.setXYZ(i, 0, free * 17, -free * (pony ? 49 : 37))
  }
  geometry.morphTargetsRelative = true
  geometry.morphAttributes.position = [side, back]
}

export function bindHair(root, hair) {
  const state = animation.get(root)
  state.tail = null
  if (!hair.geometry.morphAttributes.position) {
    hair.morphTargetInfluences = hair.morphTargetDictionary = undefined
    return
  }
  hair.updateMorphTargets()
  state.tail = { hair, last: new T.Vector3(), forward: new T.Vector3(), first: true, velocity: 0 }
}

function sway(tail, dt) {
  if (dt <= 0) return
  const { hair, last, forward } = tail
  const weights = hair.morphTargetInfluences
  hair.parent.getWorldDirection(forward)
  if (tail.first) last.copy(forward)
  tail.first = false
  const turn = forward.x * last.z - forward.z * last.x
  const pitch = Math.abs(forward.y - last.y)
  last.copy(forward)
  const time = Math.min(dt, .08)
  const target = T.MathUtils.clamp(.30 * turn / dt, -.95, .95)
  // A damped spring continues moving briefly after a change of direction.
  const steps = Math.ceil(time * 90), h = time / steps
  for (let i = 0; i < steps; i++) {
    tail.velocity += (151 * (target - weights[0]) - 15 * tail.velocity) * h
    weights[0] = T.MathUtils.clamp(weights[0] + h * tail.velocity, -1, 1)
  }
  const lift = Math.min(1, .6 * pitch / dt + .32 * Math.abs(weights[0]))
  weights[1] = T.MathUtils.damp(weights[1], lift, 10, time)
}
// Exporting a full set of normals for each pose would add 2 MB to the game.
// Rebuild them once on the shared geometries. Normal offsets are relative,
// just like positions, so the lighting follows the moving cheeks and lids.
function poseNormals(geometry) {
  const { position, normal } = geometry.attributes
  const pose = new T.BufferGeometry().setIndex(geometry.index)
  const points = position.clone()
  pose.setAttribute('position', points)
  geometry.morphAttributes.normal = geometry.morphAttributes.position.map((delta) => {
    for (let i = 0; i < points.array.length; i++) points.array[i] = position.array[i] + delta.array[i]
    pose.computeVertexNormals()
    const offsets = pose.attributes.normal.clone()
    for (let i = 0; i < offsets.array.length; i++) offsets.array[i] -= normal.array[i]
    return offsets
  })
}

// The fitted hm08 heads are authored in local millimetres. Soften each jaw
// below the ears, give cheeks and lips volume, and bake the colour changes in
// bind space. The existing expression offsets and UV splits then remain valid.
function contour(geometry, index) {
  const { position, color } = geometry.attributes
  const {smoothstep} = T.MathUtils
  const {abs, exp} = Math
  const mouth = [-18,-20,-12,-11,-14][index]
  const taper = [.082,.049,.072,.042,.067][index]
  const jawline = [2.3,1.7,2.7,3.9,1.8][index]
  const smile=geometry.morphAttributes.position[1]
  const bell = t => exp(-t*t)
  for(let i=0;i<position.count;i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    if (z<6 || y>122 || y< -66)continue
    const a = abs(x)
    const front = smoothstep(z,27,86)
    const jaw = bell((y+27)/23)*smoothstep(a,14,59)*smoothstep(z,8,46)
    const cheek = bell((a-39)/21)*bell((y-20)/14)*front
    const lip = bell(a/22)*bell((y-mouth)/7.7)*front
    const nose = bell((a-10)/7.4)*bell((y-10)/8.6)*front
    const orbit = bell((a-30)/16)*bell((y-43)/10)*front
    const temple = bell((a-63)/15)*bell((y-62)/34)*front
    const chin=bell(a/32)*bell((y+50)/16)*front
    const malar=bell((a-49)/17)*bell((y-9)/26)*smoothstep(z,8,62)
    const ridge=bell(a/7)*bell((y-29)/19)*front
    const nostril=bell((a-7)/4.7)*bell((y-5)/3.6)*front
    const cupid=bell(a/6)*bell((y-mouth-6)/3)*front
    const crease=bell((a-31)/19)*bell((y-53)/3.8)*front
    const shadow = 1-.081*orbit-.103*temple-.052*jaw-.195*nostril-.079*crease-.038*cupid
    position.setXYZ(i,x*(1-taper*jaw-.043*malar+.023*chin),y+chin*jawline,
      z+2.34*cheek+1.33*lip+.55*nose+.81*ridge-.68*nostril-.91*chin)
    // The outside corner rises first and the lower cheek follows. Keep the
    // displacement away from the lids so a smile can coexist with a blink.
    const corner=bell((a-17)/9)*bell((y-mouth)/8)*front
    smile.setXYZ(i,smile.getX(i)+.57*Math.sign(x)*corner,
       smile.getY(i)+(x<0?.97:1.4)*corner+.97*cheek,
       smile.getZ(i)+1.55*cheek-.88*corner)
    color.setXYZ(i,
      Math.min(1,color.getX(i)*shadow*(1+.074*cheek+.031*nose+.045*lip)),
      color.getY(i)*shadow*(1-.078*cheek-.123*lip-.047*nose),
      color.getZ(i)*shadow*(1-.018*cheek-.031*nose-.057*lip))
  }
  geometry.computeVertexNormals()
}
function skinLighting(shader) {
  // A soft, wavelength-dependent transition on the shaded side of the face.
  // Keep the engine's shadow maps, hemisphere and specular response intact.
  const lighting = T.ShaderChunk.lights_physical_pars_fragment.replace(
    'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
    `vec3 wrap = vec3(.29, .18, .13);
     vec3 scattered = max(vec3(0.), dot(geometryNormal, directLight.direction) + wrap) / (1. + wrap);
     reflectedLight.directDiffuse += directLight.color * scattered * BRDF_Lambert(material.diffuseColor);`,
  )
  const varying = 'varying vec3 skinPosition;\n'
  shader.vertexShader = varying + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n skinPosition = position;')
  shader.fragmentShader = varying + shader.fragmentShader
    .replace('#include <lights_physical_pars_fragment>', lighting)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      // Oil catches the light on the brow, nasal bridge and lower lip. Filter
      // the fine texture at a distance to prevent sparkling during movement.
      vec2 p = skinPosition.xy;
      float front = smoothstep(72.,98.,skinPosition.z);
      float nose = 1.-smoothstep(6.,22.,abs(p.x));
      float tzone = max(nose, smoothstep(36.,66.,p.y)) * front;
      vec2 cell = p*2.1 + skinPosition.z*.43;
      float pores=fract(52.982*fract(dot(floor(cell),vec2(.06711,.00584))))-.5;
      float nearSkin = 1.-smoothstep(.22,.68,max(fwidth(p.x), fwidth(p.y)));
      diffuseColor.rgb*=1.+.073*pores*nearSkin;
      roughnessFactor = clamp(roughnessFactor - .146*tzone + .11*pores*nearSkin,.38,.83);`)
    .replace('#include <opaque_fragment>',`
      vec3 film = vec3(.052,.027,.021)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
      outgoingLight += film * diffuseColor.rgb;
      #include <opaque_fragment>`)
}

export async function loadPortraits() {
  const loader = new T.TextureLoader()
  const assets = new Map()
  const read = async (name) => {
    if (!assets.has(name)) assets.set(name, loader.loadAsync(url(name)))
    const map = await assets.get(name)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  const [{ scene }, iris, lash, skins, brows, hair] = await Promise.all([
    new GLTFLoader().loadAsync(url('heads.glb')),
    read('iris.jpg'),
    read('lashes.png'),
    Promise.all(faces.map((face) => read('skin-' + face.skin + '.jpg'))),
    Promise.all(faces.map((face) => read('brow' + face.brow + '.png'))),
    Promise.all(styles.map(([name]) => read(name + '.webp'))),
  ])
  const strands = (map) =>
    new T.MeshStandardMaterial({
      map,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      roughness: 0.87,
      alphaTest: 0.035,
      forceSinglePass: true,
    })
  const lashes = strands(lash)
  lashes.opacity = 0.94
  const eyes = eyeMaterial(iris)
  for (const [i, [name, color]] of styles.entries()) {
    const material = new T.MeshPhysicalMaterial({
      map: hair[i], color, side: T.DoubleSide, alphaTest: .27,
      roughness: .57, specularIntensity: .44, anisotropy: .66, anisotropyRotation: Math.PI / 2,
    })
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float u=vMapUv.x+.0018*sin(42.*vMapUv.y+vMapUv.x*18.);
        float fibres=sin(2354.*u+sin(219.*u)*1.8)*.13+.085*sin(1068.*u+12.*vMapUv.y);
        float closeHair=1.-smoothstep(.0007,.0035,fwidth(u));
        diffuseColor.rgb=(diffuseColor.rgb+vec3(.004,.0029,.0023))*(1.+closeHair*fibres);
      `)
    }
    const geometry = scene.getObjectByName(name).geometry
    if (name === 'ponytail01' || name === 'long01') hairTargets(geometry, name === 'ponytail01')
    cuts[i] = { geometry, material }
  }
  for (const [i] of faces.entries()) {
    const brow = strands(brows[i])
    brow.vertexColors = true
    brow.color.set(i < 2 ? '#705043' : '#603e38')
    brow.alphaTest=.012
    const skin = new T.MeshStandardMaterial({
      map: skins[i],
      vertexColors: true,
      roughness: 0.624,
      color: ['#fff8f6', '#e5d9d4', '#fff7f4', '#fbeae7', '#fff1ed'][i],
    })
    skin.onBeforeCompile = skinLighting
    atlas[i] = ['Skin', 'Eyes', 'Brows', 'Lashes'].map((name, k) => {
      const mesh = scene.getObjectByName(name + i)
      // GLTFLoader keeps target names on the imported mesh. Retain them when
      // rebuilding an actor from the shared geometry after a face change.
      for (const [label, id] of Object.entries(mesh.morphTargetDictionary ?? {})) {
        mesh.geometry.morphAttributes.position[id].name = label
      }
      if (name === 'Skin') contour(mesh.geometry,i)
      if (mesh.morphTargetDictionary) poseNormals(mesh.geometry)
      return { name, geometry: mesh.geometry, material: [skin, eyes, brow, lashes][k] }
    })
  }
}

// The geometry and materials are shared. Morph weights and timing belong to
// the actor, so the preview, player and each passer-by can blink independently.
export function wearFace(root, head, index) {
  const state = animation.get(root)
  if (state?.index === index) return
  const parts = atlas[index].map(({ name, geometry, material }) => {
    let mesh = head.children.find((child) => child.name === name)
    if (!mesh) {
      mesh = new T.Mesh(geometry, material)
      mesh.name = name
      mesh.scale.setScalar(0.001)
      mesh.castShadow = name === 'Skin'
      mesh.receiveShadow = name === 'Skin'
      head.add(mesh)
    } else {
      mesh.geometry = geometry
      mesh.material = material
      mesh.updateMorphTargets()
    }
    return mesh
  })
  animation.set(root, {
    index,
    expressions: [parts[0], parts[2], parts[3]].filter((mesh) => mesh.morphTargetDictionary),
    eyes: parts[1],
    brow: parts[2],
    breath: root.id % 8,
    gazeX: 0,
    gazeY: 0,
    lookTime: 1 + Math.random() * 1.3,
    next: 2.4 + Math.random() * 3,
    smile: 0,
  })
}

export function updatePortrait(root, dt, greeting = false, restSmile = 0, attention) {
  const state = animation.get(root)
  if (!state) return
  if (state.tail) sway(state.tail, dt)
  state.next -= dt
  if (state.next < -0.235) {
    state.double=!state.double&&Math.random()<.16
    state.next=state.double?.12:2.35+Math.random()*3.7
  }
  state.breath += dt
  // Upper lids follow downward glances. Small independent changes in brow
  // height give some expression even between two widely spaced blinks.
  const closed =
    T.MathUtils.smoothstep(-state.next, 0, 0.086) * (1 - T.MathUtils.smoothstep(-state.next, 0.105, 0.235))
  const effort=attention?.effort||0
  const rest = .04 + .023*Math.sin(state.breath*2.16) + .054*Math.max(0,-state.gazeY)+.12*effort+.075*state.smile
  const blink = rest + (1-rest)*closed
  state.brow.position.y = .00052*Math.sin(state.breath*1.63) + state.smile*.0011-.0018*effort
  state.brow.rotation.z=.013*Math.sin(state.breath*1.24)*state.smile
  state.smile = T.MathUtils.damp(state.smile, greeting ? 1 : restSmile, 6, dt)
  for (const mesh of state.expressions) {
    mesh.morphTargetInfluences[mesh.morphTargetDictionary.blink] = blink
    mesh.morphTargetInfluences[mesh.morphTargetDictionary.smile] = state.smile
  }
  // Older cached heads did not have separate brow or gaze shapes.
  if (!state.eyes.morphTargetDictionary) return
  // Short glances, each followed by a longer fixation straight ahead.
  state.lookTime -= dt
  if ((greeting && state.gazeX !== 0) || state.lookTime <= 0) {
    const glance = !greeting && state.gazeX === 0
    state.gazeX = glance ? (Math.random() < 0.5 ? -1 : 1) * (0.48 + Math.random() * 0.52) : 0
    state.gazeY = glance ? Math.random() * 1.7 - 1 : 0
    state.lookTime = glance ? 0.34 + Math.random() * 0.65 : 1.5 + Math.random() * 2.3
  }
  const weights = state.eyes.morphTargetInfluences
  const { gazeX, gazeY } = state.eyes.morphTargetDictionary
  const target=attention?.yaw||0,vertical=attention?.pitch||0
  weights[gazeX] = T.MathUtils.damp(weights[gazeX], T.MathUtils.clamp(state.gazeX+2.1*target,-1,1), 31, dt)
  weights[gazeY] = T.MathUtils.damp(weights[gazeY], T.MathUtils.clamp(state.gazeY+1.86*vertical,-1,1), 31, dt)
}
