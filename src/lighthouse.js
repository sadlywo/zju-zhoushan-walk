import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { asset } from './assets.js'
import { canvasMap } from './kit.js'

export const towerSite = { x: 128.27, z: 144.76 }
const lensHeight = 29.2

// The procedural silhouette remains available if the optional GLB is missing.
// Keep failures off the shared manager used for required campus assets.
export async function loadLighthouse() {
  try {
    const response = await fetch(asset('models/qizhen.glb'), { signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw Error(response.statusText)
    const loader = new GLTFLoader(new T.LoadingManager())
    const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
    return scene
  } catch (error) {
    console.warn('启真塔模型加载失败，使用简化塔身', error)
    return null
  }
}

// A tapered light volume. The grazing angle softens the two long edges,
// leaving no hard outline even when the beam sweeps towards the camera.
function lantern() {
  const group = new T.Group()
  const shape = new T.CylinderGeometry(15, .62, 175, 32, 12, true)
  shape.translate(0, 87.5, 0).rotateZ(-Math.PI / 2)
  const beam = new T.Mesh(shape, new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying float strength;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vec3 axis = normalize(modelViewMatrix[0].xyz);
        vec3 sight = normalize(p.xyz);
        vec3 radial = normalize(sight - axis * dot(sight, axis));
        float facing = abs(dot(normalMatrix * normal, radial));
        strength = pow(facing, 3.4) * pow(1. - uv.y, 2.8);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying float strength;
      void main() {
        gl_FragColor = vec4(1., .82, .47, .30 * strength);
      }`,
  }))
  beam.rotation.z = -.061
  const glowMap = canvasMap(256, 256, (ctx) => {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
    gradient.addColorStop(0, '#fffee9')
    gradient.addColorStop(.13, '#ffdb85c0')
    gradient.addColorStop(.32, '#ffb8495a')
    gradient.addColorStop(1, '#ff9e2400')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 256, 256)
  })
  const glow = new T.Sprite(new T.SpriteMaterial({
    map: glowMap, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  }))
  glow.scale.setScalar(17)
  glow.renderOrder = 3
  group.add(beam, glow)
  group.position.y = lensHeight
  return { group, beam, glow }
}

export function createLighthouse(scene, model, ground) {
  const root = new T.Group()
  root.name = '启真塔'
  const { x, z } = towerSite
  root.position.set(x, ground(x, z), z)
  scene.add(root)
  const materials = new Map()
  // Only the tower needs the local lamp. Changing the scene light count
  // on ignition would force the entire campus to compile new shaders.
  const intensity = { value: 0 }
  const lamp = { value: root.position.clone().add(new T.Vector3(0, lensHeight, 0)) }
  if (model) {
    model.traverse((mesh) => {
      if (!mesh.isMesh) return
      const mat = mesh.material
      mesh.castShadow = !mat.transparent
      mesh.receiveShadow = true
      if (mat.map) mat.map.anisotropy = 4
      if (mat.transparent) mat.depthWrite = false
      if (materials.has(mat.name)) return
      materials.set(mat.name, mat)
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.lampCenter = lamp
        shader.uniforms.lampPower = intensity
        shader.fragmentShader = 'uniform vec3 lampCenter;\nuniform float lampPower;\n' +
          shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 source = (viewMatrix * vec4(lampCenter, 1.)).xyz + vViewPosition;
          float falloff = lampPower / (1.0 + dot(source, source));
          float bounce = .075 + max(0., dot(normal, normalize(source)));
          totalEmissiveRadiance += vec3(1., .53, .16) * diffuseColor.rgb * bounce * falloff;`)
      }
    })
    root.add(model)
  }
  const { group, beam, glow } = lantern()
  root.add(group)
  let night = false, lit = false, bearing = -.62
  function refresh() {
    group.visible = night && lit
    intensity.value = group.visible ? 34 : 0
    const windows = materials.get('Windows')
    if (windows) windows.emissive.setHex(night ? 0xffa647 : 0).multiplyScalar(lit ? 1.55 : .36)
    const lens = materials.get('Fresnel')
    if (lens) lens.emissive.setHex(group.visible ? 0xffc14b : 0).multiplyScalar(6)
    const panes = materials.get('Lantern glass')
    if (panes) panes.emissive.setHex(group.visible ? 0xffb13d : 0).multiplyScalar(2)
  }
  refresh()
  return {
    get lit() { return lit },
    setNight(value) {
      night = value
      refresh()
    },
    setBeacon(on) {
      const previous = lit
      if (on && !lit) bearing = -.62
      lit = on
      refresh()
      return previous
    },
    update(dt, camera) {
      if (!group.visible) return
      bearing += dt * .59
      beam.rotation.y = bearing
      // Keep a soft halo in front of the solid lens, without showing through masonry.
      glow.position.copy(camera.position).sub(root.position).sub(group.position).setLength(2.5)
    },
    view(camera, t) {
      const angle = -.53 + .86 * t
      const distance = (22 + 20 * t) * Math.max(1, .65 / camera.aspect)
      camera.position.copy(root.position)
      camera.position.x += Math.sin(angle) * distance
      camera.position.z += Math.cos(angle) * distance
      camera.position.y += 30 - 8 * t
      camera.lookAt(x, root.position.y + 25 - 8.5 * t, z)
    },
  }
}
