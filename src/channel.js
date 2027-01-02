import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { climate } from './nature.js'
import { waterWeather, weatherMirror } from './waterWeather.js'
import { createSternTrail } from './sternTrail.js'
import { random } from './kit.js'
import { islands, coast, opposite, buoys, seaOpening, worldPoint, quayAngle, coastlineAt } from './harbor.js'

// The pontoon deck is at +.06 and the boat's working deck is .96 m above the water.
export const waterline = -0.9

export function buildChannel(scene, kit) {
  const { box, cylinder, grouped } = kit,
    rand = random(4187)
  const shape = new T.Shape(seaOpening.map(([x, z]) => new T.Vector2(x, -z)))
  const surface = new T.ShapeGeometry(shape)
  const sea = new Reflector(surface, { textureWidth: 384, textureHeight: 240, multisample: 0, clipBias: .001 })
  const mirror = weatherMirror(sea, true)
  sea.name = '惠民桥 · 潮汐水道'
  sea.rotation.x = -Math.PI / 2
  sea.material.dispose()
  const spray = createSternTrail(scene,waterline)
  const clock = { value: 0 },
    wake = { value: new T.Vector4() },
    turn = { value: 0 }
  const water = new T.MeshPhongMaterial({
    color: 0x3f7573,
    shininess: 86,
    specular: 0xabbfc3,
    envMap: scene.background,
    combine: T.MixOperation,
    reflectivity: 0.22,
  })
  water.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, climate(scene), { clock, wake, turn, mirrorWeight:mirror.mirrorWeight, textureMatrix:mirror.textureMatrix, seaView:mirror.tDiffuse })
    shader.vertexShader =
      'varying vec2 ocean; uniform mat4 textureMatrix; varying vec4 portUV;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ocean=vec2(position.x,-position.y); portUV = textureMatrix * vec4(position,1.);')
    shader.fragmentShader =
      waterWeather+'varying vec2 ocean; uniform float clock,turn; uniform vec4 wake; varying vec4 portUV; uniform sampler2D seaView;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      vec2 p=ocean-vec2(.32,.21)*breezeTime+vec2(.34,.2)*sin(dot(ocean,vec2(.57,.39))+.35*clock)
                   +vec2(.25,-.45)*cos(dot(ocean,vec2(-.24,.61))-.28*clock);
      float t=clock;
      float sw=sin(dot(p,vec2(.8,1.4))+t*.85);
      float swell=sin(dot(p,vec2(1.43,-.65))-t*1.13+sw*.65);
      float distanceToEye=length(vViewPosition);
      vec2 ripples=vec2(sin(p.x*5.73+sw*2.+t*1.8),cos(p.y*7.38+swell*2.-t*2.25));
      vec2 gust=vec2(sin(p.x*12.52+t*2.4+swell*4.3+sw),sin(p.y*16.13+t*2.5+sw*3.+swell*2.));
      vec2 slopes=vec2(sw,swell)*.055+ripples*.064+gust*.059*(1.-smoothstep(32.,115.,distanceToEye));
      vec3 rings=rainSurface(ocean,clock,distanceToEye);
      slopes=slopes*(.66+breeze*1.46)+rings.xy*.152;
      normal=normalize(mat3(viewMatrix)*vec3(slopes.x,1.,slopes.y));
      float f=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.55,.67),.42*f);
      float cap=smoothstep(1.24,1.92,sw+swell+.07*gust.x)*smoothstep(.44,.98,breeze);
      diffuseColor.rgb+=vec3(.52,.65,.69)*(rings.z+cap*.27);
      if(wake.w>.001) {
        vec2 dir=vec2(sin(wake.z),cos(wake.z));
        vec2 rel=ocean-wake.xy;
        float d=dot(rel,dir);
        float x=abs(dot(rel,vec2(dir.y,-dir.x))+turn*.0019*d*d);
        float noise=sw*.3+swell*.35+ripples.x*.28+gust.y*.13;
        float line=abs(x-2.55-.22*(d+10.)+noise);
        float bow=(1.-smoothstep(.1,1.15,line))*smoothstep(-15.,-10.,d)*(1.-smoothstep(-9.,46.,d));
        float wash=(1.-smoothstep(.1,1.1+.07*max(d,0.),abs(x-1.35)+noise))*smoothstep(11.,14.,d)*(1.-smoothstep(15.,24.,d));
        cap+=bow+wash;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.97,.99),clamp((bow+wash)*(.79+noise*.55)*wake.w,0.,1.));
      }
      `,
      ).replace('#include <opaque_fragment>', `
      if(mirrorWeight>.5){
        vec2 screen=portUV.xy / portUV.w + slopes*vec2(.041,.094);
        vec3 reflected=mirrorSurface(seaView,screen,outgoingLight);
        float feather=smoothstep(0.,.06,min(min(screen.x,screen.y),min(1.-screen.x,1.-screen.y)));
        float weight=feather * (.21+.37*f) * (1.-.68*clamp(cap,0.,1.));
        outgoingLight=mix(outgoingLight,reflected*vec3(.77,.88,.91),weight);
      }
      outgoingLight+=solarPath(slopes,normalize(vViewPosition)*mat3(viewMatrix))*.7;
      #include <opaque_fragment>`)
  }
  sea.material=water
  sea.position.y = waterline
  sea.receiveShadow = true
  scene.add(sea)

  // Lobed island profiles with a rocky foot and a tree line. Outlying hills
  // are scenery, the six channel islets share their extents with navigation.
  const rock = new T.MeshLambertMaterial({ vertexColors: true })
  const canopy = scene.getObjectByName('landscape/ridge-forest')
  const crowns = []
  const hues = [0x535b54, 0x777363, 0x607643, 0x386445, 0x4c753d, 0x386638]
  function hill(u, v, rx, rz, h) {
    const [x, z] = worldPoint(u, v),
      p = [],
      c = [],
      idx = [],
      n = 32
    const levels = [
      [-2, 1.02],
      [0.8, 0.98],
      [2, 0.94],
      [h * 0.49, 0.78],
      [h * 0.8, 0.48],
      [h, 0.05],
      [h, 0],
    ]
    for (let j = 0; j < levels.length; j++)
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n,
          [y, r] = levels[j],
          radius = r * (0.964 + rand() * 0.065)
        p.push(
          rx * radius * Math.cos(a),
          y * (1 + 0.113 * Math.sin(3 * a + j * 0.3) + rand() * 0.09),
          rz * radius * Math.sin(a),
        )
        const color = new T.Color(hues[Math.min(5, j)]).multiplyScalar(0.65 + rand() * 0.53)
        c.push(...color.toArray())
        const a0 = j * n + i,
          b0 = j * n + ((i + 1) % n)
        if (j) idx.push(a0 - n, a0, b0 - n, b0 - n, a0, b0)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    geo.setIndex(idx)
    geo.rotateY(quayAngle).translate(x, waterline, z).computeVertexNormals()
    grouped(geo, rock, false)
    if (!canopy) return
    const vertex = (i) => new T.Vector3().fromBufferAttribute(geo.attributes.position, i)
    // Sample the actual triangulated slopes so that the trees sit on the rocks.
    for (let i = 12 * n; i < idx.length; i += 3) {
      const a = vertex(idx[i]),
        b = vertex(idx[i + 1]).sub(a),
        c = vertex(idx[i + 2]).sub(a)
      const area = b.clone().cross(c).length() * 0.5
      const size = h < 30 ? 4.6 : 10.8
      const samples = Math.floor(rand() + (2.4 * area) / (size * size))
      for (let j = 0; j < samples; j++) {
        let r = rand(),
          s = rand()
        if (r + s > 1) {
          r = 1 - r
          s = 1 - s
        }
        const loc = a.clone().addScaledVector(b, r).addScaledVector(c, s)
        const k = size * (0.62 + rand() * 0.67)
        crowns.push(new T.Matrix4().makeScale(k, k * 1.14, k).setPosition(loc.x, loc.y + 0.24 * k, loc.z))
      }
    }
  }
  for (const island of islands) hill(...island)
  for (const [u, v] of opposite) hill(u, v + 158, 155 + rand() * 85, 128, 42 + rand() * 63)
  let trees
  if (crowns.length) {
    trees = new T.InstancedMesh(canopy.geometry, canopy.material, crowns.length)
    const green = new T.Color(0x38634a),
      gold = new T.Color(0x718546)
    crowns.forEach((matrix, i) => {
      trees.setMatrixAt(i, matrix)
      trees.setColorAt(
        i,
        green
          .clone()
          .lerp(gold, rand())
          .multiplyScalar(0.72 + rand() * 0.45),
      )
    })
    scene.add(trees)
  }
  for (const shore of [coast, opposite]) {
    for (let i = 1; i < shore.length; i++) {
      const [a, b] = shore[i - 1],
        [u, v] = shore[i]
      const [x, z] = worldPoint((a + u) / 2, (b + v) / 2)
      const rot = quayAngle - Math.atan2(v - b, u - a),
        len = Math.hypot(u - a, v - b)
      box(x, -1.05, z, len + 0.25, 2.1, 0.56, 0x7b7770, rot)
      box(x, 0.052, z, len + 0.12, 0.11, 0.63, 0xb4b2a5, rot)
    }
  }
  // Low-rise waterfront across the fairway, with a few taller residential blocks.
  for (const [u, v] of opposite.slice(2, -2))
    for (let i = -3; i < 4; i++) {
      const t = u + i * 18
      const [x, z] = worldPoint(t, coastlineAt(t, opposite) + 28 + rand() * 29)
      const h = 9 + rand() * 19 + (u > 340 ? 25 : 0)
      box(x, h / 2, z, 13, h, 15, 0xd0c9b6, quayAngle, undefined, false)
      for (let y = 2; y < h; y += 3.6) box(x, y, z, 13.1, 1.35, 15.08, 0x7c9099, quayAngle, undefined, false)
    }
  for (const [u, v] of buoys) {
    const [x, z] = worldPoint(u, v),
      color = v < 200 ? 0xd13c21 : 0x18915a
    cylinder(x, -0.74, z, 0.64, 0.75, 0.62, color)
    cylinder(x, -0.37, z, 0.55, 0.66, 0.16, 0xe8ebdd)
    cylinder(x, 0.29, z, 0.11, 0.17, 1.4, color)
    cylinder(x, 1.08, z, 0.26, 0.26, 0.35, 0xffedb9)
    cylinder(x, 1.48, z, 0, 0.27, 0.46, color)
  }

  function animate(time, camera) {
    clock.value = time
    spray(time,wake.value)
    water.envMap = scene.background?.isTexture ? scene.background : null
    water.reflectivity = .22 - .115*mirror.mirrorWeight.value - .084*mirror.overcast.value
    sea.visible = camera.position.x + camera.position.z > 50 || camera.position.y > 42
    if (trees) trees.visible = sea.visible
  }
  animate.wash = (x, z, yaw, power, rudder) => {
    wake.value.set(x, z, yaw, power)
    turn.value = rudder
  }
  return animate
}
