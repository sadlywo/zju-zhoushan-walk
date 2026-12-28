import * as T from 'three'

function foldedLeaf() {
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute([
    0, 0.55, 0, -0.3, 0, 0, 0, -0.5, 0, 0.3, 0, 0, 0, 0, 0.11,
  ], 3))
  shape.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
  shape.computeVertexNormals()
  return shape
}

// Face each dust puff toward the camera while retaining the scene's fog.
// The unused Z scale of the flat quad holds its remaining opacity.
function dustMaterial() {
  const material = new T.MeshBasicMaterial({
    transparent: true, opacity: 0.36, depthWrite: false,
  })
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 vPuff;\n'
    shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
      vPuff = vec3(position.xy * 2., instanceMatrix[2].z);
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      mvPosition.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
      gl_Position = projectionMatrix * mvPosition;`)
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 p = vPuff.xy;
      float r = dot(p,p) + .075 * sin(9.*p.x) * sin(8.*p.y);
      diffuseColor.a *= vPuff.z * (1. - smoothstep(0., 1., r));`)
  }
  return material
}

function pool(scene, name, capacity, geometry, material, palette) {
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.name = 'impact/' + name
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.count = 0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0, new T.Color())
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const slots = Array.from({ length: capacity }, () => ({
    origin: new T.Vector3(), velocity: new T.Vector3(), color: new T.Color(), life: 0,
  }))
  return { mesh, slots, palette, next: 0 }
}

const leaves = [0x668638, 0x9ebc4c, 0x437440, 0xbec664, 0x6b9c35]
const wood = [0xc68b52, 0x80522f, 0xe5bc81]
const metal = [0x45525e, 0x89949d, 0xc4ccd2]
const rand = T.MathUtils.randFloat

export function createImpactFX(scene) {
  const leaf = pool(scene, 'leaves', 128, foldedLeaf(),
    new T.MeshLambertMaterial({ side: T.DoubleSide }), leaves)
  const chip = pool(scene, 'chips', 72, new T.OctahedronGeometry(0.62),
    new T.MeshLambertMaterial({ flatShading: true }), wood)
  const spark = pool(scene, 'sparks', 96, new T.ConeGeometry(0.5, 1, 4).rotateX(Math.PI),
    new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    }), [0xffb032, 0xffdd7c, 0xfff4bd])
  const dust = pool(scene, 'dust', 48, new T.PlaneGeometry(), dustMaterial(),
    [0xe2ceb0, 0xbba581, 0xd8cbb1])
  const batches = [leaf, chip, spark, dust]
  const transform = new T.Object3D()
  const up = new T.Vector3(0, 1, 0)
  const tangent = new T.Vector3()

  function burst(kind, x, y, z, dx, dz, power, landing = false) {
    const force = T.MathUtils.clamp(power, 0, 1)
    const strength = 0.5 + 0.5 * force
    function spray(batch, count, spread, lift, drift, palette = batch.palette) {
      for (let i = 0; i < Math.round(count); i++) {
        // Recycle the oldest particles first if several objects fall at once.
        const p = batch.slots[batch.next]
        batch.next = (batch.next + 1) % batch.slots.length
        const angle = rand(0, 2 * Math.PI)
        const sin = Math.sin(angle), cos = Math.cos(angle)
        const offset = landing ? rand(0.05, 0.85) : rand(0, 0.15)
        const speed = spread * strength * rand(0.3, 1)
        p.origin.set(x + offset * cos, y + rand(0.04, 0.18), z + offset * sin)
        if (batch === leaf && !landing) p.origin.y += rand(1.2, 2.8)
        p.velocity.set(speed * cos + drift * strength * dx, lift * strength * rand(0.35, 1),
          speed * sin + drift * strength * dz)
        p.floor = y - (landing ? 0 : 0.45)
        p.age = 0
        p.phase = angle
        p.spin = rand(-13, 13)
        p.size = rand(0.6, 1.2)
        p.life = batch === leaf ? rand(1.5, 2.6) : batch === spark ? rand(0.14, 0.41) : rand(0.65, 1.15)
        p.color.set(palette[Math.floor(Math.random() * palette.length)])
        if (batch === spark) p.color.multiplyScalar(2)
      }
    }

    if (kind === 'tree') {
      spray(leaf, (landing ? 14 : 5) + 15 * force, 4.4, landing ? 5.5 : 2.2, 1.8)
      if (!landing) spray(chip, 3 + 6 * force, 3.8, 4.6, 1.3)
      spray(dust, (landing ? 6 : 3) + 5 * force, 1.7, 0.86, 0.45)
    } else {
      const hard = kind === 'hard'
      if (!hard) spray(chip, 3 + 6 * force, 4, 4.2, 1.1, metal)
      spray(spark, (hard ? 3 + 9 * force : 6 + 13 * force) * (landing ? 0.5 : 1), 8, 4, -2.5)
    }
    update(0)
  }

  function update(dt) {
    for (const batch of batches) {
      const { mesh, slots } = batch
      if (dt && !mesh.visible) continue
      let count = 0
      for (const p of slots) {
        if (!p.life) continue
        const t = p.age += dt
        if (t >= p.life) {
          p.life = 0
          continue
        }
        const remaining = 1 - t / p.life
        const size = p.size * Math.min(1, remaining * 4)
        const pos = transform.position
        transform.rotation.set(0, 0, 0)
        if (batch === dust) {
          pos.copy(p.origin).addScaledVector(p.velocity, t)
          const width = p.size * (0.65 + 2.3 * t)
          transform.scale.set(width, width * 0.72, remaining * remaining)
        } else if (batch === leaf) {
          // Exponential drag limits descent while the folded leaves flutter.
          const travel = (1 - Math.exp(-2.2 * t)) / 2.2
          pos.copy(p.origin).addScaledVector(p.velocity, travel)
          pos.y += 1.65 * (travel - t)
          pos.x += 0.14 * (Math.sin(p.phase + 5 * t) - Math.sin(p.phase))
          pos.z += 0.11 * (Math.cos(p.phase + 4 * t) - Math.cos(p.phase))
          transform.rotation.set(p.phase + t * p.spin, p.phase + t * 4, t * 3)
          transform.scale.setScalar(0.22 * size)
        } else {
          pos.copy(p.origin).addScaledVector(p.velocity, t)
          pos.y -= 4.9 * t * t
          if (batch === spark) {
            tangent.copy(p.velocity)
            tangent.y -= 9.8 * t
            const length = (0.06 + 0.045 * tangent.length()) * size
            transform.quaternion.setFromUnitVectors(up, tangent.normalize())
            transform.scale.set(0.036 * size, length, 0.036 * size)
          } else {
            transform.rotation.set(t * p.spin, p.phase - t * 7, p.phase + t * 12)
            transform.scale.set(0.07 * size, 0.19 * size, 0.045 * size)
          }
        }
        if (pos.y < p.floor) {
          p.life = 0
          continue
        }
        transform.updateMatrix()
        mesh.setMatrixAt(count, transform.matrix)
        mesh.setColorAt(count++, p.color)
      }
      mesh.count = count
      mesh.visible = count > 0
      if (count) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    }
  }

  return { burst, update }
}
