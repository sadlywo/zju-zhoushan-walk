import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { inside, makeSurfaceIndex } from '../src/grounds.js'
import { moveWithCollisions } from '../src/walker.js'
import { placeLake } from '../src/qizhenLake.js'
import { onWater } from '../src/kayak.js'
import campus from '../src/osm.json' with { type: 'json' }
import sites from '../src/lakeSites.json' with { type: 'json' }
import { zones } from '../src/angling.js'

const outline = campus.water[0].points

async function build() {
  const bytes = await readFile(new URL('../public/models/qizhen-lake.glb', import.meta.url))
  const { scene: model } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
  const walls = []
  const kit = { sign() {}, box() {}, obstacle(x,z,w,d,rot,h) { walls.push({ x,z,w,d,rot,h }) } }
  const index = makeSurfaceIndex()
  const surface = placeLake(new Scene(),kit,index,model)
  return { surface, model, walls, index }
}

test('Blender 湖面三角网覆盖原湖岸，深度属性、荷花、钓台与亭子均可读取', async () => {
  const { surface, model } = await build()
  for (const id of ['Granite_revetment','Water_lilies','Lotus_and_buds','Fishing_platforms','Marine_hardware','Waterside_pavilion']) {
    assert(model.getObjectByName(id).geometry.attributes.color.count>0)
  }
  const { position,uv } = surface.attributes
  const ids = surface.index.array
  let area = 0, shallow = 0, deep = 0
  for (let i=0; i<ids.length; i+=3) {
    const [a,b,c] = [0,1,2].map(j => new Vector3().fromBufferAttribute(position,ids[i+j]))
    const center = a.clone().add(b).add(c).divideScalar(3)
    assert(Math.abs(center.z)<.0001 && inside(center.x,-center.y,outline))
    const normal = b.sub(a).cross(c.sub(a))
    assert(normal.z>0)
    area += normal.z*.5
    if (uv.getX(ids[i])<.04) shallow++
    if (uv.getX(ids[i])>.96) deep++
  }
  const surveyedArea = Math.abs(outline.reduce((sum,[x,z],i) => {
    const [a,b]=outline[(i+1)%outline.length]
    return sum+x*b-z*a
  },0))*.5
  assert(Math.abs(area-surveyedArea)<.01)
  assert(shallow>0 && deep>0)
})

test('钓台能进出，抛投和遛鱼范围始终在水域内', async () => {
  const { walls, index } = await build()
  assert.deepEqual(sites.map(s=>s.zone), zones)
  for (const { x,z,yaw,name } of sites) {
    assert(!inside(x,z,outline))
    assert(Math.abs(index.height(x,z)-.226)<.001)
    const s=Math.sin(yaw), c=Math.cos(yaw)
    const p=new Vector3(x-2.5*s,0,z+2.5*c)
    moveWithCollisions(p,2.5*s,-2.5*c,walls)
    assert(Math.hypot(p.x-x,p.z-z)<.01,name)
    for (let d=1.4;d<=15;d+=.1) for (const side of [-1.7,0,1.7]) {
      const u=x+(d+1.67)*s+side*c, v=z-(d+1.67)*c+side*s
      assert(inside(u,v,outline),name)
      if (d>=4.5) assert(onWater(u,v),name)
    }
  }
})
