// Run with Node from the project root. The checked-in student.glb serves as
// both input and output. Optional arguments are the input and output paths.
import { readFileSync, writeFileSync } from 'node:fs'
import { AnimationMixer, Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const input = process.argv[2] ?? 'public/character/student.glb'
const file = readFileSync(input)
const size = file.readUInt32LE(12)
const json = JSON.parse(file.toString('utf8', 20, 20 + size))
const geometry = file.subarray(28 + size)
// Pose sampling needs no browser or image decoder. All texture bytes are
// copied verbatim from the input container.
globalThis.self = globalThis
globalThis.createImageBitmap = async () => ({})
const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '')
const reference = animations.find((a) => a.name === 'reference') ?? animations.find((a) => a.name === 'idle')
const mixer = new AnimationMixer(scene)
mixer.clipAction(reference).play()
mixer.update(0)
scene.updateMatrixWorld(true)

const { sin, cos, PI } = Math
const { clamp, lerp, smoothstep } = MathUtils
const rad = PI / 180
const vec = (x, y, z) => new Vector3(x, y, z)
const rotation = (pitch, yaw = 0, roll = 0) =>
  new Quaternion().setFromEuler(new Euler(pitch * rad, yaw * rad, roll * rad, 'YXZ'))
const node = (name) => scene.getObjectByName(name)
const pos = (name) => node(name).getWorldPosition(vec())
const local = {},
  world = {}
scene.traverse((bone) => {
  if (bone.isBone) {
    world[bone.name] = bone.getWorldQuaternion(new Quaternion())
    local[bone.name] = bone.quaternion.clone()
  }
})

const skin = node('casual-walker')
const hips = node('hips')
const samples = { _L: [], _R: [] }
const contacts = { _L: new Set(), _R: new Set() }
for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
  const p = skin.localToWorld(skin.getVertexPosition(i, vec()))
  if (p.y < 0.135) {
    samples[p.x > 0 ? '_L' : '_R'].push(i)
  }
}

// Assemble the pose in world coordinates, then store local bone rotations.
const joints = new Set()
function orient(name, q) {
  const b = node(name)
  b.quaternion.copy(b.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q)).normalize()
  joints.add(b)
}
function aim(name, direction) {
  const neutral = vec(0, 1, 0).applyQuaternion(world[name])
  orient(name, new Quaternion().setFromUnitVectors(neutral, direction.normalize()).multiply(world[name]))
}

// Continuous periodic cubic interpolation of key poses. Phase 0 is the
// left heel strike. The right leg runs the same cycle half a stride later.
function curve(keys, t, slopes) {
  let i = 0
  while (t > keys[i + 1][0]) i++
  const [a, x] = keys[i],
    [b, y] = keys[i + 1]
  const [l, p] = keys[i - 1] ?? [keys.at(-2)[0] - 1, keys.at(-2)[1]]
  const [r, q] = keys[i + 2] ?? [keys[1][0] + 1, keys[1][1]]
  const u = (t - a) / (b - a),
    v = 1 - u
  const dx = (i === 0 && slopes ? slopes[0] : (y - p) / (b - l)) * (b - a)
  const dy = (i === keys.length - 2 && slopes ? slopes[1] : (q - x) / (r - a)) * (b - a)
  return x * (1 + 2 * u) * v * v + y * (1 + 2 * v) * u * u + dx * u * v * v - dy * v * u * u
}

const gaits = {
  walk: {
    stride: 1.58,
    stance: 0.574,
    reach: 0.345,
    pitch: [
      [0, -16],
      [0.085, 0],
      [0.24, 0],
      [0.39, 1],
      [0.47, 11],
      [0.574, 46],
      [0.65, 47],
      [0.77, 16],
      [0.9, -8],
      [1, -16],
    ],
    swing: [
      [0.574, -0.453],
      [0.65, -0.395],
      [0.75, -0.13],
      [0.85, 0.186],
      [0.942, 0.381],
      [1, 0.32],
    ],
    clearance: [
      [0.574, 0],
      [0.642, 0.07],
      [0.73, 0.091],
      [0.85, 0.037],
      [0.94, 0.032],
      [1, 0],
    ],
  },
  run: {
    stride: 3.32,
    stance: 0.282,
    reach: 0.294,
    pitch: [
      [0, -5],
      [0.055, 0],
      [0.139, 1],
      [0.215, 23],
      [0.282, 56],
      [0.373, 78],
      [0.53, 70],
      [0.687, 36],
      [0.82, 4],
      [0.94, -10],
      [1, -5],
    ],
    swing: [
      [0.282, -0.502],
      [0.343, -0.556],
      [0.45, -0.458],
      [0.572, -0.262],
      [0.706, 0.058],
      [0.83, 0.355],
      [0.909, 0.432],
      [1, 0.287],
    ],
    clearance: [
      [0.282, 0],
      [0.365, 0.14],
      [0.485, 0.25],
      [0.585, 0.231],
      [0.71, 0.167],
      [0.818, 0.115],
      [0.926, 0.078],
      [1, 0],
    ],
  },
}

function leg(side, sign, phase, gait) {
  const running = gait === gaits.run
  const t = (phase + (sign < 0 ? 0.5 : 0)) % 1
  const pitch = gait ? curve(gait.pitch, t) * rad : 0
  const landing = gait && t <= gait.stance
  const lift = gait && !landing ? curve(gait.clearance, t, [0, 0]) : 0
  // Pivot on the forefoot during push-off while the shoe rolls forward.
  const pivot = (pitch > 0 ? 0.17 : -0.08) * (1 - cos(pitch)) + 0.08 * sin(pitch)
  const z = !gait
    ? sign * 0.069
    : landing
      ? gait.reach - t * gait.stride + pivot
      : curve(gait.swing, t, running ? [-1.8, -3.1] : [-0.86, -1.36])
  const x = !gait ? 0.112 : (running ? 0.047 : 0.071) + 0.034 * sin(PI * t) ** 2
  const thigh = 'thigh' + side,
    shin = 'calf' + side,
    foot = 'foot' + side
  const inward = gait ? -sign * (running ? 5.8 : 3) : 0
  const tilt = rotation(pitch / rad, inward).multiply(world[foot])
  const toe = rotation(pitch / rad - 12 * smoothstep(pitch, 0.15, 0.94), inward).multiply(world['toe' + side])
  // Measure ankle-to-floor height from the actual sole and toe bend. This
  // keeps the body arc independent of which foot is leaving the ground.
  orient(foot, tilt)
  orient('toe' + side, toe)
  scene.updateMatrixWorld(true)
  const p = vec()
  let low = Infinity,
    marker
  for (const i of samples[side]) {
    const y = skin.getVertexPosition(i, p).y
    if (y < low) {
      low = y
      marker = i
    }
  }
  contacts[side].add(marker)
  const target = vec(sign * x, pos(foot).y - low + lift, z)

  // Keep a little flexion as the knee approaches maximum extension.
  const axis = target.sub(pos(thigh))
  const upper = node(shin).position.length(),
    lower = node(foot).position.length()
  const max = upper + lower - 0.002
  if (axis.length() > max - 0.013) {
    const length = max - 0.013 * Math.exp((max - 0.013 - axis.length()) / 0.013)
    const reach = Math.sqrt(Math.max(0, length ** 2 - axis.x ** 2 - axis.y ** 2))
    axis.z = Math.sign(axis.z) * reach
  }
  const length = clamp(axis.length(), Math.abs(upper - lower) + 0.001, max)
  axis.normalize()
  const knee = vec(sign * 0.053, 0, 1)
  knee.addScaledVector(axis, -axis.dot(knee)).normalize()
  const along = (upper * upper + length * length - lower * lower) / (2 * length)
  const bend = Math.sqrt(Math.max(0, upper * upper - along * along))
  aim(thigh, axis.clone().multiplyScalar(along).addScaledVector(knee, bend))
  aim(
    shin,
    axis
      .clone()
      .multiplyScalar(length - along)
      .addScaledVector(knee, -bend),
  )
  orient(foot, tilt)
  orient('toe' + side, toe)
}

function arm(side, sign, w, gait) {
  const running = gait === gaits.run
  const swing = -sign * cos(w + (running ? 0.46 : 0.19))
  const front = (swing + 1) * 0.5
  const upper = !gait ? -7 + 2 * sign + 1.8 * sin(w) : running ? -14 + 42 * swing : -6 + 21 * swing
  const elbow = !gait ? 19 + sign * 2 : running ? 91 + 13 * swing - 4 * sin(w) * sign : 20 + 7 * swing
  const out = running ? lerp(0.084, 0.028, front) : 0.045
  const direction = (angle, offset) => vec(offset, -cos(angle * rad), sin(angle * rad))
  aim('upperarm' + side, direction(upper, (sign * out) / 0.305))
  // The trailing hand passes outside the hip. The forward hand arcs toward
  // the centre of the chest, staying clear of the shoulder strap.
  const across = !gait ? 0.01 : running ? lerp(0.005, -0.088, front) : lerp(0.025, -0.032, front)
  aim('forearm' + side, direction(upper + elbow, (sign * across) / 0.258))
  const hand = node('hand' + side)
  hand.quaternion.copy(local[hand.name]).multiply(rotation(running ? -6 : -9, sign * 4))
  joints.add(hand)
  for (const finger of ['index', 'middle', 'ring', 'pinky']) {
    for (let i = 1; i <= 3; i++) {
      const joint = node(finger + '_0' + i + side)
      const curl = (running ? [0, 65, 68, 41] : [0, 26, 32, 19])[i]
      joint.quaternion.copy(local[joint.name]).multiply(rotation(-curl))
      joints.add(joint)
    }
  }
  const thumb = node('thumb_01' + side)
  thumb.quaternion.copy(local[thumb.name]).multiply(rotation(-7, 0, sign * (running ? 24 : 9)))
  joints.add(thumb)
}

function pose(phase, gait, glance) {
  const w = phase * 2 * PI,
    running = gait === gaits.run
  const breathing = sin(w * 2 + 0.5)
  const shift = gait ? (running ? 0.018 : 0.03) * sin(w + 0.08) : 0.026 * sin(w) + 0.007
  const height = !gait
    ? 0.923 + 0.003 * breathing
    : running
      ? 0.877 - 0.035 * cos(2 * w - 1.71)
      : 0.899 - 0.021 * cos(2 * w - 0.31)
  hips.position.set(shift, height, 0)
  const twist = gait ? cos(w + 0.35) * (running ? 10 : 7) : 3 * sin(w - 0.4)
  const roll = gait ? (running ? 2.7 : 3) * sin(w) : 1.6 * sin(w) + 0.6
  const lean = running ? 14 - 1.4 * sin(2 * w) : gait ? 4 - 0.7 * cos(2 * w) : 0.6 + 0.7 * breathing
  orient('hips', rotation(running ? -2 : -10, -twist, roll))
  orient('spine', rotation(lean * 0.8, -0.45 * twist, 0.5 * roll))
  orient('spine1', rotation(lean, 0.32 * twist, -0.4 * roll))
  orient('chest', rotation(lean, twist, -0.85 * roll))
  const gaze = glance ? 21 * sin(w) - 7 * sin(2 * w) : 0
  orient('neck', rotation(lean * 0.55 + 4, 0.46 * twist + 0.32 * gaze, -0.4 * roll))
  orient('head', rotation(lean * 0.27 + 1.4 + 0.7 * breathing, 0.13 * twist + gaze, -0.23 * roll))
  node('Daypack').position.y = gait ? (running ? 0.005 : 0.002) * cos(2 * w + 0.48) : 0.0015 * breathing
  arm('_L', 1, w, gait)
  arm('_R', -1, w, gait)
  // The second pass accounts for ankle vertices influenced by the shin.
  for (let i = 0; i < 2; i++) {
    leg('_L', 1, phase, gait)
    leg('_R', -1, phase, gait)
  }
}

function bake(name, duration, count) {
  const channels = new Map()
  function record(bone, path, value) {
    const key = bone.name + path
    if (!channels.has(key))
      channels.set(key, { node: json.nodes.findIndex((n) => n.name === bone.name), path, values: [] })
    const data = channels.get(key).values
    const flip =
      path === 'rotation' && data.length && new Quaternion().fromArray(data, data.length - 4).dot(value) < 0
    data.push(...value.toArray().map((x) => (flip ? -x : x)))
  }
  for (let i = 0; i <= count; i++) {
    pose(i / count, gaits[name], name === 'look_around')
    record(hips, 'translation', hips.position)
    record(node('Daypack'), 'translation', node('Daypack').position)
    for (const bone of joints) record(bone, 'rotation', bone.quaternion)
  }
  const animation = { name, channels: [], samplers: [] }
  const input = accessor(
    Array.from({ length: count + 1 }, (_, i) => (duration * i) / count),
    1,
  )
  for (const { node, path, values } of channels.values()) {
    const width = path === 'rotation' ? 4 : 3
    values.splice(0, width, ...values.slice(-width))
    const output = accessor(values, width)
    animation.channels.push({ sampler: animation.samplers.length, target: { node, path } })
    animation.samplers.push({ input, output })
  }
  json.animations.push(animation)
}

// Retain the source reference pose, wave and all meshes. Copy only referenced
// views and accessors so repeating the bake never accumulates obsolete clips.
const chunks = [],
  views = [],
  accessors = [],
  copied = new Map(),
  shared = new Map()
let offset = 0
function append(bytes, description = {}) {
  views.push({ ...description, buffer: 0, byteOffset: offset, byteLength: bytes.length })
  const padding = Buffer.alloc(-bytes.length & 3)
  chunks.push(bytes, padding)
  offset += bytes.length + padding.length
  return views.length - 1
}
function view(i) {
  if (!shared.has(i)) {
    const v = json.bufferViews[i],
      start = v.byteOffset ?? 0
    shared.set(i, append(geometry.subarray(start, start + v.byteLength), v))
  }
  return shared.get(i)
}
function copy(i) {
  if (!copied.has(i)) {
    const a = json.accessors[i]
    accessors.push({ ...a, bufferView: view(a.bufferView) })
    copied.set(i, accessors.length - 1)
  }
  return copied.get(i)
}
function accessor(values, width) {
  const data = new Float32Array(values)
  if (!data.every(Number.isFinite)) throw Error('Non-finite pose')
  const bufferView = append(Buffer.from(data.buffer))
  const a = {
    bufferView,
    componentType: 5126,
    count: data.length / width,
    type: width === 1 ? 'SCALAR' : 'VEC' + width,
  }
  if (width === 1) Object.assign(a, { min: [data[0]], max: [data.at(-1)] })
  accessors.push(a)
  return accessors.length - 1
}
// Raise only the padded section over the shoulder seam. Leave the buckles,
// pocket, body of the pack and lower straps fitted to their original points.
const bag = json.meshes.find((m) => m.name === 'Daypack')
if (!bag.extras?.fitted) {
  const data = json.accessors[bag.primitives[0].attributes.POSITION]
  const start = json.bufferViews[data.bufferView].byteOffset
  for (let i = 0; i < data.count; i++) {
    const at = start + i * 12
    const x = geometry.readFloatLE(at),
      y = geometry.readFloatLE(at + 4),
      z = geometry.readFloatLE(at + 8)
    if (Math.abs(x) < 0.07 || z < -0.133 || y < 0.11) continue
    const raised = y + 0.044 * smoothstep(y, 0.11, 0.25)
    const front = z + 0.008 * smoothstep(z, 0.04, 0.14) * smoothstep(y, 0.11, 0.17)
    geometry.writeFloatLE(raised, at + 4)
    geometry.writeFloatLE(front, at + 8)
    data.max[1] = Math.max(data.max[1], geometry.readFloatLE(at + 4))
    data.max[2] = Math.max(data.max[2], geometry.readFloatLE(at + 8))
  }
  bag.extras = { fitted: true }
}
for (const image of json.images) image.bufferView = view(image.bufferView)
for (const mesh of json.meshes)
  for (const p of mesh.primitives) {
    p.indices = copy(p.indices)
    for (const key of Object.keys(p.attributes)) p.attributes[key] = copy(p.attributes[key])
  }
for (const skin of json.skins) skin.inverseBindMatrices = copy(skin.inverseBindMatrices)
json.animations = json.animations.filter((a) => a.name === reference.name || a.name === 'wave')
for (const clip of json.animations) {
  if (clip.name === reference.name) clip.name = 'reference'
  for (const s of clip.samplers) {
    s.input = copy(s.input)
    s.output = copy(s.output)
  }
}
bake('idle', 7.2, 60)
bake('look_around', 7.2, 60)
bake('walk', 1.04, 64)
bake('run', 0.62, 64)
// During crossfades the renderer only needs to test the few vertices that
// supported the real shoe at some point in a gait cycle.
const body = json.nodes.find((n) => n.name === 'casual-walker')
body.extras = { ...body.extras, soles: { _L: [...contacts._L], _R: [...contacts._R] } }
json.asset.copyright =
  'Casual Walker CC0 1.0, https://tevy.dev/models/casual-walker. Accessories and new gait animations by ZJU Zhoushan Walk contributors.'
Object.assign(json, { bufferViews: views, accessors, buffers: [{ byteLength: offset }] })
const text = Buffer.from(JSON.stringify(json))
const metadata = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)])
const header = Buffer.alloc(20),
  bin = Buffer.alloc(8)
header.write('glTF')
header.writeUInt32LE(2, 4)
header.writeUInt32LE(28 + metadata.length + offset, 8)
header.writeUInt32LE(metadata.length, 12)
header.write('JSON', 16)
bin.writeUInt32LE(offset)
bin.write('BIN', 4)
writeFileSync(process.argv[3] ?? input, Buffer.concat([header, metadata, bin, ...chunks]))
