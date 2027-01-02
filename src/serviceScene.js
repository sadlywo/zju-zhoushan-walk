import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { createRiderRig } from './cycling.js'
import { librarySeats } from './libraryLevels.js'
import { privateSeat } from './quietRoom.js'
import { chairs, machines } from './serviceRooms.js'
import { drinks } from './serviceSession.js'
import { updatePortrait } from './faces.js'
import { dress } from './appearance.js'

function part(parent, geometry, color, x, y, z) {
  const mesh = new T.Mesh(geometry, new T.MeshPhongMaterial({ color, shininess: 22 }))
  parent.add(mesh)
  mesh.position.set(x, y, z)
  return mesh
}
function packageBox() {
  const group = new T.Group()
  const b = (x, y, z, w, h, d, c) => part(group, new T.BoxGeometry(w, h, d), c, x, y, z)
  b(0, 0, 0, 0.37, 0.204, 0.307, 0xbe884d)
  b(0, 0, 0, 0.059, 0.206, 0.31, 0xf0bd76)
  b(0.066, 0.105, -0.014, 0.154, 0.005, 0.181, 0xf9f5e9)
  for (let i = 0; i < 20; i++) b(0.013 + i * 0.0057, 0.109, -0.056, i % 4 ? 0.0021 : 0.005, 0.003, 0.052, 0x2b3335)
  for (let i = 0; i < 4; i++) b(0.057, 0.109, -0.009 + i * 0.016, 0.111 - i * 0.009, 0.002, 0.005, 0x6e7172)
  for (const x of [-0.12, 0.12]) {
    b(x, 0.004, 0.155, 0.017, 0.087, 0.004, 0x573719)
    for (const s of [-1, 1]) b(x + s * 0.012, 0.044, 0.155, 0.014, 0.04, 0.004, 0x573719).rotation.z = s * 0.76
  }
  return group
}
function drum() {
  const root = new T.Group()
  const basket = part(root, new T.CylinderGeometry(0.358, 0.358, 0.023, 48), 0x526674, 0, 0, -0.023)
  basket.rotation.x = Math.PI / 2
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4
    const geometry = new RoundedBoxGeometry(0.282, 0.147, 0.088, 6, 0.036)
    const vertices = geometry.attributes.position
    for (let j = 0; j < vertices.count; j++) {
      const u = vertices.getX(j),
        v = vertices.getY(j),
        z = vertices.getZ(j)
      const crease = Math.sin(u * 65 + v * 34 + i)
      vertices.setXYZ(
        j,
        u + 0.016 * Math.sin(v * 35 + i),
        v + 0.011 * crease + 0.014 * Math.cos(u * 35),
        z + 0.013 * Math.sin(u * 93 + v * 17 + i) + 0.01 * crease,
      )
    }
    geometry.computeVertexNormals()
    const fabric = part(
      root,
      geometry,
      [0x2c7081, 0xc1a889, 0xadcadb, 0x954a3f][i % 4],
      0.194 * Math.cos(a),
      0.204 * Math.sin(a),
      0.003 * i,
    )
    fabric.rotation.z = a + 1.22
    fabric.rotation.x = 0.28 * Math.cos(a)
    const hem = new T.CatmullRomCurve3(
      Array.from({ length: 16 }, (_, j) => {
        const u = (j - 7.5) * 0.015
        return new T.Vector3(
          u,
          -0.034 + 0.011 * Math.sin(u * 65 - 1.16 + i) + 0.014 * Math.cos(u * 35),
          0.046 + 0.013 * Math.sin(u * 93 - 0.578 + i) + 0.01 * Math.sin(u * 65 - 1.16 + i),
        )
      }),
    )
    part(fabric, new T.TubeGeometry(hem, 22, 0.002, 5, false), 0xeadbc0, 0, 0, 0)
  }
  const glass = part(root, new T.SphereGeometry(0.372, 28, 14), 0xb9dcdf, 0, 0, 0.085)
  glass.scale.z = 0.18
  Object.assign(glass.material, { transparent: true, opacity: 0.23, depthWrite: false, shininess: 96 })
  return root
}
function coffeeCup() {
  const root = new T.Group()
  const c = (a, b, h, y, color) => part(root, new T.CylinderGeometry(a, b, h, 32), color, 0, y, 0)
  c(0.048, 0.033, 0.146, 0, 0xcf2c26)
  c(0.05, 0.049, 0.006, 0.074, 0xfff4ec)
  c(0.036, 0.035, 0.004, -0.072, 0xffefdd)
  for (const s of [-1, 1]) {
    const logo = part(root, new T.TorusGeometry(0.019, 0.005, 8, 20, Math.PI * 1.56), 0xfff5dc, 0.016 * s, 0.011, 0.038)
    logo.rotation.y = 0.42 * s
    logo.rotation.z = 0.6
  }
  const liquid = c(0.045, 0.045, 0.003, 0.078, drinks[0][2])
  const lid = c(0.052, 0.05, 0.013, 0.08, 0xfaf6ec)
  return { root, liquid, lid }
}
function student(walker) {
  const body = clone(walker.root)
  body.position.set(0, 0, 0)
  body.rotation.set(0, 0, 0)
  body.traverse((o) => {
    if (o.isMesh) o.frustumCulled = false
  })
  const mixer = new T.AnimationMixer(body)
  mixer.clipAction(walker.clips.idle).play()
  mixer.update(0)
  const rig = createRiderRig(body)
  const { bones, bag, torso, reach, aim, grasp } = rig
  const goal = new T.Vector3(),
    bend = new T.Vector3(),
    side = new T.Vector3()
  const pencil = part(body, new T.CylinderGeometry(0.005, 0.006, 0.166, 10), 0x244290, 0, 0, 0)
  const tip = part(pencil, new T.CylinderGeometry(0.006, 0.0005, 0.024, 10), 0xe3bb8c, 0, -0.094, 0)
  function pose(t, studying, lift, cup) {
    const sway = 0.015 * Math.sin(t * 2)
    const writing = 0.035 * Math.sin(t * 4.71) + 0.065 * Math.sin(t * 1.72)
    rig.start(0, studying ? 0.555 : 0.947, 0)
    if (bag) bag.visible = false
    torso('hips', studying ? 0.09 : 0, 0, 0)
    torso('spine', studying ? 0.136 : 0, 0, 0)
    torso('spine1', studying ? 0.178 : 0.025, 0, 0)
    torso('chest', studying ? 0.194 : 0.023 + sway, 0, 0)
    torso('neck', studying ? 0.31 : 0.016, 0, 0)
    torso('head', (studying ? 0.465 : 0.095 - 0.26 * lift) + sway, studying ? writing : -0.097, 0)
    for (const s of [1, -1]) {
      const suffix = s > 0 ? '_L' : '_R',
        bone = (n) => bones.get(n + suffix)
      reach(
        bone('thigh'),
        bone('calf'),
        bone('foot'),
        goal.set(0.136 * s, 0.093, studying ? 0.344 + 0.043 * s : 0.07 * s),
        bend.set(0.13 * s, 0, 1),
        side.set(-1, 0, 0),
      )
      aim(bone('foot'), bend.set(0.136 * s, -0.39, 0.89), side.set(-0.96, -0.26 * s, 0.05 * s))
      aim(bone('toe'), bend.set(0.158 * s, -0.05, 1), side.set(-0.36, -0.93 * s, 0))
      bone('shoulder').rotation.set(0.02, s * 0.099, -1.51 * s)
      if (studying)
        goal.set(
          s > 0 ? 0.188 : writing - 0.094,
          0.891 + (s < 0 ? 0.008 * Math.cos(t * 8) : 0),
          s > 0 ? 0.431 : 0.479 + 0.04 * Math.sin(t * 2.1),
        )
      else if (s < 0) goal.set(-0.196 + 0.095 * lift, 1.258 + lift * 0.315, 0.335 - 0.078 * lift)
      else goal.set(0.289, 0.94, 0.126)
      reach(bone('upperarm'), bone('forearm'), bone('hand'), goal, bend.set(0.54 * s, -1, -0.38), side.set(-1, 0, 0))
      aim(bone('hand'), bend.set(-0.72 * s, studying ? -0.32 : 0.11, 0.72), side.set(0, -s, 0))
      if (s < 0) {
        grasp(s, suffix)
        if (studying) {
          pencil.position.copy(goal).add(bend.set(0.033, 0.031, 0.059))
          pencil.rotation.set(-0.57, 0, 0.17)
          tip.visible = true
        } else {
          cup.position.copy(goal).add(bend.set(0.081, 0.01, 0.037))
          cup.rotation.x = -0.866 * lift
        }
      }
    }
    pencil.visible = studying
    updatePortrait(body, 0.032, false, 0.037)
  }
  return { body, pose }
}

export function serviceScene(scene, walker) {
  const root = new T.Group(),
    cup = coffeeCup(),
    box = packageBox(),
    load = drum()
  const screen = new T.Group()
  root.add(screen)
  part(screen,new T.BoxGeometry(1.32,2.31,.043),0x416866,0,1.166,0)
  for(let j=-6;j<=6;j++) part(screen,new T.BoxGeometry(.027,2.29,.062),0xb68756,j*.097,1.166,0)
  part(screen,new T.BoxGeometry(.031,.354,.104),0x344451,-.55,1.09,0)
  const ray = part(root, new T.BoxGeometry(0.371, 0.004, 0.006), 0xff151e, 0, 0, 0)
  const stream = part(root, new T.CylinderGeometry(0.004, 0.006, 0.12, 9), 0x673411, 0, 0, 0)
  root.add(cup.root, box, load)
  root.visible = false
  scene.add(root)
  let actor, entry, previous, partner
  const aim = new T.Vector3()
  function open(e) {
    entry = e
    root.position.set(e.x, e.base, e.z)
    root.rotation.y = e.rot
    root.visible = true
    if (actor) root.remove(actor.body)
    actor = null
  }
  function view(camera, x, y, z, u, h, v, paired = false) {
    const portrait = camera.aspect < 0.94
    const zoom = portrait ? 1.36 : 1
    camera.position.set(u + (x - u) * zoom, h + (y - h) * zoom, v + (z - v) * zoom)
    root.localToWorld(camera.position)
    aim.set(u, h, v)
    const dist = camera.position.distanceTo(root.localToWorld(aim))
    camera.lookAt(aim)
    // Keep the subject beside the panel on desktop, above it on a phone.
    const shift = (portrait ? 0.19 : paired ? 0.168 : 0.232) * 2 * dist * Math.tan((camera.fov * Math.PI) / 360)
    if (portrait) camera.translateY(-shift)
    else camera.translateX(Math.min(shift * camera.aspect, 0.46 * dist))
  }
  function render(camera, model) {
    const { id, index, stage, time, phase, blend, drink, parcel } = model
    screen.visible=id==='study'&&index===5
    if(screen.visible)screen.position.set(-8.633+1.34*(1-T.MathUtils.smoothstep(time,0,.65)),0,-18.242)
    box.visible = ray.visible = load.visible = cup.root.visible = stream.visible = false
    if (actor) actor.body.visible = false
    if (partner) partner.body.visible = false
    if (!previous) previous = { camera, fov: camera.fov }
    const paired = id==='study' && entry.libraryLevel===4 && walker.root.userData.studyBuddy && index!==4
    const fov = paired ? (camera.aspect<.94?78:60) : camera.aspect < 0.94 ? 61 : 50
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (id === 'study' || (id === 'coffee' && ['ready', 'sip', 'finish'].includes(stage))) {
      if (!actor) {
        actor = student(walker)
        root.add(actor.body)
      }
      actor.body.visible = true
      const study = id === 'study'
      const [x, z, a] = study ? (entry.libraryLevel===4 ? librarySeats[index] : chairs[index] || privateSeat) : [3.46, -14.523, 0.21]
      actor.body.position.set(x, study ? 0.027 : 0, z)
      actor.body.rotation.y = a
      const lift = Math.sin(Math.PI * blend) ** 2
      if (!study) {
        cup.root.visible = true
        cup.lid.visible = true
        actor.body.add(cup.root)
      }
      actor.pose(time, study, lift, cup.root)
      const buddy = walker.root.userData.studyBuddy
      if (study && buddy && entry.libraryLevel === 4) {
        if (!partner) {
          partner = student(walker)
          root.add(partner.body)
          dress(partner.body,buddy.look,buddy)
        }
        const [u,v,angle]=librarySeats[[1,0,3,2,3][index]]
        partner.body.visible=true
        partner.body.position.set(u,.027,v)
        partner.body.rotation.y=angle
        partner.pose(time+.56,true,0,cup.root)
        if(index===4) view(camera,x-1.23,1.86,z-1.37,x,1.03,z-.29)
        else {
          const cx=(u+x)*.5
          view(camera,cx,2.89,z-Math.max(3.68,Math.min(4.95,4.8/camera.aspect)),cx,1.11,z-.17,true)
        }
      } else if (study && index===5) {
        const tall=camera.aspect<.94
        view(camera,x+(tall?.85:1.12),1.84,z+(tall?.92:1.02),x-.08,1.13,z-.41)
      } else if (study) {
        const side = index % 2 === 0 ? 1 : -1
        view(
          camera,
          x + Math.sin(a) * 1.45 + Math.cos(a) * side * 1.68,
          1.89,
          z + Math.cos(a) * 1.45 - Math.sin(a) * side * 1.68,
          x,
          1.029,
          z + 0.23 * Math.cos(a),
        )
      } else view(camera, x - 1.13, 1.638, z + 1.632, x, 1.355, z + 0.1)
    } else if (id === 'coffee') {
      root.add(cup.root)
      const p = stage === 'brew' ? blend : 0
      cup.root.position.set(3.953, 1.236, -16.51 + T.MathUtils.smoothstep(p, 0.81, 1) * 0.16)
      cup.root.rotation.set(0, 0, 0)
      cup.root.visible = stage === 'brew'
      cup.lid.visible = p > 0.86
      cup.liquid.material.color.setHex(drinks[drink][2])
      stream.visible = stage === 'brew' && p < 0.78
      stream.position.set(3.953, 1.354, -16.51)
      if (stage === 'brew') view(camera, 3.65, 1.375, -15.573, 3.96, 1.315, -16.42)
      else view(camera, 3.156, 1.894, -13.34, 4.41, 1.858, -16.88)
    } else if (id === 'parcel') {
      if (stage === 'shelf') {
        const area = 'ABCD'.indexOf(parcel[0]),
          row = Number(parcel[2]) - 1
        const x = (area % 2 ? 4.43 : -4.43) + (Number(parcel.slice(-2)) - 5.5) * 0.666
        const z = area > 1 ? -11.1 : -7.58,
          y = 0.321 + row * 0.51
        view(camera, x - 0.15, y + 0.32, z + 1.69, x, y, z)
        box.visible = true
        box.position.set(x, y, z + 0.531)
      } else {
        box.visible = true
        box.position.set(-4.111, 1.292, -4.42 + (stage === 'done' ? 0.387 : 0))
        ray.visible = stage === 'scan'
        ray.position.set(-4.111, 1.412, -4.554 + blend * 0.26)
        view(camera, -3.56, 1.971, -3.079, -4.11, 1.434, -4.455)
      }
    } else {
      const x = machines[index]
      load.visible = stage === 'wash' || stage === 'clean'
      load.position.set(x, 0.889, -6.27)
      load.rotation.z =
        stage === 'wash' ? (phase > 0.74 && index < 4 ? (phase - 0.74) * 85 : 3.75 * Math.sin(time * 1.07)) : 0
      view(camera, x + 0.432, 1.413, -4.228, x, 1.087, -6.3)
    }
  }
  function close() {
    if(partner)root.remove(partner.body)
    partner=null
    root.visible = false
    if (actor) {
      root.add(cup.root)
      root.remove(actor.body)
      actor = null
    }
    if (previous) {
      previous.camera.fov = previous.fov
      previous.camera.updateProjectionMatrix()
      previous = null
    }
  }
  return { open, render, close }
}
