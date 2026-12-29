import { Group, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry } from 'three'
import { icon } from '../ui.js'
import { createPassport } from './gameRules.js'
import { cover, playPoem, playPond, saveCard } from './games.js'
import { playClock } from './clockGame.js'
import '../missions.css'
import './games.css'

const radius = 4.5
function flowerMarker(scene, surfaceHeight) {
  const group = new Group()
  const gold = new MeshBasicMaterial({ color: 0xffd546, toneMapped: false })
  const ring = new Mesh(new RingGeometry(radius - 0.19, radius, 64), gold)
  ring.rotation.x = -Math.PI / 2
  const bloom = new Group()
  const petal = new SphereGeometry(0.24, 12, 8)
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 0.4
    const leaf = new Mesh(petal, gold)
    leaf.scale.set(0.9, 1.6, 0.33)
    leaf.position.set(-Math.sin(angle) * 0.4, Math.cos(angle) * 0.4, 0)
    leaf.rotation.z = angle
    bloom.add(leaf)
  }
  bloom.add(new Mesh(petal, new MeshBasicMaterial({ color: 0xfffce2 })))
  group.add(ring, bloom)
  scene.add(group)
  group.visible = false
  return (goal, time, yaw) => {
    group.visible = !!goal
    if (!goal) return
    group.position.set(goal.x, surfaceHeight(goal.x, goal.z) + 0.13, goal.z)
    bloom.position.y = 3.4 + Math.sin(time * 2.5) * 0.2
    bloom.rotation.set(0, -yaw, time * 0.55, 'YXZ')
  }
}

export function createAdventures({ hud, travelTo, rides, notify, scene, surfaceHeight, campus }) {
  const key = 'zju.' + campus.id + '.adventure.1'
  const passport = createPassport(
    campus,
    () => localStorage.getItem(key),
    (v) => localStorage.setItem(key, v),
  )
  const { story, state, route } = passport
  const game = { xixi: playPoem, huajiachi: playPond, zhijiang: playClock }[campus.id]
  const mark = flowerMarker(scene, surfaceHeight)
  const hub = document.createElement('button')
  hub.id = 'missionHub'
  hub.className = 'glass'
  hub.title = story.name + '（N）'
  hub.setAttribute('aria-haspopup', 'dialog')
  hub.innerHTML = '<i></i><span><b></b><em></em></span><kbd>N</kbd>'
  hud.append(hub)
  const arrow = hub.querySelector('i')
  const hint = hub.querySelector('em')
  const board = document.createElement('dialog')
  board.className = 'panel ' + { xixi: 'poetry', huajiachi: 'lakeside', zhijiang: 'clocktower' }[campus.id]
  board.id = 'adventureBoard'
  board.setAttribute('aria-labelledby', 'adventureTitle')
  board.innerHTML = `
    <div class="bar">
      <div><small></small><h2 id="adventureTitle"></h2></div>
      <button class="close" aria-label="回到校园"><i>${icon('close')}</i></button>
    </div>
    <section tabindex="-1"></section>`
  document.body.append(board)
  const page = board.querySelector('section')
  const count = () => state.best.filter(Boolean).length
  let stopGame,
    lastPos,
    elapsed = 0,
    hold = 0,
    prompted = false
  function refresh() {
    hold = 0
    prompted = false
    lastPos = null
    const goal = passport.goal
    mark(null)
    hub.classList.toggle('tracking', !!goal)
    arrow.innerHTML = icon(goal ? 'arrow' : 'map')
    arrow.style.transform = ''
    hub.querySelector('b').textContent = story.name + (goal ? ` · ${state.next + 1}/3` : '')
    hint.textContent = goal ? goal.label : ''
  }
  refresh()

  function clearGame() {
    stopGame?.()
    stopGame = null
    page.onkeydown = null
  }
  function show(title, subtitle) {
    clearGame()
    board.querySelector('small').textContent = subtitle
    board.querySelector('h2').textContent = title
    if (!board.open) board.showModal()
    page.focus({ preventScroll: true })
    board.scrollTop = 0
  }
  function stamps() {
    return `<ol>${route
      .map(
        ({ label }, i) => `
      <li class="${state.best[i] ? 'collected' : ''}" ${state.next === i ? 'aria-current="step"' : ''}>
        <b>${story.pieces[i]}</b><span>${label}</span>
        <small>${state.best[i] ? '最佳 ' + state.best[i] + ' 分' : state.next === i ? '前往此处' : '第 ' + (i + 1) + ' 站'}</small>
      </li>`,
      )
      .join('')}</ol>`
  }
  function open(welcome = false) {
    if (hud.inert || (!board.open && document.querySelector('dialog[open]'))) return
    const goal = passport.goal
    show(story.name, welcome ? '迎新志愿者 · 小潮' : `校园支线   /   已收藏 ${count()} 枚印章`)
    page.innerHTML = `
      <div class="storyCover">
        ${cover(campus.id)}
        <h3>${story.title}</h3>
        <p>${welcome ? '欢迎来' + campus.name + '！' : ''}${story.intro}</p>
      </div>
      ${stamps()}
      <p class="guideText">${
        goal
          ? hold >= 0.6
            ? '已抵达' + goal.label + '，可以开始挑战。'
            : '跟随左上角箭头，进入' + goal.label + '的金圈后停稳。'
          : '步行、骑车或开车到金圈内停稳，完成三站挑战可集齐手记。'
      }</p>
      <div class="journalActions">
        ${!goal && count() === 3 ? '<button data-act="card">保存明信片</button>' : ''}
        ${
          goal
            ? `
          <button data-act="stop">停止引导</button>
          <button data-act="close">继续探索</button>
          ${
            hold >= 0.6
              ? '<button class="primary" data-act="play">开始挑战</button>'
              : '<button class="primary" data-act="jump">直达此站</button>'
          }`
            : `<button class="primary" data-act="start">${count() === 3 ? '再走一遍' : '接取支线'}<i>${icon('arrow')}</i></button>`
        }
      </div>
      <div class="trial">
        <div><strong>${story.game}</strong><p>${state.practice ? '试玩最佳 ' + state.practice + ' 分' : '随时练习，单独计分'}</p></div>
        <button data-act="practice">直接试玩</button>
      </div>`
  }
  function play(practice) {
    const level = practice ? 2 : state.next
    const label = practice ? '自由练习' : `第 ${level + 1} 站 · ${route[level].label}`
    show(story.game, story.name + '   /   ' + label)
    stopGame = game(page, level, story, (points) => {
      const saved = passport.win(points, practice)
      if (!practice) refresh()
      const done = !practice && !passport.goal
      show(practice ? '练习完成' : done ? '手记集齐' : '收录 · ' + story.pieces[level], label)
      page.innerHTML = `
        <div class="storyCover result">
          ${cover(campus.id)}
          <h3>${points} 分</h3><p>${practice ? '练习最佳 ' + state.practice + ' 分' : story.notes[level]}</p>
        </div>
        ${practice ? '' : stamps()}
        <p class="guideText">${!saved ? '浏览器无法存档，成绩仅在本页有效。' : ''}
          ${practice ? '练习成绩另存，不影响校园支线。' : done ? story.finish : '下一站 · ' + passport.goal.label}</p>
        <div class="journalActions">
          <button data-act="journal">查看手记</button>
          ${done ? '<button data-act="card">保存明信片</button>' : ''}
          ${
            practice
              ? '<button class="primary" data-act="practice">再试一次</button>'
              : `<button class="primary" data-act="close">${done ? '返回校园' : '继续探索'}</button>`
          }
        </div>`
    })
  }
  hub.onclick = () => open()
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyN' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || hud.inert) return
    if (board.open) board.close()
    else open()
  })
  board.onclose = clearGame
  board.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button || button.disabled || hud.inert) return
    if (button.classList.contains('close')) return board.close()
    switch (button.dataset.act) {
      case 'close':
        return board.close()
      case 'card':
        return saveCard(campus.id, passport).catch(() => {
          button.textContent = '保存失败，重试'
        })
      case 'journal':
        return open()
      case 'play':
        return play(false)
      case 'practice':
        return play(true)
      case 'jump':
        board.close()
        refresh()
        travelTo(passport.goal.index)
        return
      case 'start':
      case 'stop':
        board.close()
        passport.guide(button.dataset.act === 'start')
        refresh()
        notify(passport.goal ? '跟随箭头前往' + passport.goal.label : '已停止引导，收藏仍保留')
    }
  }

  function update(dt, { pos, yaw, mode, active, airborne, room }) {
    const goal = passport.goal
    if (!goal || !active || hud.inert) return
    elapsed += dt
    mark(goal, elapsed, yaw)
    const dx = goal.x - pos.x,
      dz = goal.z - pos.z
    const distance = Math.hypot(dx, dz)
    const angle = Math.atan2(dx, -dz) - yaw - Math.PI / 2
    arrow.style.transform = `rotate(${angle}rad)`
    const stopped =
      lastPos &&
      Math.hypot(pos.x - lastPos.x, pos.z - lastPos.z) <= dt * 0.35 &&
      Math.abs(rides.vehicle?.speed ?? 0) < 0.35
    lastPos = { x: pos.x, z: pos.z }
    const inside = distance <= radius && !airborne && !room && mode !== 2
    if (!inside) prompted = false
    hold = inside && stopped ? hold + dt : 0
    const text =
      mode === 2
        ? '切回地面视角继续'
        : !inside
          ? `${goal.label} · ${Math.round(distance)} m`
          : hold < 0.6
            ? '在金圈内停稳'
            : '已抵达 · 点击挑战'
    if (hint.textContent !== text) hint.textContent = text
    if (hold >= 0.6 && !prompted) {
      prompted = true
      play(false)
    }
  }
  return {
    get goal() {
      return passport.goal
    },
    update,
    welcome: () => open(true),
  }
}
