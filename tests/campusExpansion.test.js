import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,Vector3} from 'three'
import {dockPoint,worldPoint,coastlineAt,inHarbor,portRoadAt} from '../src/harbor.js'
import {rise,stairHeight,staircase,scienceFloor,libraryGallery,ensuite} from '../src/secondInteriors.js'
import {shops,shopEntry,storefront,quayside} from '../src/secondDistrict.js'
import {dormRooms} from '../src/dorms.js'
import {local} from '../src/kit.js'
import {transformWall} from '../src/secondScene.js'

const close=(x,y)=>assert.ok(Math.abs(x-y)<.0001,x+' ≠ '+y)
function stage(fit) {
  const refs=[],walls=[]
  const noop=()=>{}
  fit({box:noop,poster:noop,grouped:noop,cylinder:noop,
    obstacle:(x,z,w,d,rot=0,h=20)=>walls.push({x,z,w,d,rot,h})},key=>refs.push(key))
  return {refs,walls,clear(x,z){
    for(const b of walls)assert.ok(Math.abs(x-b.x)>b.w/2+.34 || Math.abs(z-b.z)>b.d/2+.34,
      'blocked at '+[x,z]+' by '+JSON.stringify(b))
  }}
}

test('Blender export uses one indexed vertex-coloured draw per assembly with positive extents', async()=>{
  const file=await readFile('public/models/zhoushan-second.glb')
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
  assert.deepEqual(scene.children.map(o=>o.name).sort(),
    ['Stacks','Launch','HarbourCrane','Fridge','Optics','Vanity','TrayReturn','Lectern'].sort())
  for(const o of scene.children){
    assert.ok(o.isMesh&&o.geometry.index&&o.geometry.attributes.color)
    assert.ok(o.geometry.index.count>300)
    const size=new Box3().setFromObject(o).getSize(new Vector3())
    assert.ok(Math.min(size.x,size.y,size.z)>.25,o.name)
    if(o.name==='Stacks')close(size.y,2.387)
    if(o.name==='Optics')close(size.x,1.82)
  }
})

test('Four-storey stair core preserves height across both turns when walked in either direction',()=>{
  const {clear}=stage(k=>staircase(k,4))
  let y=0
  for(const direction of [1,-1])for(let floor=0;floor<3;floor++){
    const from=y
    for(const s of [-direction,direction]){
      for(let i=0;i<=80;i++){
        const z=s*direction<0?-1.17-.097*i:-8.93+.097*i
        clear(s*1.16,z)
        const height=stairHeight(s*1.16,z,y,4)
        assert.ok(Math.abs(height-y)<.05)
        y=height
      }
    }
    clear(0,-8.93)
    clear(0,-1.17)
    close(y,from+direction*rise)
  }
  close(y,0)
})

test('Every new room can be reached from the lift without crossing a desk or door frame',()=>{
  for(const [n,optical] of [[2,false],[3,false],[2,true]]){
    const {clear,refs}=stage((k,put)=>scienceFloor(k,put,n,optical))
    for(let x=-7.73;x<=.1;x+=.1)clear(x,-3.45)
    for(let z=-3.45;z>=-16.5;z-=.1)clear(0,z)
    for(let x=-5.97;x<=5.97;x+=.1)clear(x,-6.68)
    if(n===2&&!optical)assert.equal(refs.filter(key=>key==='Lectern').length,1)
    else{
      assert.equal(refs.filter(key=>key==='Optics').length,4)
      clear(-4.16,-7.407)
      clear(4.163,-6.649)
    }
  }
  const {clear,refs}=stage(libraryGallery)
  assert.equal(refs.filter(key=>key==='Stacks').length,12)
  for(let z=-2;z>=-16.5;z-=.1)clear(0,z)
  for(const r of dormRooms('dorm3')){
    const suite=stage((k,put)=>ensuite(k,put,r))
    assert.deepEqual(suite.refs,['Vanity'])
    for(let z=-5;z<-.6;z+=.1)suite.clear(0,z)
    for(let x=-3.2;x<3.2;x+=.1)suite.clear(x,-4.154)
  }
})

test('Commercial street keeps all storefronts accessible on foot and cars on the main road',()=>{
  shops.forEach((_,i)=>{
    const e=shopEntry(i)
    const {clear}=stage((k,put)=>storefront(k,put,i))
    for(let z=3;z> -8;z-=.1){
      const [x,v]=local(e.x,e.z,e.rot,0,z)
      assert.ok(inHarbor(x,v))
      assert.ok(!inHarbor(x,v,true))
      clear(0,z)
    }
    const wall=transformWall(e,{x:3,z:-4,w:1,d:1,rot:.5})
    close(wall.x,e.x-3)
    close(wall.z,e.z+4)
    close(wall.rot,e.rot+.5)
  })
})

test('The existing coastal asphalt is driveable from the quay car park, but the gangway is pedestrian only',()=>{
  for(let u=-29;u>-451;u-=.5){
    const p=worldPoint(u,coastlineAt(u)-8)
    assert.ok(inHarbor(...p,true),String(u))
    close(dockPoint(...p)[0],u)
    assert.equal(portRoadAt(...p),'滨海公路')
  }
  for(let v=-38;v<-5;v+=.1)assert.ok(inHarbor(...worldPoint(-141,v)),String(v))
  assert.ok(!inHarbor(...worldPoint(-141,-20),true))
  assert.ok(!inHarbor(...worldPoint(-131,-14)))
  assert.equal(stage(quayside).refs.filter(key=>key==='Launch').length,2)
})
