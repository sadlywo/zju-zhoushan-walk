import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Batch all rigid parts sharing a material in their parent's local space, keeping
// the few animated fittings independently steerable. One unit is a metre.
export function vesselKit(root) {
  const paint = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.68 })
  const rubber = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.93 })
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.32,
    metalness: 0.35,
  })
  const glazing = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.17,
    transparent: true,
    depthWrite: false,
    opacity: 0.24,
  })
  const lights = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const buckets = new Map()
  const boxGeo = new T.BoxGeometry()
  const ballGeo = new T.SphereGeometry(1, 12, 8)
  const rods = new Map()
  const mat = new T.Matrix4()
  const normalMat = new T.Matrix3()
  const p = new T.Vector3(),
    n = new T.Vector3(),
    scale = new T.Vector3(),
    color = new T.Color()
  const yAxis = new T.Vector3(0, 1, 0)
  const q = new T.Quaternion(),
    euler = new T.Euler()

  function batch(material = paint) {
    if (!buckets.has(material)) buckets.set(material, { v: [], n: [], c: [], indices: [] })
    return buckets.get(material)
  }
  function append(g, c, material) {
    const b = batch(material),
      start = b.v.length / 3
    const { position, normal } = g.attributes
    normalMat.getNormalMatrix(mat)
    color.set(c)
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(mat)
      n.fromBufferAttribute(normal, i).applyNormalMatrix(normalMat)
      b.v.push(p.x, p.y, p.z)
      b.n.push(n.x, n.y, n.z)
      b.c.push(color.r, color.g, color.b)
    }
    if (g.index) for (const i of g.index.array) b.indices.push(i + start)
    else for (let i = 0; i < position.count; i++) b.indices.push(i + start)
  }
  function solid(g, pos, size, c, rotation = [0, 0, 0], material) {
    q.setFromEuler(euler.set(...rotation))
    mat.compose(p.fromArray(pos), q, scale.fromArray(size))
    append(g, c, material)
  }
  function box(pos, size, c, rotation, material) {
    solid(boxGeo, pos, size, c, rotation, material)
  }
  function soft(pos, size, c, radius, rotation, material) {
    solid(new RoundedBoxGeometry(...size, 1, radius), pos, [1, 1, 1], c, rotation, material)
  }
  function ball(pos, radii, c, material) {
    solid(ballGeo, pos, radii, c, undefined, material)
  }
  function ring(pos, r, tube, c, rotation, material) {
    solid(new T.TorusGeometry(r, tube, 8, 28), pos, [1, 1, 1], c, rotation, material)
  }
  function rod(a, b, radius, c, material, segments = 8, taper = 1) {
    const key = segments + '/' + taper
    if (!rods.has(key)) rods.set(key, new T.CylinderGeometry(taper, 1, 1, segments))
    p.fromArray(a)
    n.fromArray(b).sub(p)
    scale.set(radius, n.length(), radius)
    p.addScaledVector(n, 0.5)
    q.setFromUnitVectors(yAxis, n.normalize())
    mat.compose(p, q, scale)
    append(rods.get(key), c, material)
  }
  function path(points, r, c, material, segments) {
    for (let i = 1; i < points.length; i++) rod(points[i - 1], points[i], r, c, material, segments)
  }
  function face(points, c, material) {
    const b = batch(material),
      start = b.v.length / 3
    p.fromArray(points[0])
    n.fromArray(points[1]).sub(p).cross(scale.fromArray(points[2]).sub(p)).normalize()
    color.set(c)
    for (const point of points) {
      b.v.push(...point)
      b.n.push(n.x, n.y, n.z)
      b.c.push(color.r, color.g, color.b)
    }
    for (let i = 2; i < points.length; i++) b.indices.push(start, start + i - 1, start + i)
  }
  // Extruded side elevations use ship stations (z, height).
  function profile(x, thickness, points, c, material) {
    const at = (i, s) => [x + (s * thickness) / 2, points[i][1], points[i][0]]
    const tris = T.ShapeUtils.triangulateShape(
      points.map((a) => new T.Vector2(...a)),
      [],
    )
    for (const s of [-1, 1]) {
      for (const tri of tris)
        face(
          tri.map((i) => at(i, s)),
          c,
          material,
        )
    }
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length
      face([at(i, -1), at(i, 1), at(j, 1), at(j, -1)], c, material)
    }
  }
  function finish() {
    for (const [material, b] of buckets) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(b.v, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3))
      g.setIndex(b.indices)
      g.computeBoundingSphere()
      const mesh = new T.Mesh(g, material)
      mesh.receiveShadow = material !== glazing && material !== lights
      mesh.castShadow = mesh.receiveShadow
      root.add(mesh)
    }
    buckets.clear()
    return root
  }
  return { paint, rubber, metal, glazing, lights, box, soft, ball, ring, rod, path, face, profile, finish }
}

// Canvas decals keep the offline build self-contained. Share each texture across both sides.
export function decal(root, width, height, draw) {
  if (typeof document === 'undefined') return () => {}
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  draw(ctx)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({
    map,
    alphaTest: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  return (pos, w, h, rotation, geometry) => {
    const mesh = new T.Mesh(geometry ?? new T.PlaneGeometry(w, h), material)
    mesh.rotation.set(...rotation)
    mesh.position.fromArray(pos)
    root.add(mesh)
  }
}
