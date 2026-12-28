import { Group, Mesh, MeshBasicMaterial, OctahedronGeometry, RingGeometry } from 'three'
import { createJournal, missions, missionKey } from './missionJournal.js'
import { icon } from './ui.js'
import { faces } from './faces.js'
import './missions.css'

function clock(seconds) {
  const tenths = Math.round(seconds * 10)
  return Math.floor(tenths / 600) + ':' + ((tenths % 600) / 10).toFixed(1).padStart(4, '0')
}

function beacon(scene, surfaceHeight) {
  const group = new Group()
  const yellow = new MeshBasicMaterial({ color: 0xffdb43, toneMapped: false })
  const ring = new Mesh(new RingGeometry(0.92, 1, 64), yellow)
  const diamond = new Mesh(new OctahedronGeometry(0.48), yellow)
  ring.rotation.x = -Math.PI / 2
  diamond.scale.y = 1.6
  group.add(ring, diamond)
  group.visible = false
  scene.add(group)
  let last
  return (goal, t) => {
    group.visible = !!goal
    if (!goal) return
    if (last !== goal) {
      last = goal
      group.position.set(goal.x, surfaceHeight(goal.x, goal.z) + 0.12, goal.z)
      ring.scale.setScalar(goal.radius)
    }
    diamond.position.y = 3.2 + 0.2 * Math.sin(t * 3)
    diamond.rotation.y = t * 1.6
  }
}

export function createMissions({ hud, travelTo, setPosition, rides, kayaking, notify, scene, surfaceHeight }) {
  const journal = createJournal(
    () => localStorage.getItem(missionKey),
    (value) => localStorage.setItem(missionKey, value),
  )
  const mark = beacon(scene, surfaceHeight)
  const hub = document.createElement('button')
  hub.id = 'missionHub'
  hub.className = 'glass'
  hub.title = '舟山委托（N）'
  hub.setAttribute('aria-haspopup', 'dialog')
  hub.innerHTML = '<i></i><span><b></b><em></em></span><kbd>N</kbd>'
  hud.append(hub)
  const arrow = hub.querySelector('i')
  const title = hub.querySelector('b')
  const hint = hub.querySelector('em')
  const board = document.createElement('dialog')
  board.className = 'panel'
  board.id = 'missionBoard'
  board.setAttribute('aria-labelledby', 'missionTitle')
  document.body.append(board)

  function showHub() {
    const run = journal.run
    hub.classList.toggle('tracking', !!run)
    arrow.style.transform = ''
    arrow.innerHTML = icon(run ? 'arrow' : 'map')
    title.textContent = run ? run.job.title : '舟山委托'
    hint.textContent = ''
    mark(null)
  }
  showHub()

  function open(welcome = false) {
    if (hud.inert || document.querySelector('dialog[open]')) return
    const run = journal.run
    board.innerHTML = `
      <div class="bar">
        <div><small>${welcome ? '南门广场' : 'ZHOUSHAN'}</small><h2 id="missionTitle">${welcome ? '迎新志愿者 · 小潮' : '舟山委托'}</h2></div>
        <strong>${Object.keys(journal.best).length} / ${missions.length} 完成 · ${journal.score} 积分</strong>
        <button class="close" aria-label="关闭委托册"><i>${icon('close')}</i></button>
      </div>
      ${welcome ? `<section id="welcome">
        <img alt="" src="${faces[2].thumb(2)}">
        <div><h3>同学，欢迎来浙大舟山校区！</h3>
        <p>我是小潮。这里是浙江大学海洋学院，红砖墙和大屋顶延续了玉泉校区的风格。想看船模实验用的大水池，可以去圆池馆。</p>
        <p>从南门沿中轴一直走就是图书馆。从正门下台阶，右边能进智海楼。想逛湖边的话，码头还有皮划艇。</p>
        <p>${run ? '你正在做「' + run.job.title + '」，完成后再来找我吧！' : '我这儿有三项委托，挑一项试试吧！以后按 N 也能接。'}</p></div>
      </section>` : ''}
      <div class="mission-list">${missions.map((job) => {
        const current = run?.job === job
        const best = journal.best[job.id]
        return `<article class="${current ? 'current' : ''}">
          <h3><i>${icon(job.icon)}</i>${job.title}</h3>
          <p>${job.detail}</p>
          <div class="mission-reward">${best ? '已获 ' + job.reward + ' 分 · 最快 ' + clock(best) : '首次完成 +' + job.reward + ' 积分'}</div>
          ${current
            ? `<div class="mission-actions"><button id="missionAbort">放弃</button><button class="resume">继续 ${run.next}/${job.route.length}</button></div>`
            : `<button data-mission="${job.id}" ${run ? 'disabled' : ''}>${best ? '再来一次' : '接取委托'}</button>`}
        </article>`
      }).join('')}</div>
      <footer>${run ? '先完成或放弃当前委托，再接取下一项。' : '接取后将前往起点。'}途中请勿传送。仅保留已完成的成绩。</footer>`
    board.showModal()
  }
  hub.onclick = () => open()
  window.addEventListener('keydown', (e) => {
    if (hud.inert || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.code !== 'KeyN') return
    if (board.open) board.close()
    else open()
  })
  board.onclick = (e) => {
    const btn = e.target.closest('button')
    if (!btn || btn.disabled || hud.inert) return
    board.close()
    if (btn.id === 'missionAbort') {
      if (journal.run?.job.id === 'regatta' && rides.vehicle?.kayak &&
          kayaking.race.next >= 0 && kayaking.race.next < journal.run.job.route.length)
        kayaking.challenge()
      journal.abandon()
      showHub()
      notify('已放弃委托')
      return
    }
    const id = btn.dataset.mission
    if (!id || journal.run) return
    if (id === 'courier') {
      if (!rides.vehicle?.bike) {
        const bike = rides.getPoint(true)
        if (!bike) return notify('单车旁没有空位，请骑上任意单车后接取')
        setPosition(bike)
      }
    } else travelTo(id === 'survey' ? 12 : 3)
    journal.start(id)
    showHub()
    notify('已接取 · ' + journal.run.job.title)
  }

  function update(dt, frame) {
    if (!journal.run || hud.inert) return
    const vehicle = rides.vehicle
    const race = kayaking.race
    const result = journal.step(dt, { ...frame, vehicle, race })
    if (!journal.run) {
      showHub()
      if (result.kind === 'cancel') return notify('已离开路线，按 N 重新接取')
      const prize = result.reward ? ' +' + result.reward + ' 分' : result.record ? ' 新纪录' : ' 完成'
      notify(result.job.title + prize + ' · ' + clock(result.elapsed) + (result.saved ? '' : ' · 本次未存档'))
      return
    }
    const { job, next, elapsed, hold } = journal.run
    const goal = job.route[next]
    if (result) notify(result.label + ' · ' + next + ' / ' + job.route.length)
    mark(job.id === 'regatta' ? null : goal, elapsed)
    const dx = goal.x - frame.pos.x
    const dz = goal.z - frame.pos.z
    const distance = Math.hypot(dx, dz)
    const angle = Math.atan2(dx, -dz) - frame.yaw - Math.PI / 2
    let text = (goal.label ?? '浮标 ' + (next + 1)) + ' · ' + Math.round(distance) + ' m'
    if (frame.mode === 2) text = '切回跟随视角继续'
    else if (job.id === 'courier' && !vehicle) text = '按 E 或点「骑单车」'
    else if (job.id === 'regatta' && !vehicle?.kayak) text = '按 E 或点「上艇」'
    else if (job.id === 'regatta' && race.next < 0) text = '按 Q 或点「计时挑战」'
    else if (goal.hold && distance <= goal.radius)
      text = (job.id === 'survey' ? '停稳采样 ' : '刹停交付 ') + Math.ceil((goal.hold - hold) * 10) / 10 + ' 秒'
    arrow.style.transform = 'rotate(' + angle + 'rad)'
    const line = job.title + ' ' + next + '/' + job.route.length + ' · ' + clock(elapsed)
    if (title.textContent !== line) title.textContent = line
    if (hint.textContent !== text) hint.textContent = text
  }
  function reset() {
    journal.abandon()
    showHub()
  }
  return { update, reset, welcome: () => open(true) }
}
