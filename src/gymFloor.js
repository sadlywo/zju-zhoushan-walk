import { gym } from './gym.js'
import { exercises } from './trainingProgram.js'

export const stations = [
  ...[-5, -10, -15].map((x, i) => ({ x, id: 'pingpong', name: '乒乓球 · 0' + (i + 1) + ' 台' })),
  ...Object.entries(exercises).map(([id, {x, name}]) => ({ id, x, name })),
].map(s => ({ ...s, z: -9.5, stand: -6.95 }))

export function closestStation(room) {
  if (room?.e.gym && room.z > -4.7 && room.z < -.35 && Math.abs(room.x)>11) {
    return room.x<0 ? {id:'billiards',name:'进入台球室'} : {id:'swim',name:'进入游泳馆'}
  }
  if (!room?.e.gym || room.z < -14.8 || room.z > -5.75) return
  let closest, distance = 2.32
  for (const s of stations) {
    const dx = Math.abs(room.x - s.x)
    if (dx < distance && Math.abs(room.z - s.z) < 3.54) {
      closest = s
      distance = dx
    }
  }
  return closest
}

// Open on both sides of the stair core. Keep the entire window-side lane free.
export function groundFloor({box:b, obstacle:hit}, m, label) {
  const ink = 0x183751, teal = 0x147779, orange = 0xe39a4a, birch = 0xc5996d
  const width = gym.half - 2.4, mid = (gym.half + 2.4)/2
  for (const s of [-1,1]) {
    const x = s*mid, accent = s<0 ? teal : orange
    b(x,1.94,-15.14,width,3.88,.2,ink)
    hit(x,-15.14,width,.2,0,3.88)
    b(s*2.31,1.935,-10.1,.18,3.87,10.3,m.plaster)
    b(s*2.425,1.39,-10.1,.055,2.78,10.2,ink)
    b(s*2.46,2.77,-10.1,.04,.1,10.2,accent)
    b(x,.008,-9.92,width-.22,.016,10.3,s<0 ? 0x358487 : 0x394855)
    for (let i=0; i<43; i++) {
      const u = (2.56 + i*.39)*s
      b(u,2.04,-15.005,.135,3.65,.08,i%4 ? 0x304d63 : birch)
    }
    for (let i=0; i<3; i++) {
      const v=-6-i*3.6
      b(x,3.76,v,width,.16,.2,ink)
      for (const station of stations) {
        if (Math.sign(station.x) === s) b(station.x,3.664,v,s<0?4.12:3.12,.05,.23,m.lit)
      }
    }
    for (const u of [4.8,10,15.2]) {
      b(s*u,3.75,-2.5,4.32,.065,.18,m.lit)
      for (let j=-2;j<=2;j++) b(s*u+j*.34,3.68,-1.43,.095,.27,2.74,birch)
    }
    b(x,.022,-4.77,width-.2,.01,.09,accent)
    b(x,.012,-3.88,width-.2,.01,.044,ink)
    for (let i=0;i<16;i++) b(s*(3.25+i),.016,-4.04,.043,.012,i%5 ? .28 : .53,ink)
    const title = s<0 ? '←   乒乓球馆' : '健身房   →'
    label(s*5.13,3.21,-4.91,5.3,.84,title,s<0?'TABLE TENNIS   /   01 – 03':'STRENGTH   /   01 – 04',0,s<0?teal:ink)
    for (const u of [3.1,7.1]) b(s*u,3.71,-4.94,.036,.38,.036,ink)
    // Timber slat benches and a row of ventilated storage lockers against the end walls.
    for (let i=0;i<9;i++) {
      const z=-12.88+i*.51
      b(18.83*s,1.16,z,.67,2.2,.498,ink)
      for (const h of [.64,1.71]) {
        b(18.48*s,h,z,.055,1.032,.475,i%3?0x5d8194:0x426579)
        b(18.44*s,h,z+.13,.05,.096,.052,orange)
        for (let j=0;j<3;j++) b(18.44*s,h+.25+j*.045,z,.04,.022,.23,ink)
      }
    }
    hit(18.85*s,-10.84,.92,4.7,0,2.3)
    for (const j of [-1,1]) b(18.73*s,.21,-5.68+j*1.05,.5,.42,.1,ink)
    for (let j=-1;j<=1;j++) b(18.73*s+j*.185,.465,-5.68,.171,.09,2.7,birch)
    hit(18.73*s,-5.68,.6,2.7,0,.52)
    // Access to the two halls under the basketball court. The doors stay
    // flush with the side walls to preserve the continuous lobby aisle.
    const angle=-s*Math.PI/2, sign=s<0?'台球室':'游泳馆', en=s<0?'BILLIARDS':'25 M   /   SWIMMING'
    label(10.48*s,3.12,-3.5,4.86,.77,s<0?'←  台球室':'游泳馆  →',en,0,ink)
    for(const dx of [-1.8,1.8]) b(10.48*s+dx,3.67,-3.53,.028,.36,.03,ink)
    b(s*19.27,1.41,-2.33,.13,2.82,2.98,ink)
    label(s*19.18,3.11,-2.33,3.06,.66,sign,en,angle,teal)
    for(const j of [-1,1]){
      const z=-2.33+j*.695
      b(s*19.17,1.37,z,.06,2.69,1.344,accent)
      b(s*19.13,1.72,z,.043,1.566,1.17,m.frost)
      b(s*19.08,.954,z,.035,.118,1.17,ink)
      b(s*19.048,1.157,z-j*.508,.087,.448,.042,birch)
      b(s*19.113,.194,z,.04,.207,1.19,ink)
    }
    for(let i=0;i<5;i++)for(const j of [-1,1])b(s*(9.71+i*1.8),.015,-2.36+.236*j,.11,.011,.66,accent,-s*j*.675)
  }
  for (const {x,z,id,name} of stations) {
    const table=id==='pingpong'
    const signWidth = table ? 3.95 : 3.34
    label(x,2.61,-14.91,signWidth,1.02,name, table ? 'TABLE TENNIS' :
      {bench:'BENCH PRESS',deadlift:'DEADLIFT',row:'ALTERNATING ROW',squat:'BACK SQUAT'}[id],0, table ? teal : ink)
    b(x,1.94,-14.935,signWidth,.039,.1,table ? 0x6ed7c7 : orange)
    if (table) {
      hit(x,z,1.57,2.76,0,.84)
      hit(x,z,1.88,.072,0,.93)
      for (const s of [-1,1]) {
        b(x+s*2.07,.018,z,.035,.003,8.55,0xe8ffff)
        b(x,.018,z+s*4.265,4.16,.003,.035,0xe8ffff)
      }
    } else {
      for (const s of [-1,1]) b(x+s*1.7,.021,z,.027,.003,3.94,orange)
      if (id==='bench') {
        hit(x,z-.45,2.4,1.15,0,1.44)
        hit(x,z+.55,.65,1.2,0,.53)
      } else if (id==='squat') hit(x,z-.27,2.3,1.6,0,2.11)
      else hit(x,z,2.4,.65,0,.5)
    }
  }
}
