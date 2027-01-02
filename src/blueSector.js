import * as T from 'three'
import { canvasMap, random } from './kit.js'
import { parts, specimen } from './blueModels.js'
import { creature, group, passenger } from './blueExpeditionModels.js'
import { sky } from './blueHabitat.js'

const { sin, cos, PI } = Math
const gold = 0xf2bc24,
  amber = 0xf26b27,
  ink = 0x102637,
  white = 0xf2f1dc,
  alloy = 0x8fb1b3,
  rust = 0x9c5032,
  teal = 0x009b99

function sign(root, text, x, y, z, width = 1.26) {
  const map = canvasMap(256, 96, (ctx, w, h) => {
    ctx.fillStyle = '#133746'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#f5db9a'
    ctx.lineWidth = 5
    ctx.strokeRect(6, 6, w - 12, h - 12)
    ctx.fillStyle = '#fcffe2'
    ctx.textAlign = 'center'
    ctx.font = 'bold 59px sans-serif'
    ctx.fillText(text, w / 2, 68, 220)
  })
  const panel = new T.Mesh(
    new T.PlaneGeometry(width, width * 0.375),
    new T.MeshLambertMaterial({ map, side: T.DoubleSide, fog: false }),
  )
  panel.position.set(x, y, z)
  root.add(panel)
}

function wreck(root, mat) {
  const k = parts(root, mat),
    rand = random(46)
  k.box(0x31433e, 0, -24.44, -3.88, 6.44, 0.31, 14.82)
  k.box(0x442f32, 0, -22.45, -10.88, 6.43, 4.22, 0.28)
  for (const side of [-1, 1]) {
    k.box(rust, 3.17 * side, -22.42, -3.88, 0.26, 4.44, 14.82)
    for (let i = 0; i < 12; i++) {
      const z = 2.72 - i * 1.19
      k.box(0x604735, 2.984 * side, -22.04, z, 0.163, 4.69, 0.135)
      k.box(0x41535c, side * 2.08, -19.875, z, 2.34, 0.158, 0.165, 0, 0, -0.28 * side)
      k.ring(alloy, side * 2.983, -21.562, z - 0.53, 0.28, 0.054, 0, PI * 0.5)
      k.oval(ink, side * 3, -21.562, z - 0.53, 0.05, 0.253, 0.253)
    }
    for (let i = 0; i < 69; i++) {
      const size = 0.057 + 0.125 * rand(),
        y = -24.31 + rand() * 4.02
      k.small(i % 6 ? 0x666e56 : 0xc3834c, 2.99 * side, y, -10.5 + rand() * 13.79, size, size * 1.38, size)
    }
    k.box(0x394844, side * 1.78, -19.553, -6.92, 3.43, 0.22, 7.79)
    k.box(rust, side * 2.55, -21.05, 3.487, 1.17, 2.16, 0.36)
  }
  for (let j = 0; j < 6; j++) {
    const x = 1.965 * (j % 2 ? -1 : 1),
      z = -j * 1.59 + 0.019
    k.box(0x6b5640, x, -23.736, z, 1.32, 1.17, 1.18)
    for (const d of [-1, 1]) k.box(ink, x + d * 0.457, -23.736, z, 0.08, 1.196, 1.21)
  }
  k.tube(gold, 0.043, [
    [1.27, -22.2, 3.46],
    [1.63, -23.92, 1.98],
    [1.36, -23.01, -3.18],
    [1.82, -22.672, -6.33],
    [0, -23.26, -9.85],
  ])
  sign(root, 'A · 27', 1.28, -22.03, 3.733)
  sign(root, 'B · 46', 1.54, -22.77, -3.29)
  k.box(amber, 0, -23.937, -9.77, 1.46, 0.77, 0.934)
  for (const d of [-1, 1]) k.box(ink, d * 0.498, -23.937, -9.77, 0.108, 0.781, 0.969)
  k.box(alloy, 0, -23.782, -9.288, 0.392, 0.197, 0.055)
  k.finish()
  const lid = group(root, 0, -23.54, -10.256)
  const top = parts(lid, mat)
  top.box(gold, 0, 0, 0.46, 1.496, 0.151, 0.958)
  top.finish()
  return (s) => {
    lid.rotation.x = -1.51 * (s.notes.vault ? 1 : s.target.id === 'vault' ? s.scan : 0)
  }
}

function farm(root, mat) {
  const base = group(root, 5, -0.61, -2.1),
    k = parts(base, mat),
    rand = random(29)
  for (const r of [3.27, 3.61]) k.ring(0x192f43, 0, 0, 0, r, 0.115, PI * 0.5)
  for (let i = 0; i < 30; i++) {
    const a = (i * PI) / 15,
      x = 3.39 * sin(a),
      z = 3.39 * cos(a)
    if (i % 3 === 0) k.oval(amber, x, 0, z, 0.292, 0.252, 0.293)
    if (i < 14 || i > 16) k.rod(teal, 0.019, [x, 0, z], [x, -4.82, z])
    if (i % 3 === 0) k.rod(white, 0.038, [x, 0, z], [x, -4.9, z])
  }
  for (let i = 1; i <= 14; i++) k.ring(i === 14 ? alloy : teal, 0, -i * 0.34, 0, 3.4, 0.019, PI * 0.5)
  k.rod(white, 0.036, [-7, 0.54, 7.1], [-7, -4.88, 7.1])
  k.oval(gold, -7, 0.23, 7.1, 0.504, 0.447, 0.506)
  k.box(teal, -7, -1.4, 7.1, 0.45, 0.67, 0.28)
  for (let i = 0; i < 2; i++) {
    k.box(i ? 0x27dd98 : amber, -7.113 + 0.22 * i, -1.41, 7.252, 0.129, i ? 0.35 : 0.081, 0.045)
  }
  for (let row = 0; row < 3; row++) {
    const z = -5.92 - row * 1.77
    k.rod(white, 0.045, [-14, -0.87, z], [-6, -0.87, z])
    for (let i = 0; i < 9; i++) {
      const x = -14 + i
      k.oval(i % 2 ? gold : teal, x, -0.844, z, 0.236, 0.182, 0.224)
      k.rod(white, 0.019, [x, -0.87, z], [x, -4.43, z])
      for (let j = 0; j < 6; j++) {
        const sign = j % 2 ? 1 : -1
        k.oval(
          j % 2 ? 0x56702a : 0x64a43d,
          x + sign * 0.164,
          -1.57 - j * 0.458,
          z,
          0.161,
          0.612,
          0.058,
          rand() * 0.29,
          0,
          sign * 0.43,
        )
      }
    }
  }
  k.finish()
  const patchNet = group(base, 0, -3.67, -3.44),
    net = parts(patchNet, mat)
  for (let j = 0; j < 8; j++) {
    const p = (j - 3.5) * 0.21
    net.box(amber, p, 0, 0, 0.042, 1.48, 0.043)
    net.box(amber, 0, p, 0, 1.48, 0.042, 0.043)
  }
  net.finish()
  const feed = group(base),
    pellets = parts(feed, mat)
  for (let i = 0; i < 50; i++)
    pellets.small(0xd9b165, (rand() - 0.5) * 1.66, rand() * 1.32, (rand() - 0.5) * 1.02, 0.041)
  pellets.finish()
  const school = []
  for (let i = 0; i < 7; i++) {
    const fish = creature('bream', mat)
    fish.scale.setScalar(0.35)
    base.add(fish)
    school.push(fish)
  }
  return (s) => {
    const amount = s.target.id === 'repair' ? s.scan : +!!s.notes.repair
    patchNet.scale.x = Math.max(0.036, amount)
    const portion = s.target.id === 'feed' ? s.scan : 0
    feed.visible = !!portion
    feed.position.set(0, -1.36 - portion * 1.76, 1.72)
    for (const [i, fish] of school.entries()) {
      const t = 0.91 * s.sceneTime + i * 2.34
      fish.position.set(2.21 * sin(t), -2.51 + 0.68 * cos(i + 2.54 * t), 2.35 * cos(t) + 0.42 * portion)
      fish.rotation.y = PI * 0.5 + t
    }
  }
}

function column(root, mat, s) {
  const k = parts(root, mat)
  for (const p of s.samples) {
    if (p.id !== 'chimney') {
      k.rod(0x9a9f65, 0.027, [p.x, -113, p.z], [p.x, p.y, p.z])
      k.oval(gold, p.x, p.y, p.z, 0.376, 0.336, 0.363)
      k.rod(white, 0.127, [p.x, p.y - 1.2, p.z], [p.x, p.y, p.z])
      k.ring(0xbcffb8, p.x, p.y, p.z, 0.58, 0.046, PI * 0.5)
    }
    sign(root, -p.y + ' m', p.x, p.y + 0.74, p.z)
  }
  const rand = random(921)
  for (let i = 0; i < 14; i++) {
    const z = -11.95 + 0.99 * cos(i * 2.31),
      x = 0.48 + 2.96 * sin(i * 2.4),
      h = 2.55 + rand() * 4.69
    k.rod(i % 2 ? 0x453d38 : 0x516966, 0.41, [x, -112.5, z], [x + 0.16, -112.5 + h, z])
    k.ring(0xcc965a, x + 0.16, -112.5 + h, z, 0.341, 0.085, PI * 0.5)
  }
  k.finish()
}

function pollution(root, mat) {
  const bottle = group(root, 4.32, -20.8, 3),
    k = parts(bottle, mat)
  k.rod(0x99d6df, 0.159, [0, -0.34, 0], [0, 0.27, 0])
  k.oval(0xb1e2e4, 0, 0.27, 0, 0.16, 0.125, 0.16)
  k.rod(0x2672b7, 0.169, [0, -0.143, 0], [0, 0.135, 0])
  k.rod(amber, 0.097, [0, 0.339, 0], [0, 0.45, 0])
  k.finish()
  const net = specimen('net', mat)
  root.add(net)
  net.position.set(-3.2, -22.85, 0.25)
  net.rotation.x = 0.54
  const oil = group(root, 5.02, -24.8, -6),
    drum = parts(oil, mat)
  drum.rod(0xb43722, 0.498, [0, -0.81, 0], [0, 0.68, 0])
  for (const y of [-0.751, -0.26, 0.26, 0.67]) drum.ring(ink, 0, y, 0, 0.512, 0.033, PI * 0.5)
  drum.box(gold, 0, 0, 0.496, 0.21, 0.218, 0.068, 0, 0, PI * 0.25)
  drum.finish()
  const plume = group(root, -5.2, -24.23, -6),
    mist = parts(plume, mat)
  for (let i = 0; i < 80; i++)
    mist.small(i % 3 ? 0xbbb136 : 0xd49922, i * 0.12, 0.17 * sin(i * 2.58), cos(i) * 0.31, 0.057)
  mist.finish()
  return (s) => {
    const t = s.sceneTime
    bottle.rotation.z = 1.1 + 0.12 * sin(t * 1.73)
    bottle.position.y = -20.8 + 0.16 * sin(2.3 * t) + (s.target.id === 'pet' ? s.scan : 0)
    bottle.visible = !s.notes.pet
    net.visible = !s.notes.snare
    net.scale.setScalar(1 - (s.target.id === 'snare' ? s.scan : 0) * 0.93)
    plume.position.x = -5.12 - ((0.78 * t) % 1)
    plume.position.z = -6 + 0.19 * sin(t)
  }
}

function sea(root, mat, u, s) {
  sky(root, u, true)
  const water = new T.Mesh(
    new T.PlaneGeometry(224, 224, 176, 176).rotateX(-PI * 0.5),
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `
      uniform float t;
      varying vec3 point;
      void main(){
        point=position;
        point.y=.134*sin(position.z*1.21+position.x*.46-t*1.64)+.056*cos(.83*position.x+position.z*.88-t*.73);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
      fragmentShader: `
      uniform float t;
      uniform vec3 shadowPoint;
      varying vec3 point;
      void main(){
        vec2 p=point.xz;
        float swell=cos(p.y*1.21+p.x*.46-t*1.64)*.134;
        float wave=-sin(.83*p.x+p.y*.88-t*.73)*.056;
        vec3 n=normalize(vec3(-.46*swell-.83*wave,1.,-1.21*swell-.88*wave));
        n.xz+=vec2(.08*sin(2.3*p.x+6.*p.y+t),.1*sin(p.y*12.+sin(p.x*3.+t)-t*3.));
        vec3 eye=normalize(point-cameraPosition);
        float edge=pow(1.-abs(dot(eye,n)),3.);
        vec3 c=mix(vec3(.015,.179,.213),vec3(.158,.434,.598),.51+point.y*1.75+edge*.26);
        c+=.69*pow(max(0.,dot(normalize(reflect(eye,n)),normalize(vec3(-.5,.37,-.67)))),71.);
        c=mix(c,vec3(.689,.827,.87),smoothstep(22.,95.,length(p)));
        c*=.58+.42*smoothstep(.45,1.63,distance(p,shadowPoint.xz));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  root.add(water)
  const k = parts(root, mat)
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39
    k.oval(i % 2 ? 0x486e6f : 0x567d6b, 64 * cos(a), -3, 64 * sin(a), 12, 7 + 3.48 * sin(i), 19)
  }
  k.box(0xb58a59, 2, 0.237, 13.5, 8, 0.39, 4)
  for (let i = 0; i < 5; i++) k.rod(ink, 0.157, [-1 + i * 1.5, -1, 11.43], [-1 + i * 1.5, 0.92, 11.43])
  k.oval(gold, 0, 0.183, 4, 0.429, 0.431, 0.429)
  k.rod(white, 0.073, [0, 0.1, 4], [0, 1.29, 4])
  k.small(amber, 0, 1.39, 4, 0.112)
  k.oval(teal, 0, 0.078, -7.74, 1.74, 0.318, 0.617)
  k.box(white, 0, 0.187, -7.74, 1.22, 0.54, 0.57)
  k.finish()
  const people = s.samples.slice(1, 3).map((p, i) => {
    const child = group(root)
    passenger(child, mat, i ? gold : amber)
    return { child, p }
  })
  const line = group(root),
    ring = parts(line, mat)
  ring.ring(amber, 0, 0, 0, 0.419, 0.096, PI * 0.5)
  for (const d of [-1, 1]) ring.box(white, d * 0.414, 0, 0, 0.138, 0.198, 0.143)
  ring.finish()
  const rope = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1, 6), new T.MeshBasicMaterial({ color: 0xfbc678 }))
  root.add(rope)
  const start = new T.Vector3(),
    end = new T.Vector3(),
    axis = new T.Vector3(0, 1, 0)
  return (s) => {
    line.visible = rope.visible = !!(s.scan && s.target.operation === 'throw')
    for (const { child, p } of people) {
      child.visible = !s.notes[p.id]
      child.position.set(p.x, 0.117 + 0.082 * sin(s.sceneTime * 2.17 + p.x), p.z)
      child.rotation.y = Math.atan2(s.x - p.x, s.z - p.z)
      if (line.visible && p === s.target) {
        const f = s.scan
        start.set(s.x + 0.5, 0.846, s.z + 0.15)
        line.position.copy(start).lerp(child.position, Math.min(1, f * 2.16))
        line.position.y += Math.max(0, sin(Math.min(1, f * 2.16) * PI)) * 1.376
        if (f > 0.5) {
          child.position.lerp(start, (f - 0.5) * 2)
          line.position.copy(child.position)
        }
        rope.position.copy(start).lerp(line.position, 0.5)
        rope.scale.y = line.position.distanceTo(start)
        rope.quaternion.setFromUnitVectors(axis, end.subVectors(line.position, start).normalize())
      }
    }
  }
}

export function sector(root, mat, u, s) {
  switch (s.mode) {
    case 'wreck':
      return wreck(root, mat)
    case 'farm':
      return farm(root, mat)
    case 'pollution':
      return pollution(root, mat)
    case 'rescue':
      return sea(root, mat, u, s)
    case 'sub':
      column(root, mat, s)
      break
    case 'photo': {
      const animals = s.samples.map((p) => {
        const animal = creature(p.id, mat)
        root.add(animal)
        animal.scale.setScalar(p.size)
        const tail = animal.getObjectByName('fin')
        return { animal, tail, p }
      })
      return (s) => {
        for (const { animal, tail, p } of animals) {
          animal.position.set(p.x, p.y - p.size * 0.6, p.z)
          animal.rotation.y = 0.71 + 0.68 * sin(s.sceneTime * 0.78 + p.number * 1.42)
          if (tail) tail.rotation.y = 0.42 * sin(s.sceneTime * 4.51 + p.number)
          if (p.id === 'bell') animal.scale.y = p.size * (1 + 0.16 * sin(s.sceneTime * 3.2))
        }
      }
    }
  }
}
