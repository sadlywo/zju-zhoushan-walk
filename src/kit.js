import * as T from 'three'
import { asset } from './assets.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const PI = Math.PI
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

export function local(x, z, rot, u, v) {
  const c = Math.cos(rot),
    s = Math.sin(rot)
  return [x + u * c + v * s, z - u * s + v * c]
}
export function canvasMap(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
export function texture(file, size = 1) {
  const map = new T.TextureLoader().load(asset('textures/' + file + '.jpg'))
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(1 / size, 1 / size)
  return map
}

// Per-face repeat in metres, even when the building envelope is instanced.
export function masonry(map, color) {
  const mat = new T.MeshLambertMaterial({ map, color })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 faceSize=abs(normal.x)>0.5 ? dims.zy : (abs(normal.y)>0.5 ? dims.xz : dims.xy);
        vMapUv=(mapTransform * vec3(uv*faceSize,1.)).xy;
      #endif
    `,
    )
  }
  return mat
}
// One atlas for the whole campus. Vary the blinds and interior shadows per
// opening, while retaining the shared environment map and dusk illumination.
function facadeGlass(sky) {
  const map = canvasMap(512, 512, (g) => {
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * 256, y = Math.floor(i / 2) * 256
      const shade = g.createLinearGradient(0, y, 0, y + 256)
      shade.addColorStop(0, '#18222d')
      shade.addColorStop(0.25, '#304252')
      shade.addColorStop(0.81, '#455662')
      shade.addColorStop(1, '#263341')
      g.fillStyle = shade
      g.fillRect(x, y, 256, 256)
      const drop = [8, 58, 110, 180][i]
      g.fillStyle = '#8f908b'
      g.fillRect(x, y, 256, drop)
      g.fillStyle = '#595e5f'
      for (let n = 2; n < drop; n += 7) g.fillRect(x, y + n, 256, 2)
      g.fillStyle = '#10182188'
      g.fillRect(x, y + drop, 256, 4)
      g.strokeStyle = '#151c27'
      g.lineWidth = 12
      g.strokeRect(x + 6, y + 6, 244, 244)
    }
  })
  const glass = new T.MeshPhongMaterial({
    map,
    envMap: sky,
    reflectivity: 0.28,
    combine: T.MixOperation,
    shininess: 65,
  })
  glass.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 size = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        float sampleID = fract(dot(instanceMatrix[3].xyz, vec3(.718, .391, .255)));
        float cell = max(size.x, size.z) > 5. ? 0. : floor(sampleID * sampleID * 4.);
        vMapUv = .5 * (vec2(mod(cell, 2.), floor(cell * .5)) + .01 + uv * .98);
      #endif
    `,
    )
  }
  return glass
}

export function makeKit(scene, sky, shared = null) {
  const boxGeo = new T.BoxGeometry()
  const batches = new Map(),
    shapes = new Map(),
    labels = new Map()
  const colliders = []
  const brick = shared?.brick ?? masonry(texture('red_brick', 1.63), 0xffe4dc)
  const stone = shared?.stone ?? masonry(texture('concrete_wall_007', 4.1), new T.Color(1.68, 1.8, 1.94))
  const plain = new T.MeshLambertMaterial()
  const glass = shared?.glass ?? facadeGlass(sky)
  const tiles =
    shared?.tiles ??
    canvasMap(256, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, 0)
      for (const [at, c] of [
        [0, '#252a34'],
        [0.2, '#777d86'],
        [0.4, '#444953'],
        [0.73, '#323745'],
        [1, '#242a32'],
      ])
        grad.addColorStop(at, c)
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#282c34'
      g.fillRect(0, 0, w, 10)
    })
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping
  tiles.repeat.set(4.9, 2.8)
  const roofMat = new T.MeshLambertMaterial({ map: tiles, side: T.DoubleSide })
  const subject = new T.Object3D()
  function box(x, y, z, w, h, d, material, rot = 0, tint = 0xffffff, cast = true) {
    if (typeof material !== 'object') {
      tint = material
      material = plain
    }
    // Split by neighbourhood for frustum culling.
    const area = Math.floor((x + 70) / 170) + ',' + Math.floor((z + 60) / 170)
    const key = area + ':' + material.id + ':' + cast
    if (!batches.has(key)) batches.set(key, { material, cast, items: [] })
    subject.position.set(x, y, z)
    subject.rotation.set(0, rot, 0)
    subject.scale.set(w, h, d)
    subject.updateMatrix()
    batches.get(key).items.push([subject.matrix.clone(), new T.Color(tint)])
  }
  function obstacle(x, z, w, d, rot = 0, h = 20) {
    colliders.push({ x, z, w, d, rot, h })
  }
  function mesh(g, m, cast = true) {
    const obj = new T.Mesh(g, m)
    obj.castShadow = cast
    obj.receiveShadow = true
    scene.add(obj)
    return obj
  }
  function grouped(geo, mat, cast = true) {
    const key = mat.id + '-' + cast
    if (!shapes.has(key)) shapes.set(key, { mat, cast, geos: [] })
    shapes.get(key).geos.push(geo.index ? geo.toNonIndexed() : geo)
  }
  function cylinder(x, y, z, top, bottom, h, color, n = 24) {
    if (!labels.has(color)) labels.set(color, new T.MeshLambertMaterial({ color }))
    const geo = new T.CylinderGeometry(top, bottom, h, n).translate(x, y, z)
    grouped(geo, labels.get(color))
  }
  function sign(str, x, y, z, w, h, rot = 0, style = 'gold') {
    const pixels = Math.min(1536, Math.max(384, Math.ceil(w * 155)))
    const map = canvasMap(pixels, Math.max(64, Math.round((pixels * h) / w)), (g, width, height) => {
      const size = Math.min(height * 0.94, (width / str.length) * 0.98)
      g.font = 'bold ' + size + 'px KaiTi, STKaiti, SimSun, serif'
      g.textBaseline = 'middle'
      g.textAlign = 'center'
      const gold = style === 'gold'
      const fill = g.createLinearGradient(0, 0, 0, height)
      fill.addColorStop(0, gold ? '#b56b13' : '#f7f6ed')
      fill.addColorStop(0.39, gold ? '#ffe090' : '#ffffff')
      if (gold) fill.addColorStop(0.52, '#b17520')
      if (gold) fill.addColorStop(0.69, '#edbb5d')
      fill.addColorStop(1, gold ? '#6f380b' : '#ece6d8')
      g.fillStyle = fill
      g.shadowColor = '#391b0cac'
      g.shadowBlur = 4
      g.shadowOffsetY = 3
      for (let i = 0; i < str.length; i++) g.fillText(str[i], (width * (i + 0.5)) / str.length, height * 0.53)
    })
    const plane = mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
      false,
    )
    plane.position.set(x, y, z)
    plane.rotation.y = rot
  }
  function poster(x, y, z, w, h, rot, draw) {
    const width = Math.min(1024, Math.max(320, Math.ceil(210 * w)))
    const map = canvasMap(width, Math.min(1024, Math.ceil((width * h) / w)), draw)
    const p = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }), false)
    p.position.set(x, y, z)
    p.rotation.y = rot
  }
  function roof(x, y, z, w, d, rise, rot = 0, gabled = false, covering = roofMat) {
    if (d > w) {
      ;[w, d] = [d, w]
      rot += PI / 2
    }
    const hip = gabled ? 0.25 : 1
    const edge = w / 2,
      side = d / 2,
      ridge = edge - side * 0.83 * hip
    const corners = [
      [-edge, side],
      [edge, side],
      [edge, -side],
      [-edge, -side],
    ]
    const ends = corners.map(([u, v]) => [Math.sign(u) * ridge, v * (1 - hip)])
    const vs = [],
      uv = []
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      const p = corners[i],
        q = corners[j],
        a = ends[i],
        b = ends[j]
      function add([u, v], fraction) {
        const [X, Z] = local(x, z, rot, u, v)
        vs.push(X, y + rise * fraction, Z)
        uv.push(i % 2 ? v : u, fraction * Math.hypot(side, rise))
      }
      add(p, 0)
      add(q, 0)
      add(b, hip)
      if (i % 2 === 0 || gabled) {
        add(p, 0)
        add(b, hip)
        add(a, hip)
      }
      if (gabled && i % 2 === 0) {
        add(a, hip)
        add(b, hip)
        add([b[0], 0], 1)
        add(a, hip)
        add([b[0], 0], 1)
        add([a[0], 0], 1)
      }
      const [X, Z] = local(x, z, rot, p[0], p[1]),
        [U, V] = local(x, z, rot, a[0], a[1])
      const from = new T.Vector3(X, y, Z),
        to = new T.Vector3(U, y + hip * rise, V)
      const delta = to.clone().sub(from)
      const g = new T.CylinderGeometry(0.124, 0.13, delta.length() + 0.4, 8)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()))
      g.translate((X + U) / 2, y + hip * rise / 2 + 0.06, (Z + V) / 2)
      if (!labels.has('ridge')) labels.set('ridge', new T.MeshLambertMaterial({ color: 0x4a4e55 }))
      grouped(g, labels.get('ridge'))
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    grouped(g, covering)
    // The teaching wings have a short hip below a vented triangular gable.
    // Layer the projecting fascia, pale bargeboards and louvres as one mesh.
    if (gabled) {
      const positions = [], colors = []
      const half = side * (1 - hip), high = rise * (1 - hip)
      for (const s of [-1, 1]) {
        function vertex(v, h, offset, tint) {
          const [X, Z] = local(x, z, rot, s * (ridge + offset), v)
          positions.push(X, y + hip * rise + h, Z)
          colors.push(tint.r, tint.g, tint.b)
        }
        for (const [scale, offset, color] of [
          [1, 0, 0x3e424d], [0.913, 0.023, 0xefebe1],
          [0.84, 0.046, 0x817f79], [0.813, 0.062, 0xf0ebe0], [0.593, 0.081, 0x29303c],
        ]) {
          const tint = new T.Color(color)
          vertex(-s * half * scale, 0, offset, tint)
          vertex(0, high * scale, offset, tint)
          vertex(s * half * scale, 0, offset, tint)
        }
        for (let k = 1; k <= 8; k++) {
          const [X, Z] = local(x, z, rot, s * (ridge + 0.11), 0)
          box(X, y + hip * rise + high * k / 15, Z, 0.061, 0.051, 2 * half * (0.59 - k / 15), 0x757c83, rot, undefined, false)
        }
      }
      const panels = new T.BufferGeometry()
      panels.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      panels.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      panels.computeVertexNormals()
      if (!labels.has('gable')) labels.set('gable', new T.MeshLambertMaterial({ vertexColors: true }))
      grouped(panels, labels.get('gable'))
    }
    box(x, y - 0.2, z, w, 0.4, d, 0x343641, rot)
    box(x, y + rise + 0.1, z, 2 * ridge + 0.65, 0.28, 0.36, 0x3d4047, rot)
    for (const s of [-1, 1]) {
      const [u, v] = local(x, z, rot, s * ridge, 0)
      box(u, y + rise + 0.28, v, 0.24, 0.44, 0.28, 0x393b43, rot)
    }
  }
  function finish() {
    for (const { material, items, cast } of batches.values()) {
      const obj = new T.InstancedMesh(boxGeo, material, items.length)
      items.forEach(([m, c], i) => {
        obj.setMatrixAt(i, m)
        obj.setColorAt(i, c)
      })
      obj.castShadow = cast
      obj.receiveShadow = true
      scene.add(obj)
    }
    for (const { geos, mat, cast } of shapes.values()) mesh(mergeGeometries(geos), mat, cast)
    batches.clear()
    shapes.clear()
  }
  return {
    scene,
    roofMat,
    box,
    obstacle,
    mesh,
    grouped,
    cylinder,
    sign,
    poster,
    roof,
    finish,
    brick,
    stone,
    glass,
    tiles,
    colliders,
  }
}
