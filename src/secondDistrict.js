import * as T from 'three'
import { PI } from './kit.js'
import { plaque, table } from './secondInteriors.js'
import { coastlineAt, quayAngle, worldPoint } from './harbor.js'

const oak = 0xb37c50, cream = 0xf2e9d6, slate = 0x263e47, navy = 0x155568
const lit = new T.MeshBasicMaterial({ color: 0xffe4af })
const glass = new T.MeshPhongMaterial({ color: 0xadd4dc, transparent: true, opacity: .26, depthWrite: false })
export const shops = [
  ['潮汐食堂', 'FISH & RICE', '#973d28', [['黄鱼面', 15, 42], ['带鱼饭', 18, 53]]],
  ['海风便利', 'DAILY GOODS', '#126b66', [['海苔饭团', 6, 17], ['青柠汽水', 4, 8]]],
  ['港湾面包房', 'FRESH BAKERY', '#8c5429', [['红豆吐司', 8, 18], ['海盐卷', 5, 12]]],
  ['岛屿书茶', 'BOOKS & TEA', '#1c4565', [['冷泡龙井', 9, 12], ['桂花奶茶', 12, 21]]],
]
export const shopEntry = i => ({x:158 + 16*i, z:357, rot:PI, base:.04, name:shops[i][0]})
export const westernQuay = (u,v) => {
  const [x,z] = worldPoint(u,v)
  return {x,z,rot:quayAngle,base:0}
}

export function storefront(k, put, i) {
  const [name, english, color] = shops[i]
  const paint = new T.Color(color).getHex()
  const B = k.box
  function solid(x,z,w,d,h,c) {
    B(x,h/2,z,w,h,d,c)
    k.obstacle(x,z,w,d,0,h)
  }
  B(0,-.045,-5.03,15.987,.087,22,0xc2b9ab)
  solid(0,-12.42,14,.24,4.91,cream)
  B(0,4.989,-6.176,14.369,.268,13.026,slate)
  B(0,4.56,-6.108,13.75,.21,12.3,cream)
  for(const s of [-1,1]) {
    solid(s*6.86,-6.21,.28,12.48,4.93,cream)
    solid(s*4.03,0,5.61,.692,.571,paint)
    B(s*4.03,1.853,0,5.61,2.606,.048,glass)
    k.obstacle(s*4.03,0,5.61,.15,0,3.17)
    for(let j=0;j<5;j++) B(s*(1.228+j*1.389),1.563,0,.084,3.164,.147,slate)
    for(let j=0;j<5;j++) {
      const z=-1.32-j*2.359
      B(s*3.574,4.32,z,5.32,.088,.142,lit)
      B(s*6.684,1.79,z,.14,3.563,.129,oak)
    }
    B(s*6.726,1.969,.567,.298,3.95,1.127,slate)
    for(let j=0;j<12;j++) {
      const x=s*(.278+j*.556), c=j%2?paint:cream
      B(x,3.282,.837,.557,.127,1.839,c)
      B(x,3.121,1.69,.556,.314,.106,c)
    }
  }
  B(0,4.132,.011,13.488,1.751,.273,paint)
  plaque(k,0,4.127,.16,8.432,1.39,name,english,0,color)
  B(0,4.787,.691,13.643,.109,.097,lit)
  B(0,6.337,-6.326,13.851,2.602,11.932,0xd6caba)
  B(0,6.414,-.313,13.272,1.538,.188,slate)
  for(let j=-5;j<=5;j++) B(j*1.171,6.418,-.198,.096,1.644,.158,cream)
  B(0,7.725,-6.176,14.265,.167,12.612,slate)
  solid(0,-9.464,7.214,1.029,.987,oak)
  plaque(k,0,2.653,-12.284,5.055,1.294,name,shops[i][3].map(([label,price])=>label+'  ¥'+price).join('     /     '),0,color)
  B(.196,1.178,-9.466,.144,.406,.127,slate)
  B(.196,1.367,-9.458,.642,.413,.068,slate)
  B(.196,1.365,-9.416,.572,.342,.026,0x60a6ae)
  for(let j=-2;j<=2;j++) {
    B(j*1.373,3.799,-9.25,.023,1.292,.023,slate)
    k.cylinder(j*1.373,3.105,-9.25,.078,.234,.215,paint)
    k.cylinder(j*1.373,3.016,-9.25,.192,.203,.059,lit)
  }
  if(i===1 || i===2) {
    for(const s of [-1,1]) {
      for(let j=0;j<3;j++){
        put('Fridge',s*6.256,0,-10.764+j*2.005,-s*PI/2)
        k.obstacle(s*6.256,-10.764+j*2.005,1.159,1.944,0,2.237)
      }
      const x=s*3.354
      for(let j=0;j<4;j++) {
        B(x,.231+.382*j,-4,2.934,.049,.817,slate)
        for(let n=0;n<10;n++){
          const c=i===1?[0xd89048,0x8bcfbe,0xa54530,navy][(j+Math.floor(n/3))%4]:[0xdaa36d,0xeeb976,0xaf6039,0xf3d194][j]
          if(i===1) B(x-1.276+n*.281,.391+.382*j,-3.85,.251,.284,.307,c)
          else k.cylinder(x-1.276+n*.281,.323+.382*j,-3.977,.093,.138,.141,c,10)
        }
      }
      for(const d of [-1,1]) B(x+d*1.454,.788,-4,.076,1.577,.814,oak)
      k.obstacle(x,-4,2.959,.83,0,1.577)
    }
  } else {
    for(const s of [-1,1]){
      for(let j=0;j<3;j++)table(k,s*3.268,-2.072-j*2.329,2.341,2)
      if(i===3) for(let j=0;j<3;j++){
        put('Stacks',s*6.361,0,-2.697-j*2.649,-s*PI/2)
        k.obstacle(s*6.361,-2.697-j*2.649,.54,2.57,0,2.387)
      }
      else {
        for(let j=0;j<3;j++){
          const x=s*(1.32+j*.737)
          k.cylinder(x,1.028,-9.363,.264,.196,.097,cream)
          k.cylinder(x,1.096,-9.363,.124,.232,.078,j===1?0x678649:0xd58a39)
        }
      }
    }
  }
}

export function quayside(k, put) {
  for (const [x,z,a] of [[-131.1,-14.103,PI/2],[-151.3,-14.103,-PI/2]]) {
    put('Launch',x,-.86,z,a)
    for(const s of [-1,1]) {
      k.cylinder(x+s*5.166,.274,-10.657,.105,.114,.293,slate)
      k.cylinder(x+s*5.166,.44,-10.657,.141,.141,.057,0xf7ad42)
      k.box(x+s*5.166,.273,-11.199,.031,.029,1.08,cream)
    }
  }
  put('HarbourCrane',-154.912,.131,-8.066,PI)
  k.obstacle(-154.912,-8.066,2.847,2.881,0,3.357)
  for(let i=0;i<36;i++)k.box(-158.504+i,.14,-4.549,.974,.031,.371,i%2?0xeca938:slate)
  for(let i=0;i<71;i++) {
    const u=-45-i*5.68, v=coastlineAt(u)
    if(Math.abs(u+141)<4)continue
    for(let j=0;j<5;j++){
      const a=.48*Math.sin(u+j)
      k.box(u+j*1.193,-.284,v+.222,.86,.725+.422*Math.abs(a),1.499,0x788485,a)
    }
    k.box(u,.723,v-2.189,5.753,.084,.107,slate)
    k.box(u,.391,v-2.189,5.753,.042,.054,slate)
    k.box(u,.387,v-2.189,.081,.761,.077,slate)
  }
  for(const u of [-39,-44]){
    const v=coastlineAt(u)
    k.box(u,-.017,v-8,5.178,.112,8.498,0x555c61)
    k.box(u,.048,v-8,2.473,.011,.142,cream)
  }
  for(const u of [-42,-136,-399]){
    const v=coastlineAt(u)-15.302
    for(const s of [-1,1]) k.box(u+s*1.118,1.6,v,.11,3.2,.112,slate)
    plaque(k,u,2.827,v+.073,3.967,1.16,'←  滨海公路     /     惠民桥  →','西码头  ·  观景步道')
  }
}
