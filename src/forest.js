import * as T from 'three'
import { climate } from './nature.js'
import { canvasMap, random } from './kit.js'

// One screen-oriented crown per tree. Bake mottled shade into the cutout,
// so the distant treetops still read as round forms in the aerial view.
function crownMap() {
  const rand = random(24117)
  const atlas = canvasMap(512, 512, (ctx) => {
    for (let tile = 0; tile < 4; tile++) {
      ctx.save()
      ctx.translate((tile % 2) * 256, Math.floor(tile / 2) * 256)
      const clusters = []
      for (let i = 0; i < 135; i++) {
        const a = 2.4 * i,
          r = Math.sqrt(rand()) * (0.91 + 0.09 * Math.sin(a * 7 + tile))
        const v = Math.sin(a) * r,
          u = Math.cos(a) * r
        const width = tile === 1 ? 78 + 32 * v : 91 + tile * 2
        const x = 128 + Math.cos(a) * r * width
        const y = 128 + v * 97 + 9 * Math.cos(11 * u + tile)
        const shade = 0.96 - v * 0.24 - u * 0.11 - r * r * 0.08 + 0.09 * Math.sin(13 * v + 7 * u)
        clusters.push({ x, y, shade: shade * (0.85 + rand() * 0.28) })
      }
      clusters.sort((a, b) => a.shade - b.shade)
      for (const { x, y, shade } of clusters) {
        for (let j = 0; j < 28; j++) {
          const a = rand() * Math.PI * 2,
            r = Math.sqrt(rand()) * 18
          const value = Math.min(255, Math.round(shade * (192 + rand() * 59)))
          ctx.fillStyle = 'rgb(' + value + ',' + value + ',' + value + ')'
          ctx.beginPath()
          ctx.ellipse(
            x + r * Math.cos(a),
            y + r * Math.sin(a),
            3 + rand() * 4,
            1 + rand() * 4,
            a,
            0,
            Math.PI * 2,
          )
          ctx.fill()
        }
      }
      ctx.restore()
    }
  })
  atlas.anisotropy = 1
  return atlas
}

export function forestMaterial(scene = {}) {
  const mat = new T.MeshLambertMaterial({ map: crownMap(), alphaTest: 0.34 })
  mat.onBeforeCompile = (shader) => {
    // Compensate for the transparent black pixels blended into the
    // mipmaps, so the distant ridge has no dark rings around the cutouts.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb /= max(.39, diffuseColor.a);',
    )
    Object.assign(shader.uniforms,climate(scene))
    shader.vertexShader = 'uniform float breeze, breezeTime, seasonTurn, snow;\n' + shader.vertexShader
      .replace(
        '#include <uv_vertex>',
        `
        #include <uv_vertex>
        float tile = mod(float(gl_InstanceID),4.);
        vMapUv = .5 * (vMapUv * .98 + .01 + vec2(mod(tile,2.), floor(tile*.5)));
      `,
      )
      .replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
        mvPosition.xy += transformed.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        vec2 cell = instanceMatrix[3].xz;
        float grove=.5+.32*sin(cell.x*.041+cell.y*.014)+.18*fract(cell.y*.328);
        if(seasonTurn<.5) vColor.rgb*=vec3(1.21,1.26,.97);
        if(seasonTurn==2.)vColor.rgb=mix(vColor.rgb,vec3(.41,.114,.033),smoothstep(.36,.9,grove)*.68);
        if(seasonTurn>2.5)vColor.rgb=mix(vColor.rgb*vec3(.88,.74,.78),vec3(.62,.75,.81),snow*grove*uv.y);
        float phase = dot(cell, vec2(.21,.154))-breezeTime;
        float tilt = (.45 + .18*sin(phase) + .22*cos(phase*1.75)) * breeze;
        mvPosition.xyz += mat3(viewMatrix) * vec3(.88,0.,.48) * tilt * uv.y;
        gl_Position = projectionMatrix * mvPosition;
      `,
      )
  }
  return mat
}

export function createForest(scene, heightAt) {
  const rand = random(59227)
  // One jittered sample in each 5 m cell, skipping the campus shadow pass.
  const crown = new T.PlaneGeometry(1, 1)
  const normal = crown.attributes.normal
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0)
  const trees = new T.InstancedMesh(crown, forestMaterial(scene), 104 * 138)
  const matrix = new T.Matrix4()
  const cool = new T.Color(0x3d6e63),
    warm = new T.Color(0x688b53)
  const tint = new T.Color()
  let count = 0
  for (let i = 0; i < 104; i++) {
    for (let j = 0; j < 138; j++) {
      const x = -500 + 5 * (i + rand()),
        z = -490 + 5 * (j + rand())
      const y = heightAt(x, z)
      if (!(y > 3)) continue
      const patch = Math.sin(0.054 * x + 0.083 * z) * Math.cos(0.039 * z - 0.067 * x)
      const height = 8 + rand() * 4 + patch
      const width = height * (0.85 + rand() * 0.47)
      matrix.makeScale(width, 1.23 * height, width).setPosition(x, y + 0.42 * height, z)
      trees.setMatrixAt(count, matrix)
      tint.lerpColors(cool, warm, 0.28 + patch * 0.26 + rand() * 0.22)
      trees.setColorAt(count++, tint.multiplyScalar(0.78 + 0.42 * rand()))
    }
  }
  trees.count = count
  trees.name = 'landscape/ridge-forest'
  if (count) scene.add(trees)
}
