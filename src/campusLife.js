import * as T from 'three'
import { careBook } from './catCare.js'
import { pointAt } from './rooms.js'
import { dormDesk, dormRooms, dormRoomAt } from './dorms.js'
import { keepsakes, lifeKey, createLifeSave, approachable } from './keepsakes.js'
import { createColony, createPetView } from './campusCats.js'
import { glyph } from './lifeIcons.js'
import { createLifeBook } from './lifeBook.js'
import './life.css'

const { hypot, atan2 } = Math
const button = (parent, id) => {
  const b = document.createElement('button')
  b.id = id
  parent.append(b)
  return b
}

export function createCampusLife({
  scene,
  camera,
  hud,
  pos,
  entries,
  makeCat,
  student,
  setPosition,
  visit,
  notify,
  prepare,
  onPet,
  rest,
}) {
  const items = keepsakes(entries)
  const dorms = entries.filter((e) => e.residence)
  const colony = createColony(scene, entries, makeCat)
  const save = createLifeSave(
    items,
    colony.cats,
    () => localStorage.getItem(lifeKey),
    (v) => localStorage.setItem(lifeKey, v),
    notify,
  )
  let storage
  try{storage=localStorage}catch{}
  const care=careBook(colony.cats,student,storage)
  const pet = createPetView(scene, camera, hud, save, onPet,care)
  const toggle = button(hud, 'lifeToggle')
  toggle.innerHTML = glyph('book') + '<b>生活手账</b><kbd>I</kbd>'
  toggle.title = '宿舍入住、藏品册和校园猫（I）'
  toggle.setAttribute('aria-haspopup', 'dialog')
  const cue = button(hud, 'lifeCue')
  cue.hidden = true
  const pointer = button(hud, 'lifeGuide')
  pointer.hidden = true
  let room, action, prompt, goal, label, closest, onFoot, currentBed, reservation, selectedCat
  const point = new T.Vector3()
  const screen = { x: 0, y: 0 }
  function project(anchor) {
    point.set(anchor.x, anchor.y, anchor.z).project(camera)
    screen.x = innerWidth * (0.5 + 0.5 * point.x)
    screen.y = innerHeight * (0.5 - 0.5 * point.y)
    return Math.abs(point.x) < 0.91 && Math.abs(point.y) < 0.8 && Math.abs(point.z) < 1
  }

  function go(type, target, r, bed) {
    goal = null
    if (type === 'cat') {
      const cat = target,
        p = cat.root.position
      const [x, z] = pointAt(cat.entry, cat.centre, cat.depth + 1.58)
      setPosition({
        x,
        z,
        y: cat.entry.base,
        yaw: atan2(p.x - x, z - p.z),
        name: cat.entry.name + ' · ' + cat.name,
        pitch: -0.63,
        indoor: true,
      })
      selectedCat = cat
      return
    }
    const entry = type === 'home' ? dorms.find((e) => e.kind === target.kind) : target
    let spot,
      where = entry.name,
      pitch = -0.18
    if (type === 'desk') {
      spot = { x: dormDesk.stand[0], z: dormDesk.stand[1], yaw: 0 }
      where += ' · 入住登记'
    } else if (type === 'home') {
      r = dormRooms(entry.kind).find((b) => b.number === target.number)
      const b = r.beds.find((b) => b.number === target.bed)
      spot = { x: b.x, z: b.z, yaw: atan2(b.anchor[0] - b.x, b.z - b.anchor[2]) }
      pitch = r.capacity === 2 ? -0.77 : -0.12
      where += ' · ' + r.name + ' · ' + target.bed + '号床'
    } else {
      spot = r.capacity === 2 ? { x: r.side * 2.88, z: r.z, yaw: r.yaw } : { x: r.x, z: -5.36, yaw: 0 }
      where += ' · ' + r.name
    }
    const [x, z] = pointAt(entry, spot.x, spot.z)
    setPosition({ x, z, y: entry.base, yaw: spot.yaw - entry.rot, name: where, pitch, indoor: true })
    if (type === 'desk' && r) reservation = { kind: entry.kind, number: r.number, bed }
  }
  function relocate(address) {
    if (!save.move(address)) return
    if (!address) return notify('已退宿，藏品与猫咪记录会保留')
    go('home', address)
    notify(
      '入住成功 · ' +
        dorms.find((e) => e.kind === address.kind).name +
        ' ' +
        address.number +
        ' · ' +
        address.bed +
        '号床',
    )
  }
  function track(item) {
    if (item.entry) {
      if (item.bedroom) go('tour', item.entry, item.bedroom)
      else visit(item.entry, item.side ? (item.side < 0 ? 'left' : 'right') : 'inside')
    } else {
      const [x, z] = item.stand
      const [sx, sz] = item.id === 'stone' ? [x - 2.75, z] : [x, z + 3.5]
      setPosition({ x: sx, z: sz, y: item.y - 1.2, yaw: atan2(x - sx, sz - z), name: item.place })
    }
    goal = item
    notify(item.clue)
  }
  const journal = createLifeBook({
    items,
    cats: colony.cats,
    save,
    dorms,
    current: () => room,
    go,
    track,
    relocate,
    notify,
    rest,
  })
  function open(tab, selection) {
    if (hud.inert || document.querySelector('dialog[open]')) return
    journal.open(tab, selection)
  }
  toggle.onclick = () =>
    open('home', currentBed ? { kind: room.e.kind, number: currentBed.number } : reservation)
  pointer.onclick = () => {
    goal = null
    pointer.hidden = true
  }
  pointer.title = '取消追踪'
  function interact() {
    if (!action || !onFoot || hud.inert || document.querySelector('dialog[open]')) return false
    if (action.type === 'cat') {
      prepare()
      pet.open(action.cat)
    } else if (action.type === 'home') open('home', action.address)
    else if (action.type === 'item' && approachable(action.item, pos, room)) {
      if (!project(action.item)) {
        screen.x = innerWidth / 2
        screen.y = innerHeight * 0.72
      }
      journal.reveal(action.item, screen)
      goal = null
    } else return false
    return true
  }
  cue.onclick = () => {
    if (action) interact()
  }
  function update(dt, current, enabled, active) {
    room = current
    if (reservation && (room?.e.kind !== reservation.kind || room.z < -4.72)) reservation = null
    onFoot = enabled
    toggle.hidden = !active
    const title = room?.e.residence ? '房间入住' : '生活手账'
    if (toggle.querySelector('b').textContent !== title) toggle.querySelector('b').textContent = title
    closest = colony.update(dt, pos, enabled && !room, pet.cat, pet.amount)
    // A second cat may be slightly closer when two patrols converge.
    if (selectedCat) {
      const p = selectedCat.root.position
      if (!closest || hypot(pos.x - p.x, pos.z - p.z) >= 2.8 || Math.abs(pos.y - p.y) >= 0.8)
        selectedCat = null
      else closest = selectedCat
    }
    action = prompt = null
    currentBed = null
    if (!enabled) return
    if (goal && (save.badges.has(goal.id) || hypot(pos.x - goal.x, pos.z - goal.z) > 22)) goal = null
    if (room?.e.residence) {
      const { e, x, z } = room
      currentBed = dormRoomAt(e.kind, x, z)
      const rented = save.home?.kind === e.kind && save.home.number === currentBed?.number
      if (currentBed) {
        const bed = currentBed.beds.find((b) => hypot(b.x - x, b.z - z) < 1.22)
        if (bed) {
          const [u, v] = pointAt(e, bed.anchor[0], bed.anchor[2])
          action = {
            type: 'home',
            address: { kind: e.kind, number: currentBed.number, bed: bed.number },
            label: rented && save.home.bed === bed.number ? '我的床位' : '查看' + bed.number + '号床',
            x: u,
            y: e.base + bed.anchor[1],
            z: v,
          }
        }
      } else if (z > -4.72 && hypot(x - dormDesk.x, z - dormDesk.z) < 2.5) {
        const [u, v] = pointAt(e, dormDesk.x, dormDesk.z)
        action = { type: 'home', address: reservation, label: '办理入住', x: u, y: e.base + dormDesk.y, z: v }
      }
    }
    if (closest) {
      const v = closest.root.position
      action = { type: 'cat', cat: closest, label: '摸摸' + closest.name, x: v.x, y: v.y + 0.51, z: v.z }
    }
    for (const item of items) {
      if (save.badges.has(item.id) || item.entry !== room?.e) continue
      if (approachable(item, pos, room)) {
        action = { ...item, type: 'item', item, label: item.verb + item.target }
        break
      }
      if (item.bedroom && item.bedroom !== currentBed) continue
      if (item.side && (room.x * item.side < 2.3 || room.z > -4.58)) continue
      if (hypot(pos.x - item.x, pos.z - item.z) < (item.entry ? 4.9 : 9.5)) prompt = item
    }
  }
  function draw(dt) {
    pet.frame(dt)
    camera.updateMatrixWorld()
    const p = action || prompt
    cue.hidden = true
    pointer.hidden = true
    if (!onFoot || pet.cat) return
    if (p && project(p)) {
      const key = action?.label ?? '调查'
      if (label !== key) {
        label = key
        cue.innerHTML =
          glyph(!action ? 'star' : p.type === 'cat' ? 'paw' : p.type === 'home' ? 'home' : 'star') +
          (action ? '<span>' + key + '</span>' : '')
        cue.className = !action ? 'distant' : p.type === 'item' ? 'investigate' : ''
        cue.disabled = !action
      }
      cue.hidden = false
      const w = cue.offsetWidth / 2 + 6
      cue.style.left = Math.max(w, Math.min(innerWidth - w, screen.x)) + 'px'
      cue.style.top = Math.max(55, screen.y - (p.type === 'item' ? 38 : 12)) + 'px'
    }
    if (!goal || action?.type === 'item') return
    const dx = goal.stand[0] - pos.x,
      dz = goal.stand[1] - pos.z
    const v = point.set(dx, 0, dz).transformDirection(camera.matrixWorldInverse)
    pointer.hidden = false
    const text = goal.target + ' · ' + hypot(dx, dz).toFixed(1) + ' m'
    if (pointer.dataset.text !== text) {
      pointer.dataset.text = text
      pointer.innerHTML = glyph('arrow') + text + '　×'
    }
    pointer.firstChild.style.transform = 'rotate(' + atan2(v.z, v.x) + 'rad)'
  }
  return {
    open,
    go,
    update,
    draw,
    interact,
    get collecting() {
      return action?.type === 'item'
    },
    get label() {
      return action?.label
    },
    get petting() {
      return !!pet.cat
    },
    get home() {
      return save.home
    },
    get firstCat() {
      return colony.cats[0]
    },
    clear() {
      goal = null
      action = null
      reservation = null
      selectedCat = null
    },
  }
}
