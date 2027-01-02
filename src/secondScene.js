import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { asset } from './assets.js'
import { local, makeKit } from './kit.js'

let models
const paint = new T.MeshStandardMaterial({ vertexColors:true, roughness:.59, metalness:.08 })
function prototypes() {
  if (!models) {
    models = new GLTFLoader().loadAsync(asset('models/zhoushan-second.glb'))
      .then(({scene}) => {
        scene.traverse(o => {
          if (!o.isMesh) return
          o.material = paint
          o.castShadow = o.receiveShadow = true
        })
        return scene
      }).catch(e => {
        console.warn('建筑组件加载失败', e)
        models = null
        return null
      })
  }
  return models
}

export function transformWall(e, box) {
  const [x,z] = local(e.x,e.z,e.rot,box.x,box.z)
  return {...box,x,z,rot:e.rot+box.rot}
}

// The three campus-wide meshes remain attached to the static scene. Detail
// sets only get built on first approach, then they are reused across visits.
export function assembly(scene, kit, e, fit, global = false) {
  const group = new T.Group()
  group.name = e.name
  group.position.set(e.x,e.base,e.z)
  group.rotation.y = e.rot
  const k = makeKit(group,null,kit)
  const requests = new Map()
  function put(key,x,y,z,a=0) {
    const list = requests.get(key) || []
    list.push(new T.Matrix4().makeRotationY(a).setPosition(x,y,z))
    requests.set(key,list)
  }
  fit(k,put)
  k.finish()
  const walls = k.colliders.map(b=>transformWall(e,b))
  if (global) kit.colliders.push(...walls)
  else e.floorWalls = walls
  if (requests.size) prototypes().then(source=>{
    for (const [key,matrices] of requests) {
      const proto=source?.getObjectByName(key)
      if (!proto) continue
      const mesh = new T.InstancedMesh(proto.geometry,paint,matrices.length)
      mesh.name = key
      mesh.castShadow = mesh.receiveShadow = true
      matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
      group.add(mesh)
    }
  })
  scene.add(group)
  return group
}
