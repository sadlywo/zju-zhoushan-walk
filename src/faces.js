import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { asset } from './assets.js'

const url = (name) => asset('character/' + name)
export const faces = [
  { name: '清朗', tone: '#e1b399', brow: '004', skin: 'male3' },
  { name: '砚川', tone: '#d19a7d', brow: '008', skin: 'male' },
  { name: '知夏', tone: '#efbfa8', brow: '002', skin: 'female3' },
  { name: '沐晴', tone: '#e8b79e', brow: '001', skin: 'female' },
].map((face, i) => ({ ...face, thumb: (look) => url('portrait-' + look + i + '.jpg') }))

export function defaultFace(look) {
  return look === 2 ? 2 : look === 1 ? 1 : 0
}

const atlas = []
const animation = new WeakMap()

export async function loadPortraits() {
  const loader = new T.TextureLoader()
  const read = async (name) => {
    const map = await loader.loadAsync(url(name))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  const [{ scene }, iris, lash, skins, brows] = await Promise.all([
    new GLTFLoader().loadAsync(url('heads.glb')),
    read('iris.jpg'),
    read('lashes.png'),
    Promise.all(faces.map((face) => read('skin-' + face.skin + '.jpg'))),
    Promise.all(faces.map((face) => read('brow' + face.brow + '.png'))),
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
  lashes.opacity = 0.74
  const eyes = new T.MeshStandardMaterial({ map: iris, roughness: 0.29 })
  // Both irises share the same catchlight direction. Use the iris UVs for
  // the reflection so that the moving eyelids occlude it normally.
  eyes.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #include <map_fragment>
      vec2 iris = vMapUv - (vMapUv.x < .5 ? vec2(.285,.292) : vec2(.709,.702));
      float lens = 1. - smoothstep(.10,.12,length(iris));
      diffuseColor.rgb *= mix(vec3(1.20,1.16,1.13),vec3(.71,.94,1.03),lens);
      float glint = 1. - smoothstep(.009,.023,length(iris - vec2(.035,.034)));
      glint += .32*(1. - smoothstep(.006,.016,length(iris + vec2(.045,.019))));
      diffuseColor.rgb += vec3(1.8,1.96,2.22)*glint;
    `,
    )
  }
  for (const [i] of faces.entries()) {
    const brow = strands(brows[i])
    const skin = new T.MeshStandardMaterial({
      map: skins[i],
      vertexColors: true,
      roughness: 0.64,
      color: ['#fff8f5', '#e9d4c8', '#fff7f4', '#fff0e8'][i],
    })
    atlas[i] = ['Skin', 'Eyes', 'Brows', 'Lashes'].map((name, k) => {
      const mesh = scene.getObjectByName(name + i)
      // GLTFLoader keeps target names on the imported mesh. Retain them when
      // rebuilding an actor from the shared geometry after a face change.
      for (const [label, id] of Object.entries(mesh.morphTargetDictionary ?? {})) {
        mesh.geometry.morphAttributes.position[id].name = label
      }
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
  animation.set(root, { index, lids: [parts[0], parts[3]], next: 2.4 + Math.random() * 3, smile: 0 })
}

export function updatePortrait(root, dt, greeting = false) {
  const state = animation.get(root)
  if (!state) return
  state.next -= dt
  if (state.next < -0.235) state.next = 2.7 + Math.random() * 3.8
  const blink =
    T.MathUtils.smoothstep(-state.next, 0, 0.086) * (1 - T.MathUtils.smoothstep(-state.next, 0.105, 0.235))
  state.smile = T.MathUtils.damp(state.smile, greeting ? 1 : 0, 6, dt)
  for (const mesh of state.lids) {
    mesh.morphTargetInfluences[mesh.morphTargetDictionary.blink] = blink
    mesh.morphTargetInfluences[mesh.morphTargetDictionary.smile] = state.smile
  }
}
