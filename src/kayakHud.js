import { Vector3 } from 'three'
import { $, notify } from './ui.js'
import { createPaddling, gates, WATER } from './kayak.js'
import { courses, medal } from './kayakCourses.js'
import { createKayakModel } from './kayakModel.js'
import { createGates } from './kayakPier.js'
import { createRaceMarkers } from './kayakMarkers.js'
import './kayakRace.css'

const recordKey = (c) => 'zhoushan.paddle.' + c.id + '.1'
function clock(seconds) {
  const ticks = Math.round(seconds * 10)
  return Math.floor(ticks / 600) + ':' + ((ticks % 600) / 10).toFixed(1).padStart(4, '0')
}
function label(node, text) {
  if (node.textContent !== text) node.textContent = text
}

function raceHint(course, race, boat, water) {
  if (water.impact) return ['warn', '碰到漂木 · 加紧划桨']
  if (water.flow) return ['warn', water.flow > 0 ? '右向横流 · 向左修正' : '左向横流 · 向右修正']
  for (const f of water.objects) {
    if (f.spent || f.leg !== race.next + 1) continue
    const x = f.x - boat.position.x, z = f.z - boat.position.z
    if (x * Math.sin(boat.yaw) - z * Math.cos(boat.yaw) < 0 || x * x + z * z > 13 ** 2) continue
    if (f.kind === 'wood') return ['warn', '前方有漂木 · 绕开橙圈']
    if (f.kind === 'boost') return ['boost', '划过青色箭头加速']
    return ['warn', '前方有横流 · 留意流向']
  }
  if (water.boost) return ['boost', '顺流冲刺 · ' + water.boost.toFixed(1) + ' 秒']
  return ['', course.title + ' · 穿过两面旗帜']
}

export function createKayaking(scene) {
  const play = createPaddling()
  const { race, boats } = play
  const fleet = boats.map((b) => createKayakModel(scene, b.color, b.number))
  const animateGates = createGates(scene, Math.max(...courses.map((c) => c.gates.length)))
  const animateRace = createRaceMarkers(scene, Math.max(...courses.map((c) => c.pieces.length)))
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
  const selector = document.createElement('div')
  selector.id = 'kayakCourses'
  selector.setAttribute('role', 'group')
  selector.setAttribute('aria-label', '选择计时航线')
  const records = new Map()
  for (const c of courses) {
    const choice = document.createElement('button')
    choice.type = 'button'
    choice.textContent = c.title
    choice.dataset.course = c.id
    choice.onclick = () => play.selectCourse(c.id)
    selector.append(choice)
    let best = 0
    try {
      const value = Number(localStorage.getItem(recordKey(c)))
      if (Number.isFinite(value) && value > 0) best = value
    } catch {}
    records.set(c, best)
  }
  const progress = document.createElement('div')
  progress.id = 'kayakProgress'
  progress.setAttribute('aria-hidden', 'true')
  hint.before(selector, progress)
  let next = -1, previous = null, mission = false

  function update(dt, time, mode, regatta = false) {
    for (const [i, b] of boats.entries()) {
      b.position.y = WATER + Math.sin(time * 2.48 + i * 1.22) * 0.009
      if (play.current === b && play.course.gates[race.next] && play.water.impact) {
        const t = 1.25 - play.water.impact
        b.position.y += 0.115 * Math.sin(t * 18) * Math.exp(-5 * t)
      }
      fleet[i].update(b, dt, time)
    }
    const b = play.current
    // The quest has a fixed six-gate finish and its own scoring journal.
    if (regatta && b && play.course !== courses[0]) play.selectCourse('six')
    const course = play.course
    const count = course.gates.length
    const goal = course.gates[race.next]
    const done = race.next === count
    route.gates = race.next < 0 ? gates : course.gates
    route.next = race.next
    animateGates(time, goal ? race.next : -1, route.gates)
    animateRace(goal ? play.water.objects : [], time)
    card.hidden = !b || mode === 2
    let best = records.get(course)
    if (next !== race.next || course !== previous || mission !== regatta) {
      const newFinish = done && next !== race.next
      next = race.next
      previous = course
      mission = regatta
      if (newFinish) {
        if (!best || race.elapsed < best) {
          best = race.elapsed
          records.set(course, best)
          try {
            localStorage.setItem(recordKey(course), String(best))
          } catch {}
          notify('刷新纪录 · ' + clock(best))
        } else notify(course.title + '完赛 · ' + clock(race.elapsed))
      }
      selector.hidden = !!goal || regatta
      progress.hidden = !goal
      courses.forEach((c, i) => {
        const choice = selector.children[i]
        choice.setAttribute('aria-pressed', c === course)
        choice.title = c.title + ' · ' + c.gates.length + ' 门 · 金牌 ' + clock(c.medals[0]) +
          (records.get(c) ? ' · 最佳 ' + clock(records.get(c)) : '')
      })
      if (goal) {
        progress.replaceChildren(...course.gates.map((_, i) => {
          const segment = document.createElement('span')
          segment.className = i < next ? 'passed' : i === next ? 'target' : ''
          return segment
        }))
      }
    }
    if (card.hidden) return
    label(button, goal ? '退出计时' : done ? '再划一次' : regatta ? '计时挑战' : '计时挑战 · ' + count + ' 门')
    label(title, goal ? '浮标 ' + (next + 1) + ' / ' + count :
      done ? course.title + ' · ' + medal(course, race.elapsed) : '自由划行')
    label(stat, next < 0 ? Math.floor(b.distance) + ' m' : clock(race.elapsed))
    const controls = mobile ? '左摇杆控制划行与转向' : 'W / S 划桨 · A / D 转向'
    const summary = course.id === 'six' ? controls :
      course.id === 'sprint' ? '避开漂木 · 青色箭头加速' : '长距离 · 漂木与横流'
    const [state, text] = goal && race.started ? raceHint(course, race, b, play.water)
      : ['', goal ? (mobile ? '推动摇杆起划' : 'W 起划') + ' · 金牌 ' + course.medals[0] + ' 秒'
        : done ? '最佳 ' + clock(best) + ' · 金牌 ' + course.medals[0] + ' 秒' : summary]
    if (hint.dataset.state !== state) hint.dataset.state = state
    label(hint, text)
  }
  function draw(camera, yaw) {
    const b = play.current,
      g = play.course.gates[race.next]
    guide.hidden = card.hidden || !g
    if (guide.hidden) return
    const dx = g.x - b.position.x,
      dz = g.z - b.position.z
    const delta = Math.atan2(dx, -dz) - yaw
    const angle = Math.atan2(Math.sin(delta), Math.cos(delta))
    camera.updateMatrixWorld()
    screen.set(g.x, 1.47, g.z).project(camera)
    const visible = screen.z < 1 && screen.z > 0 && Math.abs(screen.x) < 0.76 && Math.abs(screen.y) < 0.67
    let x = visible ? 50 + screen.x * 50 : 50 + Math.sign(angle) * Math.min(32, Math.abs(angle) * 48)
    let y = visible ? 50 - screen.y * 50 : 48
    // Keep the bearing legible between the phone's map, mission and touch controls.
    if (innerHeight <= 520 && innerWidth > innerHeight) {
      y = Math.max(y, 16000 / innerHeight)
      x = Math.max(19600 / innerWidth, Math.min(x, 100 - 24300 / innerWidth))
    } else if (innerWidth < 650) {
      y = Math.max(y, 22500 / innerHeight)
      if (y * innerHeight < 34000) x = 50
    }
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
