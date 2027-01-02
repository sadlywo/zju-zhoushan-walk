import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { createRiderRig } from './cycling.js'
import { dress } from './appearance.js'
import { updatePortrait } from './faces.js'
import { canvasMap } from './kit.js'
import { windows, tables, steamer, seatPlacement, seatZ } from './canteenPlan.js'
import { cutlery, placeSetting, plate, serving, wok } from './diningFood.js'

// Student.glb faces +Z, so seated articulation is solved in the same local
// frame for either side of the table. The elbow bends out, not through the tray.
export function diningPose(body) {
  const { bones, bag, start, reset, torso, aim, reach, grasp } = createRiderRig(body)
  const pole = new T.Vector3(),
    hint = new T.Vector3(),
    goal = new T.Vector3()
  const origin = new T.Vector3(),
    tip = new T.Vector3(),
    direction = new T.Vector3()
  const sticks = cutlery(),
    bite = new T.Mesh(new T.SphereGeometry(0.017, 8, 6), new T.MeshLambertMaterial({ color: 0xf1ad56 }))
  body.add(sticks, bite)
  const forward = new T.Vector3(0, 0, -1)
  function pose(time, t, hold = false, talk = false, dishX = 0) {
    const sway = Math.sin(1.45 * time)
    const lift = T.MathUtils.smoothstep(t, 0.12, 0.48) - T.MathUtils.smoothstep(t, 0.63, 0.95)
    const nod = 0.025 * Math.cos(time * 2.2) + (talk ? 0.067 * Math.sin(time * 6.4) : 0)
    start(0, 0.562, -0.014)
    if (bag) bag.visible = false
    torso('hips', 0.085, 0, 0)
    torso('spine', 0.126 + 0.04 * lift, 0, 0)
    torso('spine1', 0.14 + 0.04 * lift, 0, 0)
    torso('chest', 0.146 + 0.064 * lift + 0.012 * sway, 0, 0)
    torso('neck', 0.17 + nod, 0, 0)
    torso('head', (talk ? 0.05 : 0.31) + nod - 0.102 * lift, 0.09 * sway, 0.018 * sway)
    for (const s of [1, -1]) {
      const side = s === 1 ? '_L' : '_R'
      const ankle = bones.get('foot' + side)
      reach(
        bones.get('thigh' + side),
        bones.get('calf' + side),
        ankle,
        goal.set(s * 0.143, 0.082, 0.303 + s * 0.041),
        pole.set(s * 0.194, 0, 1),
        hint.set(-1, 0, 0),
      )
      aim(ankle, pole.set(0.145 * s, -0.39, 0.89), hint.set(-0.96, -0.26 * s, 0.05 * s))
      aim(bones.get('toe' + side), pole.set(0.158 * s, -0.05, 1), hint.set(-0.36, -0.93 * s, 0))
      const arm = bones.get('upperarm' + side),
        wrist = bones.get('hand' + side)
      bones.get('shoulder' + side).rotation.set(0.02, s * 0.099, -1.51 * s)
      if (s > 0) goal.set(0.205, 0.865, 0.367)
      else goal.set(-0.19 + 0.052 * lift + dishX * 0.66 * (1 - lift), 0.943 + 0.166 * lift, 0.341 + 0.012 * lift)
      reach(arm, bones.get('forearm' + side), wrist, goal, pole.set(0.54 * s, -1, -0.38), hint.set(-1, 0, 0))
      aim(wrist, pole.set(-0.68 * s, -0.23, 0.72), hint.set(0, -s, 0))
      grasp(s, side)
    }
    origin.copy(goal).add(pole.set(0.057, -0.022, 0.052))
    tip.set(dishX * (1 - lift) - 0.02 * lift, 0.844 + 0.337 * lift, 0.51 - 0.305 * lift)
    direction.subVectors(tip, origin)
    sticks.position.copy(origin)
    sticks.scale.z = direction.length() / 0.163
    sticks.quaternion.setFromUnitVectors(forward, direction.normalize())
    sticks.visible = !hold
    bite.position.copy(tip)
    bite.visible = !hold && t > 0.127 && t < 0.543
    updatePortrait(body, 0.032, talk, 0.074)
  }
  return { pose, reset }
}

function person(walker, identity) {
  const body = clone(walker.root)
  body.visible = true
  body.position.set(0, 0, 0)
  body.rotation.set(0, 0, 0)
  body.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false
      o.castShadow = false
    }
  })
  const mixer = new T.AnimationMixer(body)
  mixer.clipAction(walker.clips.idle).play()
  mixer.update(0)
  if (identity) dress(body, identity.look, { npc: true, face: identity.face, shirt: identity.shirt })
  return { body, mixer }
}

function vapor() {
  const map = canvasMap(64, 64, (g) => {
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    fade.addColorStop(0, 'rgba(255,255,255,.62)')
    fade.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = fade
    g.fillRect(0, 0, 64, 64)
  })
  const group = new T.Group()
  for (let j = 0; j < 9; j++)
    group.add(new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, transparent: true })))
  return {
    group,
    update(t) {
      group.children.forEach((p, i) => {
        const f = (t * 0.51 + i * 0.373) % 1
        p.position.set(0.1 * Math.cos(i * 2.4) + f * 0.083, 0.04 + f * 0.58, 0.082 * Math.sin(i * 1.9))
        p.scale.set(0.25 + 0.15 * f, 0.22 + 0.54 * f, 1)
        p.material.opacity = 0.43 * Math.sin(f * Math.PI)
      })
    },
  }
}

const chatter = [
  ['小满', '你也要去做海试吗？'],
  ['阿远', '先吃饭，码头见！'],
  ['小满', '今天的虾很鲜。'],
  ['阿远', '我再去加一碗饭。'],
]
function caption(who, text) {
  const map = canvasMap(512, 92, (g, W, H) => {
    g.fillStyle = 'rgba(22,52,56,.93)'
    g.beginPath()
    g.roundRect(0, 0, W, H, 32)
    g.fill()
    g.fillStyle = '#ffc780'
    g.font = '700 32px Microsoft YaHei'
    g.textBaseline = 'middle'
    g.fillText(who, 22, H * 0.5)
    g.fillStyle = '#fff7e4'
    g.font = '500 31px Microsoft YaHei'
    g.fillText(text, 116, H * 0.5, W - 132)
  })
  const tag = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }))
  tag.scale.set(2.58, 0.464, 1)
  return tag
}

export function diningScene(floor, walker, getOutfit) {
  let time = 0,
    mode = '',
    seat = 0,
    station = 0
  const group = new T.Group()
  group.name = '知味馆 · 堂食'
  floor.group.add(group)
  const actors = []
  const kernels = tables.map(([, , name, dish, look, face], i) => ({ i, name, dish, look, face })).filter((d) => d.name)
  const cakes = vapor()
  cakes.group.position.set(steamer.x, 1.42, steamer.z)
  group.add(cakes.group)
  const speech = chatter.map(([who, text], i) => {
    const label = caption(who, text),
      p = seatPlacement(i % 2, true)
    label.position.set(p.x, 1.856, p.z)
    label.visible = false
    group.add(label)
    return label
  })
  const booth = new T.Group(),
    pan = wok(),
    steam = vapor()
  const clerk = new T.Group()
  const hat = new T.Mesh(
    new T.CylinderGeometry(0.121, 0.094, 0.118, 16),
    new T.MeshLambertMaterial({ color: 0xfffaf4 }),
  )
  hat.position.set(0, 1.762, 0.018)
  booth.add(clerk, pan, steam.group)
  const food = new T.Group()
  pan.add(food)
  group.add(booth)
  const china = plate()
  china.scale.setScalar(1.85)
  china.position.set(-0.007, 1.088, -0.282)
  const castIron = new T.MeshLambertMaterial({ color: 0x293038 })
  const burner = new T.Mesh(new T.CylinderGeometry(0.152, 0.179, 0.04, 24), castIron)
  burner.position.set(-0.007, 1.099, -0.282)
  const spatula = new T.Group()
  const handle = new T.Mesh(new T.CylinderGeometry(0.012, 0.01, 0.25, 8), castIron)
  const scoop = new T.Mesh(new T.BoxGeometry(0.077, 0.013, 0.086), new T.MeshStandardMaterial({ color: 0xabbbc0 }))
  handle.rotation.z = 0.9
  scoop.position.set(0.109, -0.08, 0.003)
  spatula.add(handle, scoop)
  booth.add(china, burner, spatula)
  const waiting=[]
  const tray=new T.Mesh(new T.BoxGeometry(.613,.025,.429),new T.MeshLambertMaterial({color:0x417778}))
  tray.visible=false
  group.add(tray)
  function queue(t){
    mode='queue'
    if(!waiting.length)for(let i=0;i<2;i++){
      const npc=person(walker,{look:i+1,face:2+i,shirt:new T.Color(i?0x56818c:0xa95b42)})
      npc.body.rotation.y=Math.PI
      waiting.push(npc)
      booth.add(npc.body)
    }
    for(const [i,npc] of waiting.entries()) {
      const step=T.MathUtils.clamp(t*2-i,0,1)
      npc.body.visible=step<1
      npc.body.position.set(-step*1.753,.002,.966+i*.846-Math.min(t*2,i)*.846)
      npc.body.rotation.y=Math.PI+step*1.432
      npc.mixer.setTime(t*2.6+i*.43)
    }
  }
  function recycle(){
    mode='recycle'
    if(visitor)visitor.body.visible=false
    setting?.root.removeFromParent()
    setting=null
    tray.visible=true
    stack(0)
  }
  function stack(t){
    tray.position.set(9.526+.589*t,1.31-.146*t+Math.sin(t*Math.PI)*.186,-2.183-t*1.375)
    tray.rotation.z=Math.sin(t*Math.PI*2)*.239
  }
  let setting,
    visitor,
    chef,
    clock = 0,
    active = false
  function setWindow(index, shape) {
    station = index
    const stall = windows[index]
    booth.position.set(stall.x, 0, stall.z)
    booth.rotation.y = stall.yaw
    clerk.position.set(0.141, 0.005, -0.679)
    food.clear()
    const recipe = shape ?? stall.dishes[0][4]
    pan.visible = ['fish', 'clam', 'pork', 'greens', 'tomato', 'hotpot'].includes(recipe)
    burner.visible = spatula.visible = pan.visible
    china.visible = !pan.visible
    steam.group.visible = index !== 4
    ;(pan.visible ? pan : china).add(food)
    const meal = serving(recipe)
    meal.scale.setScalar(pan.visible ? 1.42 : 0.706)
    food.add(meal)
    food.position.set(0, 0.05, 0)
  }
  setWindow(0)
  function spawn() {
    chef = person(walker, { look: 0, face: 1, shirt: new T.Color(0xf7f2df) })
    clerk.add(chef.body, hat)
    // The upper and lower arm targets keep the cook's hands above the pass.
    chef.rig = createRiderRig(chef.body)
    const idle = new T.Vector3(),
      elbow = new T.Vector3(),
      up = new T.Vector3()
    chef.cook = (jump) => {
      const { bones, reach, start, aim, grasp } = chef.rig
      start(0, 0.909, 0)
      for (const s of [1, -1]) {
        const side = s === 1 ? '_L' : '_R'
        const wrist = bones.get('hand' + side)
        bones.get('shoulder' + side).rotation.set(0.02, s * 0.099, -1.51 * s)
        idle.set(
          s > 0 ? 0.191 : -0.321,
          s > 0 ? 1.217 + 0.106 * jump : 1.371 + 0.047 * Math.sin(time * 4),
          s > 0 ? 0.351 : 0.285,
        )
        reach(
          bones.get('upperarm' + side),
          bones.get('forearm' + side),
          wrist,
          idle,
          elbow.set(0.65 * s, -1, -0.25),
          up.set(-1, 0, 0),
        )
        aim(wrist, elbow.set(-0.17 * s, -0.2, 0.93), up.set(0, -s, 0))
        grasp(s, side)
      }
    }
    for (const d of kernels) {
      const { body } = person(walker, d)
      const p = seatPlacement(d.i, true)
      body.position.set(p.x, 0.01, p.z)
      body.rotation.y = p.yaw
      body.name = d.name + ' · 用餐'
      const meal = placeSetting([d.dish])
      meal.root.position.set(p.x, 0.778, p.z + 0.515)
      group.add(body, meal.root)
      const rig = diningPose(body)
      actors.push({ body, rig })
      rig.pose(0, (d.i * 0.23) % 1)
    }
  }
  function update(dt, visible = true, bite = 0, left = 1, talking = false) {
    group.visible = visible
    if (!visible) return
    if (!chef) spawn()
    time += dt
    clock += dt
    const frying = mode === 'cook' && pan.visible,
      wow = frying ? Math.sin(time * 12) : 0
    pan.position.set(-0.007, 1.145 + Math.max(0, wow) * 0.076, -0.282)
    pan.rotation.z = wow * 0.107
    spatula.position.set(-0.116, 1.274 + 0.047 * Math.sin(time * 4), -0.295)
    spatula.rotation.z = 0.16 * Math.sin(time * 5)
    food.position.y = pan.visible ? 0.046 + Math.max(0, wow) * 0.051 : 0.02
    steam.group.position.copy(pan.position)
    steam.update(time)
    cakes.update(time)
    if (clock > 0.045) {
      chef.rig.reset()
      chef.mixer.update(clock)
      chef.cook(Math.max(0, wow))
      const index = Math.floor(time / 4.16) % speech.length
      speech.forEach((s, i) => {
        s.visible = !active && index === i && time % 4.16 < 3.69
      })
      for (const [i, { body, rig }] of actors.entries()) {
        const chatting = (i === seat && talking) || (!active && speech[index].visible && index % 2 === i)
        const t = (time * 0.236 + i * 0.29) % 1
        body.visible = !active || mode === 'eat' || i < 2
        if (body.visible) rig.pose(time + i, chatting ? 0 : Math.min(1, t * 1.55), false, chatting)
      }
      clock = 0
    }
    if (visitor?.body.visible) {
      const plate = setting.courses.find((c) => c.visible)
      visitor.rig.pose(time, bite, left === 0 && bite === 0, talking, plate?.position.x)
      setting.remaining(left)
    }
  }
  floor.tick = update
  function seatGuest(guest){
    const i=kernels.findIndex(d=>d.i===seat)
    if(i<0||!actors[i])return
    const identity=guest??kernels[i]
    const {body}=actors[i]
    body.name=identity.name+' · 用餐'
    dress(body,identity.look,{face:identity.face,build:identity.build,npc:true,shirt:identity.shirt,outfit:identity.outfit})
  }
  let visiting=false
  function start(index,guest) {
    active = true
    mode = 'menu'
    seat = index
    setWindow(0)
    update(0.052)
    visiting=!!guest
    if(visiting)seatGuest(guest)
  }
  function sit(cart) {
    mode = 'eat'
    const p = seatPlacement(seat)
    if (!visitor) {
      const { body } = person(walker)
      body.name = '同桌 · 我'
      visitor = { body, rig: diningPose(body) }
      group.add(body)
    }
    visitor.body.visible = true
    const outfit = getOutfit?.()
    if (outfit) dress(visitor.body, outfit.look, outfit)
    visitor.body.position.set(p.x, 0.01, p.z)
    visitor.body.rotation.y = p.yaw
    const meal = placeSetting(cart.map((d) => d.shape))
    meal.root.position.set(p.x, 0.778, p.z - 0.515)
    meal.root.rotation.y = Math.PI
    group.add(meal.root)
    setting = meal
  }
  function stop() {
    for(const npc of waiting)npc.body.visible=false
    tray.visible=false
    if(visiting)seatGuest(null)
    visiting=false
    active = false
    mode = ''
    if (visitor) visitor.body.visible = false
    setting?.root.removeFromParent()
    setting = null
    setWindow(0)
  }
  const focus = new T.Vector3(),
    eye = new T.Vector3()
  function camera(lens, closeup = false) {
    const portrait = lens.aspect < 0.89
    const tilt = portrait ? 1.01 : 0
    if(mode==='recycle'){
      eye.set(9.557,1.867,portrait ? -1.042 : -1.503)
      focus.set(9.557,.89-tilt*.863,-3.577)
      lens.fov=portrait?84:59
    }else if (mode === 'eat') {
      const p = seatPlacement(seat)
      eye.set(p.x - (closeup ? 0.945 : 1.81), closeup ? 1.718 : 1.47, p.z - seatZ + (closeup ? 0.159 : 0.044))
      focus.set(p.x, closeup ? 0.826 - tilt * 0.43 : 0.997 - tilt * 0.654, p.z - seatZ + (portrait ? 0 : 0.33))
      lens.fov = portrait
        ? Math.min(91, (2 * Math.atan(0.62 / lens.aspect) * 180) / Math.PI)
        : lens.aspect < 1.24
          ? 69
          : 55
    } else {
      const stall = windows[station]
      const right = new T.Vector3(Math.cos(stall.yaw), 0, -Math.sin(stall.yaw))
      const forward = new T.Vector3(Math.sin(stall.yaw), 0, Math.cos(stall.yaw))
      const zoom = mode === 'cook'
      eye
        .set(stall.x, zoom ? 1.673 : 1.602, stall.z)
        .addScaledVector(forward, zoom ? 1.651 : 3.77)
        .addScaledVector(right, zoom ? -0.781 : -0.166)
      focus
        .set(stall.x, zoom ? 1.26 - tilt * 0.435 : 1.805 - tilt * 1.24, stall.z)
        .addScaledVector(right, portrait ? 0 : zoom ? 0.242 : 0.879)
      lens.fov = portrait ? 82 : zoom ? 41 : 53
      if(mode==='queue'){
        eye.set(stall.x,2.167,stall.z).addScaledVector(forward,3.318).addScaledVector(right,2.261)
        focus.set(stall.x,.944-tilt*.792,stall.z).addScaledVector(forward,.717)
        lens.fov=portrait?78:62
      }
    }
    floor.group.localToWorld(eye)
    floor.group.localToWorld(focus)
    lens.position.copy(eye)
    lens.lookAt(focus)
    lens.updateProjectionMatrix()
  }
  return {
    start,
    stop,
    setWindow,
    update,
    camera,
    sit,
    queue,
    recycle,
    stack,
    cook() {
      mode = 'cook'
    },
  }
}
