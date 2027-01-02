import * as T from 'three'
import { canvasMap, local, PI, random } from './kit.js'

// The sky, reflections and directional shadows share the same moon position.
const bearing = -0.205, elevation = 0.25
const moon = new T.Vector3().setFromSphericalCoords(1, PI / 2 - elevation, PI - bearing)

export function starrySky() {
  const rand = random(813)
  const sky = canvasMap(2048, 1024, (g, w, h) => {
    const air = g.createLinearGradient(0, 0, 0, h)
    for (const [at, color] of [
      [0, '#081333'], [0.3, '#152d58'], [0.43, '#244573'],
      [0.485, '#48658a'], [0.51, '#726784'], [0.6, '#24365b'], [1, '#0f1935'],
    ]) air.addColorStop(at, color)
    g.fillStyle = air
    g.fillRect(0, 0, w, h)
    function halo(x, y, radius, color) {
      const light = g.createRadialGradient(x, y, 0, x, y, radius)
      light.addColorStop(0, color)
      light.addColorStop(1, 'transparent')
      g.fillStyle = light
      g.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
    }
    for (let i = 0; i < 1250; i++) {
      const x = rand() * w, y = (0.5 - Math.asin(rand()) / PI) * h
      const size = 0.65 + rand() ** 8
      g.globalAlpha = Math.max(0, Math.min(1, (0.49 - y / h) * 14)) * (0.3 + 0.7 * rand())
      if (size > 1.5) halo(x, y, 3, '#a6cdffaa')
      g.fillStyle = rand() > 0.8 ? '#ffe4cd' : '#d6eaff'
      g.fillRect(x - size / 2, y - size / 2, size, size)
    }
    g.globalAlpha = 1
    const x = w * (0.25 + bearing / (2 * PI)), y = h * (0.5 - elevation / PI)
    halo(x, y, 139, '#6db9ff66')
    halo(x, y, 48, '#abdeff94')
    halo(x, y, 23, '#d7f5ffed')
    g.beginPath()
    g.arc(x, y, 11, 0, PI * 2)
    g.fillStyle = '#fffbe7'
    g.fill()
    g.clip()
    for (let i = 0; i < 42; i++) halo(x + rand() * 20 - 10, y + rand() * 20 - 10, rand() * 5, '#829bbe55')
  })
  sky.mapping = T.EquirectangularReflectionMapping
  return sky
}

// Keep the shared glass atlas and blinds. A room's light depends on the
// position of its window, independent of draw order or viewing distance.
function wireWindows(glass, night) {
  const atlas = glass.onBeforeCompile
  glass.onBeforeCompile = (shader, renderer) => {
    atlas.call(glass, shader, renderer)
    shader.uniforms.isNight = night
    shader.vertexShader = 'varying vec3 roomLight;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      roomLight = vec3(0.);
      #ifdef USE_INSTANCING
        float unit = fract(sin(dot(instanceMatrix[3].xyz, vec3(7.41, 9.73, 4.39))) * 1043.7);
        float span = max(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz));
        if (unit > .61 && span < 6.) {
          roomLight = (unit > .93 ? vec3(.47,.66,.8) : vec3(1.,.54,.2)) * (.45 + fract(unit * 11.));
        }
      #endif`,
    )
    shader.fragmentShader = 'uniform float isNight;\nvarying vec3 roomLight;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += smoothstep(.34+.38*fract(roomLight.g*3.31),.98,isNight) * roomLight * smoothstep(.014, .15, diffuseColor.b);`,
    )
  }
  glass.needsUpdate = true
}

// Two draws for the whole campus. Billboard the glow in view space so it
// also faces the lake's reflection camera. The road wash stays horizontal.
function streetLights(scene, kit) {
  const posts = kit.colliders.filter((b) => b.roadside?.kind === 'lamp')
  const trail = kit.trailLights ?? []
  const entrances = kit.entryLights ?? []
  const count = posts.length + trail.length + entrances.length
  const group = new T.Group()
  group.name = 'night/lamps'
  const plane = new T.PlaneGeometry()
  const blend = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }
  const glow = new T.InstancedMesh(plane, new T.ShaderMaterial({
    ...blend,
    vertexShader: `
      varying vec2 offset;
      varying float power;
      void main() {
        offset = position.xy * 2.;
        vec4 p = modelViewMatrix * instanceMatrix[3];
        power = 1. - smoothstep(95., 450., -p.z);
        float width = instanceMatrix[0].x;
        p.xy += position.xy * width;
        p.z += width * .07;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 offset;
      varying float power;
      void main() {
        float r = length(offset);
        vec3 light = vec3(1.,.72,.36) * pow(max(1.-r,0.), 4.) * .56;
        light += vec3(1.,.9,.67) * (1. - smoothstep(.035,.12,r));
        gl_FragColor = vec4(light, power);
      }`,
  }), count)
  const map = canvasMap(128, 128, (g) => {
    const wash = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    wash.addColorStop(0, '#fff7db')
    wash.addColorStop(0.47, '#ffb46391')
    wash.addColorStop(1, '#ffad4a00')
    g.fillStyle = wash
    g.fillRect(0, 0, 128, 128)
  })
  const pools = new T.InstancedMesh(plane, new T.MeshBasicMaterial({ ...blend, map, fog: false, opacity: 0.24 }), count)
  const matrix = new T.Matrix4()
  function add(index, x, y, z, base, size, diameter) {
    glow.setMatrixAt(index, matrix.makeScale(size, size, size).setPosition(x, y, z))
    pools.setMatrixAt(index, matrix.makeRotationX(-PI / 2).scale(new T.Vector3(diameter, diameter, 1)).setPosition(x, base, z))
  }
  posts.forEach((post, i) => {
    const [x, z] = local(post.x, post.z, post.rot, 0, 0.908)
    const base = post.roadside.base ?? 0
    add(i, x, base + 4.94, z, base + 0.109, 4.5, 12)
  })
  trail.forEach(({ x, y, z }, i) => add(posts.length + i, x, y, z, y - 0.88, 2, 1.35))
  entrances.forEach(({ x, y, z, base, lantern }, i) =>
    add(posts.length + trail.length + i, x, y, z, base, lantern ? 2.55 : 1.7, lantern ? 2.2 : 3.45))
  group.add(glow, pools)
  scene.add(group)
  function update() {
    for (let i = 0; i < posts.length; i++) {
      if (!posts[i]?.toppled) continue
      posts[i] = null
      for (const mesh of [glow, pools]) {
        mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0))
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }
  return { group, update }
}

// Called after the usual daylight/dusk preset. No resources or extra draws
// until the first night visit, then reuse the same maps and instances.
export function createNight(scene, kit, sun, ambient) {
  let sky, lamps, active=false
  const enabled = { value: 0 }
  const reflections = new Map()
  function set(on) {
    active=!!on
    enabled.value = on ? 1 : 0
    if (kit.waterNight) kit.waterNight.value = enabled.value
    if (kit.trailNight) kit.trailNight.value = enabled.value
    if (!on) {
      if (lamps) lamps.group.visible = false
      for (const [material, env] of reflections) material.envMap = env
      reflections.clear()
      return
    }
    if (!sky) {
      sky = stars()
      wireWindows(kit.glass, enabled)
      lamps = streetLights(scene, kit)
    }
    lamps.group.visible = true
    scene.traverse(({ material }) => {
      if (material !== kit.glass && material?.envMap?.mapping === T.EquirectangularReflectionMapping && material.envMap !== sky) {
        reflections.set(material, material.envMap)
        material.envMap = sky
      }
    })
    scene.background = kit.glass.envMap = sky
    scene.backgroundIntensity = 1.1
    scene.backgroundRotation.y = 0
    kit.glass.emissive.set(0)
    sun.color.set(0xadcaff)
    sun.intensity = 0.78
    ambient.color.set(0xabcaff)
    ambient.groundColor.set(0x9985b4)
    ambient.intensity = 1.02
    scene.fog.color.set(0x425b82)
  }
  function update(camera) {
    if (!active) return
    lamps.update()
    const distance = sun.position.distanceTo(sun.target.position)
    sun.position.copy(moon).multiplyScalar(distance).add(sun.target.position)
    scene.fog.density = 0.0021 * T.MathUtils.clamp(300 / Math.max(1, camera.position.y), 0.36, 1)
  }
  let map
  function stars(){ return map??=starrySky() }
  function blend(t){
    enabled.value=t
    if (kit.waterNight) kit.waterNight.value=t
    if (kit.trailNight) kit.trailNight.value=t
  }
  return { set, update, blend, stars }
}
