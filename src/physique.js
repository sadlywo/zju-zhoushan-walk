import { BufferAttribute, MathUtils, Vector3 } from 'three'

// tools/character/measure-physique.mjs samples eleven half sections on the
// MakeHuman hm08 body. All share the 2,000-unit height of our bind pose.
// Preserve the existing joint and grip positions when tailoring the clothes.
const profiles = [
  { shoulders: 289, chest: 185, chestDepth: 129, waist: 152, waistDepth: 109, hips: 182,
    biceps: 50, forearm: 47, thigh: 97, knee: 62, calf: 68 },
  { shoulders: 301, chest: 195, chestDepth: 138, waist: 157, waistDepth: 114, hips: 186,
    biceps: 58, forearm: 49, thigh: 105, knee: 65, calf: 72 },
  { shoulders: 270, chest: 157, chestDepth: 112, waist: 148, waistDepth: 98, hips: 204,
    biceps: 45, forearm: 40, thigh: 93, knee: 63, calf: 63 },
]

const { smoothstep: ease, lerp } = MathUtils
const { abs, sin, cos, exp, atan2, sign, SQRT1_2 } = Math
const bell = t => exp(-t * t)
// A fold has a rounded crest and a smaller valley immediately beside it.
const fold = t => bell(t) - .63 * bell(t - 1.24)

function hood(x, y, z) {
  const edge = ease(abs(x), 120, 236) * ease(y, 510, 650)
  const gathered = ease(abs(x), 64, 116) * ease(y, 542, 652)
  return [x * (1 - .115 * edge), y - 33 * edge - 10 * gathered, z + 6 * edge]
}

function jacket(x, y, z, p) {
  const a = abs(x), s = sign(x)
  const front = ease(z, -105, 58)
  const hip = 1 - ease(y, 34, 230)
  const rib = ease(y, 229, 453)
  const torsoWidth = lerp(p.waist + 12, p.chest + 4, rib)
  const torsoDepth = lerp(p.waistDepth + 10, p.chestDepth + 7, rib)
  const waist = lerp(torsoWidth / lerp(180, 197, rib), (198 + (p.hips - 190) * .29) / 224, hip)
    + .043 * bell((y - 153) / 41) - .019 * bell((y - 4) / 56) - .026 * bell((y - 262) / 78)
  const fit = 1 - ease(y, 488, 655)
  const depth = lerp(torsoDepth / 136, .84, hip)
  const chest = bell((y - 437) / 89) * bell((a - 80) / 88)
  const drape = (1 - ease(a, 145, 194)) * front
  // Shoulder seams carry the weight of the hood. Build the fabric up over
  // the deltoids without changing the attachment at the base of the neck.
  const shoulder = (p.shoulders - 282) * ease(a, 64, 185) * bell((y - 587) / 112)
  const slope = 24 * ease(a, 98, 254) * ease(y, 468, 611)
  const hem = ease(y, -25, 46) * (1 - ease(y, 188, 327))
  const sling = ease(y,202,340) * (1-ease(y,404,552)) * ease(a,61,145)
  const folds = sling * (
    4.4 * fold((y-260-.52*a+12*s)/25) - 3.8 * fold((y-302-.62*a+12*s)/23)
  ) + hem * (
    4.4 * fold((y - 71 - .14 * x + 19 * sin(x * .021)) / 22) +
    4.1 * fold((y - 143 + .28 * a - 13 * sin(x * .03)) / 21) +
    2.4 * cos(.061 * x + .013 * y)
  )
  const taper=.042*bell((y-224)/122)
  const torsoX = x * (1 + (waist - 1) * fit-taper) + s * (.69 * shoulder + folds * .64 * ease(a, 71, 148))
  // The original ribbing hung well below the hip. Raise the hem and its
  // pocket together, blending out before the embroidery and drawstrings.
  const torsoY = y - slope + 66 * (1 - ease(y, 20, 345)) + 8 * hip * (1 - ease(a, 0, 182))
  const torsoZ = z + (z + 34) * (depth - 1) * fit * lerp(.62, .28, front)
    + folds * (front * 2 - 1) + drape * chest * 5.4
  const t = (a - y + 811) * .5
  const cross = (a + y - 811) * SQRT1_2
  const sleeve = ease(a, 157, 240) * ease(cross, -125, -67) * ease(t, 144, 243)
  if (sleeve === 0) return [torsoX, torsoY, torsoZ]

  // The arms are at 45 degrees in the bind pose. Measure the cuff and
  // sleeve perpendicular to the humerus, following the bent wrist in Z.
  const center = -46 + 20 * ease(t, 209, 419) + 77 * ease(t, 430, 640)
  const angle = atan2(z - center, cross)
  const cap = 1 - ease(t, 227, 332)
  const forearm = ease(t, 382, 447)
  const cuff = ease(t, 516, 591)
  const radius = lerp(p.biceps + 6, p.forearm + 7, forearm)
  const crown = .77 + (p.shoulders - 289) * .005
  const cut = lerp(lerp(radius / lerp(60, 71, forearm), crown, cap), .92, cuff)
  const bend = (t - 445 + 14 * cos(angle + .31 * s)) / 19
  const scrunch = (t - 559 - 13 * sin(angle * 2 + s)) / 14
  const roll = 6.1 * fold(bend) - 4.6 * fold(bend + 1.9) + 4.6 * fold(scrunch)
    + 2.3 * sin(5 * angle + .008 * t) * ease(t, 275, 371) * (1 - cuff)
  const shift = ((p.shoulders - 289) * .48 - 11) * (1 - ease(t, 255, 557))
  const lift = ((cut - 1) * cross + shift + roll * cos(angle)) * SQRT1_2
  return [
    lerp(torsoX, x + s * lift, sleeve),
    lerp(torsoY, y + lift - 33 * cap, sleeve),
    lerp(torsoZ, center + (z - center) * cut + roll * sin(angle), sleeve),
  ]
}

function trousers(x, y, z, p, joint) {
  // Some inner-knee vertices cross the centreline in the bind pose. Above
  // the knees both legs share weights, below use the dominant leg bone.
  const side = y > -360 ? sign(x) : joint >= 51 ? -1 : 1
  const h = -y, a = x * side
  // Compression folds sit at the knee and just above the shoe. The grain
  // twists down the outseam so the two legs don't bunch at identical heights.
  const knee = ease(h, 130, 380)
  const calf = ease(h, 466, 625)
  const ankle = ease(h, 663, 860)
  const axisX = 104 + 7 * calf
  const axisZ = -34 + 10 * knee - 21 * calf
  const angle = atan2(z - axisZ, a - axisX)
  const thigh = lerp((p.thigh - 4) / 100, (p.knee + 7) / 97, knee)
  const lower = lerp((p.calf + 5) / 91, (p.calf * .34 + 33) / 76, ankle)
  const scale = lerp(thigh, lower, calf)
  // Delay the independent taper near the centre seam until the two
  // trouser legs split. This avoids folding narrow triangles back on themselves.
  const pair = lerp(ease(h, 110, 281), ease(h, 71, 227), ease(a, 45, 125))
  const bend = (h - 438 + 27 * cos(angle) - 11 * sin(angle * 2)) / 26
  const breakLine = (h - 834 + 14 * sin(angle + x * .009)) / 18
  const foldDepth = 5.1 * fold(bend) - 4.8 * fold(bend - 2)
    + 5.7 * fold(breakLine) + 4.1 * fold(breakLine - 2.2)
    + 2.3 * sin(angle * 5 + h * .008) * ease(h, 535, 758)
  // Ease the inseam to keep adjacent thighs separate in a planted stride.
  const inner = ease(a, 0, 65)
  const width = (scale - 1) * (a - axisX) + foldDepth * cos(angle)
  const hip = ((p.hips - 208) * .35 - 9) * ease(a, 50, 185)
  const dx = lerp(hip, width * (width < 0 ? inner : 1), pair)
  const dz = (scale - 1) * (z - axisZ) + foldDepth * sin(angle)
  const cuff = ease(h, 611, 919)
  const rise = lerp(45, 31, ease(z, -114, 3))
  const inseam = 44 * (1 - ease(a, 60, 191)) * ease(h, -40, 136) * (1 - ease(h, 240, 418))
  return [x + side * dx, y + rise * cuff + inseam, z + dz * pair]
}

function trainer(x, y, z) {
  // Taper the outsole around the ankle, keeping the heel and the toe hinge
  // in place for the authored foot rolls, pedal strokes and jump landings.
  const axis = sign(x) * (111 + .105 * (z + 46))
  return [axis + (x - axis) * .92, y, z - 25 * ease(z, 99, 220)]
}

function ankle(x, y, z) {
  const axis = sign(x) * 111
  return [axis + .86 * (x - axis), y - 14 * (1 - ease(y, -909, -855)), -40 + .84 * (z + 40)]
}

function copyXYZ(attribute) {
  if (!attribute.isInterleavedBufferAttribute) return attribute.clone()
  const copy = new BufferAttribute(new Float32Array(attribute.count * 3), 3)
  for (let i = 0; i < attribute.count; i++) {
    copy.setXYZ(i, attribute.getX(i), attribute.getY(i), attribute.getZ(i))
  }
  return copy
}

// Garment UV seams duplicate vertices. Accumulate the area-weighted normals
// before copying them back to the split UVs, preserving the original topology.
function garmentNormals(source, position, changed) {
  const normal = copyXYZ(source.attributes.normal)
  const groups = new Map(), sums = []
  for (const i of changed) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].join(',')
    if (!groups.has(key)) groups.set(key, new Vector3())
    sums[i] = groups.get(key)
  }
  const u = new Vector3(), v = new Vector3(), o = new Vector3()
  const ids = source.index.array
  for (let j = 0; j < ids.length; j += 3) {
    const a = ids[j], b = ids[j + 1], c = ids[j + 2]
    if (!sums[a]) continue
    o.fromBufferAttribute(position, a)
    u.fromBufferAttribute(position, b).sub(o)
    v.fromBufferAttribute(position, c).sub(o)
    u.cross(v)
    sums[a].add(u)
    sums[b].add(u)
    sums[c].add(u)
  }
  for (const n of groups.values()) n.normalize()
  for (const i of changed) {
    const n = sums[i]
    if (n.lengthSq()) normal.setXYZ(i, n.x, n.y, n.z)
  }
  return normal
}

export function sculptBody(source, parts, build) {
  const p = profiles[build] ?? profiles[0]
  const position = copyXYZ(source.attributes.position)
  const changed = []
  const garments = { [parts.hood]: hood, [parts.sweater]: jacket, [parts.trousers]: trousers }
  for (const id of parts.shoes) garments[id] = trainer
  for (const id of parts.ankles) garments[id] = ankle
  for (let i = 0; i < position.count; i++) {
    const sculpt = garments[source.labels[i]]
    if (!sculpt) continue
    const [x, y, z] = sculpt(
      position.getX(i) * 1000, position.getY(i) * 1000, position.getZ(i) * 1000, p,
      source.attributes.skinIndex.getX(i),
    )
    position.setXYZ(i, x / 1000, y / 1000, z / 1000)
    // Preserve the hard edges of the hood and shoes and their normal maps.
    if (sculpt === jacket || sculpt === trousers) changed.push(i)
  }
  return { position, normal: garmentNormals(source, position, changed) }
}
