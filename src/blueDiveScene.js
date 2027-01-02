import * as T from 'three'
import { fieldActor } from './bluePlayer.js'
import { paint, habitat } from './blueHabitat.js'
import { pilot, group } from './blueExpeditionModels.js'
import { sector } from './blueSector.js'
import { terrainHeight } from './blueMission.js'

const { sin, cos, PI } = Math

export function expeditionScene(scene, s, layer) {
  const root = group(scene)
  root.name = '海洋探索 · ' + s.project.name
  const boat = s.mode === 'rescue',
    sub = s.mode === 'sub',
    photo = s.mode === 'photo'
  const dark = sub || s.mode === 'wreck'
  const eye = new T.Vector3(),
    aim = new T.Vector3(),
    forward = new T.Vector3(),
    focus = new T.Vector3()
  const u = {
    t: { value: 0 },
    level: { value: 0 },
    shadowPoint: { value: new T.Vector3() },
    haze: { value: new T.Color(boat ? 0xbadce8 : sub ? 0x031c34 : dark ? 0x0a435b : 0x0e6672) },
    attenuation: { value: boat ? 0.014 : dark ? 0.084 : 0.062 },
  }
  const mat = paint(u, !boat)
  const background = boat ? null : habitat(root, s, mat, u)
  const action = sector(root, mat, u, s)
  const actor =
    boat || sub ? pilot(group(root), mat, sub) : fieldActor(s.mode === 'farm' || photo ? 'dive' : 'rov', mat)
  if (!actor.root.parent) root.add(actor.root)
  const lamp = new T.SpotLight(0xe0ffff, sub ? 92 : 36, 17, 0.68, 0.57, 1.28)
  const sun = new T.DirectionalLight(boat ? 0xffeed9 : 0xbfe8ff, boat ? 2.64 : dark ? 0.62 : 1.78)
  sun.position.set(-9, 18, 7)
  root.add(
    new T.HemisphereLight(boat ? 0xfff6e3 : 0xaaeeff, boat ? 0xb7caca : 0x379bb7, dark ? 1.39 : 1.87),
    sun,
    sun.target,
  )
  if (!boat) root.add(lamp, lamp.target)
  const marker = group(root)
  const markerMat = new T.MeshBasicMaterial({ color: 0xffda61, fog: false })
  const arrow = new T.Mesh(new T.OctahedronGeometry(0.172), markerMat)
  arrow.scale.y = 1.61
  arrow.position.y = 0.51
  const circle = new T.Mesh(new T.TorusGeometry(0.438, 0.017, 7, 33), markerMat)
  circle.rotation.x = PI * 0.5
  marker.add(arrow, circle)
  root.traverse((p) => p.layers.set(layer))

  // Read only the completed photographic frame before WebGL clears it.
  // Keep one compressed thumbnail per species, never a large canvas or video.
  const previous = scene.onAfterRender
  function capture(renderer, world, camera, ...rest) {
    previous?.call(scene, renderer, world, camera, ...rest)
    if (!s.snap || renderer.getRenderTarget() || camera.layers.mask !== 1 << layer) return
    try {
      const source = renderer.domElement
      const canvas = document.createElement('canvas')
      canvas.width = 360
      canvas.height = 240
      const h = Math.min(source.width / 1.5, source.height),
        w = h * 1.5
      canvas.getContext('2d').drawImage(source, (source.width - w) / 2, (source.height - h) / 2, w, h, 0, 0, 360, 240)
      s.photo = canvas.toDataURL('image/jpeg', 0.78)
    } catch {
      s.photo = ''
    }
    s.snap = null
  }
  if (photo) scene.onAfterRender = capture
  function draw(s, camera, dt) {
    const t = s.sceneTime,
      p = s.target
    u.t.value = t
    background?.(t, s)
    action?.(s)
    const inside = s.mode === 'wreck' && s.z < 3.74 && s.z > -11.91 && Math.abs(s.x) < 3.13
    const first = s.view || inside || photo
    const d = first ? 0 : boat ? 6.2 : sub ? 5.7 : 3.85
    const depth = sub ? 2.46 : 0.77
    const tilt = first ? s.pitch : Math.max(-0.28, Math.min(sub ? 1.17 : 0.72, s.pitch * (sub ? 0.85 : 0.67) + 0.16))
    actor.root.visible = !first
    actor.root.position.set(s.x, s.y, s.z)
    actor.root.rotation.y = -s.yaw
    actor.animate(s, dt)
    u.shadowPoint.value.copy(actor.root.position)
    forward.set(sin(s.yaw) * cos(tilt), -sin(tilt), -cos(s.yaw) * cos(tilt))
    eye.copy(actor.root.position).addScaledVector(forward, -d)
    if (first) eye.y += boat ? 0.97 : 0
    else {
      eye.x += cos(s.yaw) * (boat ? 0.21 : depth)
      eye.z += sin(s.yaw) * (boat ? 0.21 : depth)
      eye.y += boat ? 3.59 : 0.81
      if (!boat) eye.y = Math.min(-0.08, Math.max(eye.y, terrainHeight(s.mode, eye.x, eye.z) + 0.39))
    }
    aim.copy(actor.root.position).addScaledVector(forward, first ? 3.8 : 1.81)
    if (sub && !first) aim.addScaledVector(forward, 1.58)
    if (first && boat) aim.y += 0.97
    if (boat && !first) aim.y += 0.29
    focus.set(p.x, p.y, p.z)
    if (!photo && s.scan) aim.lerp(focus, 0.64 * sin(s.scan * PI))
    camera.position.copy(eye)
    camera.lookAt(aim)
    lamp.visible = s.light
    lamp.position.copy(actor.root.position)
    lamp.position.y += 0.27
    lamp.target.position.copy(aim)
    if (!first) lamp.target.position.y -= 0.31
    marker.position.copy(focus)
    marker.position.y += 0.61 + 0.105 * sin(3 * t)
    arrow.rotation.y = 1.71 * t
    marker.visible = !s.scan && (!photo || focus.distanceTo(eye) > 5.3)
    if (photo) {
      camera.updateMatrixWorld()
      focus.project(camera)
      s.frame = { x: focus.x, y: focus.y, front: focus.z >= -1 && focus.z <= 1 }
    }
  }
  function dispose() {
    if (scene.onAfterRender === capture) scene.onAfterRender = previous
    scene.remove(root)
    const resources = new Set()
    root.traverse((m) => {
      if (m.geometry) resources.add(m.geometry)
      if (m.material) resources.add(m.material)
      if (m.material?.map) resources.add(m.material.map)
      if (m.isInstancedMesh) resources.add(m)
    })
    for (const obj of resources) obj.dispose()
  }
  return { root, draw, dispose }
}
