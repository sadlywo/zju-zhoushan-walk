import { DataTexture, Group, InstancedMesh, LoadingManager } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { asset } from '../assets.js'

const paths = { xixi: 'xixi-library', huajiachi: 'huajiachi-halls' }

// Blender's linked casements share geometry, but GLB readers can still create a
// draw per window. Collapse identical parts in world space before the first frame.
export function batchLandmark(source) {
  const groups = new Map()
  source.updateMatrixWorld(true)
  source.traverse((mesh) => {
    if (!mesh.isMesh) return
    mesh.castShadow = mesh.receiveShadow = true
    if (mesh.material.map) mesh.material.map.anisotropy = 4
    if (mesh.isInstancedMesh) return
    const key = mesh.geometry.uuid + mesh.material.uuid
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(mesh)
  })
  const inverse = source.matrixWorld.clone().invert()
  for (const parts of groups.values()) {
    if (parts.length < 2) continue
    const first = parts[0]
    const batch = new InstancedMesh(first.geometry, first.material, parts.length)
    batch.name = first.geometry.name
    batch.castShadow = batch.receiveShadow = true
    parts.forEach((part, i) => {
      batch.setMatrixAt(i, part.matrixWorld.clone().premultiply(inverse))
      const parent = part.parent
      part.removeFromParent()
      if (parent !== source && parent.isGroup && !parent.children.length) parent.removeFromParent()
    })
    source.add(batch)
  }
  return source
}

export async function loadLandmark(id, placements) {
  if (placements) {
    const campus = new Group()
    await Promise.all(
      Object.entries(placements).map(async ([name, { x, z, angle, base }]) => {
        const model = await loadModel(id + '-' + name)
        if (!model) return
        model.name = name
        model.rotation.y = angle
        model.position.set(x, base ?? 0, z)
        campus.add(model)
      }),
    )
    return campus
  }
  return Object.hasOwn(paths, id) ? loadModel(paths[id]) : null
}

export async function loadModel(name, timeout = 15000) {
  try {
    const response = await fetch(asset('models/' + name + '.glb'), { signal: AbortSignal.timeout(timeout) })
    if (!response.ok) throw Error(response.statusText)
    const loader = new GLTFLoader(new LoadingManager())
    const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
    if (!scene.getObjectByProperty('isMesh', true)) throw Error('没有可用网格')
    return batchLandmark(scene)
  } catch (error) {
    console.warn('精细楼体加载失败，改用简化立面', error)
    return null
  }
}

// These glass materials have custom UVs and mullions. The standard campus
// shader assumes boxes, so only vary the glazing's emission and reflections.
export function lightLandmark(model, night, evening, sky) {
  if (!model) return
  const clock = model.getObjectByName('clock')
  if (clock) {
    const minutes = night ? 20 * 60 + 35 : evening ? 17 * 60 + 45 : 10 * 60 + 10
    for (const face of ['South', 'East', 'North', 'West']) {
      for (const [hand, period] of [
        ['Hour', 720],
        ['Minute', 60],
      ]) {
        const node = clock.getObjectByName('Clock' + hand + face)
        if (node) node.rotation.z = (-2 * Math.PI * minutes) / period
      }
    }
  }
  const seen = new Set()
  model.traverse(({ material: m }) => {
    if (!m || seen.has(m)) return
    seen.add(m)
    if (m.name === 'HallLantern') {
      m.emissive.setHex(0xffc673)
      m.emissiveIntensity = night ? 2.1 : evening ? 0.7 : 0
    }
    if (!['HallGlass', 'CourtyardGlass', 'XixiGlass'].includes(m.name)) return
    m.envMap = sky
    m.envMapIntensity = 0.64
    m.emissive.setHex(m.name === 'CourtyardGlass' ? 0x31465c : 0xffb663)
    // One texel per window variant in the library's 2×2 glazing atlas.
    // The unlit bays stay dark, including the recessed stairwell glazing.
    if (m.name === 'XixiGlass' && !m.emissiveMap) {
      m.emissiveMap = new DataTexture(
        new Uint8Array([5, 8, 19, 255, 255, 238, 201, 255, 108, 98, 77, 255, 204, 231, 255, 255]),
        2,
        2,
      )
      m.emissiveMap.needsUpdate = true
    }
    const power = m.name === 'XixiGlass' ? 0.62 : 0.68
    m.emissiveIntensity = night ? power : evening ? power * 0.18 : 0
  })
}
