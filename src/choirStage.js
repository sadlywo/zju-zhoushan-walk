import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { CHOIR } from './locations.js'
import { dress } from './appearance.js'
import { updatePortrait } from './faces.js'
import { createRiderRig } from './cycling.js'

const x = CHOIR.x, z = CHOIR.z-3.1
export function choirStage(kit, surfaceHeight) {
  const y = surfaceHeight(x,z)
  const { box, cylinder, sign, obstacle } = kit
  const ink=0x173846, brass=0xd8a963
  box(x,y+.09,z,6,.18,2.05,ink)
  for (let i=0;i<15;i++) box(x,y+.189,z+(i-7)*.136,6,.025,.131,[0xb77d50,0xc18b58,0xc79362][i%3])
  obstacle(x,z,6,2.05,0,.8)
  for (const s of [-1,1]) {
    const u = x+s*2.74
    cylinder(u,y+1.59,z-.68,.033,.049,2.8,brass)
    box(u,y+1.84,z-.64,.48,2.08,.09,ink)
    for (const j of [-1,1]) box(u,y+1.84+j*.95,z-.58,.49,.036,.02,brass)
    Array.from(s<0?'启真湖畔':'校歌合唱').forEach((ch,i)=>sign(ch,u,y+2.49-i*.43,z-.582,.34,.34,0,'white'))
    const v=x+s*2.42
    box(v,y+.54,z+.72,.43,.66,.43,0x1c2933)
    for (let j=0; j<10; j++) box(v,y+.29+.054*j,z+.94,.35,.013,.021,0x485560)
    box(v,y+.81,z+.94,.16,.035,.018,brass)
  }
  for (const dx of [-1.08,1.08]) {
    cylinder(x+dx,y+.232,z+.77,.13,.16,.055,ink)
    cylinder(x+dx,y+.862,z+.77,.009,.016,1.24,ink)
    cylinder(x+dx,y+1.508,z+.77,.032,.033,.114,0x344e56)
    cylinder(x+dx,y+1.575,z+.77,.035,.036,.046,brass)
  }
}

// Isolate a lower-jaw morph on the singers. The other pedestrians share the
// source geometry, and the default blink/smile channels keep their indices.
function mouth(head, face) {
  const skin = head.getObjectByName('Skin')
  const g = skin.geometry = skin.geometry.clone()
  const a = g.attributes.position, delta = new T.BufferAttribute(new Float32Array(3*a.count),3)
  const seam = [-18,-18,-11,-10,-12][face]
  const depth = [101,103,99,97,98][face]
  for (let i=0; i<a.count; i++) {
    const w = T.MathUtils.smoothstep(a.getZ(i),35,96) *
      (1-T.MathUtils.smoothstep(Math.abs(a.getX(i)),13,54)) *
      (1-T.MathUtils.smoothstep(a.getY(i),seam-2,seam+1.5))
    delta.setXYZ(i,0,-9*w,-2*w)
  }
  delta.name='jaw'
  g.morphAttributes.position.push(delta)
  g.morphAttributes.normal.push(new T.BufferAttribute(new Float32Array(3*a.count),3))
  skin.updateMorphTargets()
  const lips=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshBasicMaterial({color:0x4d2123}))
  lips.position.set(0,(seam-4)*.001,depth*.001)
  head.add(lips)
  return weight=>{
    lips.visible=weight>.19
    lips.scale.set(.015,.0055*weight,.0038)
    skin.morphTargetInfluences[skin.morphTargetDictionary.jaw]=weight
  }
}

function songbook(root) {
  const {bones, reach, aim, grasp}=createRiderRig(root)
  const cover=new T.MeshStandardMaterial({color:0x144452})
  const paper=new T.MeshStandardMaterial({color:0xfff4d6})
  const gilding=new T.MeshStandardMaterial({color:0xedbf76})
  const book=new T.Group()
  root.add(book)
  const sides = [-1,1].map(s=>{
    const page = new T.Group()
    page.rotation.y=s*.31
    book.add(page)
    for (const [x,z,w,h,d,m] of [[.103,0,.206,.283,.007,cover],[.103,-.009,.198,.273,.012,paper],
      [.103,.004,.185,.005,.002,gilding],[.103,.004,.064,.024,.002,gilding]]) {
      const piece=new T.Mesh(new T.BoxGeometry(w,h,d),m)
      piece.position.set(s*x,h===.005 ? -.119 : h===.024 ? .046 : 0,z)
      page.add(piece)
    }
    const name=s>0?'_L':'_R', wrist=bones.get('hand'+name)
    const target=new T.Vector3(), pole=new T.Vector3(.26*s,-1,-.4), hint=new T.Vector3(-1,0,.15*s)
    const palm=new T.Vector3(-s*.3,.83,.33), axis=new T.Vector3(0,0,s)
    const fingers = [...bones.entries()].filter(([key])=>key.endsWith(name) && /_0[1-3]_/.test(key))
      .map(([,b])=>[b,b.quaternion.clone()])
    return y=>{
      reach(bones.get('upperarm'+name), bones.get('forearm'+name), wrist,
        target.set(.203*s,y-.13,.247),pole,hint)
      aim(wrist,palm,axis)
      for (const [finger,rest] of fingers) finger.quaternion.copy(rest)
      grasp(s,name)
    }
  })
  return (t,w)=>{
    const y=1.19+.014*Math.sin(t)+w*.012
    book.position.set(0,y,.363)
    book.rotation.x=.51
    for (const pose of sides) pose(y)
  }
}

export function ensemble(scene,walker,surfaceHeight) {
  const stage=new T.Group()
  stage.name='启真湖 · 校歌合唱队'
  scene.add(stage)
  stage.position.set(x,surfaceHeight(x,z)+.202,z)
  let actors, time=0
  function singer(face,i) {
    const root=clone(walker.root), j=i-2
    root.visible=true
    root.position.set(j*.88,0,.11-.071*j*j)
    root.rotation.set(0,-j*.105,0)
    dress(root,[1,0,2,1,0][i],{npc:true,face,build:i%3,shirt:new T.Color(i%2?0x43778d:0xdfc39c)})
    stage.add(root)
    const mixer=new T.AnimationMixer(root)
    mixer.clipAction(walker.clips.idle).play()
    mixer.setTime(i*.55)
    const head=root.getObjectByName('head'), chest=root.getObjectByName('spine')
    const voice=mouth(head,face)
    const hold=songbook(root)
    let weight=0
    return (dt, singing, phase)=>{
      mixer.update(dt)
      weight=T.MathUtils.damp(weight,singing ? .74+.25*Math.sin(time*12+i*.25):0,15,dt)
      voice(weight)
      head.rotation.x+=.038*Math.sin(phase+i*.27)-weight*.068
      chest.rotation.z+=.021*Math.sin(phase*.5+.25*i)
      hold(time*1.7+i,weight)
      updatePortrait(root,dt,false,.14+weight*.19)
    }
  }
  return (dt,near,sing=false,phase)=>{
    stage.visible=near
    if (!near) return
    actors ??= [2,0,4,1,3].map(singer)
    time+=dt
    for (const pose of actors) pose(dt,sing,phase ?? time)
  }
}
