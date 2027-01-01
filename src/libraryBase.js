import { LIBRARY_RISE } from './librarySteps.js'

export const pavilionRadii = [6.05, 5.7, 5.35]
// Keep sufficient clearance between the west post and the through path at x=0.
export const pavilionX = 4.3
export function pavilionHeight(x, z) {
  const u = Math.abs(x - pavilionX), v = Math.abs(z + 5)
  // The octagon has vertices on the coordinate axes and diagonals.
  const r = Math.max(u, v) + (Math.SQRT2 - 1) * Math.min(u, v)
  let height = 0
  for (const radius of pavilionRadii) if (r <= radius) height += 0.12
  return height
}

// Looking out of the south doors, the right hand side is west (negative X).
// This entrance is at plaza level, below the library's solid western wing.
export const zhihaiDoor = {
  id: 'zhihai-library',
  name: '智海楼·图书馆侧门',
  x: -21.8, z: 34, rot: 0, d: 15.25, half: 10.6, base: 0.064, kind: 'robot',
}

export const eastDoors = [
  {kind:'maxwell', name:'麦斯威 · 图书馆一楼',z:-8.62},
  {kind:'oceanLab', name:'智海楼·东台阶入口',z:22.8},
].map(e=>({...e,id:e.kind,x:32.5,rot:Math.PI/2,base:.064,half:6.4,d:14.34,openPlan:true}))

export function underLibrary(x, z) {
  if(x>=18 && x<=32.5 && eastDoors.some(door=>Math.abs(z-door.z)<door.half+.08))return true
  const e = zhihaiDoor
  return Math.abs(x - e.x) <= e.half && z <= e.z && z >= e.z - e.d
}

export function libraryBase({ box, obstacle, sign, stone, glass, brick }) {
  const { x, z, d, half } = zhihaiDoor
  const top = LIBRARY_RISE, cream = 0xe4decf, bronze = 0xbb965d, frame = 0x2b4147
  // The exposed stone band follows all four elevations. The slab under the
  // central courtyard is continuous, including both through passages.
  box(0, top - 0.086, 0, 65, 0.172, 68, stone)
  box(-7.25, 2, -d / 2, 50.5, 4, 68 - d, stone)
  const rightEdge = x + half
  box((rightEdge + 18) / 2, 2, z - d / 2, 18 - rightEdge, 4, d, stone)
  // Ground-floor doors sit under the reading wing, either side of the east stair.
  for(const [lo,hi] of [[-34,-15.02],[-2.22,16.4],[29.2,34]]){
    box(25.25,2,(lo+hi)/2,14.5,4,hi-lo,stone)
    if(lo<0 && hi>0){
      obstacle(25.25,-1.05,14.5,2.34,0,4)
      obstacle(25.25,12.64,14.5,7.52,0,4)
    }else obstacle(25.25,(lo+hi)/2,14.5,hi-lo,0,4)
  }
  obstacle(14.28,24,7.44,20,0,38)
  for(const e of eastDoors){
    box(33.52,3.88,e.z,2.71,.145,13,frame)
    box(34.89,3.91,e.z,.07,.19,13.1,bronze)
    box(34.89,3.61,e.z,.095,.75,5.88,e.kind==='maxwell'?0x673832:0x164957)
    sign(e.kind==='maxwell'?'麦斯威咖啡':'智海楼',34.95,3.62,e.z,4.37,.595,Math.PI/2,'white')
    for(let i=-4;i<=4;i++)box(33.64,3.78,e.z+i*1.39,1.34,.035,.06,0xffefc1)
    for(const s of [-1,1]){
      box(32.65,2,e.z+s*6.37,.35,4,.2,bronze)
      box(32.9,1.99,e.z+s*2.29,.14,1.49,.14,0xffdc93)
    }
  }
  box(-32.45, 2, z - d / 2, 0.1, 4, d, stone)
  // Only the area behind and beside the lower rooms is solid at ground level.
  obstacle(x, z - d - 2.36, 21.4, 4.72, 0, 39)
  for (const edge of [x - half, rightEdge]) obstacle(edge, z - d / 2, 0.14, d, 0, 39)
  for (const s of [-1, 1]) {
    for (const [y, h, extra, mat] of [[0.26, 0.52, 0.17, 0x7b7770], [3.86, 0.22, 0.25, cream], [4.08, 0.23, 0.48, stone]]) {
      if(s<0||y>3)box(s * (32.5 + extra / 2), y, 0, extra, h, 68, mat)
      box(0, y, -34 - extra / 2, 65, h, extra, mat)
      if (s > 0) box(21.9, y, 34 + extra / 2, 21.3, h, extra, mat)
    }
    for (let i = -7; i <= 7; i++) {
      if(s<0||!eastDoors.some(e=>Math.abs(e.z-i*4.4)<6.4))box(s * 32.6, 2.12, i * 4.4, 0.25, 3.8, 0.33, cream)
      box(i * 4.4, 2.12, -34.1, 0.33, 3.8, 0.25, cream)
    }
  }
  // Deep windows in the east wing and a covered, glazed entrance in the west.
  for (let i = 0; i < 5; i++) {
    const u = 13.62 + i * 4.08
    box(u, 2.14, 34.1, 3.52, 2.45, 0.26, frame)
    box(u, 2.14, 34.24, 3.32, 2.24, 0.059, glass)
    box(u, 0.91, 34.22, 3.64, 0.12, 0.48, cream)
    for (const s of [-1, 1]) box(u + s * 0.55, 2.14, 34.31, 0.057, 2.32, 0.08, frame)
  }
  box(x, 3.83, 35.54, 21.2, 0.42, 3.55, frame)
  box(x, 4.076, 35.57, 21.34, 0.11, 3.72, cream)
  box(x, 3.63, 37.32, 21.22, 0.047, 0.075, bronze)
  box(x, 3.72, 37.365, 9.1, 0.92, 0.16, 0x134457)
  sign('智海楼', x, 3.73, 37.46, 4.26, 0.74, 0, 'gold')
  for (const s of [-1, 1]) {
    for (const u of [5.16, 9.86]) {
      const px = x + s * u
      box(px, 1.82, 36.54, 0.58, 3.64, 0.65, brick)
      box(px, 0.29, 36.54, 0.72, 0.58, 0.78, stone)
      box(px, 3.44, 36.54, 0.76, 0.25, 0.81, cream)
      box(px, 2.39, 36.88, 0.16, 0.6, 0.09, 0xffdfa9)
      obstacle(px, 36.54, 0.7, 0.78, 0, 3.64)
    }
    for (let i = 0; i < 4; i++) box(x + s * (1.2 + i * 2.3), 3.61, 35.7, 0.55, 0.04, 0.21, 0xffefc6)
  }
  // A two-sided sign is legible both from the plaza and at the bottom landing.
  box(-13.2, 1.29, 49.1, 0.11, 2.58, 0.11, frame)
  box(-13.2, 2.18, 49.1, 3.25, 0.73, 0.13, 0x144960)
  sign('智海楼 ↖', -13.2, 2.18, 49.18, 2.72, 0.47, 0, 'white')
  sign('智海楼 ↗', -13.2, 2.18, 49.02, 2.72, 0.47, Math.PI, 'white')
  obstacle(-13.2, 49.1, 0.18, 0.18, 0, 2.58)
}
