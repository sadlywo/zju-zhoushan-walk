import { Vector3 } from 'three'
import { $, notify } from './ui.js'
import { createPaddling, gates, WATER } from './kayak.js'
import { createKayakModel } from './kayakModel.js'
import { createGates } from './kayakPier.js'

const recordKey = 'zhoushan.paddle.six.1'
function clock(seconds) {
  const ticks = Math.round(seconds * 10)
  return Math.floor(ticks / 600) + ':' + ((ticks % 600) / 10).toFixed(1).padStart(4, '0')
}
function label(node, text) {
  if (node.textContent !== text) node.textContent = text
}

export function createKayaking(scene) {
  const play = createPaddling()
  const { race, boats } = play
  const fleet = boats.map((b) => createKayakModel(scene, b.color, b.number))
  const animateGates = createGates(scene, gates)
  const card = $('#boatCard'),
    stat = $('#waterStat'),
    hint = $('#waterHint'),
    title = $('#boatTitle'),
    button = $('#challenge span'),
    guide = $('#gateGuide'),
    marker = guide.querySelector('span'),
    arrow = guide.querySelector('i')
  const mobile = matchMedia('(pointer:coarse)').matches
  const screen = new Vector3()
  const route = { gates, next: 0 }
  let next = -1,
    best = 0
  try {
    best = Number(localStorage.getItem(recordKey)) || 0
  } catch {}

  function update(dt, time, mode) {
    for (const [i, b] of boats.entries()) {
      b.position.y = WATER + Math.sin(time * 2.48 + i * 1.22) * 0.009
      fleet[i].update(b, dt, time)
    }
    const b = play.current,
      goal = gates[race.next]
    animateGates(time, goal ? race.next : -1)
    route.next = race.next
    card.hidden = !b || mode === 2
    if (next !== race.next) {
      next = race.next
      if (next === gates.length) {
        if (!best || race.elapsed < best) {
          best = race.elapsed
          try {
            localStorage.setItem(recordKey, String(best))
          } catch {}
          notify('刷新纪录 · ' + clock(best))
        } else notify('完成六道浮标 · ' + clock(race.elapsed))
      }
    }
    if (card.hidden) return
    const done = next === gates.length
    label(button, goal ? '退出计时' : done ? '再划一次' : '计时挑战')
    label(title, goal ? '浮标 ' + (next + 1) + ' / ' + gates.length : done ? '完成挑战' : '自由划行')
    label(stat, next < 0 ? Math.floor(b.distance) + ' m' : clock(race.elapsed))
    const controls = mobile ? '左摇杆控制划行与转向' : 'W / S 划桨 · A / D 转向'
    label(
      hint,
      goal
        ? race.started
          ? '从两面旗帜之间穿过'
          : mobile
            ? '推动摇杆开始计时'
            : '按 W 起划并计时'
        : done
          ? '最佳 ' + clock(best)
          : controls,
    )
  }
  function draw(camera, yaw) {
    const b = play.current,
      g = gates[race.next]
    guide.hidden = card.hidden || !g
    if (guide.hidden) return
    const dx = g.x - b.position.x,
      dz = g.z - b.position.z
    const delta = Math.atan2(dx, -dz) - yaw
    const angle = Math.atan2(Math.sin(delta), Math.cos(delta))
    camera.updateMatrixWorld()
    screen.set(g.x, 1.47, g.z).project(camera)
    const visible = screen.z < 1 && screen.z > 0 && Math.abs(screen.x) < 0.76 && Math.abs(screen.y) < 0.67
    const x = visible ? 50 + screen.x * 50 : 50 + Math.sign(angle) * Math.min(32, Math.abs(angle) * 48)
    const y = visible ? 50 - screen.y * 50 : 48
    guide.style.left = x + '%'
    guide.style.top = y + '%'
    arrow.style.transform = 'rotate(' + (angle - Math.PI / 2) + 'rad)'
    label(marker, race.next + 1 + ' 号 · ' + Math.round(Math.hypot(dx, dz)) + ' m')
  }
  return {
    boats,
    race,
    enter: play.enter,
    exit: play.exit,
    drive: play.drive,
    challenge: play.challenge,
    update,
    draw,
    get route() {
      return play.current ? route : null
    },
  }
}
