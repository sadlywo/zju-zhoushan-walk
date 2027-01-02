import * as T from 'three'
import { climate } from './nature.js'
import { random } from './kit.js'
import campus from './osm.json' with { type: 'json' }
import sites from './lakeSites.json' with { type: 'json' }

// Keep the stems on the first metre of the water side of the revetment,
// outside all paddle routes. Do not seed the decks or casting apertures.
export function reedBeds() {
  const outline = campus.water[0].points
  const rand = random(2524)
  const beds = []
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i]
    const [u, v] = outline[(i + 1) % outline.length]
    const length = Math.hypot(u - x, v - z)
    const nx = (v - z) / length,
      nz = (x - u) / length
    for (let d = 0.83; d < length - 0.65; d += 0.37 + rand() * 0.27) {
      const t = d / length,
        inset = 0.36 + rand() * 0.45
      const a = x + (u - x) * t + nx * inset,
        b = z + (v - z) * t + nz * inset
      if (sites.some((p) => Math.hypot(a - p.x, b - p.z) < 4.4)) continue
      if ((a > 221 && a < 244 && b > 223) || Math.hypot(a - 258.64, b - 193.15) < 5) continue
      const patch = Math.sin(a * 0.63 + b * 0.17) + 0.61 * Math.sin(b * 0.96 + a * 0.23)
      if (patch < 0.1) continue
      beds.push({ x: a, z: b, height: 0.46 + patch * 0.27 + rand() * 0.21, angle: rand() * Math.PI * 2 })
    }
  }
  return beds
}

function cattails() {
  const points = [],
    colors = [],
    indices = []
  const rand = random(1977),
    tau = Math.PI * 2
  function vertex(x, y, z, color) {
    points.push(x, y, z)
    colors.push(...color)
  }
  // Reeds lean out from a dark root then droop near the tips.
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4
    const s = Math.sin(a),
      c = Math.cos(a)
    const r = rand() * 0.23,
      w = 0.009 + rand() * 0.018
    const h = 0.35 + rand() * 0.52,
      bend = 0.13 + rand() * 0.22
    const origin = points.length / 3
    const leaf = new T.Color(i % 4 ? 0x9fb346 : 0xaca859)
    for (let j = 0; j <= 5; j++) {
      const t = j / 5
      const radius = r + bend * t * t
      const width = w * (1 - t ** 3)
      const y = -0.035 + h * t - bend * 0.91 * Math.pow(t, 3.5)
      const rgb = leaf
        .clone()
        .multiplyScalar(0.26 + 1.1 * t)
        .toArray()
      vertex(c * radius + s * width, y, s * radius - c * width, rgb)
      vertex(c * radius - s * width, y, s * radius + c * width, rgb)
      const k = origin + j * 2
      if (j) indices.push(k - 2, k - 1, k, k - 1, k, k + 1)
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4,
      c = Math.cos(a),
      s = Math.sin(a),
      h = 0.71 + rand() * 0.29
    const first = points.length / 3
    const rings = [
      [-0.062, 0.009, 0x71832c],
      [h - 0.183, 0.007, 0x92a445],
      [h - 0.177, 0.024, 0x533424],
      [h - 0.04, 0.021, 0x824c2f],
      [h - 0.034, 0.005, 0xbb9257],
      [h, 0.002, 0xab743c],
    ]
    for (const [ring, [y, r, color]] of rings.entries())
      for (let n = 0; n < 5; n++) {
        const x = (0.12 + 0.063 * y * y) * c + r * Math.cos((n * tau) / 5)
        const z = (0.12 + 0.063 * y * y) * s + r * Math.sin((n * tau) / 5)
        vertex(x, y, z, new T.Color(color).toArray())
        const k = first + ring * 5 + n,
          l = first + ring * 5 + ((n + 1) % 5)
        if (ring) indices.push(k - 5, k, l, l, l - 5, k - 5)
      }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function plantShore(scene) {
  const beds = reedBeds()
  const u = climate(scene)
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader =
      'uniform float breezeTime,breeze,seasonTurn,snow;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `vec4 world=instanceMatrix*vec4(transformed,1.);
       if(seasonTurn>1.5)vColor.rgb=mix(vColor.rgb,vec3(.57,.37,.085),.16+.31*position.y);
       vColor.rgb=mix(vColor.rgb,vec3(.68,.77,.81),snow*min(.84,position.y*.61));
       float sway=sin(dot(world.xz,vec2(.96,.441))-breezeTime*1.3);
       world.xz+=vec2(.89,.46)*(.31*breeze+(.024+.115*breeze)*sway)*position.y*position.y;
       vec4 mvPosition=modelViewMatrix*world;
       gl_Position=projectionMatrix*mvPosition;`,
      )
  }
  const reeds = new T.InstancedMesh(cattails(), material, beds.length)
  reeds.name = '启真湖 · 香蒲丛'
  const transform = new T.Object3D()
  for (const [i, bed] of beds.entries()) {
    transform.position.set(bed.x, 0.059, bed.z)
    transform.rotation.y = bed.angle
    transform.scale.set(0.88, bed.height, 0.88)
    transform.updateMatrix()
    reeds.setMatrixAt(i, transform.matrix)
  }
  reeds.receiveShadow = true
  // One draw call. A randomised order preserves coverage when thinning.
  const order = random(925)
  const m = new T.Matrix4(),
    temp = new T.Matrix4()
  for (let i = beds.length - 1; i > 0; i--) {
    const j = Math.floor(order() * (i + 1))
    reeds.getMatrixAt(i, m)
    reeds.getMatrixAt(j, temp)
    reeds.setMatrixAt(i, temp)
    reeds.setMatrixAt(j, m)
  }
  reeds.computeBoundingSphere()
  reeds.onBeforeRender = () => {
    reeds.count = Math.floor(beds.length * [0.22, 0.42, 0.73, 1][u.detailTier.value])
  }
  scene.add(reeds)
}
