import * as T from 'three'
import { loadModel } from './branches/landmarks.js'
import { climate } from './nature.js'
import { canvasMap, random } from './kit.js'

export const districts = ['gates', 'library', 'courts', 'halls', 'living', 'innovation', 'heritage']

// One linked Blender window can have instances hundreds of metres apart.
// Preserve all of them, but keep the bounding spheres local to each block so
// the camera and the sun need not submit a whole district to draw one wing.
export function splitByBlock(root) {
  const sources = []
  root.updateMatrixWorld(true)
  root.traverse(node => {
    if (node.isInstancedMesh && node.count >= 24 && !node.instanceColor) sources.push(node)
  })
  const matrix = new T.Matrix4()
  const centre = new T.Vector3()
  for (const source of sources) {
    const cells = new Map()
    for (let i = 0; i < source.count; i++) {
      source.getMatrixAt(i, matrix)
      centre.setFromMatrixPosition(matrix).applyMatrix4(source.matrixWorld)
      const key = Math.floor(centre.x / 90) + ',' + Math.floor(centre.z / 90)
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key).push(i)
    }
    if (cells.size < 2) continue
    for (const [cell, ids] of cells) {
      const group = new T.InstancedMesh(source.geometry, source.material, ids.length)
      group.name = source.name + '@' + cell
      group.position.copy(source.position)
      group.quaternion.copy(source.quaternion)
      group.scale.copy(source.scale)
      group.castShadow = source.castShadow
      group.receiveShadow = source.receiveShadow
      ids.forEach((index, i) => {
        source.getMatrixAt(index, matrix)
        group.setMatrixAt(i, matrix)
      })
      group.computeBoundingSphere()
      source.parent.add(group)
    }
    source.removeFromParent()
    source.dispose()
  }
}

export async function loadZhoushan() {
  const site = new T.Group()
  site.name = '舟山校区 · 建筑细部'
  // Each model shares the map origin. The procedural shells, rooms and
  // colliders work on their own if a particular asset cannot be fetched.
  await Promise.all(districts.map(async (name) => {
    const model = await loadModel('zhoushan-' + name, 60000)
    if (!model) return
    model.name = name
    splitByBlock(model)
    site.add(model)
  }))
  return site
}

export function lightZhoushan(group, night, dusk, sky) {
  if (!group) return
  const seen = new Set()
  group.traverse(({ material }) => {
    if (!material || seen.has(material)) return
    seen.add(material)
    if (material.name.startsWith('Glass')) {
      material.envMap = sky
      material.envMapIntensity = night ? .36 : .71
      material.emissive.setHex(0x64808d)
      material.emissiveIntensity = night ? .19 : dusk ? .09 : 0
    } else if (/^(Warm|Gilt)/.test(material.name)) {
      const metal = material.name.startsWith('Gilt')
      material.emissive.setHex(metal ? 0xffbc53 : 0xffca86)
      material.emissiveIntensity = metal ? (night ? .22 : dusk ? .08 : 0) :
        (night ? 1.72 : dusk ? .54 : .036)
    }
  })
}

// A shared atlas for the back walls of non-enterable upper floors. The
// recess, side walls and ceiling depend on the viewing ray, not a fixed
// photo. At ground level the actual entry glazing and doors take precedence.
function backWalls() {
  const rnd = random(2105)
  return canvasMap(1024, 1024, g => {
    for (let variant = 0; variant < 16; variant++) {
      g.save()
      g.translate(256 * (variant % 4), 256 * Math.floor(variant / 4))
      g.beginPath()
      g.rect(0, 0, 256, 256)
      g.clip()
      const shade = g.createLinearGradient(0, 0, 0, 256)
      shade.addColorStop(0, '#889294')
      shade.addColorStop(.44, '#c6bfb1')
      shade.addColorStop(.93, '#888477')
      shade.addColorStop(1, '#535458')
      g.fillStyle = shade
      g.fillRect(0, 0, 256, 256)
      g.fillStyle = '#454341'
      g.fillRect(0, 227, 256, 29)
      if (variant % 3 === 0) {
        g.fillStyle = '#463b32'
        g.fillRect(25, 40, 180, 189)
        for (let row = 0; row < 5; row++) {
          for (let x = 31; x < 197; x += 5 + rnd()*6) {
            const h = 17 + 14 * rnd()
            g.fillStyle = ['#79594a','#a1977f','#54716e','#66707d','#8d663a'][Math.floor(rnd()*5)]
            g.fillRect(x, 74 + row*35 - h, 5 + rnd()*5, h)
          }
          g.fillStyle = '#81674f'
          g.fillRect(24, 74 + row*35, 182, 4)
        }
      } else {
        g.fillStyle = '#524b43'
        g.fillRect(180, 59, 64, 169)
        g.fillStyle = '#779194'
        g.fillRect(188, 66, 48, 67)
        g.fillStyle = '#526563'
        g.fillRect(9, 63, 149, 77)
        g.fillStyle = '#9ea9a1'
        g.fillRect(12, 137, 145, 4)
        for (let k = 0; k < 4; k++) {
          g.fillStyle = '#cbd2c7'
          g.fillRect(22 + k*32, 76 + rnd()*18, 22, 28)
        }
      }
      g.fillStyle = '#3b3936'
      g.fillRect(0, 179, 256, 8)
      for (const x of [12, 111, 215]) g.fillRect(x, 187, 6, 69)
      for (let i = 0; i <= variant % 3; i++) {
        const x = 31 + i*80 + rnd()*19
        g.fillStyle = '#353b3c'
        g.fillRect(x, 141, 53, 32)
        g.fillRect(x+24, 166, 6, 18)
        g.fillStyle = rnd()<.45 ? '#759399' : '#25383e'
        g.fillRect(x+3, 144, 47, 26)
      }
      g.restore()
    }
  })
}

function revealRooms(glass) {
  const atlas = backWalls()
  const base = glass.onBeforeCompile
  glass.onBeforeCompile = (shader, renderer) => {
    base.call(glass, shader, renderer)
    shader.uniforms.backWalls = { value: atlas }
    const shared = 'varying vec3 vPane; varying vec3 vRay;\n'
    shader.vertexShader = shared + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vPane = vec3(uv, -1.);
      vRay = vec3(0.,0.,1.);
      #ifdef USE_INSTANCING
        if (abs(normal.y)<.1 && max(size.x,size.z)<5.1 && size.y>1.1 &&
            min(size.x,size.z)<.24 && instanceMatrix[3].y>1.6) {
          vec3 eye = cameraPosition - (modelMatrix * instanceMatrix * vec4(position,1.)).xyz;
          mat3 axis = mat3(modelMatrix * instanceMatrix);
          vec3 dir = vec3(dot(eye, normalize(axis[0])),dot(eye, normalize(axis[1])),dot(eye, normalize(axis[2])));
          vPane.z = floor(15.99 * sampleID);
          vRay = vec3(dir.x*normal.z-dir.z*normal.x, dir.y, dot(dir,normal));
        }
      #endif
    `)
    shader.fragmentShader = shared + 'uniform sampler2D backWalls;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', `
      #include <map_fragment>
      if (vPane.z > -.5) {
        vec2 uv0 = vPane.xy;
        vec2 ray = -vRay.xy / max(abs(vRay.z),.1);
        vec2 dist = (step(vec2(0.),ray)-uv0)/(sign(ray)*max(abs(ray),vec2(.0001)) + vec2(.000001));
        float t = max(0., min(.87,min(dist.x,dist.y)));
        vec2 p = uv0 + ray*t;
        vec2 cell = vec2(mod(floor(vPane.z+.5),4.),floor((vPane.z+.5)*.25));
        vec3 furnishing = texture2D(backWalls,(cell+clamp(p,.012,.988))*.25).rgb;
        vec3 wall = mix(vec3(.048,.053,.062),vec3(.175,.17,.148),p.y);
        wall *= .54 + t*.57;
        vec3 interior = mix(wall,furnishing*.54,smoothstep(.84,.87,t));
        float trim = smoothstep(.026,.043,min(min(uv0.x,1.-uv0.x),min(uv0.y,1.-uv0.y)));
        float drop = floor(fract(vPane.z*.731)*3.99);
        float openBlind = 1.-smoothstep(.95-.158*drop,.963-.158*drop,uv0.y);
        vec3 glazing = mix(diffuseColor.rgb,interior*vec3(.72,.88,1.),.51);
        diffuseColor.rgb = mix(diffuseColor.rgb,glazing,trim * openBlind);
      }`)
  }
}

// Use the existing full-resolution albedo as a shallow relief field. Derive
// normals after instancing so rotated returns retain the true mortar scale.
function relief(mat, strength, weather) {
  const base = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'masonry-' + strength
  mat.onBeforeCompile = (shader,renderer) => {
    base.call(mat,shader,renderer)
    Object.assign(shader.uniforms,weather)
    const shared = 'varying vec2 vCourse; varying vec3 vWeathering; uniform float snow,showers;\n'
    shader.vertexShader = shared + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vCourse = vec2(5.);
      vWeathering = vec3(0.);
      #ifdef USE_INSTANCING
        if (abs(normal.y)<.1 && dims.y>2.8) {
          vec3 stonePoint = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
          float worldY = stonePoint.y;
          vWeathering=vec3(stonePoint.x+stonePoint.z,worldY,1.);
          vCourse = vec2(worldY, (.5 - position.y) * dims.y);
        }
      #endif
    `)
    shader.fragmentShader = shared + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float plinth = smoothstep(.08, 1.45, vCourse.x);
      float soffit = smoothstep(0., .72, vCourse.y);
      float stain=texture2D(map,vWeathering.xy*vec2(.16,.034)).g;
      float patina=mix(.948,1.066,smoothstep(.04,.54,stain));
      float film=showers*vWeathering.z*soffit*(.08+.21*(1.-plinth)+.11*stain);
      diffuseColor.rgb *= mix(vec3(.58,.61,.56),vec3(1.),plinth) * (.69+.31*soffit);
      diffuseColor.rgb *= (1.-film)*mix(1.,patina,vWeathering.z);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float relief = dot(diffuseColor.rgb,vec3(.25,.6,.15)) * ${strength};
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 rx = cross(dy,normal), ry = cross(normal,dx);
      float det = dot(dx,rx);
      vec3 slope = sign(det) * (dFdx(relief)*rx+dFdy(relief)*ry);
      normal = normalize(normal - slope / max(.000001,abs(det)));
    `)
  }
}

export function coastalMaterials(kit) {
  revealRooms(kit.glass)
  const weather=climate(kit.scene || kit)
  relief(kit.brick, .014, weather)
  relief(kit.stone, .007, weather)
  if(kit.roofMat) kit.roofMat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,weather)
    shader.fragmentShader='uniform float showers,snow;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      diffuseColor.rgb*=1.-.28*showers;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.72,.79),snow*(.46+.48*smoothstep(.03,.16,diffuseColor.g)));
    `)
  }
}

// Soft occlusion under the stone plinths remains visible in the shade of a
// portico. Use the same set-out as the light fixtures and collision posts.
export function shadePorticos(scene, posts) {
  const map = canvasMap(128, 128, g => {
    const shade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    shade.addColorStop(0, '#211912e0')
    shade.addColorStop(.31, '#2119128c')
    shade.addColorStop(.53, '#2119123c')
    shade.addColorStop(1, '#21191200')
    g.fillStyle = shade
    g.fillRect(0, 0, 128, 128)
  })
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const contacts = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2), mat, posts.length)
  const matrix = new T.Matrix4()
  posts.forEach(({ cx, cz, base, lantern }, i) => {
    const width = lantern ? 1.95 : 2.68
    contacts.setMatrixAt(i, matrix.makeScale(width, 1, width).setPosition(cx, base - .005, cz))
  })
  scene.add(contacts)
}
