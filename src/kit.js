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
export function makeKit(scene, sky, shared = null) {
  const boxGeo = new T.BoxGeometry()
  const batches = new Map(),
    shapes = new Map(),
    labels = new Map()
  const colliders = []
  const brick = shared?.brick ?? masonry(texture('red_brick', 1.63), 0xffe4dc)
  const stone = shared?.stone ?? masonry(texture('concrete_wall_007', 4.1), new T.Color(1.68, 1.8, 1.94))
  const plain = new T.MeshLambertMaterial()
  const glass =
    shared?.glass ??
    new T.MeshPhongMaterial({
      color: 0x263344,
      envMap: sky,
      reflectivity: 0.37,
      combine: T.MixOperation,
      shininess: 65,
    })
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
      fill.addColorStop(0, gold ? '#885318' : '#f7f6ed')
      fill.addColorStop(0.43, gold ? '#dfac44' : '#ffffff')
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
  function roof(x, y, z, w, d, rise, rot = 0) {
    if (d > w) {
      ;[w, d] = [d, w]
      rot += PI / 2
    }
    const edge = w / 2,
      side = d / 2,
      ridge = edge - side * 0.83
    const corners = [
      [-edge, side],
      [edge, side],
      [edge, -side],
      [-edge, -side],
    ]
    const ends = [
      [-ridge, 0],
      [ridge, 0],
      [ridge, 0],
      [-ridge, 0],
    ]
    const vs = [],
      uv = []
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      const p = corners[i],
        q = corners[j],
        a = ends[i],
        b = ends[j]
      function add([u, v], top) {
        const [X, Z] = local(x, z, rot, u, v)
        vs.push(X, y + (top ? rise : 0), Z)
        uv.push(i % 2 ? v : u, top ? Math.hypot(side, rise) : 0)
      }
      add(p, false)
      add(q, false)
      add(b, true)
      if (i % 2 === 0) {
        add(p, false)
        add(b, true)
        add(a, true)
      }
      const [X, Z] = local(x, z, rot, p[0], p[1]),
        [U, V] = local(x, z, rot, a[0], a[1])
      const from = new T.Vector3(X, y, Z),
        to = new T.Vector3(U, y + rise, V)
      const delta = to.clone().sub(from)
      const g = new T.CylinderGeometry(0.124, 0.13, delta.length() + 0.4, 8)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()))
      g.translate((X + U) / 2, y + rise / 2 + 0.06, (Z + V) / 2)
      if (!labels.has('ridge')) labels.set('ridge', new T.MeshLambertMaterial({ color: 0x4a4e55 }))
      grouped(g, labels.get('ridge'))
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    grouped(g, roofMat)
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
