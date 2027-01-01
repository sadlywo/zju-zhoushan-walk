import * as T from 'three'
import { canvasMap, local } from './kit.js'

// Both practice halls fit in the undercroft of the 2F basketball arena.
// Build the selected one lazily, then reuse its static instanced meshes.
export function gymStage(scene, entry, isPool) {
  const root = new T.Group()
  const [x, z] = local(entry.x, entry.z, entry.rot, 0, isPool ? -34.56 : -21.06)
  root.position.set(x, entry.base + 0.094, z)
  root.rotation.y = entry.rot + (isPool ? Math.PI / 2 : 0)
  root.name = isPool ? '体育馆 · 短池' : '体育馆 · 台球室'
  scene.add(root)
  const batches = new Map()
  const add = (g, m, x, y, z, parent = root) => {
    const node = new T.Mesh(g, m)
    node.position.set(x, y, z)
    parent.add(node)
    return node
  }
  const plain = new T.MeshPhongMaterial({ shininess: 25, specular: 0x1f282e })
  const lit = new T.MeshBasicMaterial({ toneMapped: false })
  const q = new T.Object3D()
  const boxGeo = new T.BoxGeometry()
  const tubeGeo = new T.CylinderGeometry(1, 1, 1, 24)
  function stamp(g, c, x, y, z, u, h, v, ax = 0, ay = 0, az = 0, mat = plain) {
    const key = g.id + ':' + mat.id
    if (!batches.has(key)) batches.set(key, { g, mat, items: [] })
    q.position.set(x, y, z)
    q.rotation.set(ax, ay, az)
    q.scale.set(u, h, v)
    q.updateMatrix()
    batches.get(key).items.push([q.matrix.clone(), new T.Color(c)])
  }
  const box = (c, ...args) => stamp(boxGeo, c, ...args)
  const tube = (c, x, y, z, r, h, ax = 0, az = 0) => stamp(tubeGeo, c, x, y, z, r, h, r, ax, 0, az)
  function sign(text, caption, x, y, z, w, h, rot = 0, bg = '#113144') {
    const map = canvasMap(768, 192, (g, width, height) => {
      g.fillStyle = bg
      g.fillRect(0, 0, width, height)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = '#f8fffc'
      g.font = 'bold 79px Microsoft YaHei'
      g.fillText(text, width / 2, 73, width * 0.88)
      g.fillStyle = '#ffcd7b'
      g.font = 'bold 33px Arial'
      g.fillText(caption, width / 2, 149, width * 0.88)
    })
    add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z).rotation.y = rot
  }
  function finish() {
    for (const { g, mat, items } of batches.values()) {
      const batch = new T.InstancedMesh(g, mat, items.length)
      items.forEach(([matrix, tint], i) => {
        batch.setMatrixAt(i, matrix)
        batch.setColorAt(i, tint)
      })
      root.add(batch)
    }
    batches.clear()
    root.updateMatrixWorld(true)
  }
  const target = new T.Vector3()
  function view(camera, fov, eye, aim) {
    if (Math.abs(camera.fov - fov) > 0.001) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.position.copy(root.localToWorld(eye))
    camera.lookAt(root.localToWorld(target.copy(aim)))
    camera.updateMatrixWorld()
  }
  return { root, add, box, tube, stamp, sign, finish, view, lit }
}
