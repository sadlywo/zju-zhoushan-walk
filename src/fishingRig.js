import * as T from 'three'
import { createFishModel } from './fishModel.js'

const up = new T.Vector3(0,1,0)
const { sin, cos, PI } = Math

export function fishingRig(scene) {
  const root = new T.Group()
  root.name = '启真湖 / 钓组'
  scene.add(root)
  const rod = new T.Group(), float = new T.Group(), reel = new T.Group()
  root.add(rod, float)
  rod.add(reel)
  function mesh(parent, geo, color, x=0,y=0,z=0) {
    const part = new T.Mesh(geo, new T.MeshPhongMaterial({ color, shininess: 58 }))
    part.position.set(x,y,z)
    parent.add(part)
    return part
  }
  function tube(parent, length, r, color, y, tip=r) {
    return mesh(parent, new T.CylinderGeometry(tip, r, length, 14), color, 0, y, 0)
  }
  const gold = 0xd99b4b, ink = 0x112230
  tube(rod,.36,.032,0x251c18,.01)
  tube(rod,.18,.03,0xba783d,.236)
  for (const y of [-.12,.07,.185,.29,.319]) tube(rod,.009,.033,gold,y)
  reel.position.set(-.054,.18,.065)
  // Baitcasting reel with a wound spool, perforated flanges and cork knob.
  const wraps = new T.CylinderGeometry(.055,.055,.0025,36)
  const thread = new T.InstancedMesh(wraps,new T.MeshPhongMaterial({color:0xb9d9ce}),18)
  const frame = new T.Matrix4().makeRotationZ(PI/2)
  for (let i=0; i<18; i++) thread.setMatrixAt(i,frame.setPosition(.0028*i-.024,0,0))
  reel.add(thread)
  for (const [x,r,w,col] of [[0,.054,.06,0x375565],[-.031,.07,.012,ink],[.031,.07,.012,ink],
      [-.038,.066,.004,gold],[.038,.066,.004,gold],[-.046,.054,.013,0x244357],
      [-.056,.032,.011,gold],[-.066,.023,.014,ink],[.044,.052,.01,gold]]) {
    const part = mesh(reel,new T.CylinderGeometry(r,r,w,36),col)
    part.rotation.z = PI / 2
    part.position.x = x
  }
  for (let i=0;i<10;i++) {
    const a=i*PI/5
    mesh(reel,new T.CircleGeometry(.007,14),ink,-.053,.044*sin(a),.044*cos(a)).rotation.y=-PI/2
  }
  mesh(reel,new T.BoxGeometry(.012,.116,.013),gold,-.079,.04,0)
  mesh(reel,new T.CapsuleGeometry(.017,.036,6,16),0x9e673b,-.109,.092,0).rotation.z=PI/2
  mesh(reel,new T.SphereGeometry(.011,12,10),ink,-.139,.092,0)
  mesh(reel,new T.SphereGeometry(.014,12,10),0xd6d7d0,-.086,0,0)
  const pieces = [], guides = []
  for (let i=0; i<13; i++) {
    const radius = .019 - i*.00118
    pieces.push(tube(rod,1,radius,i%4===3 ? 0x815634 : 0x183341,0,radius-.00118))
    if (i%2===0) guides.push(mesh(rod,new T.TorusGeometry(radius+.009,.0028,6,20),gold))
  }
  for (const [y,r,h,col] of [[.032,.034,.24,ink],[.21,.018,.15,0xfb5514],[.315,.018,.065,0xfff3da],[.39,.018,.086,0xff4816]]) {
    const part = tube(float,h,r,col,y)
    if (y>.1) part.material.emissive.set(col).multiplyScalar(.46)
  }
  mesh(float,new T.SphereGeometry(.062,16,12),0xff5b16,0,.058).scale.y = 1.5
  const lineGeo = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(27*3),3)
  lineGeo.setAttribute('position',points)
  const line = new T.Line(lineGeo,new T.LineBasicMaterial({ color: 0xf3fbff, transparent: true, opacity: .71 }))
  line.frustumCulled = false
  root.add(line)
  const droplets = new T.InstancedMesh(new T.SphereGeometry(.014,6,4),
    new T.MeshBasicMaterial({color:0xe2ffff,transparent:true,opacity:.74}),28)
  droplets.frustumCulled=false
  root.add(droplets)
  const rings = Array.from({ length: 4 },()=>{
    const ring = new T.Mesh(new T.RingGeometry(.963,1,64).rotateX(-PI/2),
      new T.MeshBasicMaterial({color:0xe5ffff,transparent:true,depthWrite:false}))
    root.add(ring)
    return ring
  })
  const a = new T.Vector3(), b = new T.Vector3(), tip = new T.Vector3(), end = new T.Vector3()
  let fish, phase = '', targetAngle = .22, flex = 0
  const clearFish = () => {
    if (!fish) return
    fish.removeFromParent()
    fish.userData.dispose()
    fish = null
  }
  function place(site) {
    root.position.set(site.x,0,site.z)
    root.rotation.y = -site.yaw
    root.visible = true
  }
  function update(state, dt, time, camera, landedFor = 0) {
    const { phase: p, distance, lateral, tension, age, dip, power } = state
    const fight = p==='fight', cast = p==='cast', sprung = p==='bite', caught = p==='caught'
    const lift = T.MathUtils.smootherstep(landedFor, 0, .83)
    if (p!==phase) {
      if (fight || (caught && !fish)) {
        fish = createFishModel(state.fish.species)
        root.add(fish)
        fish.scale.setScalar(state.fish.length / 100)
      } else if (!caught) clearFish()
      phase=p
    }
    const aspect = Math.min(1, camera.aspect)
    const far = 1.67 + distance
    camera.position.set(0,2.03,.09).applyQuaternion(root.quaternion).add(root.position)
    const aim = caught ? .53 - .36*lift : fight ? Math.atan2(1.9,far) - .035 : .198
    targetAngle = T.MathUtils.damp(targetAngle,aim,caught ? 14 : 6,dt)
    camera.rotation.set(-targetAngle,root.rotation.y - (fight ? Math.atan2(lateral,far)*.5 : 0),0,'YXZ')
    const radius = .40*aspect
    rod.position.set(radius,1.62,-.43)
    // The rigid grip leads the motion. Under load the thin upper sections
    // curve more sharply and track the fish's lateral pull.
    const tilt = p==='charge' ? .14+power*.95 : cast ? .01+.74*power*Math.exp(-age*12)
      : caught ? .33+.3*tension+.62*lift : fight ? .33+.3*tension+.18*Math.exp(-age*7) : .145-dip*.13
    flex = T.MathUtils.damp(flex, caught ? .13+.27*(1-lift) : fight ? .87*tension : cast ? .18 : .045, 12, dt)
    rod.rotation.set(tilt-PI/2, -.12*aspect-lateral*.13, 0,'YXZ')
    reel.rotation.x += state.held && fight ? 12*dt : 0
    a.set(0,.31,0)
    pieces.forEach((part,i)=>{
      const k=(i+1)/pieces.length
      b.set(0,.31+2.8*k,-flex*k**2.75)
      part.position.lerpVectors(a,b,.5)
      part.scale.y = a.distanceTo(b)+.001
      part.quaternion.setFromUnitVectors(up,tip.subVectors(b,a).normalize())
      if (i%2===0) {
        const guide = guides[i/2]
        guide.position.copy(b)
        guide.position.z -= .033-.001*i
        guide.quaternion.copy(part.quaternion)
        guide.rotateX(PI/2)
      }
      a.copy(b)
    })
    rod.updateMatrix()
    tip.copy(a).applyMatrix4(rod.matrix)
    const inAir = cast ? Math.min(1,age/state.flight) : 1
    end.set(lateral, .085 + .012*sin(4*time) - .49*dip, -far)
    if (cast) {
      end.y += 1.71*(1-inAir)+2.4*sin(PI*inAir)
      end.z -= 1.42*(1-inAir)
    }
    if (caught) {
      // Keep the line pinned to the mouth as the same fish swings out of the water.
      const sway = sin(landedFor*8)*Math.exp(-landedFor*1.3)
      const size = fish.scale.x
      fish.rotation.set(.06*sway, -1.2*(1-lift)+.42*sway, lift*(1.32+.45*sway))
      fish.userData.swim(landedFor*18,.86-.58*lift)
      end.set(sway*.22, .18 + (1.6+.45*size)*lift, -far + 1.53*lift)
      a.set(.5, fish.userData.mouthY, 0).multiplyScalar(size).applyQuaternion(fish.quaternion)
      fish.position.copy(end).sub(a)
    } else if (fight && fish) {
      end.y = .106 + .1*sin(age*13) + (state.surge ? .18 : .055)
      fish.position.copy(end)
      fish.rotation.set(.03, -1.2 + .54*cos(age*4), .17*sin(age*9))
      fish.userData.swim(age*13)
      end.set(.5,fish.userData.mouthY,0).multiplyScalar(fish.scale.x).applyQuaternion(fish.quaternion).add(fish.position)
    }
    float.visible = cast || p==='wait' || p==='nibble' || sprung
    float.position.copy(end)
    float.rotation.z = sin(time*3.1)*.055
    line.visible = float.visible || fight || caught
    for (let i=0;i<points.count;i++) {
      const u=i/(points.count-1)
      b.lerpVectors(tip,end,u)
      b.y -= sin(PI*u)*(fight || caught ? .04 : .13+distance*.022)
      points.setXYZ(i,b.x,b.y,b.z)
    }
    points.needsUpdate = true
    droplets.visible = fight || (caught && landedFor<.64) || (p==='wait' && age<.5) || (sprung && age<.35)
    if (droplets.visible) {
      for (let i=0;i<28;i++) {
        const t = fight ? (age + i*.064)%.55 : caught ? landedFor : age
        const splash = 1.2 + .91*sin(i*14.2) + (caught || (fight && state.surge) ? 1.04 : 0)
        const r = (.55 + .38*cos(i))*t
        frame.makeScale(.6,1.05,1).setPosition(lateral+r*cos(i*2.4),.088+splash*t-4.9*t*t,-far+r*sin(i*2.4))
        droplets.setMatrixAt(i, frame)
      }
      droplets.instanceMatrix.needsUpdate=true
    }
    for (const [i,r] of rings.entries()) {
      r.visible = line.visible && !cast
      const k = (time*(fight || sprung ? 1.15 : .56)+i/4)%1
      r.position.set(lateral-k*.16,.085,-far)
      r.scale.setScalar(.075+k*(fight ? 1.12 : .62+dip*.31))
      r.material.opacity = (1-k)*(.6+dip*.37)
    }
  }
  root.visible=false
  return { place, update, hide() { root.visible=false; clearFish(); phase='' } }
}
