import * as T from 'three'
import { climate } from './nature.js'
import { random } from './kit.js'

export const broadleafFamilies = ['camphor', 'autumn', 'willow', 'shrub']

// Colours stay in linear light. Species share a vertex program and atlas,
// but a branch's age stays fixed even as its matrix moves between LOD slots.
export function leafCycle(kind) {
  if (kind === 'broadleaf') {
    const families = broadleafFamilies.map(leafCycle)
    const choose = (key) => families.map((f,i) => f[key] ? `if(crownType==${i}.){${f[key]}}` : '').join('\n')
    return { tint: choose('tint'), drop: choose('drop') }
  }
  const deciduous = ['autumn', 'ginkgo', 'willow'].includes(kind)
  const crimson = kind === 'autumn'
  const yellow = kind === 'ginkgo'
  const spring =
    crimson || kind === 'camphor'
      ? `float blooms=${crimson ? '1.' : 'step(.735,plant)'};
       vec3 flower=mix(vec3(1.02,.64,.66),vec3(1.20,.32,.48),shoot);
       vColor.rgb=mix(vColor.rgb*vec3(1.12,1.12,.74),flower*color.rgb,blooms*(.42+.58*smoothstep(.02,.49,shoot)));`
      : 'vColor.rgb*=vec3(1.31,1.19,.81);'
  const autumn =
    crimson || yellow
      ? 'vColor.rgb*=vec3(1.16,.88,.56);'
      : kind === 'grass'
        ? 'vColor.rgb*=vec3(1.14,.80,.62);'
        : kind === 'pine' || kind === 'palm'
          ? 'vColor.rgb*=vec3(.89,.86,.92);'
          : `float change=smoothstep(.44,.95,plant+.31*shoot);
       vColor.rgb=mix(vColor.rgb*vec3(1.25,.85,.69),color.rgb*mix(vec3(.72,.24,.046),vec3(.89,.127,.028),plant),change*.91);`
  return {
    // Suppress each whole spray, never just part of a triangle. The same
    // test runs in the depth pass so bare branches cast the right shadow.
    drop: deciduous ? `if(seasonTurn>2.5 && branchAge<${crimson || yellow ? '.81' : '.64'})transformed=vec3(0.);` : '',
    tint: `
      float plant=fract(dot(fract(instanceMatrix[3].xz*vec2(.432,.638)),vec2(37.18,12.7)));
      float shoot=fract(plant+branchAge);
      ${crimson || yellow ? 'if(seasonTurn<1.5)vColor.rgb=color.rgb*mix(vec3(.17,.36,.06),vec3(.35,.53,.091),shoot);' : ''}
      if(seasonTurn<.5){${spring}}
      else if(seasonTurn<1.5){vColor.rgb*=vec3(.81,.98,.84);}
      else if(seasonTurn<2.5){${autumn}}
      else{
        vColor.rgb=mix(vColor.rgb*vec3(.73,.68,.69),color.rgb*vec3(.32,.25,.145),${deciduous || kind === 'grass' ? '.74' : '.23'});
        float frost=snow*smoothstep(.1,.84,shoot*.58+uv.y*.45+position.y*.16);
        vColor.rgb=mix(vColor.rgb,vec3(.76,.85,.95)*color.rgb,frost);
      }
    `,
  }
}

// Clumps of longer/cut grass interrupt the underlying repeated texture.
// Derive both scales and winter accumulation from the same tile samples.
export function seasonalGround(scene, mat, ridge = false) {
  mat.customProgramCacheKey = () => (ridge ? 'season-ridge' : 'season-lawn')
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, climate(scene))
    shader.fragmentShader =
      'uniform float seasonTurn,showers,snow,detailTier;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec3 fleck=texture2D(map,vMapUv*.153+vec2(.108,.57)).rgb;
      float tuft=smoothstep(.035,.26,dot(fleck,vec3(.34,.51,.15)));
      diffuseColor.rgb*=mix(vec3(.89,.88,.86),vec3(1.28,1.18,1.07),tuft);
      if(seasonTurn<.5)diffuseColor.rgb*=vec3(1.15,1.17,1.);
      else if(seasonTurn>2.5){
        diffuseColor.rgb*=vec3(1.37,.91,1.14);
        float cover=smoothstep(.12,1.,tuft*.41+snow*.83);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.75,.83)*(.67+.33*tuft),cover*snow);
      }
      else if(seasonTurn>1.5)diffuseColor.rgb*=vec3(${ridge ? '1.28,.87,.71' : '1.38,.89,.76'});
      diffuseColor.rgb*=1.-.23*showers;
    `,
      )
  }
  return mat
}

// The tree's transform carries the effect with it, including terrain height.
// Draw only the compact slot list already maintained by createLandscape.
export function meadow(wind) {
  const geo = new T.BufferGeometry()
  const positions = [],
    uvs = [],
    indices = []
  const rand = random(42109)
  for (let i = 0; i < 15; i++) {
    const a = rand() * 2 * Math.PI,
      radius = 0.075 + 0.225 * rand(),
      seed = rand()
    for (let j = 0; j < 4; j++) {
      positions.push(Math.cos(a) * radius, seed, Math.sin(a) * radius)
      uvs.push(j % 2, j >> 1)
    }
    const v = 4 * i
    indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  const mat = new T.ShaderMaterial({
    uniforms: wind,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    side: T.DoubleSide,
    vertexShader: `
      uniform float seasonTurn,elapsed,breezeTime,breeze,twilight,showers;
      varying vec2 alignLeaf;
      varying vec4 hue;
      varying float shine;
      void main(){
        float seed=position.y;
        float t=elapsed*(.13+.072*seed);
        float age=fract(seed+t);
        float shake=seed*42.+breezeTime*(.74+seed);
        float moving=smoothstep(.0,.22,age)*(1.-smoothstep(.91,1.,age));
        vec4 p=instanceMatrix*vec4(position.x,(1.-age)*.72+.017,position.z,1.);
        p.xz+=vec2(age*(.65+3.1*breeze)+sin(shake*2.)*.37,.25*cos(shake*1.36)+age*breeze);
        float turn=shake+age;
        float size=.086;
        shine=0.;
        vec3 color=mix(vec3(.96,.63,.051),vec3(.86,.174,.021),seed);
        if(seasonTurn<.5){color=mix(vec3(1.,.77,.82),vec3(1.14,.41,.54),seed);size=.057;}
        else if(seasonTurn<1.5){
          p.y=instanceMatrix[3].y+.73+.41*cos(shake*.64)+seed*.52;
          p.xz-=vec2(age*(.65+3.1*breeze),age*breeze);
          color=vec3(1.49,1.85,.087);
          shine=1.;
          moving=twilight*(.71+.29*sin(shake*2.))*(1.-showers);
          size=.148;
        }
        vec4 v=viewMatrix*p;
        vec2 q=uv*2.-1.;
        alignLeaf=q;
        if(shine<.5){
          q.x*=.59+.29*cos(shake*3.);
          color*=1.-.81*twilight;
        }
        v.xy+=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q*size;
        hue=vec4(color,moving*(1.-smoothstep(13.,32.,-v.z))*step(.2,instanceMatrix[1].y));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec2 alignLeaf;
      varying vec4 hue;
      varying float shine;
      void main(){
        float r=length(alignLeaf);
        float a=shine>.5?exp(-r*r*5.):1.-smoothstep(.76,.96,r+.29*abs(alignLeaf.x*alignLeaf.y));
        gl_FragColor=vec4(hue.rgb,hue.a*a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  return { geo, mat }
}

export function flurries(scene) {
  const u = climate(scene)
  const geo = new T.BufferGeometry()
  const rand = random(1443),
    count = 3300
  const xyz = new Float32Array(count * 3)
  for (let i = 0; i < xyz.length; i++) xyz[i] = rand()
  geo.setAttribute('position', new T.BufferAttribute(xyz, 3))
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float elapsed,breezeTime,breeze,twilight;
      varying float alpha;
      void main(){
        vec3 volume=vec3(32.,24.,32.);
        float wave=position.z*73.+breezeTime;
        vec3 drift=vec3(1.47*breezeTime+sin(wave)*.62,-elapsed*(1.03+position.y*.62),.67*breezeTime+cos(wave*.86)*.54);
        vec3 p=(fract(position+(drift-cameraPosition)/volume)-.5)*volume;
        float d=length(p);
        alpha=(1.-smoothstep(10.,16.,d))*smoothstep(.44,1.6,d)*(.87-.5*twilight);
        gl_PointSize=clamp((11.+13.*position.x)/max(.1,d),1.8,8.);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        gl_FragColor=vec4(.85,.94,.995,alpha*(1.-smoothstep(.15,.49,length(gl_PointCoord-.5))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Points(geo, mat)
  mesh.name = '舟山 / 冬雪'
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  return (outdoors, q) => {
    mesh.visible = outdoors && u.snow.value > 0.016
    geo.setDrawRange(0, Math.floor(count * u.snow.value * [0.18, 0.42, 0.72, 1][q]))
  }
}
