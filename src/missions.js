import { Group, Mesh, MeshBasicMaterial, OctahedronGeometry, RingGeometry } from 'three'
import { createJournal, missions, missionKey } from './missionJournal.js'
import { trailStart } from './towerTrail.js'
import { icon } from './ui.js'
import { faces } from './faces.js'
import './missions.css'
import './contacts.css'

function clock(seconds) {
  const tenths = Math.round(seconds * 10)
  return Math.floor(tenths / 600) + ':' + ((tenths % 600) / 10).toFixed(1).padStart(4, '0')
}

function createMarker(scene, surfaceHeight) {
  const group = new Group()
  const yellow = new MeshBasicMaterial({ color: 0xffdb43, toneMapped: false })
  const ring = new Mesh(new RingGeometry(0.92, 1, 64).rotateX(-Math.PI / 2), yellow)
  const diamond = new Mesh(new OctahedronGeometry(0.48), yellow)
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
      // Follow the hillside so the uphill half of the ring stays visible.
      const vertices = ring.geometry.attributes.position
      for (let i = 0; i < vertices.count; i++) {
        const x = goal.x + vertices.getX(i) * goal.radius
        const z = goal.z + vertices.getZ(i) * goal.radius
        vertices.setY(i, (surfaceHeight(x, z) + 0.12 - group.position.y) / goal.radius)
      }
      vertices.needsUpdate = true
      ring.geometry.computeBoundingSphere()
    }
    diamond.position.y = 3.2 + 0.2 * Math.sin(t * 3)
    diamond.rotation.y = t * 1.6
  }
}

import {wage} from './studentLife.js'

export function createMissions({
  pay,
  hud, travelTo, setPosition, rides, kayaking, notify, scene, surfaceHeight,
  setNight, setBeacon, startFishing, startPaddling, goToAction, actionGoal,
}) {
  const journal = createJournal(
    () => localStorage.getItem(missionKey),
    (value) => localStorage.setItem(missionKey, value),
  )
  const mark = createMarker(scene, surfaceHeight)
  let previousBeacon
  setBeacon(!!journal.best.beacon)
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

  function rewardText(job, best) {
    const cash = ' · 每次 +¥' + wage(job)
    if (!best) return '首次完成 +' + job.reward + ' 积分' + cash
    const label = job.id === 'fitness' && journal.legacyFitness ? '原三项最快' : '最快'
    return '已获 ' + job.reward + ' 分 · ' + label + ' ' + clock(best) + cash
  }

  function contactPage(person) {
    const job = missions.find((job) => job.id === person.mission)
    const best = job && journal.best[job.id]
    const run = journal.run
    return `
      <div class="bar">
        <div><small>${person.place}</small><h2 id="missionTitle">${person.role} · ${person.name}</h2></div>
        <button class="close" aria-label="结束对话"><i>${icon('close')}</i></button>
      </div>
      <section class="contact-greeting">
        <img alt="" src="${faces[person.face].thumb(person.look)}">
        <p>${person.greeting}</p>
      </section>
      <details>
        <summary>${person.question}</summary>
        <p>${person.reply}</p>
      </details>
      ${job ? `<div class="contact-job">
        <h3><i>${icon(job.icon)}</i>${job.title}</h3>
        <p>${job.detail}</p>
        <div class="mission-reward">${rewardText(job, best)}</div>
      </div>` : ''}
      ${run ? `<p>正在进行「${run.job.title}」。完成或放弃这项委托后再来找我吧！</p>` : ''}
      <div class="contact-actions">
        ${run ? '<button>继续当前委托</button>' : `
          ${job ? `<button data-mission="${job.id}">${best ? '再来一次' : '接取' + job.title}</button>` : ''}
          ${person.activity ? `<button data-activity="${person.activity}">${person.action}</button>` : ''}`}
        <button data-board>全部委托</button>
      </div>`
  }

  function open(welcome = false, contact) {
    if (hud.inert || document.querySelector('dialog[open]')) return
    const run = journal.run
    board.classList.toggle('contact-page', !!contact)
    board.innerHTML = contact ? contactPage(contact) : `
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
        <p>${run ? '你正在做「' + run.job.title + '」，完成后再来找我吧！' : '今天可以去体育馆做力量训练，也可以去教超门口找金桔。按 N 或点「舟山委托」选任务。'}</p></div>
      </section>` : ''}
      <div class="mission-list">${[...missions].sort((a,b) => Number(!!b.main)-Number(!!a.main)).map((job) => {
        const current = run?.job === job
        const best = journal.best[job.id]
        return `<article class="${current ? 'current' : ''}" data-job="${job.id}">
          <h3><i>${icon(job.icon)}</i>${job.title}${job.main ? '<span class="main-tag">主线</span>' : ''}</h3>
          <p>${job.detail}</p>
          <div class="mission-reward">${rewardText(job, best)}</div>
          ${current
            ? `<div class="mission-actions"><button id="missionAbort">放弃</button><button class="resume">${job.main?'前往目标':'继续'} ${run.next}/${job.route.length}</button></div>`
            : `<button data-mission="${job.id}" ${run ? 'disabled' : ''}>${best ? '再来一次' : '接取委托'}</button>`}
        </article>`
      }).join('')}</div>
      <footer>${run ? '先完成或放弃当前委托，再接取下一项。' : '接取后将前往起点。'}按 O 组队，接同一主线可分工完成。路线挑战途中请勿传送。仅保留已完成的成绩。</footer>`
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
    if (btn.hasAttribute('data-board')) return open()
    if (btn.dataset.activity && !journal.run) {
      if (btn.dataset.activity === 'fishing') return startFishing()
      if (btn.dataset.activity === 'paddling') return startPaddling()
      if (btn.dataset.activity === 'basketball') return travelTo(10)
    }
    if (btn.id === 'missionAbort') {
      if (journal.run?.job.id === 'regatta' && rides.vehicle?.kayak &&
          kayaking.race.next >= 0 && kayaking.race.next < journal.run.job.route.length)
        kayaking.challenge()
      reset()
      notify('已放弃委托')
      return
    }
    if (btn.classList.contains('resume') && journal.run?.job.main) return goToAction(nextAction())
    const id = btn.dataset.mission
    if (!id || journal.run) return
    if (missions.some(job=>job.id===id && job.main)) return startMain(id)
    if (id === 'beacon') return startBeacon()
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

  function nextAction() {
    const { job, done } = journal.run
    return job.route.find((_,i) => !done.has(i))
  }
  function startMain(id,stay=false) {
    if (!missions.some(job => job.main && job.id === id) || !journal.start(id)) return
    if (!stay) goToAction(nextAction())
    showHub()
    notify('已接取主线 · ' + journal.run.job.title)
  }
  let share
  function completeAction(action,remote=false) {
    const result = journal.completeAction(action)
    if (result && !remote) share?.(action)
    if (result?.kind === 'finish') {
      finish(result)
      return '主线完成 · ' + result.job.title + (result.reward ? '  +' + result.reward + ' 分' : '')
    }
    if (result) return journal.run.job.title + ' · ' + result.next + ' / ' + journal.run.job.route.length
  }
  function startBeacon() {
    if (!journal.start('beacon')) return false
    previousBeacon = setBeacon(false) ?? !!journal.best.beacon
    setNight()
    setPosition(trailStart)
    showHub()
    notify('点亮灯塔 · 沿小径穿过黄圈，前往启真塔')
    return true
  }
  function finish(result) {
    showHub()
    if (result.job.id === 'beacon') setBeacon(true)
    const prize = result.reward ? ' +' + result.reward + ' 分' : result.record ? ' 新纪录' : ' 完成'
    const paid = pay?.(result.job)
    notify(result.job.title + prize + (paid?' +¥'+paid:'') + ' · ' + clock(result.elapsed) + (result.saved ? '' : ' · 本次未存档'))
  }
  function ignite() {
    if (hud.inert) return false
    const result = journal.ignite()
    if (!result) return false
    finish(result)
    return true
  }
  function update(dt, frame) {
    if (journal.run?.job.main && hud.inert) {
      journal.step(dt, {active:true})
      mark(null)
      return
    }
    if (!journal.run || hud.inert) return
    const vehicle = rides.vehicle
    const race = kayaking.race
    const beacon = journal.run.job.id === 'beacon'
    const result = journal.step(dt, { ...frame, vehicle, race })
    if (result?.kind === 'finish') return finish(result)
    if (result?.kind === 'cancel') {
      if (beacon) setBeacon(previousBeacon)
      showHub()
      return notify('已离开路线，按 N 或点「舟山委托」重新接取')
    }
    const { job, next, elapsed, hold } = journal.run
    const goal = job.main ? actionGoal(nextAction()) : job.route[next]
    if (result) notify(result.label + ' · ' + next + ' / ' + job.route.length)
    const inTower = journal.beaconReady && frame.room?.e.kind === 'tower'
    mark(job.id === 'regatta' || inTower || job.main ? null : goal, elapsed)
    const dx = goal.x - frame.pos.x
    const dz = goal.z - frame.pos.z
    const distance = Math.hypot(dx, dz)
    const angle = Math.atan2(dx, -dz) - frame.yaw - Math.PI / 2
    let text = (goal.label ?? '浮标 ' + (next + 1)) + ' · ' + Math.round(distance) + ' m'
    if (frame.mode === 2) text = '切回跟随视角继续'
    else if (job.main && distance < 2.7) text = '按 E · ' + goal.label
    else if (inTower && frame.deck && !frame.isNight) text = '按 T 或点「切换夜间」'
    else if (inTower && frame.deck) text = '按 E 或点「点亮灯塔」'
    else if (inTower) text = '按 E 或点「登上观景台」'
    else if (beacon && next >= job.route.length - 2 && frame.near?.kind === 'tower')
      text = '按 E 或点「进入启真塔」'
    else if (beacon && !frame.isNight) text = '按 T 或点时段切至夜间'
    else if (job.id === 'courier' && !vehicle) text = '按 E 或点「骑单车」'
    else if (job.id === 'regatta' && !vehicle?.kayak) text = '按 E 或点「上艇」'
    else if (job.id === 'regatta' && race.next < 0) text = '按 Q 或点「计时挑战」'
    else if (goal.hold && distance <= goal.radius)
      text = (job.id === 'survey' ? '停稳采样 ' : '刹停交付 ') + Math.ceil((goal.hold - hold) * 10) / 10 + ' 秒'
    arrow.style.transform = inTower ? 'rotate(-90deg)' : 'rotate(' + angle + 'rad)'
    const line = job.title + ' ' + next + '/' + job.route.length + ' · ' + clock(elapsed)
    if (title.textContent !== line) title.textContent = line
    if (hint.textContent !== text) hint.textContent = text
  }
  function reset() {
    if (journal.run?.job.id === 'beacon') setBeacon(previousBeacon)
    journal.abandon()
    showHub()
  }
  return {
    update, reset, startMain, completeAction, welcome: (person) => open(true, person?.contact), startBeacon, ignite,
    onSharedAction(cb) { share=cb },
    get current() { return journal.run?.job.id },
    get count() { return journal.run?.next ?? 0 },
    completed(id) {
      const run = journal.run
      return !!run?.job.main && run.done.has(run.job.route.indexOf(id))
    },
    get mainHint() {
      if (journal.run?.job.id === 'fitness') return '下一项 · ' + actionGoal(nextAction()).label + '   按 N 可前往'
    },
    get beaconActive() { return journal.run?.job.id === 'beacon' },
    get regattaActive() { return journal.run?.job.id === 'regatta' },
    get beaconReady() { return journal.beaconReady },
  }
}
