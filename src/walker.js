import * as THREE from 'three'
import { asset } from './assets.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Test a circular footprint in the obstacle's local XZ plane. The nearest-point
// normal rounds off corners and keeps the tangential part of each step.
function separate(p, box, radius) {
  const dx = p.x - box.x,
    dz = p.z - box.z
  const hw = box.w * 0.5,
    hd = box.d * 0.5
  const reach = hw + hd + radius
  if (Math.abs(dx) >= reach || Math.abs(dz) >= reach) return false

  const c = box.rot ? Math.cos(box.rot) : 1
  const s = box.rot ? Math.sin(box.rot) : 0
  const x = dx * c - dz * s,
    z = dz * c + dx * s
  const ox = Math.abs(x) - hw,
    oz = Math.abs(z) - hd
  if (ox >= radius || oz >= radius) return false

  let pushX = 0,
    pushZ = 0
  if (ox > 0 && oz > 0) {
    const distance = Math.hypot(ox, oz)
    if (distance >= radius) return false
    const scale = (radius - distance) / distance
    pushX = Math.sign(x) * ox * scale
    pushZ = Math.sign(z) * oz * scale
  } else if (ox > oz) {
    pushX = (x < 0 ? -1 : 1) * (radius - ox)
  } else {
    pushZ = (z < 0 ? -1 : 1) * (radius - oz)
  }
  p.x += c * pushX + s * pushZ
  p.z += c * pushZ - s * pushX
  return Math.abs(pushX) + Math.abs(pushZ) > 1e-7
}

export function moveWithCollisions(position, dx, dz, colliders, radius = 0.38) {
  // Even a thin fence must not be crossed during a dropped frame.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / Math.max(0.01, radius * 0.6)))
  for (let i = 0; i < steps; i++) {
    position.x += dx / steps
    position.z += dz / steps
    for (let pass = 0; pass < 4; pass++) {
      let corrected = false
      for (const box of colliders) {
        if (separate(position, box, radius)) corrected = true
      }
      if (!corrected) break
    }
  }
  return position
}

function contactShadow() {
  const geometry = new THREE.PlaneGeometry(0.94, 0.88, 14, 14)
  const uv = geometry.attributes.uv
  const colors = []
  for (let i = 0; i < uv.count; i++) {
    const r = Math.hypot(uv.getX(i) - 0.5, uv.getY(i) - 0.5)
    colors.push(0.012, 0.016, 0.021, 0.39 * Math.max(0, 1 - 4 * r * r) ** 3)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
  geometry.rotateX(-Math.PI / 2)
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  })
  const shadow = new THREE.Mesh(geometry, material)
  shadow.position.set(0, 0.012, 0.04)
  return shadow
}

export function createWalker(scene) {
  const root = new THREE.Group()
  root.name = '校园访客'
  const contact = contactShadow()
  const clips = {}
  scene.add(root)
  let mixer, idle, walk, run, look
  let motion = 0,
    running = 0,
    still = 0,
    phase = 0
  const url = asset('character/student.glb')
  const ready = new GLTFLoader().loadAsync(url).then(({ scene: model, animations }) => {
    for (const clip of animations) clips[clip.name] = clip
    model.scale.setScalar(0.98)
    model.traverse((obj) => {
      // The jacket tint is stored relative to the neutral 101/255 vertex color.
      if (obj.isSkinnedMesh) obj.material.color.setScalar(255 / 101)
      if (obj.isMesh) {
        obj.castShadow = true
        obj.receiveShadow = true
      }
    })
    root.add(model, contact)
    mixer = new THREE.AnimationMixer(model)
    const clip = (name) =>
      mixer.clipAction(THREE.AnimationClip.findByName(animations, name)).setEffectiveWeight(0).play()
    idle = clip('idle').setEffectiveWeight(1)
    walk = clip('walk')
    run = clip('run')
    look = clip('look_around')
    walk.paused = run.paused = look.paused = true
    mixer.update(0)
  })

  function update(dt, speed, heading, firstPerson) {
    root.visible = !firstPerson
    root.rotation.y = Math.PI - heading
    if (!mixer) return

    const { damp, smoothstep } = THREE.MathUtils
    motion = damp(motion, smoothstep(speed, 0.04, 0.95), 16, dt)
    running = damp(running, smoothstep(speed, 2.05, 3.5), 10, dt)
    contact.scale.z = 1 + 0.4 * motion
    still = speed > 0.04 ? 0 : (still + dt) % 18
    const glance = smoothstep(still, 6, 7) * (1 - smoothstep(still, 10, 11))
    look.time = Math.max(0, still - 6) % look.getClip().duration
    idle.setEffectiveWeight((1 - motion) * (1 - glance))
    look.setEffectiveWeight((1 - motion) * glance)
    walk.setEffectiveWeight(motion * (1 - running))
    run.setEffectiveWeight(motion * running)

    // Match the left foot strike across gaits so accelerating never swaps feet.
    const stride = 1.36 + 1.25 * running
    phase = (phase + dt * Math.min(2.05, speed / stride)) % 1
    walk.time = ((phase + 0.08) % 1) * walk.getClip().duration
    run.time = phase * run.getClip().duration
    mixer.update(dt)
  }
  return { root, update, ready, clips }
}
