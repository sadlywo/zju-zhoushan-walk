import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasMap } from './kit.js'
import { exercises, squatRack } from './trainingProgram.js'

const steel = 0xb5c6cd, dark = 0x182631, rubber = 0x273843, gold = 0xffbe58
const blue = 0x1464ae, green = 0x007861
const pi = Math.PI

// Each unit is batched independently, so moving a bar also moves every
// collar, plate, marker and knurl ring without adding a draw per detail.
function assembly() {
  const parts = []
  function add(g, tint) {
    g.deleteAttribute('uv')
    if (g.index) g = g.toNonIndexed()
    const color = new T.Color(tint), rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(g)
  }
  function box(x, y, z, w, h, d, tint, r = 0) {
    const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)
    add(g.translate(x, y, z), tint)
  }
  function axle(x, y, z, length, radius, tint, segments = 32) {
    add(new T.CylinderGeometry(radius, radius, length, segments).rotateZ(pi / 2).translate(x, y, z), tint)
  }
  function finish(name, roughness = .52) {
    const obj = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness }))
    obj.name = name
    obj.castShadow = obj.receiveShadow = true
    return obj
  }
  return { add, box, axle, finish }
}

function decal(parent, map, w, h, x, y, z, turn = 0) {
  const label = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, alphaTest: .35 }))
  label.position.set(x, y, z)
  if (turn) label.rotation.y = turn
  else label.rotation.x = -pi / 2
  parent.add(label)
}

function barbell(id) {
  const { add, axle, box, finish } = assembly()
  const plate = id === 'squat' ? 0xb32e39 : id === 'bench' ? green : blue
  axle(0, 0, 0, 1.36, .0145, steel)
  if (id === 'squat') {
    axle(0, 0, 0, .36, .032, rubber)
    for (const s of [-1, 1]) axle(.164 * s, 0, 0, .017, .033, gold)
  }
  for (const s of [-1, 1]) {
    axle(.412 * s, 0, 0, .412, .015, 0x8c9ca6)
    for (const x of [.37, .405, .455, .572])
      axle(s * x, 0, 0, .006, .0155, 0xe3f0f2)
    axle(s * .676, 0, 0, .064, .042, dark)
    axle(s * .89, 0, 0, .42, .025, steel)
    axle(s * .744, 0, 0, .074, .22, plate, 56)
    for (const x of [.712, .775]) {
      axle(s * x, 0, 0, .011, .225, 0x152431, 56)
      add(new T.TorusGeometry(.207, .007, 8, 48).rotateY(pi / 2).translate(s * x, 0, 0), plate)
    }
    axle(s * .744, 0, 0, .081, .10, plate)
    axle(s * .744, 0, 0, .084, .076, dark)
    axle(s * .744, 0, 0, .09, .053, steel)
    axle(s * .81, 0, 0, .044, .049, dark, 12)
    axle(s * .837, 0, 0, .012, .041, gold)
    box(s * .81, .051, 0, .033, .036, .025, steel)
    axle(s * 1.092, 0, 0, .018, .026, plate)
    axle(s * 1.103, 0, 0, .005, .018, dark)
  }
  const mesh = finish('奥杆与包胶杠铃片', .36)
  const ink = canvasMap(512, 512, g => {
    g.translate(256, 256)
    g.fillStyle = '#eef5f6'
    g.textAlign = 'center'
    for (let i = 0; i < 2; i++) {
      g.font = '900 56px Arial'
      g.fillText('Z J U', 0, -143)
      g.rotate(pi / 2)
      g.font = 'bold 49px Arial'
      g.fillText(id === 'squat' ? '25' : id === 'bench' ? '10' : '20', 0, -142)
      g.rotate(pi / 2)
    }
  })
  for (const s of [-1, 1]) decal(mesh, ink, .447, .447, s * .783, 0, 0, s * pi / 2)
  return mesh
}

function dumbbell() {
  const { axle, finish } = assembly()
  axle(0, 0, 0, .185, .016, steel)
  for (const s of [-1, 1]) {
    axle(s * .105, 0, 0, .052, .089, rubber, 6)
    axle(s * .131, 0, 0, .014, .085, gold, 6)
    axle(s * .145, 0, 0, .026, .089, dark, 6)
    axle(s * .159, 0, 0, .006, .056, rubber)
    axle(s * .164, 0, 0, .006, .022, steel)
    axle(s * .07, 0, 0, .01, .02, dark)
  }
  const mesh = finish('六角哑铃')
  mesh.rotation.y = pi / 2
  return mesh
}

function squatFrame({ box, axle }) {
  const { y, z, safetyHeight } = squatRack
  const post = z - .14
  box(0, 2.028, post, 1.08, .128, .083, dark, .007)
  box(0, 2.028, post + .043, .66, .027, .005, gold)
  box(0, .08, -.963, 1.08, .076, .087, rubber)
  for (const side of [-1, 1]) {
    const x = side * .54
    box(x, .061, -.209, .094, .092, 1.65, dark, .009)
    for (const depth of [-.954, .534]) {
      box(x, .033, depth, .146, .064, .166, rubber)
      axle(x, .076, depth, .114, .017, steel, 6)
    }
    box(x, 1.08, post, .087, 2.04, .084, dark, .007)
    box(x, 2.1, post, .092, .024, .091, gold)
    box(x, 1.165, post + .046, .064, 1.465, .009, steel)
    for (let i = 0; i < 25; i++) {
      const h = .46 + .058 * i
      box(x, h, post + .051, .014, .014, .002, rubber)
      axle(x, h, post, .089, .009, 0x091419, 10)
    }
    // J-cups with a rubber saddle and raised retaining lip.
    box(x, y - .044, post, .107, .162, .122, 0xa33a32, .006)
    box(x, y - .041, z, .088, .042, .176, gold, .006)
    box(x, y - .018, z, .084, .006, .14, rubber)
    box(x, y - .014, z + .069, .088, .067, .021, gold, .006)
    // Spotter arms are below the bottom of the measured bar path.
    box(x, safetyHeight - .089, post, .112, .188, .132, rubber, .006)
    box(x, safetyHeight - .061, -.143, .091, .095, .758, dark, .006)
    box(x, safetyHeight - .009, -.14, .09, .018, .726, rubber)
    box(x, safetyHeight - .028, .232, .098, .14, .03, gold, .004)
    for (const height of [safetyHeight - .089, y - .08]) {
      axle(x, height, post, .137, .021, steel, 6)
      axle(x + side * .071, height, post, .024, .013, gold)
    }
  }
}

function platform(id) {
  const { box, axle, finish } = assembly()
  box(0, -.021, 0, 2.78, .04, 2.56, dark, .012)
  if (id === 'squat') squatFrame({ box, axle })
  if (id === 'deadlift' || id === 'squat') {
    for (let i = -4; i <= 4; i++) box(i * .125, -.001, 0, .124, .004, 2.51, i % 2 ? 0xc89561 : 0xd3a671)
  }
  for (const s of [-1, 1]) {
    box(s * 1.344, 0, 0, .015, .003, 2.48, gold)
    box(0, 0, s * 1.23, 2.69, .003, .014, gold)
    for (let i = 0; i <= 8; i++) box(s * 1.31, 0, i * .25 - 1, i % 2 ? .04 : .07, .003, .009, steel)
    if (id === 'bench') {
      box(s * .542, .065, -.462, .132, .115, 1.05, rubber, .015)
      box(s * .542, .694, -.616, .08, 1.35, .093, dark, .012)
      box(s * .542, .82, -.56, .065, 1.04, .02, steel)
      for (let i = 0; i < 13; i++) box(s * .542, .406 + .075 * i, -.549, .022, .022, .003, dark)
      box(s * .542, 1.035, -.55, .096, .04, .215, gold, .007)
      box(s * .542, 1.07, -.456, .096, .084, .028, gold)
      box(s * .542, 1.376, -.616, .09, .02, .11, gold)
      box(s * .542, .535, -.294, .078, .077, .622, dark)
      box(s * .542, .582, -.294, .078, .024, .62, rubber)
      for (const z of [-.923, -.06]) box(s * .542, .043, z, .164, .076, .14, dark)
    }
    if (id === 'row') {
      box(s * .894, .036, 0, .51, .072, .58, dark, .014)
      box(s * .894, .31, 0, .17, .56, .13, steel)
      box(s * .894, .3, .067, .111, .38, .008, rubber)
      box(s * .894, .554, 0, .41, .068, .42, rubber, .015)
      for (const x of [-.135, .135]) box(s * .894 + x, .598, 0, .033, .048, .42, gold)
    }
  }
  if (id === 'bench') {
    for (const z of [-.52, .515]) {
      box(0, .045, z, .53, .085, .12, dark, .014)
      box(0, .203, z, .112, .336, .115, steel)
      axle(0, .28, z, .134, .02, dark, 6)
    }
    box(0, .289, 0, .101, .114, 1.28, rubber)
    box(0, .38, 0, .315, .093, 1.34, 0x1e334e, .026)
    box(0, .349, 0, .317, .007, 1.31, gold)
  }
  const mesh = finish(exercises[id].name + '训练台', .75)
  const ink = canvasMap(768, 128, g => {
    g.fillStyle = '#192d3d'
    g.fillRect(0, 0, 768, 128)
    g.fillStyle = '#ffc866'
    g.fillRect(0, 0, 128, 128)
    g.font = 'bold 65px Arial'
    g.textAlign = 'center'
    g.fillStyle = '#192d3d'
    g.fillText('0' + (Object.keys(exercises).indexOf(id) + 1), 64, 88)
    g.font = 'bold 65px Microsoft YaHei, sans-serif'
    g.fillStyle = '#f5fafb'
    g.fillText(exercises[id].name, 446, 87)
  })
  decal(mesh, ink, 1.27, .212, 0, .004, 1.061)
  return mesh
}

export function trainingGear(scene, entry) {
  const room = new T.Group()
  room.position.set(entry.x, entry.base + .057, entry.z)
  room.rotation.y = entry.rot
  room.name = '体育馆一楼 · 力量训练'
  scene.add(room)
  const stations = {}
  const shade = new T.MeshBasicMaterial({
    map: canvasMap(128, 128, g => {
      const falloff = g.createRadialGradient(64, 64, 6, 64, 64, 64)
      falloff.addColorStop(0, '#030918be')
      falloff.addColorStop(1, '#03091800')
      g.fillStyle = falloff
      g.fillRect(0, 0, 128, 128)
    }),
    transparent: true,
    depthWrite: false,
  })
  for (const [id, spec] of Object.entries(exercises)) {
    const group = new T.Group()
    group.position.set(spec.x, 0, -9.5)
    group.add(platform(id))
    room.add(group)
    const first = id === 'row' ? dumbbell() : barbell(id)
    group.add(first)
    const second = id === 'row' ? first.clone() : null
    if (second) group.add(second)
    const feet = new T.Group()
    for (const s of [1, -1]) {
      const shadow = new T.Mesh(new T.PlaneGeometry(.3, .51), shade)
      shadow.rotation.x = -pi / 2
      shadow.position.set(s * (id === 'bench' ? .32 : id === 'row' ? .18 : .15), .005,
        id === 'bench' ? .67 : id === 'row' ? -.13 : -.062)
      feet.add(shadow)
    }
    group.add(feet)
    function rack() {
      feet.visible = false
      if (second) {
        first.position.set(.894, .665, 0)
        second.position.set(-.894, .665, 0)
      } else if (id === 'bench') first.position.set(0, 1.071, -.501)
      else if (id === 'squat') first.position.set(0, squatRack.y, squatRack.z)
      else first.position.set(0, .225, .015)
    }
    rack()
    function lift({ left, right, feet: ankles }) {
      feet.visible = true
      if (id === 'squat') {
        for (const [i, shadow] of feet.children.entries()) {
          shadow.position.set(ankles[i].x, .005, ankles[i].z + .065)
          shadow.scale.setScalar(1 - (ankles[i].y - .081) * 4)
        }
      }
      if (second) {
        first.position.copy(left)
        second.position.copy(right)
      } else first.position.lerpVectors(left, right, .5)
    }
    stations[id] = { group, rack, lift }
  }
  return stations
}
