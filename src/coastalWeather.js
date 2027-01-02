import * as T from 'three'
import { climate } from './nature.js'
import { flurries } from './seasonNature.js'
import { random } from './kit.js'

// Draw an equirectangular sky at the far plane. The same camera rotation works
// in the water reflection pass. The sun direction also controls cast shadows.
function skyDome(scene, sky, dusk, stars) {
  const uniform = {
    seasonTurn:climate(scene).seasonTurn,
    snow:climate(scene).snow,
    dayMap: { value: sky },
    goldMap: { value: dusk },
    starMap: { value: stars },
    tint: { value: new T.Vector4() },
    towards: { value: new T.Vector3() },
    drift: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms: uniform,
    depthWrite: false,
    side: T.BackSide,
    vertexShader: `
    varying vec3 dir;
    void main(){
      dir=position;
      vec4 v=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=v.xyww;
    }`,
    fragmentShader: `
    varying vec3 dir;
    uniform vec3 towards;
    uniform vec4 tint;
    uniform sampler2D dayMap,goldMap,starMap;
    uniform float drift,seasonTurn,snow;
    void main(){
      vec3 d=normalize(dir);
      vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(d.y)*.31830989+.5);
      vec3 day=texture2D(dayMap,fract(uv+vec2(.442+drift,0.))).rgb;
      vec3 sunset=texture2D(goldMap,fract(uv+vec2(.28+drift,0.))).rgb;
      vec3 stars=texture2D(starMap,uv).rgb;
      float h=max(0.,d.y),beam=max(0.,dot(towards,d));
      vec3 c=mix(mix(day,sunset,tint.x),stars,tint.y);
      c+=mix(vec3(1.2,1.,.9),vec3(1.,.47,.15),tint.x)*(1.-tint.y)*(pow(beam,360.)*.62+smoothstep(.99987,.99995,beam)*6.);
      float v=dot(day,vec3(.22,.56,.22));
      vec3 gray=mix(vec3(.32,.42,.5),vec3(.126,.19,.245),h)*(.72+v*.96);
      gray=mix(gray,vec3(.053,.078,.163)*(.8+v*.62),tint.y);
      c=mix(c,gray,tint.z);
      vec3 grade=seasonTurn<.5 ? vec3(1.04,1.015,1.01) :
        seasonTurn<1.5 ? vec3(.93,1.05,1.12) :
        seasonTurn<2.5 ? vec3(1.13,1.015,.935) : vec3(.94,1.01,1.16);
      c*=mix(grade,vec3(1.),tint.y);
      c=mix(c,vec3(.69,.79,.87),snow*(1.-tint.y)*(.56-.31*h));
      c=mix(c,mix(vec3(.55,.68,.72),vec3(.085,.13,.22),tint.y),tint.w*exp(-h*2.9));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(50, 32, 20), mat)
  mesh.name = '舟山 / 天光'
  mesh.renderOrder = 990
  mesh.frustumCulled = false
  scene.add(mesh)
  return (s, dir, dt) => {
    uniform.tint.value.set(s.warm / (1.00001 - s.night), s.night, s.cloud, s.mist)
    uniform.towards.value.copy(dir)
    uniform.drift.value += (s.wind + 0.073) * dt * 0.0006
  }
}
function showers(scene) {
  const n = 5400,
    coords = new Float32Array(n * 6),
    delta = new Float32Array(n * 2),
    rng = random(642)
  for (let i = 0; i < n; i++) {
    const x = rng(),
      y = rng(),
      z = rng()
    coords.set([x, y, z, x, y, z], i * 6)
    delta[2 * i + 1] = 1
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(coords, 3))
  geo.setAttribute('endDrop', new T.BufferAttribute(delta, 1))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { moment: { value: 0 }, squall: { value: 0 }, alpha: { value: 0 } },
    vertexShader: `
    attribute float endDrop;
    uniform float moment,squall;
    varying float shade;
    void main(){
      vec3 wind=vec3(squall*.84,-1.,squall*.21);
      vec3 volume=vec3(29.,19.,29.);
      vec3 off=wind*(moment*(.91+.18*position.y));
      vec3 p=(fract(position+(off-cameraPosition)/volume)-.5)*volume;
      shade=smoothstep(1.3,4.,length(p))*(1.-smoothstep(9.,14.5,length(p)));
      p+=wind*endDrop*(.174+.28*position.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
    }`,
    fragmentShader: `varying float shade;uniform float alpha;
      void main(){gl_FragColor=vec4(.77,.88,.98,alpha*shade);}`,
  })
  const mesh = new T.LineSegments(geo, mat)
  mesh.frustumCulled = false
  mesh.name = '海风 / 雨线'
  mesh.visible = false
  scene.add(mesh)
  return (s, dt, indoor, q) => {
    mesh.visible = !indoor && climate(scene).showers.value > 0.02
    if (!mesh.visible) return
    mat.uniforms.moment.value += dt * (14 + 5 * s.wind)
    mat.uniforms.squall.value = s.wind
    mat.uniforms.alpha.value = (0.36 + s.rain * 0.12) * (1 - 0.34 * s.night)
    geo.setDrawRange(0, Math.floor(n * s.rain * [0.25, 0.52, 0.76, 1][q]) * 2)
  }
}
const umbrellas = new WeakMap()
function rainGear(actors, s) {
  for (const a of actors || []) {
    const p = a.person
    const carry =
      s.rain > 0.14 && p && p.floor === undefined && !p.lane && !p.link && !p.action && !p.fallen && p.speed < 2.3
    let umbrella = umbrellas.get(a)
    if (carry && !umbrella) {
      umbrella = new T.Group()
      umbrella.name = '雨具'
      const colors = [0x2c617a, 0xebb54d, 0xb04843, 0x349586, 0x5a6099]
      const fabric = new T.MeshStandardMaterial({ color: colors[p.index % 5], side: T.DoubleSide, flatShading: true })
      const pole = new T.MeshStandardMaterial({ color: 0x353943 })
      const cap = new T.Mesh(
        new T.LatheGeometry(
          [
            [0.002, 0.22],
            [0.24, 0.175],
            [0.48, 0.105],
            [0.609, -0.014],
          ].map(([x, y]) => new T.Vector2(x, y)),
          10,
        ),
        fabric,
      )
      umbrella.add(cap)
      const shaft = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 1.24, 8), pole)
      shaft.position.y = -0.36
      umbrella.add(shaft)
      const points = []
      for (let i = 0; i < 10; i++) {
        const h = (i * Math.PI) / 5
        for (const [r, y] of [
          [0.02, 0.214],
          [0.474, 0.098],
          [0.474, 0.098],
          [0.607, -0.019],
        ])
          points.push(new T.Vector3(Math.sin(h) * r, y, Math.cos(h) * r))
      }
      umbrella.add(
        new T.LineSegments(new T.BufferGeometry().setFromPoints(points), new T.LineBasicMaterial({ color: 0x424953 })),
      )
      a.root.add(umbrella)
      umbrellas.set(a, umbrella)
    }
    if (umbrella) {
      umbrella.visible = !!carry
      if (carry) {
        umbrella.position.set(-0.213, 1.894 + Math.sin(p.distance * 5) * 0.013, 0.103)
        umbrella.rotation.z = -0.105 + 0.07 * s.gust
      }
    }
  }
}
export function createCoastalWeather({ scene, sky, dusk, sun, ambient, night, display }) {
  const dome = skyDome(scene, sky, dusk, night.stars()),
    precipitation = showers(scene), snowflakes = flurries(scene), field=climate(scene)
  field.handheld.value=display.mobile?1:0
  const right = new T.Vector3(), up = new T.Vector3(), offset = new T.Vector3()
  const dir = new T.Vector3(),
    v = new T.Color(),
    w = new T.Color(),
    col = new T.Color()
  let exposure = 1.05
  return function update(s, dt, { indoor, quality, actors, aerial, camera }) {
    const a=s.angle, season=field.seasonTurn.value
    dir.set(Math.cos(a), Math.max(.17, Math.sin(a)*[.96,1.11,.89,.69][season]), [.47,.33,.54,.73][season]).normalize()
    field.sunPath.value.copy(dir)
    // Snap to the shadow texel grid in light space. Keep both light and
    // target aligned to avoid crawling highlights on moving foliage.
    if(s.phase!=='night'){
      right.crossVectors(sun.up,dir).normalize()
      up.crossVectors(dir,right)
      const map=sun.shadow
      const step=(map.camera.right-map.camera.left)/map.mapSize.x
      const x=right.dot(sun.target.position),y=up.dot(sun.target.position)
      offset.copy(right).multiplyScalar(Math.round(x/step)*step-x).addScaledVector(up,Math.round(y/step)*step-y)
      sun.target.position.add(offset)
    }
    dome(s, dir, dt)
    if (s.phase !== 'night') sun.position.copy(sun.target.position).addScaledVector(dir, aerial ? 870 : 241)
    sun.color.set(0xfff2df).lerp(v.set(0xffaf68), s.warm).lerp(w.set(0xafcaff), s.night)
    sun.intensity = (2.88 - 2.06 * s.night - s.warm * 0.36) * (1 - 0.81 * s.cloud)
    ambient.color.set(0xe5efff).lerp(v.set(0xffdfd1), s.warm).lerp(w.set(0x95b5ea), s.night)
    ambient.groundColor.set(0xb3a99e).lerp(v.set(0xa08071), s.warm).lerp(w.set(0x796792), s.night)
    ambient.intensity = 1.5 - 0.48 * s.night - 0.16 * s.warm + s.cloud * 0.14
    scene.fog.color.set(0xc3d8e5).lerp(v.set(0xecaf87), s.warm).lerp(w.set(0x415d85), s.night)
    col.set(0xadbfc8).lerp(w.set(0x455875), s.night)
    scene.fog.color.lerp(col, s.cloud * 0.61 + s.mist * 0.36)
    scene.fog.density =
      (0.00145 + 0.00062 * s.night + s.cloud * 0.00165 + s.mist * s.mist * 0.0165) *
      (aerial ? T.MathUtils.clamp(224 / camera.position.y, 0.18, 1) : 1)
    const snow=field.snow.value
    sun.color.lerp(col.set([0xfff5e9,0xfff9ed,0xffd7a2,0xe4edff][season]),.44*(1-s.warm)*(1-s.night))
    ambient.groundColor.lerp(col.set([0xaab896,0x98ad87,0xbc9570,0xb1bfca][season]),.32*(1-s.night))
    scene.fog.color.lerp(col.set(0xd4dfec),snow*(1-s.night)*.76)
    scene.fog.density *= [1,.94,.88,1.05][season] + snow*.84
    night.blend(s.night)
    exposure = T.MathUtils.damp(exposure, indoor ? 1.19 + 0.18 * s.night : 1.045 + 0.035 * s.cloud, 2.44, dt)
    display.expose(exposure)
    precipitation(s, dt, indoor || aerial, quality)
    snowflakes(!indoor&&!aerial,quality)
    rainGear(actors, s)
  }
}
