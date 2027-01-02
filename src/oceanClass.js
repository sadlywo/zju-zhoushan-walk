import * as T from 'three'
import { worldPoint } from './harbor.js'
import { faces } from './faces.js'
import { stations, canDeploy, readLab, stationRadius, stationRange, waterProfile } from './expedition.js'
import { createShipCrew } from './shipCrewPanel.js'
import { createOceanLabScene } from './oceanLabScene.js'
import './oceanClass.css'

import { profileSpeeds } from './oceanGearSection.js'
const pad = (n) => String(n).padStart(2, '0')
const equipment = {
  sonar: '水面雷达 · 单波束声学测深示意',
  ctd: '12 × 5 L 采水架 · 直径 0.991 m · 高 1.234 m',
  current: 'ADCP · 直径 228 mm · 高 420 mm · 波束偏角 20°',
  core: '重力取样器 · 外管直径 101.6 mm · 内衬长 1.5 m',
}

export function drawStations(g, r, scale) {
  if (r.index < 0) return
  for (const [i, s] of stations.entries()) {
    const current = i === r.index
    const d = stationRange(r.boat, s)
    if (!current && d > 148) continue
    const k = current ? Math.min(1, 126 / Math.max(0.1, scale * d)) : 1
    const a = r.boat.u + (s.u - r.boat.u) * k,
      b = r.boat.v + (s.v - r.boat.v) * k
    g.beginPath()
    g.arc(a, b, k < 1 ? 10 : stationRadius, 0, Math.PI * 2)
    g.lineWidth = current ? 4 : 2
    g.strokeStyle = i < r.index ? '#ffe39a' : current ? '#62fae3' : '#a6c8d288'
    g.stroke()
    if (current) {
      g.setLineDash([7, 6])
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(r.boat.u, r.boat.v)
      g.lineTo(a, b)
      g.stroke()
      g.setLineDash([])
    }
  }
}

// The instrument display is independent from the 3D camera. Its traces use
// the same depth, travel time and cast phases as the animated equipment.
function plot(g, s, phase, t, d) {
  const W = 540,
    H = 116
  g.clearRect(0, 0, W, H)
  const line = (x, y, a, b, c, w = 2) => {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(a, b)
    g.strokeStyle = c
    g.lineWidth = w
    g.stroke()
  }
  const mint = '#65f5d4',
    sand = '#fdc766',
    blue = '#6dc8ff',
    grid = '#97d7ef33'
  g.font = '18px system-ui'
  g.lineCap = 'round'
  for (let i = 0; i <= 4; i++) line(0, 8 + i * 24, W, 8 + i * 24, grid)
  for (let i = 0; i <= 12; i++) line(i * 45, 6, i * 45, H - 6, grid)
  if (s.id === 'sonar' && phase === 0) {
    const a = t * 2 * Math.PI
    g.strokeStyle = mint
    g.lineWidth = 2
    for (const r of [24, 50]) {
      g.beginPath()
      g.arc(98, 58, r, 0, 2 * Math.PI)
      g.stroke()
    }
    line(98, 58, 98 + 50 * Math.sin(a), 58 - 50 * Math.cos(a), sand, 4)
    for (const [u, v] of [
      [120, 45],
      [85, 24],
      [65, 69],
    ]) {
      g.fillStyle = sand
      g.fillRect(u, v, 6, 6)
    }
    g.fillStyle = mint
    g.fillText('水面目标   /   无线电波', 205, 65)
  } else if (s.id === 'sonar') {
    const end = 40 + d.delay * 18
    for (let i = 40; i < end; i += 2) {
      const y = (k) =>
        88 - 78 * Math.exp(-((k - 43) ** 2) / 40) - 63 * Math.exp(-((k - 469) ** 2) / 63) + Math.sin(k * 0.5) * 1.55
      line(i, y(i), i + 2, y(i + 2), mint, 3)
    }
    line(end, 6, end, 98, sand)
    g.fillStyle = sand
    g.fillText('发射', 52, 24)
    g.fillText('接收', 405, 24)
    g.fillStyle = '#ffffff'
    g.fillText('0', 35, 112)
    g.fillText('24 ms', 445, 112)
  } else if (s.id === 'ctd') {
    const max = phase > 1 ? 24 : d.depth
    for (let y = 0; y < max; y += 0.25) {
      const u = waterProfile(y),
        v = waterProfile(y + 0.25)
      line(63 + (u.temperature - 18) * 35, 8 + y * 4, 63 + (v.temperature - 18) * 35, 9 + y * 4, sand, 3)
      line(280 + (u.salinity - 28) * 60, 8 + y * 4, 280 + (v.salinity - 28) * 60, 9 + y * 4, mint, 3)
    }
    line(36, 8 + d.depth * 4, W, 8 + d.depth * 4, blue)
    g.fillStyle = sand
    g.fillText('温度', 68, 26)
    g.fillStyle = mint
    g.fillText('盐度', 450, 26)
    g.fillStyle = '#c7e1ed'
    g.fillText('24 m', 0, 108)
  } else if (s.id === 'current') {
    const power = phase === 3 ? t : 0
    for (const [i, v] of profileSpeeds.entries()) {
      const y = 17 + i * 26,
        tip = 85 + v * 528 * power
      g.fillStyle = '#d6e5ef'
      g.fillText(4 + i * 4 + ' m', 8, y + 5)
      if (power) {
        const color = i === 1 ? mint : blue
        line(85, y, tip, y, color, 4)
        line(tip - 8, y - 6, tip, y, color, 3)
        line(tip - 8, y + 6, tip, y, color, 3)
        g.fillText(v.toFixed(2) + ' m/s', tip + 12, y + 4)
      }
    }
    if (!power) {
      g.fillStyle = mint
      g.fillText('等待四束速度合成', 165, 58)
    }
  } else {
    const u = 80 + d.penetration * 440
    g.fillStyle = '#dba964'
    g.fillRect(80, 29, Math.max(0, u - 80), 41)
    g.fillStyle = '#95714d'
    g.fillRect(212, 29, Math.max(0, u - 212), 41)
    g.fillStyle = '#755144'
    g.fillRect(362, 29, Math.max(0, u - 362), 41)
    line(u, 15, u, 83, mint, 4)
    g.fillStyle = '#d3e4ec'
    g.fillText('泥面', 41, 103)
    g.fillText('0.5 m', 275, 103)
    g.fillText('1.0 m', 477, 103)
  }
}
function display(s, phase, t, d) {
  switch (s.id) {
    case 'sonar':
      return phase === 0
        ? ['天线扫描 ' + Math.round(t * 360) + '°', '水面雷达']
        : ['声速 1 500 m/s', d.delay.toFixed(1) + ' ms']
    case 'ctd':
      return [d.depth.toFixed(1) + ' m · ' + d.temperature.toFixed(1) + ' °C', '实用盐度 ' + d.salinity.toFixed(2)]
    case 'current':
      return ['探头 ' + d.depth.toFixed(1) + ' m', phase === 3 && t > 0.9 ? '0.62 m/s · 090°' : '四波束 · 20°']
    case 'core':
      return ['水深 16 m', '贯入 ' + d.penetration.toFixed(2) + ' m']
  }
}
const button = (op, text, cls = '') =>
  '<button type="button" class="' + cls + '" data-op="' + op + '">' + text + '</button>'

export function createOceanClass({ scene, root, team, missions, panel, resetInput, onExit }) {
  const { session, net } = team
  const crew = createShipCrew({ session, net, resetInput })
  const lab = createOceanLabScene(scene, root)
  const nav = document.createElement('section')
  nav.id = 'seaRoute'
  const lesson = document.createElement('section')
  lesson.id = 'seaLesson'
  lesson.hidden = nav.hidden = true
  document.body.append(nav, lesson)
  const marker = new T.Group()
  const ring = new T.Mesh(
    new T.RingGeometry(stationRadius - 0.7, stationRadius, 80).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x42f5d3, side: T.DoubleSide, transparent: true, opacity: 0.82 }),
  )
  const diamond = new T.Mesh(new T.OctahedronGeometry(1.7), new T.MeshBasicMaterial({ color: 0xffbf3e }))
  diamond.scale.y = 1.7
  marker.add(ring, diamond)
  marker.visible = false
  scene.add(marker)
  let shown = '',
    navKey = '',
    cardKey = '',
    clock = 0,
    logText = '',
    submitted = false,
    lastProgress = -1
  function close() {
    crew.close()
    marker.visible = false
    nav.hidden = lesson.hidden = true
    if (shown) lab.hide()
    panel.classList.remove('studying')
    shown = cardKey = navKey = ''
    submitted = false
    logText = ''
    lastProgress = -1
  }
  function join() {
    if (!missions.current) missions.startMain('ocean', true)
  }
  function participate() {
    const r = session.state
    if (session.waiting) return
    if (r.index < 0 && missions.current === 'ocean' && !submitted) {
      submitted = true
      session.command('begin', missions.count)
    }
    if (r.index >= 0) submitted = false
    if (r.index > 0 && r.index !== lastProgress && missions.current === 'ocean') {
      lastProgress = r.index
      while (missions.current === 'ocean' && missions.count < r.index) {
        const result = missions.completeAction(stations[missions.count].id, true)
        if (!result) break
        logText = result
      }
    }
  }
  function issue(op) {
    if (op === 'watch') return crew.open()
    if (op === 'exit') return onExit()
    if (op === 'crew') {
      resetInput()
      net.open()
      return
    }
    if (op === 'join') {
      join()
      lastProgress = -1
      participate()
      return
    }
    if (op === 'deploy' || op === 'assist' || op === 'handover' || op === 'cancel') resetInput()
    if (op.startsWith('answer')) session.command(session.can('answer') ? 'answer' : 'vote', Number(op.slice(-1)))
    else if (op.startsWith('vote')) session.command('vote', Number(op.slice(-1)))
    else session.command(op)
  }
  nav.onclick = lesson.onclick = (e) => {
    const btn = e.target.closest('button[data-op]')
    if (btn) issue(btn.dataset.op)
  }
  function key(e) {
    const r = session.state
    let op
    if (r.phase >= 0) {
      if (e.code === 'Escape' || e.code === 'KeyE') op = session.pilot ? 'cancel' : 'exit'
      else if (r.progress === 1 && r.phase < 3 && (e.code === 'Enter' || e.code === 'Space')) op = 'advance'
      else if (r.progress === 1 && r.phase === 3 && /^Digit[1-3]$/.test(e.code))
        op = 'answer' + (Number(e.code.at(-1)) - 1)
      else if (e.code === 'KeyR') op = 'replay'
      if (e.code === 'Space') e.preventDefault()
    } else if (e.code === 'KeyF') {
      if (r.report) op = 'resume'
      else if (missions.current !== 'ocean' && !missions.current && r.index < 4) op = 'join'
      else if (canDeploy(r.boat, stations[r.index])) op = 'deploy'
      else if (session.pilot && stations[r.index]) op = 'assist'
    }
    if (op && !e.repeat) {
      e.preventDefault()
      issue(op)
    }
    return !!op || r.phase >= 0
  }
  function drawLesson(s, r, d) {
    const { phase, progress, wrong } = r
    const step = s.steps[phase],
      done = progress === 1
    const shared = session.count > 1
    const writer = session.can('answer')
    const quiz = done && phase === 3
    const votes = session.votes
    const key = [s.id, phase, done, wrong, session.members.join(','), votes.join(',')].join('/')
    if (key !== cardKey) {
      cardKey = key
      const options = s.choices
        .map((choice, i) => {
          const count = votes.filter((v) => v === i).length
          const own = votes[session.members.indexOf(net.id)] === i
          const extra = shared && count ? '　' + (own ? '✓ ' : '') + count + ' 票' : ''
          return button(
            (writer ? 'answer' : 'vote') + i,
            i + 1 + '　' + choice + extra,
            wrong === i ? 'miss' : own ? 'voted' : '',
          )
        })
        .join('')
      lesson.innerHTML = `<header><span>科考航次　/　${pad(r.index + 1)}　${s.name}</span>${shared ? button('watch', '分工') : ''}${session.pilot ? button('cancel', '收起 ×') : button('exit', '离船')}</header>
        ${shared ? '<div class="seaDuty"><small>本步操作</small><span class="seaOwner"></span></div>' : ''}
        <div class="seaSteps">${s.steps.map((_, i) => '<i class="' + (i <= phase ? 'lit' : '') + '"></i>').join('')}</div>
        <section class="seaCopy"><h2>${step[0]}</h2>
        <div class="teacherTalk"><img alt="" src="${faces[1].thumb(1)}"><p><b>林老师</b>${step[2]}</p></div>
        <div class="scope"><div><span></span><span></span></div><canvas width="540" height="116" aria-label="模拟仪器数据曲线"></canvas></div>
        <span class="instrumentType">${equipment[s.id]}</span>
        <small>模拟数据 · 动画时间及剖面比例经调整</small>
        ${quiz ? '<div class="seaQuiz"><b>' + s.question + '</b>' + options + (wrong >= 0 ? '<p role="status">再看看上面的读数和老师的提示。</p>' : '') + '</div>' : ''}
        </section>
        <footer>${done ? (session.can('replay') ? button('replay', '重播本步') : '<span class="seaStatus">共同观测</span>') : '<span class="seaStatus">演示中</span>'}
        ${done && phase < 3 ? (session.can('advance') ? button('advance', s.steps[phase + 1][0] + '　→', 'seaGo') : '<span>等待队友确认</span>') : done ? (writer ? '<span>请选择答案</span>' : '<span>选一个建议给记录员</span>') : '<progress max="1"></progress>'}</footer>`
      crew.annotate(lesson)
    } else if (done) return
    const readouts = lesson.querySelectorAll('.scope span')
    display(s, phase, progress, d).forEach((v, i) => (readouts[i].textContent = v))
    const bar = lesson.querySelector('progress')
    if (bar) bar.value = progress
    plot(lesson.querySelector('canvas').getContext('2d'), s, phase, progress, d)
    if (quiz) lesson.querySelector('.seaQuiz').scrollIntoView({ block: 'end' })
  }
  function drawNav(r, s) {
    const ship = r.boat,
      inside = s && stationRange(ship, s) <= stationRadius
    const ready = canDeploy(ship, s),
      active = missions.current === 'ocean',
      last = stations[r.index - 1]
    const pilot = session.pilot
    const shared = session.count > 1
    const key = [
      session.waiting,
      r.index,
      r.auto,
      r.report,
      inside,
      ready,
      pilot,
      session.members.join(','),
      net.connected,
      missions.current,
      logText,
    ].join('/')
    if (key !== navKey) {
      navKey = key
      let body = ''
      if (session.waiting) body = '<p>正在同步紫金港号…</p>'
      else if (r.report && last) {
        body =
          '<b>' +
          last.name +
          ' · 观测完成</b><p>' +
          last.explain +
          '</p><div class="seaLog">' +
          stations
            .slice(0, r.index)
            .map((v, i) => '<div>' + pad(i + 1) + '　' + v.result + '</div>')
            .join('') +
          '</div><em>' +
          logText +
          '</em>' +
          (pilot ? button('resume', s ? '前往下一站' : '结束复盘', 'seaGo') : '<p>等待船长结束复盘</p>')
      } else if (s) {
        body = '<b>' + pad(r.index + 1) + ' / 04　' + s.name + '</b><div class="seaRange"></div>'
        if (!active && !missions.current) body += button('join', '加入科考主线', 'seaGo')
        if (ready)
          body += session.can('deploy') ? button('deploy', '开始实验　F', 'seaGo') : '<p>等待仪器员布放设备</p>'
        else if (pilot) body += button('assist', r.auto ? '接管方向　F' : inside ? '辅助停船　F' : '辅助航行　F')
        else body += session.can('deploy') ? '<p>船长正在航行，停稳后由你布放。</p>' : '<p>船长正在航行，等待到站。</p>'
      } else if (r.index === 4) body = '<b>四站观测完成</b><p>可自由航行或返港下船。</p>'
      else if (!missions.current) body = button('join', '科考主线　F', 'seaGo')
      else if (!active) body = '<p>结束当前委托后可接取海上科考。</p>'
      const role = shared ? button('watch', '船上分工') : net.connected ? '船长' : '单人航行'
      if (shared && (s || r.report))
        body +=
          '<div class="seaDuty"><small>' + (r.report ? '复盘' : '布放') + '</small><span class="seaOwner"></span></div>'
      const pass = pilot && session.count > 1 ? button('handover', '交接船舵') : ''
      nav.innerHTML =
        body +
        '<footer><span>' +
        role +
        '</span>' +
        pass +
        button('crew', net.connected ? '船上 ' + session.count + ' 人' : '组队') +
        '</footer>'
      crew.annotate(nav)
    }
    const range = nav.querySelector('.seaRange')
    if (range) {
      const delta = Math.atan2(ship.u - s.u, ship.v - s.v) - ship.yaw
      const offset = (Math.atan2(Math.sin(delta), Math.cos(delta)) * 180) / Math.PI
      const helm =
        Math.abs(offset) < 5 ? '正前方' : (offset > 0 ? '左转 ' : '右转 ') + Math.round(Math.abs(offset)) + '°'
      range.textContent = ready
        ? '已停稳 · 可布放'
        : inside
          ? '已进站 · 按住制动'
          : s.site + ' ' + Math.round(stationRange(ship, s)) + ' m · ' + (r.auto ? '辅助航行中' : helm)
    }
  }
  function update(dt, camera) {
    participate()
    clock += dt
    const r = session.state,
      s = stations[r.index],
      studying = r.phase >= 0 && !!s
    nav.hidden = studying
    lesson.hidden = !studying
    panel.classList.toggle('studying', studying)
    marker.visible = !!s && !studying && !r.report
    if (studying) {
      if (shown !== s.id) {
        resetInput()
        lab.show(s.id)
        shown = s.id
      }
      const d = readLab(s, r.phase, r.progress)
      lab.update(dt, camera, r.phase, r.progress, d)
      drawLesson(s, r, d)
      return true
    }
    if (shown) {
      lab.hide()
      shown = cardKey = ''
      resetInput()
    }
    if (marker.visible) {
      const [x, z] = worldPoint(s.u, s.v)
      marker.position.set(x, -0.73, z)
      diamond.position.y = 5 + 0.6 * Math.sin(2 * clock)
      diamond.rotation.y = clock
    }
    drawNav(r, s)
    return false
  }
  return {
    update,
    key,
    close,
    get immersed() {
      return !!shown
    },
  }
}
