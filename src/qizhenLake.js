import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { waterWeather, weatherMirror } from './waterWeather.js'
import { plantShore } from './shoreline.js'
import { asset } from './assets.js'
import sites from './lakeSites.json' with { type: 'json' }

export async function loadLake() {
  try {
    const res = await fetch(asset('models/qizhen-lake.glb'), { signal: AbortSignal.timeout(18000) })
    if (!res.ok) throw Error(res.statusText)
    const { scene } = await new GLTFLoader(new T.LoadingManager()).parseAsync(await res.arrayBuffer(), '')
    return scene
  } catch (error) {
    console.warn('湖区模型加载失败，使用原湖岸和简易钓台', error)
    return null
  }
}

export function placeLake(scene, kit, surfaces, model) {
  for (const { x, z, yaw, zone } of sites) {
    const a = -yaw
    const dx = Math.cos(a), dz = -Math.sin(a)
    for (const side of [-1, 1])
      kit.obstacle(x + dx * side * 2.34, z + dz * side * 2.34, .18, 2.88, a, 1.04)
    if (!model) kit.box(x, .12, z, 4.94, .21, 3.22, 0x9c6a41, a)
    // Continuous deck collision prevents small gaps between individual planks.
    surfaces.add(new T.PlaneGeometry(4.94, 3.24).rotateX(-Math.PI / 2).rotateY(a).translate(x,.226,z))
    const sx = x + dx*1.82 + Math.sin(a)*1.28, sz = z + dz*1.82 + Math.cos(a)*1.28
    kit.box(sx, .72, sz, .085, 1, .085, 0x5d3922, a)
    kit.box(sx, 1.26, sz, 1.16, .47, .082, 0x134144, a)
    kit.box(sx, 1.51, sz, 1.21, .049, .127, 0xc9a473, a)
    kit.sign('垂钓 · ' + zone,
      sx + .046*Math.sin(a), 1.26, sz + .046*Math.cos(a), .98, .198, a, 'white')
    kit.obstacle(sx, sz, .14, .14, a, 1.46)
  }
  plantShore(scene)
  if (!model) return null
  const water = model.getObjectByName('QizhenWater')
  // Reflector expects a local XY plane at Z=0. Blender exports absolute
  // world positions, with UV.x carrying distance to the water's edge.
  const geo = water.geometry.translate(0,-.072,0).rotateX(Math.PI / 2)
  water.removeFromParent()
  water.material.dispose()
  for (const part of model.children) {
    part.material.dispose()
    part.material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    part.castShadow = part.receiveShadow = true
  }
  for (const side of [-1,1]) {
    for (const d of [-1,1]) kit.obstacle(258.64 + 2.16*side,193.15 + 2.16*d,.39,.39,0,3.54)
    kit.obstacle(258.64,193.15 + 2.16*side,3.94,.56,0,.61)
  }
  surfaces.add(new T.PlaneGeometry(5.64,5.64).rotateX(-Math.PI/2).translate(258.64,.145,193.15))
  scene.add(model)
  return geo
}

// World-space wave bands move independently of the mirror camera. Shore depth
// drives the change from a sandy bed to jade shallows and blue-green open water.
export function shadeLake(lake) {
  lake.name = '启真湖 · 水面'
  weatherMirror(lake)
  const mat = lake.material
  mat.vertexShader = 'varying vec3 waterPoint; varying float depthMix;\n' + mat.vertexShader.replace(
    'vUv = textureMatrix', 'waterPoint = (modelMatrix * vec4(position,1.)).xyz; depthMix = uv.x; vUv = textureMatrix')
  mat.fragmentShader = waterWeather+'varying vec3 waterPoint; varying float depthMix;\n' + mat.fragmentShader.replace(
    'vec4 base = texture2DProj( tDiffuse, vUv );', `
    vec3 drops = rainSurface(waterPoint.xz, t, distance(cameraPosition,waterPoint));
    float night = max(twilight,isNight);
    vec2 a = waterPoint.xz - vec2(.24,.137)*breezeTime;
    vec3 eye = normalize(cameraPosition - waterPoint);
    float grazing = pow(1. - clamp(eye.y, 0., 1.), 3.);
    float shallow = 1. - smoothstep(.0, .64, depthMix);
    vec2 wind = vec2(sin(a.y*1.33 + a.x*.46 - t*.65),cos(a.x*1.74 - t*.5 + sin(a.y*.9)));
    a += .24*wind + .08*sin(a.yx*vec2(4.12,2.48)+t*.46);
    float chop = sin(dot(a, vec2(2.4,1.6)) + t*1.32) * .46 +
                 sin(dot(a, vec2(3.9,-5.52)) - t*1.58) * .24;
    float fade = 1. - smoothstep(15., 62., distance(cameraPosition, waterPoint));
    float ripple = sin(a.x*6.7 + a.y*26.6 + chop*4. + 2.48*t)
                 * cos(a.y*16.3 - a.x*3.75 - t*1.66 + sin(a.x*3.6 - t));
    vec2 slope = vec2(chop*.65 + ripple*.235*fade, sin(a.y*9. + a.x*4. + chop*2. + t)*.32 + chop*.5);
    slope *= (.5+1.85*breeze)*(.68+.32*depthMix);
    slope += .84*drops.xy;
    vec3 lowSky=mix(vec3(.22,.41,.61),vec3(.54,.245,.133),horizonGlow);
    lowSky=mix(lowSky,vec3(.214,.277,.33),overcast);
    vec3 reflection = mix(lowSky*(.91-.23*slope.y),vec3(.016,.043,.083),night);
    if(mirrorWeight>.5){
      vec2 ref = vUv.xy / vUv.w + slope*vec2(.009,.0235)*(.48+.52*fade);
      reflection = mirrorSurface(tDiffuse,ref,reflection);
    }
    float rays = pow(1. - abs(sin(a.x*8.+chop*2.7+t) * cos(a.y*6.-chop*1.7-t*.5)), 9.);
    vec3 bed = mix(vec3(.012,.108,.125), vec3(.076,.26,.194), shallow);
    bed = mix(bed, vec3(.255,.256,.154),1.-smoothstep(.0,.13,depthMix));
    bed += (.022+.064*shallow*rays)*(.55+chop*.3+ripple*.35*fade);
    vec3 waterColor = mix(bed*(1.-overcast*.37), vec3(.002,.009,.019),night);
    waterColor += drops.z*mix(vec3(.38,.45,.44),vec3(.042,.065,.091),night);
    float glint = smoothstep(.87,1.21,ripple+chop*.36)*fade;
    waterColor += glint * (.15 + .18*grazing) * (1.-night*.96)*(1.-showers*.79);
    waterColor += reflection * vec3(.52,.65,.72) * (.36+.74*grazing);
    waterColor += solarPath(slope*.17,eye)*(.61+.39*fade);
    `).replace('blendOverlay( base.rgb, color )', 'waterColor')
}
