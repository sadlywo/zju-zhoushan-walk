import * as T from 'three'
import { makeKit, masonry, canvasMap, random, PI } from './kit.js'
import { fitRoom, furnishedRoom, pointAt, relative, insideEntry } from './rooms.js'
import { gym } from './gym.js'
import { fitFoyer } from './foyerDetails.js'
import { isDorm, furnishDorm } from './dorms.js'
import { furnishLayout } from './interiorLayouts.js'
import { libraryAt } from './libraryLevels.js'
import { fitLibraryLevel, libraryLift } from './libraryInterior.js'

function surfaces() {
  const rnd = random(1910)
  const tile = canvasMap(768, 768, (g, w, h) => {
    g.fillStyle = '#928e81'
    g.fillRect(0, 0, w, h)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const p = 202 + Math.floor(rnd() * 15)
        g.fillStyle = 'rgb(' + p + ',' + (p - 3) + ',' + (p - 11) + ')'
        g.fillRect(i * 192 + 1, j * 192 + 1, 190, 190)
      }
    for (let i = 0; i < 46800; i++) {
      g.fillStyle = rnd() > 0.6 ? '#fff9ee30' : '#453c3719'
      g.fillRect(rnd() * w, rnd() * h, rnd() * 3, 1.8)
    }
  })
  const wood = canvasMap(512, 512, (g, w, h) => {
    for (let j = 0; j < 16; j++) {
      const t = 138 + Math.round(rnd() * 46)
      g.fillStyle = 'rgb(' + t + ',' + (t - 44) + ',' + (t - 81) + ')'
      g.fillRect(0, j * 32, 512, 32)
      for (let i = 0; i < 115; i++) {
        g.fillStyle = rnd() > 0.4 ? '#47201520' : '#fff0c51c'
        g.fillRect(rnd() * 550 - 110, j * 32 + rnd() * 32, 90 + rnd() * 211, rnd() * 1.8)
      }
      g.fillStyle = '#55230570'
      g.fillRect(0, j * 32, 512, 1.5)
      g.fillRect((j * 179) % 512, j * 32, 1.2, 32)
    }
  })
  for (const map of [tile, wood]) {
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.setScalar(1 / 3.2)
  }
  // Subtle plaster grain with light falloff at the skirting and ceiling.
  const plaster = canvasMap(512, 512, (g, w, h) => {
    const wash = g.createLinearGradient(0, 0, 0, h)
    for (const [stop, c] of [
      [0, '#aaa394'],
      [0.07, '#eae5da'],
      [0.24, '#fffdf7'],
      [0.72, '#f7f6f2'],
      [0.96, '#cec9bf'],
      [1, '#aaa8a1'],
    ])
      wash.addColorStop(stop, c)
    g.fillStyle = wash
    g.fillRect(0, 0, w, h)
    const sides = g.createLinearGradient(0, 0, w, 0)
    for (const [stop, c] of [
      [0, '#40392c38'],
      [0.105, '#40392c00'],
      [0.895, '#40392c00'],
      [1, '#40392c38'],
    ])
      sides.addColorStop(stop, c)
    g.fillStyle = sides
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#57493515'
    for (let i = 0; i < 49000; i++) g.fillRect(rnd() * w, rnd() * h, 1, 1)
  })
  const shade = canvasMap(96, 96, (g, w, h) => {
    for (let i = 0; i < 21; i++) {
      g.fillStyle = '#20180c08'
      g.fillRect(i, i, w - 2 * i, h - 2 * i)
    }
  })
  return {
    plaster: new T.MeshLambertMaterial({ map: plaster }),
    tile: masonry(tile, 0xfffcfa),
    wood: masonry(wood, 0xfffbef),
    window: new T.MeshPhongMaterial({
      color: 0x8cb8c7,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      shininess: 90,
      specular: 0xbccfd9,
    }),
    frost: new T.MeshBasicMaterial({ color: 0xd4eaeb, transparent: true, opacity: 0.65, depthWrite: false }),
    skyPanel: new T.MeshBasicMaterial({ color: 0xc4e3ef, toneMapped: false }),
    aqua: new T.MeshPhongMaterial({ color: 0x2196a7, transparent: true, opacity: 0.79, depthWrite: false }),
    lit: new T.MeshBasicMaterial({ color: 0xfff1c9, toneMapped: false }),
    contact: new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  }
}

function slidingGlass(m, r) {
  const panel = new T.Group()
  const frame = new T.MeshLambertMaterial({ color: 0x263840 })
  function piece(x, y, z, w, h, d, mat) {
    const part = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    part.position.set(x, y, z)
    panel.add(part)
  }
  piece(0, 1.432, 0, r - 0.036, 2.796, 0.037, m.window)
  for (const sign of [-1, 1]) {
    piece((sign * (r - 0.032)) / 2, 1.435, 0, 0.038, 2.87, 0.067, frame)
    piece(0, 1.436 + sign * 1.399, 0, r, 0.076, 0.078, frame)
  }
  piece(0, 1.222, 0, r, 0.085, 0.045, m.frost)
  piece(0, 1.09, 0, r, 0.023, 0.046, m.frost)
  return panel
}

function contacts(group, m, boxes) {
  const shadows = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-PI / 2), m.contact, boxes.length)
  const o = new T.Object3D()
  for (const [i, b] of boxes.entries()) {
    o.position.set(b.x, 0.013, b.z)
    o.scale.set(b.w * 1.35 + 0.42, 1, b.d * 1.35 + 0.42)
    o.rotation.y = b.rot || 0
    o.updateMatrix()
    shadows.setMatrixAt(i, o.matrix)
  }
  group.add(shadows)
}
function transformed(e, b, shiftX = 0, shiftZ = 0) {
  const [x, z] = pointAt(e, b.x + shiftX, b.z + shiftZ)
  return { ...b, x, z, rot: e.rot + (b.rot || 0), h: e.base + b.h }
}
// The shell has a physical opening for the whole lobby. Keep a glazed front
// in that opening beyond the distance at which the furnished room is culled.
function distantFronts() {
  const map = canvasMap(512, 96, (g, w, h) => {
    const glass = g.createLinearGradient(0, 0, 0, h)
    glass.addColorStop(0, '#22313c')
    glass.addColorStop(.48, '#607480')
    glass.addColorStop(1, '#303b3e')
    g.fillStyle = glass
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#bab5ac'
    for (const x of [0, 302]) g.fillRect(x, 84, 210, 12)
    g.fillStyle = '#9fb0b1'
    g.fillRect(0, 65, w, 2)
    g.fillStyle = '#1f2b31'
    for (const x of [0, 42, 84, 126, 168, 210, 256, 302, 344, 386, 428, 470, 512])
      g.fillRect(x - 1.5, 0, 3, h)
    for (const y of [7, 23, 69]) g.fillRect(0, y, w, 2)
    g.fillRect(208, 0, 96, 24)
    g.fillStyle = '#cdb792'
    g.fillRect(210, 22, 92, 1)
  })
  const material = new T.MeshLambertMaterial({ map, side: T.DoubleSide })
  const plane = new T.PlaneGeometry()
  return (e) => {
    const front = new T.Mesh(plane, material)
    const h = e.kind === 'gate' ? 3.58 : 3.86
    front.position.set(e.x, e.base + h / 2, e.z)
    front.rotation.y = e.rot
    front.scale.set(e.hall ? 21.2 : e.half * 2, h, 1)
    front.receiveShadow = true
    front.visible = false
    return front
  }
}

export function createInteriors(scene, kit, entries, zhoushan = false) {
  const distantFront = zhoushan && distantFronts()
  const m = surfaces(),
    templates = new Map(),
    doorLeaf = slidingGlass(m, 1.91),
    smallLeaf = slidingGlass(m, 1.13)
  const lamps = [
    new T.PointLight(0xfff2dc, 0, 10, 2),
    new T.PointLight(0xfff7ed, 0, 10, 2),
    new T.PointLight(0xfff7ed, 0, 10, 2),
  ]
  scene.add(...lamps)
  const sets = []
  const library = zhoushan && entries.find(e => e.kind === 'library')
  const upperRooms = new Map()
  // Build the reading rooms only on the first visit and never register their
  // walls in the campus-wide XZ collision list.
  function showUpper(e) {
    if (e && !upperRooms.has(e)) {
      const group = new T.Group()
      group.name = '图书馆 / ' + e.libraryLevel + 'F'
      group.position.set(e.x, e.base, e.z)
      group.rotation.y = e.rot
      const k = makeKit(group, null, kit)
      fitLibraryLevel(k, e.libraryLevel, m)
      k.finish()
      contacts(group, m, k.colliders.filter(b => b.h < 4))
      e.floorWalls.splice(0, e.floorWalls.length, ...k.colliders.map(b => transformed(e, b)))
      upperRooms.set(e, group)
      scene.add(group)
    }
    for (const [level, group] of upperRooms) group.visible = level === e
  }
  function build(kind, s) {
    const key = kind + s
    if (!templates.has(key)) {
      const group = new T.Group(),
        k = makeKit(group, null, kit)
      if (zhoushan && isDorm(kind)) furnishDorm(k, kind, s)
      else if (!zhoushan || !furnishLayout(k, kind, s, m)) furnishedRoom(k, kind, s)
      k.finish()
      contacts(group, m, k.colliders)
      templates.set(key, { group, boxes: k.colliders })
    }
    return templates.get(key)
  }
  for (const e of entries) {
    if (e.kind === 'makers') continue
    const group = new T.Group()
    group.name = e.name + (e.gym ? ' / 门厅与二楼篮球场' : ' / 首层')
    group.position.set(e.x, e.base, e.z)
    group.rotation.y = e.rot
    scene.add(group)
    const k = makeKit(group, null, kit)
    const hall = fitRoom(k, e, m, zhoushan)
    if (e === library) libraryLift(k, 1, m)
    if (zhoushan && !e.residence && !e.openPlan) fitFoyer(k, e, m)
    const animate = hall?.(group)
    k.finish()
    for (const b of k.colliders) kit.colliders.push(transformed(e, b))
    const detail = new T.Group()
    const rooms=[]
    const doors = []
    if (e.half > 10 && !e.hall && !e.gym && !(zhoushan && e.kind === 'canteen')) {
      for (const s of [-1, 1]) {
        const { group: template, boxes } = build(e.kind, s)
        // Keep collision boxes available immediately. Instantiate the display
        // nodes only on first approach, then reuse them on later visits.
        rooms.push([template,s])
        for (const b of boxes) kit.colliders.push(transformed(e, b, s * 6.4, -10.125))
      }
      group.add(detail)
    }
    if (e.kind !== 'tower') {
      for (const s of [-1, 1]) {
        const leaf = (e.kind === 'gate' ? smallLeaf : doorLeaf).clone()
        leaf.position.set(s * (e.kind === 'gate' ? 0.565 : 0.955), 0, 0.118)
        group.add(leaf)
        doors.push(leaf)
      }
    }
    const front = distantFront && e.kind !== 'tower' && distantFront(e)
    if (front) scene.add(front)
    sets.push({ group, front, detail, rooms, doors, e, open: 0, animate })
  }
  function update(pos, dt, flying, quality=2) {
    let nearest = Infinity,
      entry = null,
      room = null,
      near = null,
      nearestDoor = 8.5
    for (const set of sets) {
      const { e, group, detail, doors } = set
      const dist = Math.hypot(pos.x - e.x, pos.z - e.z)
      detail.visible = !flying && dist < [33,43,56,75][quality]
      if(detail.visible && set.rooms.length){
        for(const [template,side] of set.rooms){
          const room=template.clone()
          room.position.set(side*6.4,.017,-10.125)
          detail.add(room)
        }
        set.rooms.length=0
      }
      group.visible = (!set.front && flying) || dist < [115,142,173,220][quality]
      if (set.front) set.front.visible = !group.visible
      const [x, z] = relative(e, pos.x, pos.z)
      const inside = insideEntry(e, x, z)
      // Only the current hall renders an extra planar reflection pass.
      set.animate?.(dt, !flying && (inside || (Math.abs(x) < 9 && z > 0 && z < 10)))
      if (dist > (e.hall || e.gym ? 90 : 36)) continue
      if (inside) {
        room = { e, x, z }
      }
      if (dist < nearest) {
        entry = e
        nearest = dist
      }
      if (dist < nearestDoor && z >= 0 && Math.abs(x) < 5.4 && Math.abs(pos.y - e.base) < 0.85) {
        near = e
        nearestDoor = dist
      }
      if (!doors.length) continue
      // The opening is fully clear before the player reaches the threshold.
      const openness =
        T.MathUtils.smoothstep(4.5 - Math.abs(z), 0, 3.15) *
        (1 - T.MathUtils.smoothstep(Math.abs(x), 2.25, 4.5))
      set.open = openness > set.open ? openness : T.MathUtils.damp(set.open, openness, 6.6, dt)
      const shift = (e.kind === 'gate' ? 1.13 : 1.91) * (0.5 + set.open * 1.04)
      doors[0].position.x = -shift
      doors[1].position.x = shift
    }
    const level = libraryAt(library, pos)
    showUpper(flying ? null : level?.e)
    if (level) room = level
    if (room) entry = room.e
    const upstairs = room?.e.gym && room.z < -gym.foot && (Math.abs(room.x) < 2.22 || room.z < -gym.front)
    const enabled = entry && !flying && (upstairs || nearest < 28)
    let spots =
      entry?.kind === 'market'
        ? [
            [0, -3.4],
            [-4.1, -9.4],
            [4.1, -9.4],
          ]
        : entry?.kind === 'engineeringSide'
          ? [
              [0, -3.2],
              [0, -9.5],
              [0, -15.8],
            ]
          : entry?.hall
            ? [
                [0, -3.8],
                [-9, -6],
                [9, -6],
              ]
            : entry?.half > 10
              ? [
                  [0, -2.68],
                  [-6.4, -9.67],
                  [6.4, -9.67],
                ]
              : [[0, -Math.min(4, (entry?.d || 0) / 2)]]
    if (entry?.residence) {
      const z = room && room.z < -11.85 ? (entry.twinDepth && room.z < -15.19 ? -16.73 : -13.48) : -8.4
      spots = [[0, -2.68], [-6.4, z], [6.4, z]]
    }
    if (room && entry === room.e) {
      if (entry.libraryLevel) spots = [[0, -9.8, 3.78], [-5.25, -7.1, 3.48], [5.25, -12.25, 3.48]]
      if (entry.studyDepth && room.z < -13) spots = [[0,-20.5],[-6.8,-21.1],[6.8,-21.1]]
      if (entry.kind === 'market' && room.z < -10) spots = [[0,-12.9],[-5,-16.6],[4.5,-15.7]]
      if (['parcel','laundry','canteen'].includes(entry.kind)) {
        const z = Math.max(-entry.d+3,Math.min(-3,room.z))
        spots = [[room.x,z],[room.x-4,z-2],[room.x+4,z-2]]
      }
    }
    if (entry?.gym && !upstairs) {
      const x = room?.x ?? 0
      spots = Math.abs(x) < 3 ? [[0, -2.68], [-10, -8], [10, -8]]
        : [[Math.sign(x) * 10.5, -4], [Math.sign(x) * 6, -10], [Math.sign(x) * 15, -10]]
    }
    if (upstairs) spots = room.z > -gym.front
      ? [[0, -3.5, 3.3], [0, -9, 5.45], [0, -16, 7.48]]
      : [[0, gym.center, 9.2], [-10, gym.center, 9.2], [10, gym.center, 9.2]]
    for (let i = 0; i < 3; i++) {
      const l = lamps[i]
      l.intensity = 0
      if (enabled && spots[i]) {
        const [x, z] = pointAt(entry, ...spots[i])
        l.position.set(x, entry.base + (spots[i][2] ?? 3.31), z)
        l.intensity = upstairs && room.z <= -gym.front ? 82 : entry.hall ? 38 : i ? 26 : 19
      }
    }
    return { room, near }
  }
  return { update }
}
