import { dormRooms, isDorm } from './dorms.js'
import { local } from './kit.js'

export const dormKey = 'zhoushan.dorm.1'
export const goods = {
  sea: ['潮汐床品', 9, 'bed'],
  gingham: ['日落格纹床品', 9, 'bed'],
  cactus: ['仙人掌盆栽', 4, 'shelf', 0.112, 0.107],
  yacht: ['白帆船模', 6, 'shelf', 0.215, 0.082],
  pc: ['海蓝电竞屏', 23, 'computer'],
  oak: ['藤编床头柜', 13, 'floor', 0.415, 0.35],
  seat: ['灯芯绒矮凳', 8, 'floor', 0.386, 0.366],
  rug: ['波浪地毯', 6, 'floor', 0.66, 0.43],
}
export const inventory = Object.keys(goods)
export const slotOf = (id) => (['bed', 'computer'].includes(goods[id][2]) ? goods[id][2] : id)

export function findRoom(home) {
  if (!home || typeof home.kind !== 'string' || !isDorm(home.kind)) return
  const room = dormRooms(home.kind).find((r) => r.number === home.number)
  const bed = room?.beds.find((b) => b.number === home.bed)
  if (!bed) return
  const { x, z, angle } = bed.frame
  const twin = room.capacity === 2
  const [u, v] = local(x, z, angle, twin ? 0 : -0.217, twin ? bed.deskOffset : -0.027)
  const desk = {
    x: u,
    z: v,
    angle: twin ? angle + Math.PI : angle,
    depth: twin ? 0.542 : 0.681,
    shelf: twin ? 1.435 : 1.527,
  }
  const origin = { x: twin ? room.side * 6.505 : room.x, z: twin ? room.z : -8.303 }
  return {
    room,
    bed,
    desk,
    twin,
    origin,
    address: { kind: home.kind, number: room.number, bed: bed.number },
    key: [home.kind, room.number, bed.number].join('/'),
  }
}

function size(raw) {
  const [, , , w, d] = goods[raw.id]
  return raw.turn % 2 ? [d, w] : [w, d]
}
const overlap = (a, w, d, x, z, u, v) => Math.abs(a.x - x) < (w + u) / 2 && Math.abs(a.z - z) < (d + v) / 2
export function accepts(site, p, placed) {
  if (
    !site ||
    !inventory.includes(p?.id) ||
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.z) ||
    ![0, 1, 2, 3].includes(p.turn)
  )
    return false
  const type = goods[p.id][2]
  if (type === 'bed' || type === 'computer') return !p.x && !p.z && !p.turn
  const [w, d] = size(p)
  if (type === 'shelf') {
    if (Math.abs(p.x) + w / 2 > 0.608 || Math.abs(p.z) + d / 2 > 0.122) return false
  } else {
    const { twin, origin, room } = site
    const rug = p.id === 'rug'
    if (twin) {
      // The gap between the two pods is the only clear strip in the narrow
      // 105/106 annex. Keep the centre line and window-side curio reachable.
      if (Math.abs(p.x) + w / 2 > (rug ? 2.3 : 0.348) || Math.abs(p.z) + d / 2 > (rug ? 0.436 : 1.32)) return false
      if (!rug && Math.abs(p.z) - d / 2 < 0.613) return false
    } else {
      if (Math.abs(p.x) + w / 2 > 2.29 || Math.abs(p.z) + d / 2 > 2.37) return false
      if (!rug) {
        if (Math.abs(p.x) - w / 2 < 0.55) return false
        for (const b of room.beds) if (overlap(p, w, d, b.x - origin.x, b.z - origin.z, 1.38, 1.38)) return false
        const [ox, oz] = room.object.stand
        if (overlap(p, w, d, ox - origin.x, oz - origin.z, 1.45, 1.39)) return false
      }
    }
  }
  return !Object.values(placed).some((q) => {
    if (slotOf(q.id) === slotOf(p.id) || goods[q.id][2] !== type || q.id === 'rug' || p.id === 'rug') return false
    const [u, v] = size(q)
    return overlap(p, w + 0.026, d + 0.026, q.x, q.z, u, v)
  })
}
export function propose(site, id, placed) {
  const type = goods[id][2]
  if (placed[slotOf(id)]?.id === id) return { ...placed[slotOf(id)] }
  const positions =
    type === 'shelf'
      ? [
          [0, 0],
          [-0.33, 0],
          [0.34, 0],
        ]
      : type === 'floor' && id !== 'rug'
        ? site.twin
          ? [
              [0, 0.933],
              [0, -0.933],
            ]
          : [
              [-1.21, 0],
              [1.21, 0],
              [-1, 1.91],
              [1, 1.95],
            ]
        : [[0, 0]]
  for (const [x, z] of positions) {
    const p = { id, x, z, turn: 0 }
    if (accepts(site, p, placed)) return p
  }
}

export function furnitureBox(site, p, entry) {
  if (!['oak', 'seat'].includes(p.id)) return
  const [x, z] = local(entry.x, entry.z, entry.rot, site.origin.x + p.x, site.origin.z + p.z)
  const [w, d] = size(p)
  return { x, z, w, d, h: entry.base + (p.id === 'seat' ? 0.44 : 0.572), rot: entry.rot }
}

function cleanPlacement(site, raw, owned = inventory) {
  const items = {}
  for (const id of owned) {
    const name = slotOf(id),
      value = raw?.[name]
    if (value?.id === id && accepts(site, value, items)) items[name] = { id, x: value.x, z: value.z, turn: value.turn }
  }
  return items
}
export function visitorPlan(raw) {
  const site = findRoom(raw?.home)
  if (!site) return
  return { home: site.address, placed: cleanPlacement(site, raw.placed) }
}
function restore(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {}
  const owned = inventory.filter((id) => Array.isArray(raw?.owned) && raw.owned.includes(id))
  const layouts = {}
  for (const kind of ['dorm', 'dorm2', 'dorm3', 'dorm4'])
    for (const room of dormRooms(kind))
      for (const bed of room.beds) {
        const site = findRoom({ kind, number: room.number, bed: bed.number })
        if (raw?.layouts?.[site.key]) layouts[site.key] = cleanPlacement(site, raw.layouts[site.key], owned)
      }
  const score = Number.isSafeInteger(raw?.score) ? Math.min(8, Math.max(0, raw.score)) : 0
  const washed = Number.isSafeInteger(raw?.washed) ? raw.washed : 0
  return { owned, layouts, score, washed }
}
export function createDormSave(student, storage, notify) {
  let text, state
  function sync() {
    let raw
    try {
      raw = storage?.getItem(dormKey)
    } catch {
      return
    }
    if (raw !== text) {
      text = raw
      state = restore(raw)
    }
  }
  sync()
  state ??= restore('')
  function save() {
    try {
      const raw = JSON.stringify(state)
      if (!storage) throw Error()
      storage.setItem(dormKey, raw)
      text = raw
    } catch {
      notify('浏览器无法保存，寝室布置只在本页保留')
    }
  }
  function layout(site) {
    return state.layouts[site.key] || {}
  }
  function place(site, p) {
    sync()
    if (!accepts(site, p, layout(site))) return false
    if (!state.owned.includes(p.id)) {
      const [title, price] = goods[p.id]
      if (!student.pay(title, price)) return false
      state.owned.push(p.id)
    }
    state.layouts[site.key] = { ...layout(site), [slotOf(p.id)]: { ...p } }
    save()
    return true
  }
  function remove(site, id) {
    sync()
    if (layout(site)[slotOf(id)]?.id !== id) return
    delete state.layouts[site.key][slotOf(id)]
    save()
  }
  function finish(action, n) {
    sync()
    if (action === 'shower') {
      if (state.washed === student.s.day) return false
      state.washed = student.s.day
      student.adjust(0, 6, -12)
    } else {
      const score = Math.min(8, Math.max(0, n))
      state.score = Math.max(state.score, score)
      student.adjust(-2, score + 2, 4)
    }
    student.flush()
    save()
    return true
  }
  return {
    sync,
    place,
    remove,
    finish,
    layout,
    get state() {
      return state
    },
  }
}

const names = ['林麦', '阿澈', '小陆', '姜橙', '肖禾', '小江']
export function roommate(site, bed, hour) {
  const i = (Number(site.room.number) + bed.number + site.address.kind.length) % names.length
  const shifted = (hour + 24 - (i % 3) * 0.22) % 24
  const [label, pose] =
    shifted < 6.9 || shifted >= 22.8
      ? ['睡觉', 'sleep']
      : shifted < 8.15
        ? ['早餐']
        : shifted < 11.65
          ? ['上课']
          : shifted < 12.5
            ? ['午饭']
            : shifted < 13.59
              ? ['午休', 'sleep']
              : shifted < 16.78
                ? ['实验课']
                : shifted < 18.52
                  ? ['运动']
                  : shifted < 19.1
                    ? ['晚饭']
                    : ['阅读', 'read']
  return { i, name: names[i], label, pose }
}

// One timing event per tide. Late taps cannot score against a missed crest.
export function tideGame() {
  const state = { round: 0, hits: 0, t: 0, tip: '光点进入绿色区域时接住', done: false }
  function beat(hit) {
    if (hit) state.hits++
    state.tip = hit ? '接住了！' : '错过了'
    state.t = 0
    if (++state.round === 8) state.done = true
  }
  function tick(dt) {
    if (!state.done && dt > 0) {
      state.t += dt / (2.1 - state.round * 0.106)
      if (state.t >= 1) beat(false)
    }
  }
  function centre() {
    return 0.34 + 0.071 * ((state.round * 3) % 6) + 0.028 * (state.round % 3)
  }
  function tap() {
    if (!state.done) beat(Math.abs(state.t - centre()) <= 0.127)
  }
  return { state, tick, tap, centre }
}
