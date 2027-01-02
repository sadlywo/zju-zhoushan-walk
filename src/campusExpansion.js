import { PI } from './kit.js'
import { relative } from './rooms.js'
import { dormRoomAt } from './dorms.js'
import { dockPoint } from './harbor.js'
import { libraryFloor } from './libraryLevels.js'
import { assembly, transformWall } from './secondScene.js'
import { rise, staircase, stairHeight, liftFront, scienceFloor, libraryGallery, ensuite, plaque } from './secondInteriors.js'
import { shops, shopEntry, storefront, quayside, westernQuay } from './secondDistrict.js'
import { createGuide } from './secondGuide.js'

const storeys = {
  library: ['门厅与归架', '共享大堂', '海洋文献阅览室', '自习室'],
  robot: ['水下机器人展厅', '数字教室与办公室', '光电实验室与仿真机房'],
  dhData: ['数据中心与交流室', '海洋光学平台'],
}

export function createCampusExpansion({scene,kit,entries,student,visit,setPosition,notify,phone}) {
  const buildings = entries.filter(e=>storeys[e.kind])
  const indoor = new Map(), exteriors = []
  const liftPoint = [-7.73,-3.45,-PI/2]
  let visible, previousRoom, selectedSuite
  function zone(base,tag,label,height,fit,d=17.5,half=9.8) {
    const e = {name:base.name,kind:'reading',zoneName:typeof label==='string'?()=>label:label,
      x:base.x,z:base.z,rot:base.rot,base:base.base+height,half,d,tag,origin:base,floorWalls:[]}
    indoor.set(e,{fit})
    return e
  }
  function outside(e,fit,radius) {
    exteriors.push({e,fit,radius})
  }
  const towers = new Map()
  for (const e of buildings) {
    const floors=[e], names=storeys[e.kind]
    for(let n=2;n<=names.length;n++){
      if(e.kind==='library' && n!==3) floors.push(libraryFloor(e,n))
      else {
        const optical=e.kind==='dhData'
        const label=e.kind==='library'?names[2]:(x,z)=>{
          if (z> -5.445 || Math.abs(x)<2.31) return n+'F · 中廊'
          if (optical) return x<0?'光谱分析室':'反演工作站'
          return n===2 ? (x<0?'数字教室':'教师办公室') : (x<0?'光电实验室':'仿真机房')
        }
        floors.push(zone(e,'floor',label,(n-1)*rise,
          e.kind==='library'?libraryGallery:(k,put)=>scienceFloor(k,put,n,optical)))
      }
    }
    // The original building shell is a continuous mesh above the lobby.
    // Keep the walkable stair core above that shell so beams cannot clip it.
    const stairs=zone(e,'stairs','步行楼梯',38,k=>staircase(k,names.length),10,2.5)
    const tower={e,names,floors,stairs}
    for(const floor of [...floors,stairs]) towers.set(floor,tower)
    if(e.kind!=='library') outside(e,k=>liftFront(k,1),40)
  }

  const suites = new Map()
  function suite(e,bedroom) {
    if(!suites.has(bedroom)){
      const room=zone(e,'suite',(x,z)=>z> -2?'生活阳台':x<-.59?'独立卫生间':'衣物储藏间',
        29,(k,put)=>ensuite(k,put,bedroom),6.32,4.02)
      room.bedroom=bedroom
      suites.set(bedroom,room)
    }
    selectedSuite=suites.get(bedroom)
    return selectedSuite
  }
  shops.forEach((_,i)=>outside(shopEntry(i),(k,put)=>storefront(k,put,i),207))
  const wharf={...westernQuay(0,0),name:'惠民桥西码头'}
  outside(wharf,quayside,640)
  const canteen=entries.find(e=>e.kind==='canteen')
  if(canteen) outside(canteen,(k,put)=>{
    put('TrayReturn',9.36,.008,-3.562)
    plaque(k,9.36,1.633,-3.773,2.327,.305,'残渣        汤水        餐盘')
  },68)
  const shopLocations=shops.map((_,i)=>shopEntry(i))
  const guide=createGuide({student,notify,visit,setPosition,phone,buildings,towers,previous:()=>previousRoom,
    goSuite:(e,bedroom)=>visit(suite(e,bedroom),{point:[0,-4.94,PI]}),liftPoint,entries})

  function detect(pos) {
    for(const [e,slot] of indoor){
      let y=pos.y-e.base
      const stair=e.tag==='stairs'
      const height=stair?(towers.get(e).names.length-1)*rise:0
      if(y < -.22 || y>height+.24) continue
      const [x,z]=relative(e,pos.x,pos.z)
      if(Math.abs(x)>e.half || z>0 || z< -e.d) continue
      if(stair) y=stairHeight(x,z,y,towers.get(e).names.length)
      else y=0
      if(e.tag==='suite' && e!==selectedSuite) continue
      return {e,x,z,floorY:e.base+y+.008}
    }
  }
  function show(e) {
    if(visible?.e===e) return
    if(visible)visible.group.visible=false
    visible=indoor.get(e)
    if(!visible)return
    visible.e=e
    if(!visible.group){
      visible.group=assembly(scene,kit,e,visible.fit)
      if (e.tag==='stairs'){
        const wall=x=>transformWall(e,{x,z:-2.554,w:2.302,d:.138,h:1.13,rot:0})
        visible.up=[...e.floorWalls,wall(1.211)]
        visible.down=[...e.floorWalls,wall(-1.211)]
        visible.both=e.floorWalls
      }
    }
    visible.group.visible=true
  }
  function update(dt,room,pos,flying,quality=2){
    for (const set of exteriors){
      const {e,fit,radius}=set
      const inRange=Math.hypot(pos.x-e.x,pos.z-e.z)<radius*(quality<1?.84:1)
      if(inRange&&!set.group)set.group=assembly(scene,kit,e,fit,true)
      if(set.group)set.group.visible=inRange
    }
    const special = !flying && detect(pos)
    show(special?.e || undefined)
    if(special) {
      room=special
      const {e}=special
      if(e.tag==='stairs'){
        const f=(room.floorY-e.base)/rise
        e.floorWalls=f<.24?visible.up:f>towers.get(e).names.length-1.24?visible.down:visible.both
      }
    }
    guide.update(dt,room)
    previousRoom=room
    return room
  }
  function offer(name,action) {return {id:'expansion',name,action}}
  function spot(room,pos){
    if(!room){
      if(pos.z>355 && pos.z<370) {
        const index=shopLocations.findIndex(e=>Math.abs(pos.x-e.x)<6.655)
        if(index>=0) return offer(shops[index][0]+' · '+(index%2?'选购':'点餐'),()=>guide.menu(index))
      }
      if(pos.z>1030){
        const [u,v]=dockPoint(pos.x,pos.z)
        if(Math.abs(u+141)<18&&Math.abs(v+7.65)<3.5)
          return offer('西码头 · 港务导览',guide.quay)
      }
      return
    }
    const {e,x,z}=room
    if (e.residence) {
      const bedroom=dormRoomAt(e.kind,x,z)
      if(bedroom && Math.hypot(x-bedroom.x,z-bedroom.z)<.772)
        return offer('独卫与阳台',()=>guide.goSuite(e,bedroom))
    }
    if(e.tag==='suite') return offer(z> -2?'阳台 · 晾衣':x<-.59?'独卫 · 洗漱':'衣柜 · 生活区',()=>guide.bath(room))
    const tower=towers.get(e)
    if(!tower)return
    if(e.tag==='stairs'){
      const f=Math.round((room.floorY-e.base)/rise)
      if(z> -2.468) return offer('进入 '+(f+1)+'F · '+tower.names[f],()=>guide.floor(tower,f))
      return offer('楼梯 · 楼层指引',()=>guide.lift(tower,f,true))
    }
    if(x< -6.41&&Math.abs(z+3.45)<1.59)
      return offer('电梯 · 楼梯',()=>guide.lift(tower,tower.floors.indexOf(e)))
    if(e.tag!=='floor')return
    if(tower.e.kind==='library') return offer('阅览 · 选书',()=>guide.books(room))
    if (z> -5.445 || Math.abs(x)<2.31) return offer('楼层导览',()=>guide.lift(tower,tower.floors.indexOf(e)))
    if(tower.e.kind==='robot'&&tower.floors.indexOf(e)===1)
      return offer(x<0?'数字教室 · 随堂练习':'教师办公室 · 答疑',()=>guide.classroom(x>0))
    return offer(x<0?'光谱仪 · 实验':'工作站 · 反演',()=>guide.optics(x>0,tower.e))
  }
  return {spot,update,enter:s=>s.action(),open:guide.open}
}
