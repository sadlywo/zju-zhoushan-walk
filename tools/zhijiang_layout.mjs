// Numeric snapshot for Blender. Use the same coordinates and elevations as
// the live scene without embedding a second plan in the project.
import { MathUtils } from 'three'
import { random } from '../src/kit.js'
import { inside } from '../src/grounds.js'
import { edgeDistance, segmentDistance } from '../src/branches/campus.js'
import { zhijiang, angle, axis, uv, bridgeUV, terrace } from '../src/branches/zhijiang.js'
import { land, stair } from '../src/branches/zhijiangTerrain.js'

const { data, landmarks } = zhijiang
const shore = data.water[0].points
function samples(first, ...intervals) {
  const out = []
  for (const [last, step] of intervals) {
    for (let a = first; a < last; a += step) out.push(a)
    first = last
  }
  return [...out, first]
}
const us = samples(-855, [-700, 10], [-210, 6], [-12, 2], [12, 1], [96, 3], [150, .75], [366, 4], [590, 10])
const vs = samples(-515, [-256, 9], [-140, 4], [-54, .75], [10, 3], [80, 1], [155, 4])
const heights = vs.map(v => us.map(u => {
  const [x,z] = axis(u,v)
  let y = land(x,z)
  if (u>92 && u<145 && v>-140 && v<-53) {
    const dist = edgeDistance(x,z,shore) * (inside(x,z,shore) ? 1 : -1)
    y -= 3.25*MathUtils.smoothstep(dist,-1.6,.42)
  }
  if (Math.abs(u)<=3.5 && v>=12 && v<=60) y -= .64
  return y
}))

const steps = []
for (let flight=0; flight<4; flight++) for (let i=0; i<=18; i++) {
  const d = i===18 ? 2 : 10/18
  const v = 12+flight*12+i*10/18+d/2
  steps.push([v,stair(v),d,i%6===0])
}
const buildings = data.buildings.map(b => {
  const heights = [land(b.x,b.z), ...b.points.map(p => land(...p))]
  return { ...b, base:Math.max(...heights), low:Math.min(...heights) }
})

// Resample both shoulders, including the sloped access route from the gate.
const segments = []
const roads = data.roads.map(r => {
  const strips = []
  for (let i=1; i<r.points.length; i++) {
    const a=r.points[i-1], b=r.points[i]
    segments.push([a,b,r.width/2])
    const dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz)
    if (len<.01) continue
    const n=Math.ceil(len/1.5)
    let part=[]
    for (let j=0; j<=n; j++) {
      const x=a[0]+dx*j/n, z=a[1]+dz*j/n
      const [u,v]=uv(x,z), [s,t]=bridgeUV(x,z)
      if (Math.abs(u)<3.5 && v>12 && v<60 || Math.abs(s)<10.45 && Math.abs(t)<1.2) {
        if (part.length>1) strips.push(part)
        part=[]
        continue
      }
      part.push([-1,0,1].map(k=>{
        const X=x+k*r.width*dz/(len*2), Z=z-k*r.width*dx/(len*2)
        return [X,-Z,land(X,Z)]
      }))
    }
    if (part.length>1) strips.push(part)
  }
  return {name:r.name, role:r.role, strips}
})

const rand=random(1919), trees=[]
const clear = [...buildings,...data.green,...data.parking,...data.sports]
for(let a=-825; a<570; a+=9.8) for(let b=-490; b<83; b+=9.8) {
  const u=a+rand()*8.5,v=b+rand()*8.5
  const [x,z]=axis(u,v)
  const campus=inside(x,z,data.boundary)
  if (!campus && v>5 || Math.abs(u)<11 && v>-105 || Math.abs(u+110)<23 && v>56) continue
  if (clear.some(p=>Math.abs(x-p.x)+Math.abs(z-p.z)<p.w+p.d+12 &&
    (inside(x,z,p.points) || edgeDistance(x,z,p.points)<4))) continue
  if (inside(x,z,shore) || edgeDistance(x,z,shore)<2.5) continue
  if (segments.some(([a,b,w])=>segmentDistance(x,z,a,b)<w+2.2)) continue
  const height = campus ? 7+rand()*7 : 11+rand()*9
  trees.push([x,-z,land(x,z),height])
}
const plan = { angle, origin:axis(0,0), terrace, us,vs,heights,steps,landmarks,
  buildings, roads, trees, shore, river:data.river, sports:data.sports,
  parking:data.parking.map(p => ({...p,base:land(p.x,p.z)})) }
process.stdout.write(JSON.stringify(plan, (_,v)=>typeof v==='number'?Math.round(v*10000)/10000:v))
