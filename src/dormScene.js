import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { local } from './kit.js'
import { dress } from './appearance.js'
import { createCampusPose } from './campusPose.js'
import { createRiderRig } from './cycling.js'
import { createGesture } from './gestures.js'
import { findRoom, goods, roommate, slotOf } from './dormPlan.js'
import { furnishing, dormMonitor, shower } from './dormFurniture.js'

const pi = Math.PI
function position(group, base, x, y, z, rot = 0) {
  const [u, v] = local(base.x, base.z, base.angle || 0, x, z)
  group.position.set(u, y, v)
  group.rotation.set(0, (base.angle || 0) + rot, 0)
}
function resident(parent, walker) {
  const group = new T.Group()
  const body = clone(walker.root)
  group.add(body)
  parent.add(group)
  const cover = furnishing('cover')
  group.add(cover)
  for (const part of body.children) if (part.isMesh) part.visible = false
  body.traverse((o) => {
    if (o.isMesh) o.frustumCulled = false
  })
  body.position.set(0, 0, 0)
  body.rotation.set(0, 0, 0)
  body.visible = true
  const mixer = new T.AnimationMixer(body)
  mixer.clipAction(walker.clips.idle).play()
  mixer.update(0)
  const rig = createCampusPose(body)
  const arms = createRiderRig(body)
  let wave
  const hand = new T.Vector3(),
    pole = new T.Vector3(),
    side = new T.Vector3(-1, 0, 0),
    v = new T.Vector3()
  let look
  function show(site, action, t, style) {
    group.visible = !!action
    if (!action) return
    if (style !== undefined && style !== look) {
      look = style
      if (typeof look === 'object') dress(body, look.look, { ...look, pack: false })
      else dress(body, look % 3, { npc: true, face: look % 5, build: look % 3 })
    }
    const { bed, desk, twin } = site
    const sleeping = action === 'sleep',
      bath = action === 'shower'
    cover.visible = sleeping
    if (sleeping) {
      position(cover, bed.frame, 0, bed.anchor[1], 0)
      cover.position.y += Math.sin(t * 1.92) * 0.008
      position(body, bed.frame, 0.89, bed.anchor[1] + 0.493, 0, pi / 2)
      body.rotateX(-pi / 2)
    } else if (bath) position(body, { x: 0, z: -8.21 }, 0, 0.093, 0)
    else position(body, desk, -0.164, 0.016, twin ? 0.346 : 0.65, pi)
    wave?.reset()
    arms.reset()
    rig.apply({ time: t, seated: !sleeping && !bath, seatHeight: 0.505, hold: action === 'read' ? 'book' : null })
    if (arms.bag) arms.bag.visible = false
    if (action === 'wave') {
      wave ??= createGesture(body)
      wave.apply('wave', t)
    }
    if (action === 'play' || bath) {
      for (const s of [-1, 1]) {
        const bone = (n) => arms.bones.get(n + (s === 1 ? '_L' : '_R'))
        if (bath) hand.set(s * 0.125, 1.72 + 0.046 * Math.sin(4 * t + s), 0.026)
        else hand.set(s * 0.142 - 0.034, 0.844 + 0.009 * Math.sin(t * 12 + s), twin ? 0.228 : 0.49)
        arms.reach(bone('upperarm'), bone('forearm'), bone('hand'), hand, pole.set(s * 0.642, -0.87, -0.325), side)
        arms.aim(bone('hand'), v.set(0, -0.296, 1), side)
      }
    }
  }
  return { group, show }
}

export function dormScene(scene, walker) {
  const anchor = new T.Group()
  anchor.name = '个人寝室'
  anchor.visible = false
  scene.add(anchor)
  const decor = new T.Group(),
    actors = new T.Group()
  anchor.add(decor, actors)
  const player = resident(actors, walker),
    others = []
  const monitor = dormMonitor()
  anchor.add(monitor.mesh)
  const wash = shower()
  wash.root.position.z = -8.21
  anchor.add(wash.root)
  const light = new T.PointLight(0xffe9cb, 1.57, 3.78, 1.45)
  anchor.add(light)
  let site,
    playerStyle,
    occupied,
    view,
    camera,
    layout,
    preview,
    tab,
    elapsed = 0,
    oldLens
  const art = new Map()
  function shape(id) {
    if (!art.has(id)) art.set(id, furnishing(id))
    return art.get(id)
  }
  function bind(entry, current, style) {
    site = current
    playerStyle = style
    anchor.position.set(entry.x, entry.base, entry.z)
    anchor.rotation.y = entry.rot
    occupied = site.room.beds
      .filter((b) => b !== site.bed)
      .map((bed, i) => {
        const address = { ...site.address, bed: bed.number }
        others[i] ??= resident(actors, walker)
        return { site: findRoom(address), actor: others[i] }
      })
    for (const o of others) o.group.visible = false
    position(light, site.desk, 0, 1.787, 1.11)
    wash.root.visible = false
    player.group.visible = false
  }
  function arrange(items, p) {
    layout = items
    preview = p
    decor.clear()
    const all = p ? { ...items, [slotOf(p.id)]: p } : items
    const { bed, desk, origin, twin } = site
    const pc = !!all.computer
    const depth = -desk.depth / 2 + 0.194
    position(monitor.mesh, desk, -0.089, 1.102, depth + (pc ? 0.054 : 0))
    monitor.mesh.scale.setScalar(pc ? 1.145 : 1)
    if (twin && (all.cactus || all.yacht)) {
      const rack = shape('shelf')
      position(rack, desk, 0, desk.shelf, -0.197)
      decor.add(rack)
    }
    for (const q of Object.values(all)) {
      const { id, x, z, turn } = q
      const item = shape(id)
      decor.add(item)
      switch (goods[id][2]) {
        case 'bed':
          position(item, bed.frame, 0, bed.anchor[1], 0)
          break
        case 'floor':
          position(item, origin, x, twin ? 0.018 : 0.027, z, (turn * pi) / 2)
          break
        case 'shelf':
          position(item, desk, x, desk.shelf, (twin ? -0.197 : -0.319) + z, (turn * pi) / 2)
          break
        case 'computer':
          position(item, desk, -0.089, 1.102, depth + 0.024)
      }
    }
  }
  function animate(dt, hour, action, game, t = 0, shared) {
    elapsed += dt
    wash.root.visible = action === 'shower'
    light.visible = shared ? shared.lamp : !!action
    if (wash.root.visible) {
      wash.run(t)
      position(light, { x: 0, z: -8.21 }, 0, 2.18, 1.22)
    } else position(light, site.desk, 0, site.twin ? 1.93 : 1.57, 0.91)
    function display(loc, actor, self) {
      if (self) actor.show(loc, shared.mine, shared.selfTime, shared.style)
      else actor.show(loc, shared.ready && shared.peer, shared.otherTime, shared.peerStyle)
    }
    if (shared) display(site, player, shared.host)
    else player.show(site, action, t, playerStyle)
    for (const { site: o, actor } of occupied) {
      if (shared) {
        if (shared.other === o.bed.number || shared.own === o.bed.number) display(o, actor, !shared.host)
        else actor.group.visible = false
        continue
      }
      const mate = roommate(o, o.bed, hour)
      actor.show(o, mate.pose, elapsed + mate.i, mate.i)
    }
    monitor.mesh.visible = !!game || (!!preview && preview.id === 'pc') || !!layout.computer
    if (monitor.mesh.visible) monitor.render(game, t)
  }
  const eye = new T.Vector3(),
    focus = new T.Vector3()
  function draw(c, panel, section, mode, shared) {
    camera = c
    tab = section
    if (!oldLens) oldLens = c.fov
    const { origin, twin, room, desk, bed } = site
    const mobile = innerWidth < 600 || innerWidth / innerHeight <= 0.94
    const box = panel.getBoundingClientRect()
    const shiftX = mobile ? 0 : box.width * 0.525
    const shiftY = mobile ? box.height * 0.52 : 0
    function frame(base, from, to, fov, extra = 12) {
      const set = (v, [x, y, z]) => {
        const [u, w] = local(base.x, base.z, base.angle || 0, x, z)
        v.set(u, y, w)
        anchor.localToWorld(v)
      }
      set(eye, from)
      set(focus, to)
      camera.position.copy(eye)
      camera.lookAt(focus)
      camera.fov = mobile ? fov + extra : fov
      camera.setViewOffset(innerWidth, innerHeight, shiftX, shiftY, innerWidth, innerHeight)
    }
    view = section === 'shop' && preview ? goods[preview.id][2] : mode
    if (view === 'play') player.group.visible = false
    if (view === 'floor') {
      frame(origin, [0, 3.013, 0.014], [0, 0, 0], twin ? 62 : 93, twin ? 54 : 26)
    } else if (view === 'shelf') {
      frame(desk, [0, desk.shelf + 0.156, twin ? 0.95 : 0.77], [0, desk.shelf + 0.069, twin ? -0.197 : -0.319], 52, 33)
    } else if (view === 'computer' || view === 'play') {
      frame(desk, [-0.105, 1.169, 0.72], [-0.089, 1.102, -0.123], 52, 46)
    } else if (view === 'bed' || view === 'sleep') {
      const y = bed.anchor[1]
      frame(bed.frame, [-0.128, y + 1.193, 1.84], [0, y + 0.357, 0], 62, 52)
    } else if (view === 'read' || view === 'gaming') {
      frame(desk, [twin ? -1.197 : -0.769, 1.359, twin ? 0.952 : 0.943], [-0.097, 1.008, 0.241], 66, 34)
    } else if (view === 'shower') {
      frame({ x: 0, z: -8.21 }, [0, 1.588, 2.31], [0, 1.327, -0.3], 71, 30)
    } else if (twin) {
      frame(
        { x: room.side * 2.69, z: room.z },
        [0, 2.132, 0],
        [room.side * 4.06, 1.041, 0],
        shared ? 73 : 61,
        shared ? 53 : 42,
      )
    } else {
      const cx = shared ? 0.45 : 0
      frame(origin, [cx, 2.523, 3.332], [cx, 1.116, -0.39], shared ? 97 : 74, shared ? 44 : 35)
    }
  }
  const cursor = new T.Vector2(),
    ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0)),
    point = new T.Vector3()
  function pick(clientX, clientY) {
    if (!camera || tab !== 'shop' || !['shelf', 'floor'].includes(view)) return
    const shelf = view === 'shelf'
    plane.constant = -anchor.position.y - (shelf ? site.desk.shelf + 0.07 : 0.03)
    cursor.set((2 * clientX) / innerWidth - 1, 1 - (2 * clientY) / innerHeight)
    camera.updateMatrixWorld()
    ray.setFromCamera(cursor, camera)
    if (!ray.ray.intersectPlane(plane, point)) return
    anchor.worldToLocal(point)
    const base = shelf ? site.desk : site.origin
    const [x, z] = local(0, 0, -(base.angle || 0), point.x - base.x, point.z - base.z)
    return [x, shelf ? z + (site.twin ? 0.197 : 0.319) : z]
  }
  function stop() {
    if (camera) {
      camera.fov = oldLens
      camera.clearViewOffset()
      camera = null
      oldLens = 0
    }
    wash.root.visible = false
    player.group.visible = false
    light.visible = false
  }
  return { anchor, bind, arrange, animate, draw, pick, stop }
}
