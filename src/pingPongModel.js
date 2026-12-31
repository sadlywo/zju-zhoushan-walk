import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dress } from './appearance.js'
import { updatePortrait } from './faces.js'
import { canvasMap, local } from './kit.js'
import { table,tossTime } from './pingPongMatch.js'
import { stations } from './gymFloor.js'

const v=(...args)=>new T.Vector3(...args)
const {clamp,smoothstep,damp}=T.MathUtils
const steel=0x273957, white=0xf4f9f5
const upright=v(0,1,0)
const floor=g=>g.rotateX(-Math.PI/2)

function parts() {
  const all=[]
  function add(geometry,color,x,y,z) {
    const g=geometry.index ? geometry.toNonIndexed() : geometry
    const c=new T.Color(color)
    const values=new Float32Array(g.attributes.position.count*3)
    for (let i=0;i<values.length;i+=3) c.toArray(values,i)
    g.setAttribute('color',new T.BufferAttribute(values,3))
    all.push(g.translate(x,y,z))
  }
  const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z)
  function finish() {
    const model=new T.Mesh(mergeGeometries(all),new T.MeshStandardMaterial({vertexColors:true,roughness:.58}))
    model.castShadow=model.receiveShadow=true
    return model
  }
  return {add,box,finish}
}

export function tableTennisTable() {
  const group=new T.Group()
  const {box,finish,add}=parts()
  const {x:w,z:d,height:y,net,post}=table
  box(0,y-.013,0,w*2,.026,d*2,0x16649b)
  box(0,y-.063,0,2*w-.015,.074,2*d-.022,0x143961)
  box(0,y-.098,0,2*w-.011,.006,2*d-.018,0x59c6c9)
  box(0,y+.0007,0,.003,.001,d*2,white)
  const threads=[]
  for(let i=1;i<134;i++) {
    const x=post*(i/67-1)
    threads.push(x,y,0,x,y+net,0)
  }
  for(let i=1;i<11;i++) threads.push(-post,y+i*net/11,0,post,y+i*net/11,0)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(threads,3))
  group.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x071b30,transparent:true,opacity:.6})))
  box(0,y+net-.006,0,2*post,.012,.004,white)
  for(const side of [-1,1]) {
    box(side*(w-.01),y+.001,0,.02,.001,2*d,white)
    box(0,y+.001,side*(d-.01),2*w,.001,.02,white)
    box(side*post,y+.015,0,.021,.29,.022,steel)
    box(side*(w+post-.05)/2,y-.083,0,post-w+.071,.038,.04,steel)
    box(side*post,y+.153,0,.028,.014,.029,white)
    box(side*.52,.242,0,.054,.058,2.04,steel)
    for(const end of [-1,1]) {
      const x=side*.52, z=end*.96
      box(x,.39,z,.069,.59,.069,steel)
      box(x,.608,z,.07,.049,.07,0xf19948)
      box(x,.12,z,.064,.106,.025,0x889ca7)
      add(new T.CylinderGeometry(.062,.062,.045,20).rotateX(Math.PI/2),0x102136,x,.062,z)
      add(new T.CylinderGeometry(.032,.032,.05,20).rotateX(Math.PI/2),0x96afbe,x,.062,z)
      add(new T.BoxGeometry(.039,.624,.04).rotateX(end*.81),0x526b88,x,.458,end*.74)
    }
    box(0,.22,side*.96,1.064,.059,.049,steel)
  }
  group.add(finish())
  const label=canvasMap(640,64,ctx=>{
    ctx.font='bold italic 43px Arial'
    ctx.fillStyle='#e6ffff'
    ctx.textAlign='center'
    ctx.fillText('ZJU   /   ZHOUSHAN',320,47)
  })
  const brand=new T.Mesh(new T.PlaneGeometry(.57,.057),new T.MeshBasicMaterial({
    map:label, transparent:true, depthWrite:false,
  }))
  for (const side of [-1,1]) {
    const tag=brand.clone()
    tag.rotation.y=side>0 ? 0 : Math.PI
    tag.position.set(0,y-.059,side*(d-.009))
    group.add(tag)
  }
  return group
}

// Origin at the sweet spot so a spin-dependent tilt never separates the
// blade from the ball. Laminated edge, two rubbers and a flared grip.
function paddle() {
  const {box,add,finish}=parts()
  const rubber=h=>new T.CylinderGeometry(.076,.076,h,44).rotateX(Math.PI/2).scale(1,1.12,1)
  add(rubber(.009),0xe9bb7c,0,0,0)
  for (const s of [-1,1]) {
    add(rubber(.003).scale(.99,.985,1),s===1 ? 0xe73939 : 0x191f2a,0,0,s*.006)
    box(0,-.111,s*.01,.027,.113,.006,0x285b82)
    box(0,-.111,s*.0135,.004,.111,.002,0xffc36c)
  }
  box(0,-.115,0,.029,.115,.017,0xd29e63)
  box(0,-.166,0,.035,.011,.028,0xc49151)
  return finish()
}

// Solve the right arm from the desired racket position in model coordinates.
// The elbow hinge bends towards a pole outside the torso during the drive.
function arm(root,side) {
  const [upper,lower,palm]=['upperarm','forearm','hand'].map(name=>root.getObjectByName(name+(side<0?'_R':'_L')))
  const a=lower.position.length()*.98, b=palm.position.length()*.98
  const shoulder=v(),axis=v(),bend=v(),delta=v(),x=v(),y=v(),z=v()
  const m=new T.Matrix4(), q=new T.Quaternion(), frame=new T.Quaternion()
  function aim(joint,line) {
    frame.identity()
    for(let p=joint.parent;p && p!==root;p=p.parent) frame.premultiply(p.quaternion)
    y.copy(line).normalize()
    z.crossVectors(x.set(-1,0,0),y).normalize()
    x.crossVectors(y,z)
    q.setFromRotationMatrix(m.makeBasis(x,y,z))
    joint.quaternion.copy(frame.invert().multiply(q))
  }
  return (goal,open=false)=>{
    shoulder.copy(upper.position)
    for(let p=upper.parent;p && p!==root;p=p.parent)
      shoulder.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position)
    axis.subVectors(goal,shoulder)
    const dist=clamp(axis.length(),.025,a+b-.001)
    axis.normalize()
    const reach=(a*a-b*b+dist*dist)/(2*dist)
    bend.set(side*.59,-1,-.65)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-reach*reach))).addScaledVector(axis,reach)
    aim(upper,bend)
    aim(lower,delta.copy(axis).multiplyScalar(dist).sub(bend))
    aim(palm,delta.set(-.31*side,.07,1))
    if (open) palm.rotateY(Math.PI*.5)
    return shoulder.addScaledVector(axis,dist)
  }
}

function closeGrip(root) {
  for (const finger of ['middle','ring','pinky','index']) {
    for (const [i,angle] of [57,65,48].entries()) {
      root.getObjectByName(finger+'_0'+(i+1)+'_R').rotateX(-angle*Math.PI/180*(finger==='index' ? .48 : 1))
    }
  }
  root.getObjectByName('thumb_01_R').rotateX(-.55)
  root.getObjectByName('thumb_02_R').rotateX(-.43)
}

// A narrow viewport looks over the player's shoulder. Wider screens render
// only the forearms of the same character for unobstructed first-person play.
function forearms(walker) {
  const root=clone(walker.root)
  root.visible=true
  root.getObjectByName('Daypack').visible=false
  const body=root.getObjectByName('casual-walker')
  const components=[]
  root.traverse(o=>{if (o.isMesh) {
    o.frustumCulled=false
    if (o.visible && o!==body) components.push(o)
  }})
  const source=body.geometry
  const ids=source.attributes.skinIndex
  const geo=new T.BufferGeometry()
  Object.assign(geo.attributes,source.attributes)
  const arms=body.skeleton.bones.map(b=>/^(forearm|hand|thumb|index|middle|ring|pinky)/.test(b.name))
  const leftArm=[], rightArm=[]
  for(let i=0;i<source.index.count;i+=3) {
    const tri=[0,1,2].map(j=>source.index.getX(i+j))
    if (tri.every(n=>arms[ids.getX(n)])) {
      const name=body.skeleton.bones[ids.getX(tri[0])].name
      const indices=name.endsWith('_L') ? leftArm : rightArm
      indices.push(...tri)
    }
  }
  geo.setIndex(rightArm.concat(leftArm))
  root.rotation.set(0,Math.PI,0)
  root.getObjectByName('spine').rotateX(.275)
  for(const s of ['_L','_R']) {
    root.getObjectByName('thigh'+s).rotateX(-.42).rotateZ(s==='_R' ? -.235 : .235)
    root.getObjectByName('calf'+s).rotateX(.81)
    root.getObjectByName('foot'+s).rotateX(-.39)
  }
  closeGrip(root)
  const right=arm(root,-1), left=arm(root,1), goal=v(), grip=v()
  function pose(s,bat,serve,portrait) {
    body.geometry=portrait ? source : geo
    geo.setDrawRange(0,rightArm.length+(serve ? leftArm.length : 0))
    for(const o of components) o.visible=portrait
    const lift=serve && s.stage==='toss' ? smoothstep(s.age,0,tossTime*.55) : 0
    const x=bat.position.x-(portrait ? serve ? .48 : .287 : .05)
    const z=bat.position.z+.47
    const crouch=portrait ? .092 : .17
    root.position.set(x,-crouch,z)
    grip.set(0,-.148,.008).applyQuaternion(bat.quaternion).add(bat.position)
    right(goal.set(x-grip.x,grip.y+crouch,z-grip.z-.075))
    left(serve ? goal.set(x+.15+.08*lift,.976+crouch+.135*lift,z-1.6)
      : goal.set(.41,portrait ? 1.15 : .75,portrait ? .22 : .085),true)
  }
  return { root,pose,dispose(){ geo.dispose();body.skeleton.dispose() } }
}

function partner(walker) {
  const root=clone(walker.root)
  root.name='乒乓陪练'
  root.visible=true
  root.traverse(o=>{if(o.isMesh)o.frustumCulled=false})
  dress(root,0,{npc:true,face:1,shirt:new T.Color(0xed754a)})
  const mixer=new T.AnimationMixer(root)
  mixer.clipAction(walker.clips.idle).play()
  const head=root.getObjectByName('head'), spine=root.getObjectByName('spine')
  const bat=paddle(), right=arm(root,-1), left=arm(root,1)
  root.add(bat)
  const hand=v(), grip=v(), target=v(), palm=v()
  const legs=['_R','_L'].map(s=>['thigh','calf','foot'].map(name=>root.getObjectByName(name+s)))
  function pose(s,dt) {
    mixer.update(dt)
    closeGrip(root)
    updatePortrait(root,dt)
    const serve=(s.stage==='toss' || s.stage==='ready') && s.server===-1
    const outgoing=s.contact?.from===-1
    const follow=outgoing ? 1-smoothstep(s.swingAge,.11,.37) : 0
    const lift=smoothstep(s.swingAge,0,.18)
    const incoming=s.stage==='live' && s.ball.from===1
    const prepare=incoming ? 1-smoothstep(s.timeToHit,0,.28) : 0
    const stroke=follow*lift
    const dx=s.ball.x-s.cpuX
    const flank=dx<0 ? -1 : 1
    const twist=prepare*flank*.39-stroke*.5
    root.position.set(s.cpuX,-.062,-1.94)
    root.rotation.set(0,0,0)
    spine.rotateX(.24)
    spine.rotateY(twist)
    head.rotateY(-twist+clamp(dx*.23,-.39,.39))
    head.rotateX(-.05)
    for(const [i,[hip,knee,ankle]] of legs.entries()) {
      hip.rotateX(-.34)
      hip.rotateZ(i===0 ? -.25 : .25)
      knee.rotateX(.69)
      ankle.rotateX(-.35)
    }
    const toss=serve && s.stage==='toss' ? smoothstep(s.age,0,tossTime*.56) : 0
    palm.set(.35,1.17,.28)
    if (serve) {
      palm.set(.14+toss*.1,.974+.17*toss,.34)
      if (s.stage==='toss') target.lerp(hand.set(.14,1.025,.39),smoothstep(s.age,tossTime*.63,tossTime))
    }
    left(palm,serve)
    target.set(-.32,1.15,.44)
    if (incoming) target.lerp(hand.set(clamp(dx,-.69,.4),Math.max(.89,s.ball.y),.47),prepare)
    if (follow) {
      const c=s.contact
      target.lerp(hand.set(c.x-s.cpuX+lift*.23,c.y+lift*.39,c.z+1.906+lift*.07),follow)
    }
    bat.rotation.set(-.14-.31*stroke,.29*twist,.95-stroke*.46)
    grip.set(0,-.114,0).applyQuaternion(bat.quaternion)
    hand.copy(target).add(grip)
    hand.z-=.075
    bat.position.copy(right(hand)).sub(grip)
    bat.position.z+=.075
  }
  return {root,pose}
}

function ring(r,color,ratio=.85) {
  return new T.Mesh(floor(new T.RingGeometry(r*ratio,r,36)),
    new T.MeshBasicMaterial({color,depthWrite:false,transparent:true,opacity:.89}))
}

export const tablePositions=stations.filter(s=>s.id==='pingpong').map(s=>s.x)
export function pingPongRig(scene,entry,walker) {
  const hall=new T.Group(), live=new T.Group()
  hall.name='乒乓球区'
  hall.position.set(entry.x,entry.base+.02,entry.z)
  hall.rotation.y=entry.rot
  const model=tableTennisTable()
  for (const x of tablePositions) {
    const board=model.clone()
    board.position.set(x,0,-9.5)
    hall.add(board)
  }
  hall.add(live)
  live.visible=false
  scene.add(hall)
  const ball=new T.Mesh(new T.SphereGeometry(.02,24,18),
    new T.MeshStandardMaterial({color:0xffcd44,emissive:0xf6a816,emissiveIntensity:.63,roughness:.57}))
  const near=paddle()
  const mark=ring(.082,0xc0fbff), dest=ring(.056,0xffe772), shadow=ring(.036,0x102034,0)
  const streak=new T.Mesh(new T.ConeGeometry(.014,1,12).translate(0,.5,0),
    new T.MeshBasicMaterial({color:0xffdc65,transparent:true,opacity:.52,depthWrite:false}))
  live.add(ball,near,shadow,mark,dest,streak)
  let cpu, player, offset=0, end=1
  const focus=v(), p=v()
  function start(x) {
    if (!cpu) {
      cpu=partner(walker)
      live.add(cpu.root)
    }
    player=forearms(walker)
    live.add(player.root)
    live.visible=true
    live.position.set(x,0,-9.5)
    offset=0
  }
  function opponent(x,look,reverse) {
    end=reverse ? -1 : 1
    live.position.x=x
    live.rotation.y=reverse ? Math.PI : 0
    if (look) dress(cpu.root,look.look,look)
    else dress(cpu.root,0,{npc:true,face:1,shirt:new T.Color(0xed754a)})
    offset=0
  }
  function place(vector,x,y,z) {
    const [wx,wz]=local(entry.x,entry.z,entry.rot,x*end+live.position.x,z*end-9.5)
    vector.set(wx,y+hall.position.y,wz)
  }
  function render(s,dt,camera) {
    const b=s.ball, rally=s.stage==='live'
    cpu.pose(s,dt)
    const over=Math.abs(b.x)<table.x && Math.abs(b.z)<table.z
    ball.position.copy(b)
    shadow.position.set(b.x,over ? .765 : .013,b.z)
    shadow.material.opacity=over ? .37 : .14
    const incoming=rally && b.from===-1
    const serve=s.server===1 && (s.stage==='ready' || s.stage==='toss')
    const follow=s.contact?.from===1 ? 1-smoothstep(s.swingAge,.12,.4) : 0
    const lift=smoothstep(s.swingAge,0,.17)
    const prepare=incoming ? 1-smoothstep(s.timeToHit,0,.23) : 0
    near.position.set(s.playerX+.15,1.037,1.62)
    if (serve) {
      const swing=s.stage==='toss' ? smoothstep(s.age,tossTime*.64,tossTime) : 0
      near.position.set(.18-.32*swing,1.073-.048*swing,1.602-.053*swing)
    }
    if (incoming) near.position.lerp(p.set(s.playerX,Math.max(.9,b.y),1.517),prepare)
    if (follow) {
      const c=s.contact
      near.position.lerp(p.set(c.x-.23*lift,c.y+lift*(s.spin<0 ? -.08 : .205),c.z+.029+.08*lift),follow)
    }
    // A partially open blade for chops, closed over the ball for loops.
    near.rotation.set(.07-.39*s.spin,-s.aim*.38-.22,1.15-follow*lift*.4)
    const portrait=camera.aspect<.92
    player.pose(s,near,serve,portrait)
    streak.visible=rally
    if (rally) {
      p.set(-b.vx,-b.vy,-b.vz)
      streak.position.copy(b)
      streak.scale.y=p.length()*.026
      streak.quaternion.setFromUnitVectors(upright,p.normalize())
    }
    dest.visible=serve || incoming
    dest.position.set(s.aim*.645,.766,-(serve ? .83 : s.spin<0 ? .78 : 1.07))
    mark.visible=incoming && b.bounces<=Number(b.serve) && Math.abs(b.goalZ)<table.z
    if (mark.visible) mark.position.set(b.goalX,.766,b.goalZ)
    const narrow=clamp(1/camera.aspect-.75,0,2)
    offset=damp(offset,s.playerX*.28,6,dt)
    const fov=50+narrow*13
    if (camera.fov!==fov) {camera.fov=fov; camera.updateProjectionMatrix()}
    place(camera.position,offset,portrait ? 3.34 : 1.98,2.74+narrow*.84)
    place(focus,offset*.45,.89,.18)
    camera.lookAt(focus)
    ball.scale.setScalar(1+narrow*.25)
  }
  function stop() {
    live.visible=false
    if (!player) return
    live.remove(player.root)
    player.dispose()
    player=null
  }
  return {start,render,stop,opponent}
}
