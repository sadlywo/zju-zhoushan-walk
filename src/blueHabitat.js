import * as T from 'three'
import { parts } from './blueModels.js'
import { random } from './kit.js'
import { terrainHeight } from './blueMission.js'
const { PI, cos, sin, sqrt } = Math

const uniforms = /* glsl */ `
uniform float t,level;
uniform vec3 haze;
uniform float attenuation;
uniform vec3 shadowPoint;
varying vec3 localField;
float hash(vec2 p) {
 vec3 r=fract(p.xyx*vec3(.123,.272,.331));
 r+=dot(r,r.yzx+13.7);
 return fract((r.x+r.y)*r.z);
}
float noiseAt(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
`

export function paint(u, water, bed = false) {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: bed ? 3 : 19,
    specular: bed ? 0x151c19 : 0x465857,
    fog: false,
  })
  material.customProgramCacheKey = () => 'field-' + water + '-' + bed
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader =
      'varying vec3 localField;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
       vec4 point=vec4(transformed,1.);
       #ifdef USE_INSTANCING
        point=instanceMatrix*point;
       #endif
       localField=(modelMatrix*point).xyz;`,
      )
    shader.fragmentShader =
      uniforms +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec2 p=localField.xz;
     ${
       bed
         ? `
      vec2 under=(shadowPoint.xz-p)*vec2(1.35,.93);
      float shadow=exp(-4.7*dot(under,under)/max(.6,1.+shadowPoint.y-localField.y));
      outgoingLight*=1.-.46*shadow*exp(-.392*abs(shadowPoint.y-localField.y));
      float grain=hash(floor(p*99.));
      float dots=noiseAt(p*2.3);
      float stria=sin(p.y*28.+dots*2.7+p.x*2.9+sin(p.x*.83+p.y*.55)*5.);
      outgoingLight*=.77+.39*grain+.15*dots+.061*stria;
     `
         : ''
     }
     ${
       water
         ? `
       vec2 w=p+localField.y*.6;
       vec2 d=w*1.75+.22*sin(4.5*w.yx+t)+.13*cos(w*3.1-t*.78);
       float a=sin(d.x*1.41+.91*t)+cos(d.y*1.01-.38*t)+.53*sin(d.x*3.42+d.y*1.13+.52*t);
       float caustic=exp(-abs(a)*11.);
       float rays=pow(.48+.46*sin(w.x*.58+w.y*.28+t*.42),7.);
       outgoingLight*=vec3(.72,.94,1.)*(.97+.51*caustic+rays*.28);
       outgoingLight+=vec3(.035,.441,.386)*caustic*.31;
     `
         : `
       float wet=1.-smoothstep(level+.05,level+.56,localField.y);
       outgoingLight*=1.-wet*.33;
     `
     }
     float fade=1.-exp(-length(vViewPosition)*attenuation);
     outgoingLight=mix(outgoingLight,haze,clamp(fade,0.,.99));
     #include <opaque_fragment>`,
      )
  }
  return material
}

function ground(root, mode, u) {
  const land = mode === 'tide'
  const area = new T.PlaneGeometry(124, 110, 168, 152).rotateX(-PI / 2).translate(0, 0, -18)
  const p = area.attributes.position
  const colors = []
  const a = new T.Color(land ? 0xecc893 : mode === 'dive' ? 0x7f9884 : 0x647d79)
  const b = new T.Color(land ? 0xca9569 : mode === 'dive' ? 0xd3b681 : 0x49686d)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    p.setY(i, terrainHeight(mode, x, z))
    colors.push(
      ...a
        .clone()
        .lerp(b, 0.46 + 0.21 * sin(x * 1.2 + z * 0.5) + 0.26 * cos(z * 0.89 + x * 0.27))
        .toArray(),
    )
  }
  area.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  area.computeVertexNormals()
  root.add(new T.Mesh(area, paint(u, !land, true)))
}

function waves(root, u) {
  const material = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
    uniform float t,level;
    varying vec3 localField;
    void main(){
      localField=position;
      vec2 xz=position.xz;
      float wave=sin(xz.y*2.72 + xz.x*.4 + .79*sin(xz.x*1.2-t*.44) - t*1.82);
      localField.y=level+.061*wave+.043*sin(xz.y*.91+xz.x*.32-t*.93);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(localField,1.);
    }`,
    fragmentShader:
      uniforms +
      `
    void main(){
      vec2 p=localField.xz;
      float bed=.193*p.y+.087*sin(p.x*1.2+p.y*.17)+.052*cos(p.x*.6-p.y*1.72)+.021*sin(p.y*3.66);
      float depth=max(0.,localField.y-bed);
      float foamT=noiseAt(p*3.2+vec2(t*.24,-t*.31));
      float swell=sin(p.y*2.72+p.x*.4+.79*sin(p.x*1.2-t*.44)-t*1.82);
      float caustic=pow(abs(sin(p.y*29.+foamT*3.2+t+p.x*.66)),9.);
      float lip=1.-smoothstep(.092,.38,depth+foamT*.145);
      float crest=smoothstep(.94,.999,swell)*smoothstep(.1,.41,depth)*(1.-smoothstep(.89,2.3,depth));
      float foam=clamp(foamT*1.15+.115*caustic,0.,1.)*(lip+crest*.57);
      vec3 c=mix(vec3(.042,.526,.491),vec3(.011,.194,.312),smoothstep(.15,2.1,depth));
      c+=vec3(.145,.217,.213)*caustic*(.15+.49*foamT)+foamT*.033;
      c=mix(c,vec3(.769,.884,.942),.62*smoothstep(16.,88.,-p.y));
      c=mix(c,vec3(.943,.993,.964),foam);
      gl_FragColor=vec4(c,clamp(.36+.44*smoothstep(0.,.66,depth)+foam,.0,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const geo = new T.PlaneGeometry(166, 102, 136, 200).rotateX(-PI / 2).translate(0, 0, -41)
  root.add(new T.Mesh(geo, material))
}

export function sky(root, u, land, deep=false) {
  const sky = new T.Mesh(
    new T.SphereGeometry(147, 40, 23),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: u,
      depthWrite: false,
      vertexShader: `
     varying vec3 dir;
     void main(){
       dir=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
      fragmentShader:
        uniforms +
        `
     varying vec3 dir;
     void main(){
       vec3 a=normalize(dir);
       ${
         land
           ? `
          vec3 c=mix(vec3(.768,.896,.977),vec3(.063,.351,.694),smoothstep(0.,.77,a.y));
          float clouds=noiseAt(a.xz*2.67/max(a.y,.065)+t*.011)+.32*noiseAt(a.xz*12.7/max(.1,a.y));
          c=mix(c,vec3(1.),.86*smoothstep(.63,.94,clouds)*smoothstep(.0,.21,a.y));
          c+=vec3(.97,.84,.49)*pow(max(0.,dot(a,normalize(vec3(-.5,.37,-.67)))),107.);
       `
           : `
       vec3 c=haze*(.83+.77*a.y)+vec3(.044,.233,.187)*pow(max(0.,a.y),4.);
       ${deep ? 'c=mix(c,haze,1.-smoothstep(-.12,.25,a.y));':''}
          float beam=sin(a.x*31.+a.y*15.+a.z*4.+t*.186)*.5+.5;
          c+=vec3(.027,.093,.091)*pow(beam,9.)*max(0.,a.y);
       `
       }
       gl_FragColor=vec4(c,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
    }),
  )
  root.add(sky)
  return sky
}

function stonefield(root, mat, mode, exclusions) {
  const rand = random(819)
  const land = mode === 'tide'
  const count = land ? 410 : 572
  const geo = new T.DodecahedronGeometry(1, 1)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    p.setY(i, p.getY(i) + 0.089 * cos(x * 4.79 + z * 2.53) + 0.076 * sin(z * 7.1))
  }
  geo.computeVertexNormals()
  const c = new T.Color(),
    rgb = []
  for (let i = 0; i < p.count; i++) rgb.push(...c.setScalar(0.56 + 0.37 * (1 + p.getY(i))).toArray())
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  const rocks = new T.InstancedMesh(geo, mat, count)
  const temp = new T.Object3D()
  let m = 0
  for (let i = 0; i < count; i++) {
    let x = rand() * 42 - 21,
      z = rand() * 44 - 23
    const outside = Math.abs(x) > 15 || z < -19
    if (exclusions.some((e) => Math.hypot(x - e.x, z - e.z) < 1)) continue
    let size = outside ? 0.5 + rand() * 3.9 : rand() ** 4 * 0.344 + 0.067
    if (land && z < -6) continue
    if (land && outside && Math.abs(x) > 18) {
      z += 21
      size *= 1.4
    }
    temp.position.set(x, terrainHeight(mode, x, z), z)
    temp.scale.set(size, size * (outside ? 0.52 + rand() * 0.47 : 0.71), size * (0.59 + 0.44 * rand()))
    temp.rotation.set(rand() * 0.18, rand() * PI, rand() * 0.078)
    temp.updateMatrix()
    rocks.setMatrixAt(m, temp.matrix)
    rocks.setColorAt(m, c.set([0x828672, 0x887664, 0x77645e, 0x526663, 0x7a7a67][i % 5]))
    m++
  }
  rocks.count = m
  root.add(rocks)
}

function beach(root, mat, u) {
  const k = parts(root, mat)
  const { box, rod, small, ring } = k
  const rand = random(188)
  const boats = []
  const rock = new T.DodecahedronGeometry(1)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const x = side * (8 + i * 1.85),
        z = -38 - i * 0.73,
        h = (0.28 + rand() * 0.75) * (i < 11 ? 0.89 + i * 0.61 : 5)
      k.piece(0x577a7c, rock, x, -0.48, z, 4, h, 5)
      k.piece(0x708d65, rock, x, h * 0.5 - 0.3, z, 3.4, h * 0.6, 4)
    }
    const x = side * 13.88
    for (let i = 0; i < 18; i++) {
      const z = 15.73 - 1.237 * i,
        y = terrainHeight('tide', x, z)
      rod(0x8d5e40, 0.13, [x, y - 1.1, z], [x, 2.138, z])
      box(0xa47753, x, 2.19, z, 1.61, 0.12, 1.21)
      for (const h of [0.012, 0.25]) box(0xbb9165, x - 1.343 * side, 1.95 + h, z, 0.74, 0.12, 1.204)
      if (i % 2 === 0)
        for (const offset of [-0.752, 0.752]) {
          rod(0x3e6473, 0.051, [x + offset, 2.22, z], [x + offset, 3.11, z])
          box(0xeee7ce, x + offset, 3.13, z - 1.18, 0.075, 0.069, 2.53)
        }
    }
    for (const z of [-1.33, 4.11, 9.135]) {
      const y = terrainHeight('tide', x, z)
      rod(0xe5e2cd, 0.035, [x, y, z], [x, y + 2.66, z])
      box(side < 0 ? 0x11aaa5 : 0xf7752d, x + 0.339, y + 2.46, z, 0.69, 0.333, 0.025)
      box(0xfffaf3, x + 0.233, y + 2.48, z + 0.015, 0.233, 0.236, 0.025)
      ring(0xff7636, x, y + 0.52, z, 0.233, 0.047, 0, PI / 2)
    }
    const boat = new T.Group()
    boats.push(boat)
    root.add(boat)
    const { box: deck, oval: hull, rod: mast, finish } = parts(boat, mat)
    const boatX = 0,
      boatZ = 0
    boat.position.set(side * (5.4 + rand() * 2.1), 0, -14 - rand() * 3)
    hull(0x1a626c, boatX, 0.22, boatZ, 2.51, 0.4, 0.78)
    hull(0xf5b43b, boatX, 0.364, boatZ, 2.43, 0.337, 0.75)
    deck(0xfff7e7, boatX - 0.38, 0.8, boatZ, 1.27, 0.637, 0.92)
    deck(0x174258, boatX - 0.38, 0.882, boatZ, 1.294, 0.296, 0.941)
    deck(0xef6c26, boatX - 0.38, 1.144, boatZ, 1.43, 0.069, 1.11)
    mast(0x545045, 0.042, [boatX, 1.14, boatZ], [boatX, 2.31, boatZ])
    deck(0xea4935, 0.241, 2.16, 0, 0.48, 0.275, 0.029)
    mast(0xada59a, 0.032, [0, 1.81, 0], [2.215, 0.479, 0])
    finish()
  }
  for (let i = 0; i < 216; i++) {
    const x = rand() * 24 - 12,
      z = rand() * 12 - 3
    small(i % 3 ? 0xede5cc : 0xcdb799, x, terrainHeight('tide', x, z) + 0.052, z, 0.044, 0.022, 0.058)
  }
  k.finish()
  const floats = new T.Group()
  const mk = parts(floats, mat)
  root.add(floats)
  for (let i = 0; i < 12; i++) mk.small(i % 2 ? 0xfc6027 : 0xffaf35, -11 + i * 2, 0.04, -8, 0.151)
  mk.rod(0xeaded4, 0.018, [-11, 0.045, -8], [11, 0.045, -8])
  mk.finish()
  waves(root, u)
  return (t) => {
    floats.position.y = u.level.value + 0.049 * sin(t * 1.88)
    for (const [i, boat] of boats.entries()) {
      boat.position.y = u.level.value - 0.096 + 0.079 * sin(i + t * 1.41)
      boat.rotation.z = 0.053 * cos(t * 0.94 + i * 3.2)
      boat.rotation.y = i ? 0.24 : -0.47
    }
  }
}

function aquaticPlants(root, mat, mode, u, samples) {
  const rand = random(9487)
  const vertices = [],
    idx = [],
    colors = []
  const green = new T.Color(0x889a46)
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      h = 0.45 + rand() * 0.64,
      r = rand() * 0.47
    const start = vertices.length / 3
    for (let j = 0; j <= 9; j++) {
      const t = j / 9,
        theta = a + 0.32 * sin(t * 4.5 + a)
      const spread = 0.42 * sqrt(t) * r,
        w = (0.018 + 0.047 * sin(t * PI)) * (1 - t ** 9)
      const color = green.clone().multiplyScalar(0.39 + t * 0.81)
      for (const s of [-1, 1]) {
        vertices.push(cos(theta) * spread - s * w * sin(theta), t * h, sin(theta) * spread + s * w * cos(theta))
        colors.push(...color.toArray())
      }
      const n = start + j * 2
      if (j > 0) idx.push(n - 2, n - 1, n, n - 1, n, n + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const algae = mat.clone(),
    compile = mat.onBeforeCompile
  algae.customProgramCacheKey = () => 'swaying-algae'
  algae.onBeforeCompile = (shader) => {
    compile(shader)
    shader.vertexShader =
      'uniform float t;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     float wave=sin(instanceMatrix[3].x*.86+instanceMatrix[3].z*.62-t*1.55);
     transformed.x+=.24*position.y*position.y*wave;
     transformed.z+=.13*position.y*wave;
   `,
      )
  }
  const plants = new T.InstancedMesh(geo, algae, 380)
  const c = new T.Color()
  const temp = new T.Object3D()
  let count = 0
  for (let i = 0; i < 380; i++) {
    const x = rand() * 41 - 20.5,
      z = rand() * 46 - 24
    if (samples.some((p) => Math.hypot(p.x - x, p.z - z) < 1.29)) continue
    const size = mode === 'dive' ? 0.59 + rand() * 1.55 : 0.36 + rand() * 0.77
    temp.position.set(x, terrainHeight(mode, x, z) - 0.099, z)
    temp.scale.set(size, size * (0.62 + rand() * 0.48), size)
    temp.rotation.y = rand() * 6.28
    temp.updateMatrix()
    plants.setMatrixAt(count, temp.matrix)
    plants.setColorAt(count++, c.set(i % 7 ? 0xc6ec9e : 0xff816e))
  }
  plants.count = count
  root.add(plants)
}

function reef(root, mat) {
  const k = parts(root, mat),
    { box, rod, ring } = k
  for (let i = 0; i < 17; i++) {
    const x = -17,
      z = 9 - i * 1.6,
      y = terrainHeight('rov', x, z)
    for (const s of [-1, 1]) {
      rod(0x9d6339, 0.125, [x + s * 1.64, y - 0.8, z], [x + s * 3.36, y + 3.37, z])
      box(0x93633d, x + s * 3.21, y + 2.79, z, 0.213, 1.38, 1.608, 0, 0, -s * 0.39)
      if (i % 4 === 0) ring(0x564745, x + s * 3.455, y + 2.64, z, 0.43, 0.086, 0, PI / 2)
    }
    if (i < 7 || i > 10) box(0x88573a, x, y + 3.32, z, 6.88, 0.16, 1.631)
    if (i === 8) {
      rod(0x79452b, 0.142, [x, y - 1, z], [x + 0.51, y + 12, z])
      rod(0x975939, 0.115, [x - 3, y + 8, z], [x + 3.6, y + 8, z])
    }
  }
  const y = terrainHeight('rov', -16, 4)
  box(0x825738, -17, y + 4.28, 4, 4.11, 2.2, 3.87)
  for (let i = 0; i < 3; i++) box(0x344f50, -14.93, y + 4.47, 3 + i, 0.133, 0.692, 0.717)
  box(0x804226, -17, y + 5.53, 4, 4.44, 0.34, 4.27)
  for (let i = 0; i < 39; i++) {
    const x = -14 + sin(i * 0.15) * 2.61
    ring(0x594435, x, terrainHeight('rov', x, i * 0.31 - 6) + 0.101, i * 0.31 - 6, 0.216, 0.048, ((i % 2) * PI) / 2)
  }
  k.finish()
}

function fishSchool(root, mat, mode) {
  const template = new T.Group(),
    k = parts(template, mat)
  k.oval(0x98bdd0, 0, 0, 0, 0.379, 0.248, 0.111)
  k.oval(0xedeccc, 0.022, -0.085, 0, 0.316, 0.163, 0.109)
  for (let i = 0; i < 4; i++) k.oval(0x23515d, -0.22 + 0.119 * i, 0.097, 0, 0.044, 0.127, 0.106)
  for (const s of [-1, 1]) {
    k.oval(0xf3ad4b, -0.427, 0.077 * s, 0, 0.137, 0.051, 0.035, 0, 0, -s * 0.67)
    k.small(0x202328, 0.234, 0.042, s * 0.091, 0.034)
    k.oval(0xe2a73e, -0.077, 0.228 * s, 0, 0.164, 0.062, 0.024, 0, 0, -0.41 * s)
  }
  const n = mode === 'rov' ? 22 : mode==='photo' ? 10 : ['farm','wreck','pollution','sub'].includes(mode)? 18:56
  const school = new T.InstancedMesh(k.finish().geometry, mat, n)
  school.frustumCulled = false
  root.add(school)
  const temp = new T.Object3D()
  return (t) => {
    for (let i = 0; i < n; i++) {
      const f = i % 14,
        k = Math.floor(i / 14)
      const a = t * (0.35 + 0.017 * (i % 3)) + k * 1.74 + f * 0.18
      const x = sin(a) * (5 + 0.58 * (i % 7)) + cos(t * 0.6 + i) * 0.62
      const z = -11.73 + 6.862 * k + cos(a) * 3.48 + sin(i * 2.43) * 1.664
      temp.position.set(x, Math.min(-1.18, terrainHeight(mode, x, z) + 2.52 + sin(i * 4 + t * 0.58) * 0.946), z)
      temp.rotation.set(0, Math.atan2(3.48 * sin(a), 6 * cos(a)) + 0.103 * sin(i + t * 6.92), 0.078 * cos(t))
      temp.scale.setScalar(0.46 + 0.054 * (i % 9))
      temp.updateMatrix()
      school.setMatrixAt(i, temp.matrix)
    }
    school.instanceMatrix.needsUpdate = true
  }
}

function motes(root) {
  const rand = random(1174)
  const coords = new Float32Array(1600 * 3)
  for (let j = 0; j < coords.length; j++) coords[j] = rand() * 44 - 22
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(coords, 3))
  const group = new T.Points(
    geo,
    new T.PointsMaterial({
      color: 0xb4eff5,
      transparent: true,
      opacity: 0.35,
      size: 0.036,
      depthWrite: false,
      fog: false,
    }),
  )
  root.add(group)
  return (t, p) => {
    group.position.set(0.61 * Math.sin(t * 0.32), p.y, 0)
    group.rotation.y = t * 0.02
  }
}
export function habitat(root, s, mat, u) {
  const land = s.mode === 'tide'
  const dome=sky(root, u, land,s.mode==='sub')
  ground(root, s.mode, u)
  stonefield(root, mat, s.mode, s.samples)
  if (land) return beach(root, mat, u)
  if (s.mode === 'rov') reef(root, mat)
  aquaticPlants(root, mat, s.mode, u, s.samples)
  const swim = fishSchool(root, mat, s.mode)
  const particles = motes(root)
  return (t, p) => {
    if(s.mode==='sub') dome.position.y=p.y
    swim(t)
    particles(t, p)
  }
}
