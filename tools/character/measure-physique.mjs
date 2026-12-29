import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Vector3 } from 'three'

// Use the MakeHuman team's CC0 mesh and body parameter data only. For reproducibility,
// run with a checkout of makehumancommunity/makehuman at
// a8bc2d54ff0ac92e78ff71431b1023eda42bf482. Pass its makehuman/data directory.
// The renderer consumes only section dimensions, never a second skeleton.
const source = process.argv[2]
if (!source) throw new Error('Pass the path to the MakeHuman data directory')
const rows = path => readFileSync(join(source, path), 'utf8').split(/\r?\n/)

const base = [], joints = new Map(), edges = []
let group
for (const row of rows('3dobjs/base.obj')) {
  const [op, ...cols] = row.trim().split(/\s+/)
  if (op === 'v') base.push(new Vector3(...cols.map(Number)))
  if (op === 'g') group = cols[0]
  if (op !== 'f') continue
  const ids = cols.map(s => parseInt(s, 10) - 1)
  if (group === 'body') {
    for (let i = 0; i < ids.length; i++) edges.push([ids[i], ids[(i + 1) % ids.length]])
  } else if (group.startsWith('joint-')) {
    if (!joints.has(group)) joints.set(group, new Set())
    for (const id of ids) joints.get(group).add(id)
  }
}

function measure(targets) {
  const vertices = base.map(v => v.clone())
  for (const [name, amount] of Object.entries(targets)) {
    for (const row of rows('targets/macrodetails/' + name + '.target')) {
      if (!/^\d/.test(row)) continue
      const [i, x, y, z] = row.split(/\s+/).map(Number)
      vertices[i].addScaledVector(new Vector3(x, y, z), amount)
    }
  }
  const joint = name => {
    const group = joints.get('joint-l-' + name)
    const center = new Vector3()
    for (const i of group) center.add(vertices[i])
    return center.divideScalar(group.size)
  }
  const hip = joint('upper-leg'), knee = joint('knee'), ankle = joint('ankle')
  const shoulder = joint('shoulder'), elbow = joint('elbow'), hand = joint('hand')
  const level = edges.map(([i]) => vertices[i].y)
  const scale = 2000 / (Math.max(...level) - Math.min(...level))

  // Intersect each edge with a plane normal to its local joint axis. Exclude
  // the opposite limb, fingers and neighbouring body parts before measuring.
  function section(center, axis, keep, across) {
    const values = []
    const a = new Vector3(), b = new Vector3()
    for (const [i, j] of edges) {
      a.subVectors(vertices[i], center)
      b.subVectors(vertices[j], center)
      const start = a.dot(axis), end = b.dot(axis)
      if ((start < 0) === (end < 0)) continue
      a.lerp(b, start / (start - end))
      if (keep(a)) values.push(a.dot(across))
    }
    if (values.length < 6) throw Error('Incomplete section')
    return Math.round((Math.max(...values) - Math.min(...values)) * scale / 2)
  }
  const width = new Vector3(1, 0, 0), height = new Vector3(0, 1, 0), depth = new Vector3(0, 0, 1)
  function torso(t, axis) {
    const center = new Vector3(0, hip.y + t * (shoulder.y - hip.y), 0)
    return section(center, height, v => Math.abs(v.x) < (t < .9 ? 1.9 : 2.75), axis)
  }
  function limb(start, end, t, radius) {
    const center = start.clone().lerp(end, t)
    const axis = end.clone().sub(start).normalize()
    const across = new Vector3().crossVectors(axis, depth).normalize()
    return section(center, axis, v => v.length() < radius && v.x > -center.x, across)
  }
  return {
    shoulders: torso(1, width), chest: torso(.71, width), chestDepth: torso(.71, depth),
    waist: torso(.4, width), waistDepth: torso(.4, depth), hips: torso(.02, width),
    biceps: limb(shoulder, elbow, .51, .82), forearm: limb(elbow, hand, .32, .76),
    thigh: limb(hip, knee, .44, 1.13), knee: limb(hip, knee, .97, .88),
    calf: limb(knee, ankle, .39, .93),
  }
}

const profiles = [
  measure({ 'asian-male-young': 1 }),
  measure({ 'asian-male-young': 1, 'universal-male-young-maxmuscle-averageweight': .42, 'universal-male-young-maxmuscle-maxweight': .24 }),
  measure({ 'asian-female-young': 1, 'universal-female-young-averagemuscle-minweight': .33 }),
]
console.log(JSON.stringify(profiles, null, 2))
