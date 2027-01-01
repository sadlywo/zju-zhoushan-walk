import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dress } from './appearance.js'
import { radius, tossTime } from './tennisMatch.js'

const v = (x,y,z) => new T.Vector3(x,y,z)
const { smoothstep, damp, clamp } = T.MathUtils

function racket(tint) {
  const frame = [], strings = []
  const yAxis = v(0,1,0)
  function strut(a,b,r) {
    const segment = new T.CylinderGeometry(r,r,a.distanceTo(b),8)
    const midpoint = v().addVectors(a,b).multiplyScalar(.5)
    segment.applyQuaternion(new T.Quaternion().setFromUnitVectors(yAxis,b.sub(a).normalize()))
    frame.push(segment.translate(...midpoint))
  }
  // The local origin is the grip. Head length and string spacing are in metres.
  strut(v(0,-.115,0),v(0,.138,0),.017)
  for (const s of [-1,1]) {
    strut(v(0,.086,0),v(s*.075,.273,0),.01)
  }
  const hoop = new T.TorusGeometry(.15,.011,8,56).scale(.88,1.16,1)
  frame.push(hoop.toNonIndexed().translate(0,.415,0))
  // Merge non-indexed hoops and indexed shafts into one draw call.
  const bat = new T.Mesh(mergeGeometries(frame.map(g=>g.index?g.toNonIndexed():g)),
    new T.MeshStandardMaterial({color:tint,roughness:.39}))
  bat.castShadow=true
  for (let i=-6;i<=6;i++) {
    const f=i/7, span=.172*Math.sqrt(1-f*f)
    strings.push(.13*f,.415-span,0,.13*f,.415+span,0)
  }
  for (let i=-8;i<=8;i++) {
    const f=i/9, span=.13*Math.sqrt(1-f*f)
    strings.push(-span,.415+.172*f,0,span,.415+.172*f,0)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(strings,3))
  const grip = new T.Mesh(new T.CylinderGeometry(.018,.021,.2,10),new T.MeshStandardMaterial({color:0x253445}))
  grip.position.y=-.017
  bat.add(grip, new T.LineSegments(geo,new T.LineBasicMaterial({color:0xf7f9d5,transparent:true,opacity:.67})))
  return bat
}

// Keep the player's selected appearance, using a separate gait mixer so the
// match can never leave the free-roaming skeleton in a follow-through pose.
function athlete(walker, opponent) {
  const root = clone(walker.root)
  root.name = opponent ? '网球陪练' : '网球选手'
  root.visible=true
  root.traverse(o=>{ if(o.isMesh) o.frustumCulled=false })
  const bone = name => root.getObjectByName(name)
  if (opponent) dress(root,2,{npc:true,face:3,shirt:new T.Color(0xeb613b), gear:'cap'})
  bone('Daypack').visible=false
  const bat = racket(opponent ? 0x46dceb : 0xff6639)
  root.add(bat)
  const mixer = new T.AnimationMixer(root)
  const idle = mixer.clipAction(walker.clips.idle).play()
  const run = mixer.clipAction(walker.clips.run).play()
  const spine = bone('spine'), head = bone('head')
  const dx = v(), dy = v(), dz = v(), bend = v(), shoulder = v(), target = v(), axis = v()
  const q = new T.Quaternion(), frame = new T.Quaternion(), basis = new T.Matrix4()
  const hand = v(), face = v(), swing = v(), aux = v()
  let phase = 0, motion = 0
  // Aim along each joint's +Y bone axis, with an outward elbow pole.
  function aim(joint,direction) {
    frame.identity()
    for (let p=joint.parent;p && p!==root;p=p.parent) frame.premultiply(p.quaternion)
    dy.copy(direction).normalize()
    dz.crossVectors(dx.set(-1,0,0),dy).normalize()
    dx.crossVectors(dy,dz)
    q.setFromRotationMatrix(basis.makeBasis(dx,dy,dz))
    joint.quaternion.copy(frame.invert().multiply(q))
  }
  function arm(side) {
    const suffix = side<0 ? '_R' : '_L'
    const upper=bone('upperarm'+suffix), fore=bone('forearm'+suffix), wrist=bone('hand'+suffix)
    const a=fore.position.length()*.98, b=wrist.position.length()*.98
    return (goal) => {
      shoulder.copy(upper.position)
      for(let p=upper.parent;p && p!==root;p=p.parent)
        shoulder.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position)
      axis.subVectors(goal,shoulder)
      const dist = clamp(axis.length(),Math.abs(a-b)+.002,a+b-.001)
      axis.normalize()
      const k = (dist*dist+a*a-b*b)/(2*dist)
      bend.set(side*.52,-1,-.63)
      bend.addScaledVector(axis,-bend.dot(axis)).normalize()
      bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-k*k))).addScaledVector(axis,k)
      aim(upper,bend)
      aim(fore,target.copy(axis).multiplyScalar(dist).sub(bend))
      aim(wrist,target.set(-.11*side,.14,1))
      return shoulder.addScaledVector(axis,dist)
    }
  }
  const right=arm(-1), left=arm(1)
  function pose(p,s,dt) {
    const speed = Math.hypot(p.vx,p.vz)
    phase = (phase+speed*dt/3.26)%1
    motion = damp(motion, smoothstep(speed,.02,2.4),14,dt)
    idle.setEffectiveWeight(1-motion)
    run.time=phase*run.getClip().duration
    run.setEffectiveWeight(motion)
    mixer.update(dt)
    root.position.set(p.x,0,p.z)
    root.rotation.set(0,opponent ? 0 : Math.PI,0)
    const b=s.ball
    const serving=s.server===p.side && (s.stage==='ready' || s.stage==='toss')
    const toss=serving && s.stage==='toss' ? s.age/tossTime : 0
    const following=1-smoothstep(p.stroke,.23,.57)
    const incoming=s.stage==='live' && b.side!==p.side
    const ready=incoming ? smoothstep(4-Math.abs(p.z-b.z),0,3.4) : 0
    const flank=(incoming ? (b.xGoal-p.x)*p.side : p.contactX)>=0 ? -1 : 1
    const follow=smoothstep(p.stroke,0,.25)*following
    const twist=(.27*ready-.55*follow)*flank
    spine.rotateY(twist)
    head.rotateY(-twist*.76)
    hand.set(-.31,1.14,.33)
    face.set(-.53,.86,.09)
    if (serving) {
      hand.lerp(aux.set(-.48,1.62,-.19),smoothstep(toss,0,.67))
      face.lerp(aux.set(-.48,.72,-.5),smoothstep(toss,0,.67))
      const drive=smoothstep(toss,.64,1)
      hand.lerp(aux.set(-.22,1.9,.18),drive)
      face.lerp(aux.set(-.1,1,.25),drive)
    } else if (incoming) {
      hand.lerp(aux.set(-.4*flank,1.04,.22),ready)
      face.lerp(aux.set(-.9*flank,.32,-.38),ready)
    }
    if (following>0) {
      swing.set(-p.contactX,p.contactY,p.contactZ)
      const vec=aux.set(-p.contactX,p.contactY-1.19,p.contactZ-.36).normalize()
      swing.addScaledVector(vec,-.415)
      swing.z-=.075
      hand.lerp(swing,following)
      face.lerp(vec,following)
      hand.lerp(aux.set(.29*flank,1.49,.32),follow)
      face.lerp(aux.set(.73*flank,.72,-.15),follow)
    }
    bat.position.copy(right(hand))
    bat.position.z+=.075
    dy.copy(face).normalize()
    dx.crossVectors(dy,dz.set(0,0,1)).normalize()
    dz.crossVectors(dx,dy)
    bat.quaternion.setFromRotationMatrix(basis.makeBasis(dx,dy,dz))
    left(aux.set(serving ? .18 : .32,serving ? 1.04 + .75*Math.sin(toss*Math.PI) : 1.1,.31))
  }
  function dispose() {
    bone('casual-walker').skeleton.dispose()
    bat.traverse(o=>{o.geometry?.dispose(); o.material?.dispose()})
  }
  return { root, pose, dispose }
}

export function tennisRig(scene,walker) {
  const group=new T.Group()
  group.name='校园网球单打'
  scene.add(group)
  const cpu=athlete(walker,true)
  const ball=new T.Mesh(new T.SphereGeometry(radius,20,16),new T.MeshBasicMaterial({color:0xe7ff36,toneMapped:false}))
  ball.castShadow=true
  const ring = (r,w,color) => new T.Mesh(new T.RingGeometry(r-w,r,48).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color,transparent:true,opacity:.93,depthWrite:false}))
  const landing=ring(.36,.048,0xfffba4), feet=ring(.55,.035,0xbdff89), core=ring(.073,.073,0xffffff)
  landing.add(core)
  const shadow=ring(.15,.15,0x101f32)
  shadow.material.opacity=.46
  const streak = new T.Mesh(new T.ConeGeometry(.043,1,8).translate(0,.5,0),
    new T.MeshBasicMaterial({color:0xebff3d,transparent:true,opacity:.46,depthWrite:false}))
  const up=v(0,1,0), vec=v(), focus=v()
  group.add(cpu.root,ball,landing,shadow,streak,feet)
  let player, court, followX, end=1
  function start(target) {
    court=target
    followX=0
    player=athlete(walker,false)
    group.add(player.root)
    group.position.set(court.site.x,.064,court.site.z)
    group.rotation.y=court.angle
    group.visible=true
  }
  function opponent(target,look,reverse) {
    end=reverse ? -1 : 1
    court=target
    group.position.set(court.site.x,.064,court.site.z)
    group.rotation.y=court.angle+(reverse ? Math.PI : 0)
    if (look) dress(cpu.root,look.look,look)
    else dress(cpu.root,2,{npc:true,face:3,shirt:new T.Color(0xeb613b),gear:'cap'})
    followX=0
  }
  function stop() {
    group.visible=false
    group.remove(player.root)
    player.dispose()
    player=null
    walker.root.visible=true
  }
  function update(s,dt,time,camera) {
    const p=s.player, b=s.ball, live=s.stage==='live'
    walker.root.visible=false
    player.pose(p,s,dt)
    cpu.pose(s.cpu,s,dt)
    feet.position.set(p.x,.012,p.z)
    ball.position.copy(b)
    shadow.position.set(b.x,.011,b.z)
    landing.visible=live && !b.bounces
    if (landing.visible) {
      landing.position.set(b.xGoal,.019,b.zGoal)
      landing.scale.setScalar(.96+.11*Math.sin(time*9))
    }
    streak.visible=live
    if (live) {
      vec.set(-b.vx,-b.vy,-b.vz)
      streak.position.copy(ball.position)
      streak.scale.y=Math.min(1.35,vec.length()*.062)
      streak.quaternion.setFromUnitVectors(up,vec.normalize())
    }
    const portrait=clamp(1/camera.aspect-1,0,1.35)
    const scale=Math.sqrt(court.length/8.2)
    const back=(6.4+3.8*portrait)*scale, height=(5.8+2.3*portrait)*scale
    followX=damp(followX,p.x*.31,4,dt)
    const fov=48+31*portrait
    if (camera.fov!==fov) {
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    court.place(camera.position,followX*end,height,(court.length+back)*end)
    court.place(focus,followX*.68*end,.42,court.length*.26*end)
    camera.lookAt(focus)
    // Prevent the far ball disappearing below a pixel on small screens.
    ball.scale.setScalar(Math.max(1,camera.position.distanceTo(court.place(vec,b.x*end,b.y,b.z*end))*(.066+.042*portrait)))
  }
  return {start,stop,update,opponent}
}
