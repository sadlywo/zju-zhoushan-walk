import * as T from 'three'
import { climate } from './nature.js'

// Twin propeller trails are stored at their actual release positions. They fan
// out and disperse independently of the ship's current heading and rudder.
export function createSternTrail(scene, level) {
  const u = climate(scene)
  const history = []
  const capacity = 112
  const geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(capacity * 6 * 3), 3).setUsage(T.DynamicDrawUsage)
  const color = new T.BufferAttribute(new Float32Array(capacity * 6 * 4).fill(1), 4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', color)
  const idx = []
  for (let row = 0; row < capacity - 1; row++) {
    for (const a of [0, 1, 3, 4]) {
      const i = row * 6 + a
      idx.push(i, i + 1, i + 7, i, i + 7, i + 6)
    }
  }
  geo.setIndex(idx)
  const material = new T.MeshBasicMaterial({
    color: 0xdcfffe,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  material.forceSinglePass = true
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 trailPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntrailPoint=position.xz;')
    shader.fragmentShader =
      'varying vec2 trailPoint;uniform float elapsed;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float crossChop=sin(3.05*trailPoint.y+2.21*trailPoint.x+elapsed);
      float foam=sin(trailPoint.x*5.+crossChop*3.+elapsed)*sin(trailPoint.y*4.-elapsed);
      diffuseColor.a*=.68+.28*crossChop+.34*foam;`,
      )
    shader.uniforms.elapsed = u.elapsed
  }
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.name = '紫金港号 · 双桨尾迹'
  scene.add(mesh)
  return (time, wake) => {
    const q = u.detailTier.value
    const life = [3.25, 5.2, 7.7, 9.45][q]
    const { x, y: z, z: yaw, w: power } = wake
    let latest = history.at(-1)
    if (latest && (time < latest.time || Math.hypot(latest.x - x, latest.z - z) > 12)) history.length = 0
    while (history.length && time - history[0].time > life) history.shift()
    latest = history.at(-1)
    if (power > 0.045 && (!latest || time - latest.time >= [0.27, 0.19, 0.14, 0.095][q])) {
      if (history.length === capacity) history.shift()
      history.push({ time, x, z, s: Math.sin(yaw), c: Math.cos(yaw), power })
    }
    mesh.visible = history.length > 1
    if (!mesh.visible) return
    for (let i = 0; i < history.length; i++) {
      const a = history[i],
        age = time - a.time,
        t = age / life
      const jet = 15.13 + 0.93 * Math.min(2, age) * a.power
      const fade = 1 - t
      for (const side of [-1, 1]) {
        const drift = 0.18 * Math.sin(a.time * 4 + age * 1.6 + side * 2) + u.breeze.value * age * 0.11
        const center = side * (1.32 + 0.19 * age) + drift
        const width = 1.15 + 0.55 * age + 0.11 * Math.sin(a.time * 3.3)
        const opacity = a.power * fade * 0.87 * (1 - u.twilight.value * 0.82)
        for (let j = -1; j <= 1; j++) {
          const offset = center + width * j
          const index = i * 6 + (side > 0 ? 4 : 1) + j
          pos.setXYZ(index, a.x + a.s * jet + a.c * offset, level + 0.021, a.z + a.c * jet - a.s * offset)
          color.setW(index, j ? 0 : opacity)
        }
      }
    }
    geo.setDrawRange(0, (history.length - 1) * 24)
    pos.needsUpdate = color.needsUpdate = true
  }
}
