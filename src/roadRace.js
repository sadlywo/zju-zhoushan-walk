import { roadCourses, raceClock, createHeat, bestRun } from './roadRaceCourse.js'
import { roadRaceScene } from './roadRaceScene.js'
import { driving } from './traffic.js'
import { createRaceRoom, gridPoint, gridSize, ranking, score } from './roadRaceRoom.js'
import { heats, cupRoute, standings, cupBoard, cupBest, soloChampionship } from './roadRaceCup.js'
import './roadRace.css'

const eligible = (car) => car && !car.kayak && !car.bike && car.type !== 'bus'
const pad = (n) => String(n).padStart(2, '0')
const km = (r) => (r.length / 1000).toFixed(2) + ' km'
const routeMap = (course) => {
  const point = (p) => ((p.x + 172) * 0.26).toFixed(1) + ',' + ((p.z - 310) * 0.26).toFixed(1)
  const path = course.path
    .filter((p, i) => i % 14 === 0)
    .map(point)
    .join(' ')
  return (
    '<svg viewBox="0 0 174 196" aria-hidden="true"><polyline fill="none" points="' +
    path +
    '"/>' +
    [course.path[0], course.path.at(-1)]
      .map((p) => '<circle cx="' + (p.x + 172) * 0.26 + '" cy="' + (p.z - 310) * 0.26 + '" r="6"/>')
      .join('') +
    '</svg>'
  )
}
const entry = (type, text, style = '') => '<button data-race="' + type + '" class="' + style + '">' + text + '</button>'

export function createRoadRace({
  scene,
  hud,
  rides,
  notify,
  pos,
  setMode,
  colliders,
  canOpen,
  hasPassenger,
  net,
  onFinish,
}) {
  // The normal SAT collision test is also used to keep parked cars clear of
  // the start grid and recovery positions. Track samples all lie on asphalt.
  const { blocked } = driving({ colliders }, { drivable: () => true }, () => 0.075, [])
  const launch = document.createElement('button')
  launch.id = 'roadRaceOpen'
  launch.innerHTML = '码头竞速 <kbd>Q</kbd>'
  launch.hidden = true
  document.querySelector('#rideStatus').append(launch)
  const panel = document.createElement('dialog')
  panel.id = 'roadRaceMenu'
  panel.className = 'panel'
  panel.setAttribute('aria-label', '惠民桥码头竞速')
  document.body.append(panel)
  const strip = document.createElement('div')
  strip.id = 'roadRaceHUD'
  strip.hidden = true
  strip.innerHTML =
    '<section><div class="rrtop"><span>码头竞速</span><time></time><b></b></div>' +
    '<div class="rrbar"><i></i><em></em></div><div class="rrbottom"><strong></strong><span></span></div>' +
    '<div class="rrbuttons">' +
    entry('recover', '复位 <kbd>R</kbd>') +
    entry('quit', '退赛') +
    entry('pulse', '穿门 <kbd>Q</kbd>') +
    '</div><details class="rrstandings" hidden><summary>车队排名</summary><div class="rrroster"></div></details></section>' +
    '<div class="rrnotice" role="status" aria-live="polite"></div>'
  hud.append(strip)
  const get = (q) => strip.querySelector(q)
  const timer = get('time'),
    delta = get('.rrtop b'),
    nav = get('.rrbottom strong'),
    gate = get('.rrbottom span')
  const note = get('.rrnotice'),
    progress = get('i'),
    rival = get('em'),
    pulse = get('[data-race=pulse]'),
    restore = get('[data-race=recover]')
  const text = (node, x) => {
    if (node.textContent !== x) node.textContent = x
  }
  const online = createRaceRoom(net, { notify })
  let page = '',
    cache = '',
    lastBoard = '',
    scoreId = ''
  let graphics,
    heat,
    car,
    storage,
    chosen = 0,
    assist = true,
    championship = false,
    solo,
    activeLeg = -1,
    driver
  try {
    storage = window.localStorage
  } catch {}
  function menu(body) {
    panel.innerHTML =
      '<div class="rrhead"><span>舟山校区　/　港湾赛道</span>' + entry('back', '关闭 ×') + '</div>' + body
    if (!panel.open) panel.showModal()
    panel.scrollTop = 0
  }
  function teamEntry() {
    let message,
      action = 'team',
      button
    if (!net?.connected) {
      action = 'crew'
      message = '两至八人组队，同步起跑，按修正用时排名。'
      button = '联机组队'
    } else if (online.room?.phase === 'race' || online.room?.phase === 'interval') {
      action = 'watch'
      message = '本房间竞速进行中，下一局可以加入。'
      button = '查看排名'
    } else if (online.isHost()) {
      message = '你是房主。队友可驾驶各自的车按 Q 报名。'
      button = championship ? '创建锦标赛' : '创建联机赛'
    } else if (online.room?.phase === 'lobby') {
      const state = online.room
      message =
        (state.cup ? '三站锦标赛 · ' : '') +
        roadCourses[state.route].title +
        '　·　' +
        (state.assist ? '辅助' : '手动') +
        '　·　' +
        state.rows.length +
        '/' +
        gridSize +
        ' 人'
      button = state.cup ? '加入锦标赛' : '加入联机赛'
    } else {
      message = '请房主先在码头竞速中选定路线并创建联机赛。'
      button = '等待房主'
      action = 'wait'
    }
    return '<div class="rronline"><span>' + message + '</span>' + entry(action, button) + '</div>'
  }
  function roster(room, ready = false) {
    const rows = ready ? room.rows : ranking(room.rows)
    return rows
      .map((r, i) => {
        const me = net.id === r.id
        const what = ready
          ? i === 0
            ? '房主'
            : '就绪'
          : r.state === 'finished'
            ? raceClock(score(r))
            : r.state === 'out'
              ? '退赛'
              : r.passed + '/' + roadCourses[room.route].gates.length + ' 门'
        return (
          '<div class="rrdriver' +
          (me ? ' rrself' : '') +
          '"><b>' +
          pad(i + 1) +
          '</b><strong>' +
          r.name +
          (me ? ' · 我' : '') +
          '</strong><small>' +
          r.car +
          '</small><em>' +
          what +
          '</em></div>'
        )
      })
      .join('')
  }
  function lobby() {
    const room = online.room
    const host = online.isHost()
    const road = roadCourses[room.route]
    const ready = room.rows.length >= 2
    menu(
      (room.cup ? '<h2>锦标赛发车区　' : '<h2>发车区　') +
        room.rows.length +
        ' / ' +
        gridSize +
        '</h2><p>' +
        road.title +
        '　·　' +
        (room.assist ? '辅助驾驶' : '手动驾驶') +
        '　·　' +
        road.gates.length +
        ' 个检查点</p>' +
        (room.cup ? cupDescription(room.cup.first) : '') +
        '<div class="rrroster">' +
        roster(room, true) +
        '</div>' +
        '<p>按顺序过门，完美穿门减 0.8 秒，复位加 3 秒。每车一位驾驶员，赛车之间可穿过。限时 4 分钟，打开菜单仍计时。</p>' +
        '<div class="rrfoot">' +
        entry('back', host ? '取消联机赛' : '退出排位') +
        (host && ready
          ? entry('go', '全员发车', 'rrprimary')
          : '<span>' +
            (host ? '等待队友开车按 Q 加入' : online.mine() ? '已就绪，等待房主发车' : '正在报名…') +
            '</span>') +
        '</div>',
    )
  }
  function cupDescription(first) {
    const course = roadCourses[first].title.slice(0, 2)
    const next = roadCourses[1 - first].title.slice(0, 2)
    return (
      '<div class="rrseries"><b>' +
      course +
      '　→　' +
      next +
      '　→　' +
      course +
      '决赛</b><small>前三名获 12 / 9 / 7 分，决赛双倍。同分先比夺冠次数，再比累计用时。退赛不参与总冠军评选。</small></div>'
    )
  }
  function cupResult(state, me) {
    const cup = state.cup,
      complete = state.phase === 'complete'
    const sorted = standings(state.rows)
    const winner = sorted.find((p) => !p.retired)
    const next = cup.leg + 1
    const label = complete ? (next < heats ? '提前结算' : '锦标赛总成绩') : '锦标赛 · 第 ' + next + ' 站'
    const hint = complete
      ? winner
        ? '总冠军　' + winner.name + '　·　' + winner.points + ' 分'
        : '本届无人完赛'
      : '下一站　' + roadCourses[cupRoute(cup, next)].title + ' · ' + Math.ceil(online.interval()) + ' 秒后重新列队'
    const own = me?.history?.[cup.leg]
    menu(
      '<h2>' +
        label +
        '</h2><div class="rrsummary"><strong>' +
        hint +
        '</strong></div>' +
        cupBoard(state.rows, net.id) +
        (own ? '<p>本站第 ' + own[0] + ' 名 · 修正用时 ' + raceClock(own[1]) + '</p>' : '') +
        (complete && next < heats ? '<p>在赛人数不足两人，本届按已完成的分站结算。</p>' : '') +
        '<div class="rrfoot">' +
        entry('back', !complete && me && !me.retired ? '退出锦标赛' : '返回漫游') +
        (complete ? entry('choose', '竞速菜单', 'rrprimary') : '<span>下站统一倒计时发车</span>') +
        '</div>',
    )
  }
  function resultBoard() {
    const state = online.room
    const finished = state.phase === 'complete'
    const me = online.mine()
    if (state.cup && (finished || state.phase === 'interval')) return cupResult(state, me)
    const winner = ranking(state.rows).find((p) => p.state === 'finished')
    const title = finished ? '联机竞速成绩' : me?.state === 'finished' ? '冲线成功' : '实时排名'
    const hint = finished
      ? winner
        ? '冠军　' + winner.name + '　·　' + raceClock(score(winner))
        : '本局无人完赛'
      : me?.state === 'finished'
        ? '等待其余车手，排名可能变化。'
        : '以最终修正用时排名。'
    menu(
      '<h2>' +
        title +
        '</h2><p>' +
        roadCourses[state.route].title +
        '　·　' +
        (state.assist ? '辅助驾驶' : '手动驾驶') +
        '</p>' +
        '<div class="rrsummary"><strong>' +
        hint +
        '</strong></div><div class="rrroster">' +
        roster(state) +
        '</div>' +
        (me?.state === 'finished'
          ? '<p>用时 ' + raceClock(me.t) + '　·　完美穿门 ' + me.perfect + ' 次　·　复位 ' + me.resets + ' 次</p>'
          : '') +
        '<div class="rrfoot">' +
        entry('back', state.cup && me ? '退出锦标赛' : '返回漫游') +
        (state.cup && me
          ? '<span>等待其他车手完成分站</span>'
          : entry('choose', finished ? '再来一局' : '竞速菜单', 'rrprimary')) +
        '</div>',
    )
  }
  function redraw() {
    const state = online.room
    const hash =
      page === 'pick'
        ? [net?.connected, net?.hostId, state?.id, state?.phase, state?.rows.length].join('/')
        : [
            page,
            state?.id,
            state?.phase,
            state?.cup?.leg,
            Math.ceil(online.interval()),
            state?.rows.map((r) => [r.id, r.state, r.passed, r.retired].join('-')).join(' '),
            page === 'score' && state?.phase === 'race'
              ? ranking(state.rows)
                  .map((r) => r.id)
                  .join('/')
              : '',
          ].join('|')
    if (hash === cache) return
    cache = hash
    const scroll = panel.scrollTop
    if (page === 'lobby') lobby()
    else if (page === 'score') resultBoard()
    else if (page === 'pick') choose()
    panel.scrollTop = scroll
  }
  function closeMenu() {
    if (page === 'lobby' || (page === 'score' && online.room?.cup && online.room.phase !== 'complete')) online.leave()
    solo = null
    activeLeg = -1
    page = ''
    panel.close()
  }
  function joinTeam() {
    if (car !== rides.vehicle || hasPassenger()) return closeMenu()
    const ok = online.isHost() ? online.host(chosen, assist, car.name, championship) : online.join(car.name)
    if (!ok) return choose()
    page = 'lobby'
    redraw()
  }
  function tickNetwork() {
    online.tick()
    if (!page || page === 'single') return
    const state = online.room
    const me = online.mine()
    if (page === 'lobby' && !panel.open) return closeMenu()
    if (page === 'lobby' && online.enrolled && state?.phase === 'lobby') return redraw()
    if (page === 'score' && state?.cup && online.enrolled && !panel.open) return closeMenu()
    if (
      (page === 'lobby' || (page === 'score' && state?.id === scoreId && state?.cup && activeLeg !== state.cup.leg)) &&
      me?.state === 'racing'
    ) {
      chosen = state.route
      assist = state.assist
      return start(state.rows.findIndex((p) => p.id === net.id))
    }
    if (page === 'race') {
      if (me?.state === 'racing') return
      return end('联机竞速已结束 · 退赛或连接中断')
    }
    if (page === 'lobby' || (page === 'score' && !state)) {
      closeMenu()
      return notify('联机竞速已取消或连接中断')
    }
    if (page === 'score' && state.id !== scoreId) {
      closeMenu()
      return notify('新一局竞速已开始报名，按 Q 查看')
    }
    if (panel.open) redraw()
    else page = ''
  }
  function board() {
    if (!online.room) return
    page = 'score'
    scoreId = online.room.id
    cache = ''
    redraw()
  }
  function renderBoard() {
    const state = online.room
    if (!state) return
    const rows = ranking(state.rows)
    const place = rows.findIndex((p) => p.id === net.id) + 1
    text(delta, '第 ' + place + ' / ' + rows.length)
    delta.classList.toggle('behind', place > 1)
    rival.style.left = (rows[0].s / heat.state.road.length) * 100 + '%'
    const markup = roster(state)
    if (markup !== lastBoard) {
      get('.rrroster').innerHTML = markup
      lastBoard = markup
    }
  }
  function choose() {
    page = 'pick'
    solo = null
    const road = roadCourses[chosen]
    const record = bestRun(storage, road, car.sport ? car.type + '-sport' : car.type, assist).best
    const championshipRecord = championship ? cupBest(storage, chosen, assist, car.type) : null
    const cards = roadCourses
      .map((r, i) =>
        entry(
          'route' + i,
          routeMap(r) + '<div><b>' + r.title + '</b><span>' + km(r) + '　·　' + r.gates.length + ' 道门</span></div>',
          chosen === i ? 'selected' : '',
        ),
      )
      .join('')
    menu(
      '<h2>南门 → 惠民桥码头</h2><p>' +
        car.name +
        '　·　单人挑战或联机竞速</p><div class="rrlevel rrformats">' +
        entry('sprint', '单站竞速', championship ? '' : 'selected') +
        entry('cup', '三站锦标赛', championship ? 'selected' : '') +
        '</div>' +
        (championship ? cupDescription(chosen) : '') +
        '<div class="rrroutes">' +
        cards +
        '</div><div class="rrlevel">' +
        entry('guided', '辅助驾驶', assist ? 'selected' : '') +
        entry('manual', '手动驾驶', !assist ? 'selected' : '') +
        '</div>' +
        '<p>' +
        (assist
          ? '按住 W 或向前推摇杆，车辆辅助转向和过弯减速。左右操作可接管转向。'
          : 'W / S 前进与倒车，A / D 转向，空格刹车。手机用摇杆，黄色箭头提示弯前减速。') +
        '</p>' +
        '<p>每道门前，穿门键亮绿时按 Q 或点按一次，穿过后减 0.8 秒。复位加 3 秒。按 Esc 退赛。</p>' +
        '<div class="rrfoot"><span>' +
        (championship ? '锦标赛最高积分' : '最佳用时') +
        '<b>' +
        (championship
          ? championshipRecord
            ? championshipRecord.points + ' 分'
            : '暂无记录'
          : record
            ? raceClock(record)
            : '暂无记录') +
        '</b></span>' +
        entry('start', championship ? '单人锦标赛' : '单人发车', 'rrprimary') +
        '</div>' +
        teamEntry(),
    )
  }
  function open() {
    if (!eligible(rides.vehicle) || !canOpen()) return false
    if (heat) {
      heat.pulse()
      return true
    }
    if (hasPassenger()) {
      notify('每辆赛车限一位驾驶员，请队友下车后驾驶自己的车加入')
      return true
    }
    car = rides.vehicle
    choose()
    return true
  }
  function end(message, finished = false) {
    if (page === 'race' && !finished) online.leave()
    if (!finished) {
      solo = null
      activeLeg = -1
    }
    page = ''
    heat = driver = null
    strip.hidden = true
    hud.classList.remove('racing')
    graphics?.hide()
    if (message) notify(message)
  }
  function restoreAt(s, slot = -1) {
    const road = heat.state.road,
      b = driver.body
    const probe = { w: b.w + 0.12, d: b.d + 0.12, y: 0.075 }
    for (const delta of s === 0 ? [0] : [0, -6, 6, -12, 12]) {
      const p = slot < 0 ? road.at(s + delta) : gridPoint(road, slot)
      // Do not skip a timing gate during recovery.
      if (p.s >= road.gates[heat.state.passed].s - 3) continue
      Object.assign(probe, { x: p.x, z: p.z, rot: p.rot })
      if (blocked(probe, b, [])) continue
      Object.assign(b, { x: p.x, z: p.z, rot: p.rot, y: 0.075 })
      Object.assign(driver, { speed: 0, signal: 0, lift: 0, steer: 0, brake: true, bump: null, yaw: Math.PI - p.rot })
      driver.position.set(p.x, 0.075, p.z)
      pos.copy(driver.position)
      heat.reset(p.s)
      setMode(0)
      return true
    }
    end('赛道被车辆挡住，请换条路线或先移走车辆')
    return false
  }
  function start(slot = -1) {
    page = slot < 0 ? 'single' : 'race'
    const cup = slot < 0 ? solo?.cup : online.room?.cup
    activeLeg = cup?.leg ?? -1
    panel.close()
    if (car !== rides.vehicle || !canOpen() || hasPassenger()) return end('每辆赛车限一位驾驶员')
    // A direct launch also boards the M4. Its normal parking tip would cover
    // the start lights and point back towards the campus.
    document.querySelector('#toast')?.classList.remove('show')
    driver = car
    const road = roadCourses[chosen]
    heat = createHeat(road, driver, assist, slot < 0 ? 0 : gridPoint(road, slot).lane)
    if (!restoreAt(0, slot)) return
    get('.rrstandings').hidden = slot < 0
    get('.rrstandings').open = slot >= 0 && innerWidth > 840 && innerHeight > 640
    text(get('.rrtop span'), cup ? '锦标赛 ' + (cup.leg + 1) + ' / ' + heats : slot < 0 ? '码头竞速' : '联机竞速')
    if (slot >= 0) heat.state.count = Math.max(0, -online.elapsed())
    graphics ??= roadRaceScene(scene)
    graphics.show(heat.state.road)
    strip.hidden = false
    launch.hidden = true
    hud.classList.add('racing')
    render()
  }
  function recover() {
    const s = heat?.recover()
    if (s != null) restoreAt(s)
  }
  function soloResults(s) {
    if (!solo.finish(s, driver)) return end('本轮成绩未能记录')
    const cup = solo.cup,
      complete = cup.leg === heats - 1
    const ranked = standings(solo.rows),
      me = ranked.find((p) => p.id === '0')
    const best = complete ? cupBest(storage, cup.first, assist, car.type, me) : null
    end('', true)
    menu(
      '<h2>单人锦标赛　' +
        (complete ? '总成绩' : '第 ' + (cup.leg + 1) + ' 站') +
        '</h2>' +
        '<div class="rrsummary"><strong>总排名第 ' +
        (ranked.indexOf(me) + 1) +
        '　·　' +
        me.points +
        ' 分</strong><span>' +
        raceClock(me.total) +
        '</span></div>' +
        cupBoard(solo.rows, '0') +
        '<p>本站 ' +
        raceClock(s.result) +
        '　·　对手为本车级别的模拟成绩。</p>' +
        (best ? '<p>个人最佳 ' + best.points + ' 分　·　' + raceClock(best.total) + '</p>' : '') +
        '<div class="rrfoot">' +
        entry('back', complete ? '留在码头' : '退出锦标赛') +
        (complete
          ? entry('choose', '竞速菜单', 'rrprimary')
          : entry('advance', '下一站 · ' + roadCourses[cupRoute(cup, cup.leg + 1)].title, 'rrprimary')) +
        '</div>',
    )
  }
  function finish() {
    const s = heat.state
    onFinish?.(s.result)
    if (s.lane) {
      online.report(s)
      end('', true)
      return board()
    }
    const { best, newBest, saved } = bestRun(
      storage,
      s.road,
      driver.sport ? driver.type + '-sport' : driver.type,
      s.assist,
      s.result,
    )
    if (solo) return soloResults(s)
    const diff = s.result - s.rival.total
    end()
    menu(
      '<h2>' +
        s.medal +
        '　' +
        raceClock(s.result) +
        '</h2><p>' +
        s.road.title +
        '　·　' +
        (s.assist ? '辅助' : '手动') +
        '　·　' +
        car.name +
        '</p>' +
        '<div class="rrsummary"><b>' +
        (diff < 0 ? '领先' : '落后') +
        '幻影 ' +
        Math.abs(diff).toFixed(2) +
        ' 秒</b><span>' +
        (newBest ? '个人新纪录' : saved ? '最佳 ' + raceClock(best) : '浏览器未保存') +
        '</span></div>' +
        '<div class="rrtimes"><span>实际用时<b>' +
        raceClock(s.t) +
        '</b></span><span>完美穿门 ' +
        s.perfect +
        '/' +
        s.passed +
        '<b>−' +
        (s.perfect * 0.8).toFixed(1) +
        ' 秒</b></span><span>复位 ' +
        s.resets +
        ' 次<b>+' +
        s.resets * 3 +
        ' 秒</b></span></div>' +
        '<p>最高车速 ' +
        s.topSpeed +
        ' km/h　·　金牌目标 ' +
        raceClock(s.plan.total - 1.5) +
        '</p>' +
        '<div class="rrfoot">' +
        entry('choose', '换路线') +
        entry('back', '留在码头') +
        entry('start', '再来一局', 'rrprimary') +
        '</div>',
    )
  }
  function render() {
    const s = heat.state,
      r = s.road,
      h = s.here,
      next = r.gates[s.passed]
    graphics.render(s)
    text(timer, raceClock(s.result))
    progress.style.width = (h.s / r.length) * 100 + '%'
    if (s.lane) renderBoard()
    else {
      const gap = s.result - s.rival.elapsed(h.s)
      text(delta, (gap <= 0 ? '领先 ' : '落后 ') + Math.abs(gap).toFixed(1) + ' s')
      delta.classList.toggle('behind', gap > 0)
      rival.style.left = (s.rival.progress(s.t) / r.length) * 100 + '%'
    }
    const bend = r.bends.find((b) => b.s > h.s + 1)
    const turn = bend && bend.s - h.s < Math.max(56, Math.abs(driver.speed) * 4.5)
    nav.classList.toggle('bend', !!turn)
    const headingError = driver.body.rot - h.rot
    text(
      nav,
      s.lost
        ? '偏离 · 复位'
        : Math.cos(headingError) < -0.2
          ? '↶ 逆向行驶'
          : turn
            ? (bend.angle > 0 ? '↰ 左转 ' : '↱ 右转 ') + Math.ceil(bend.s - h.s) + ' m'
            : '↑ ' + h.name,
    )
    const last = s.passed === r.gates.length - 1
    text(
      gate,
      (last ? '终点' : pad(s.passed + 1) + '/' + r.gates.length) + '　' + Math.max(0, Math.ceil(next.s - h.s)) + ' m',
    )
    restore.disabled = s.stage === 'lights'
    pulse.classList.toggle('ready', s.ready)
    pulse.disabled = s.stage === 'lights' || s.attempted === s.passed
    const message = s.count ? Math.ceil(s.count) + '' : s.ready ? '按 Q · 完美穿门' : s.until > s.t ? s.notice : ''
    text(note, message)
    note.classList.toggle('lights', !!s.count)
    note.hidden = !message
  }
  function update(dt, mode) {
    if (heat && (rides.vehicle !== driver || mode === 2 || hasPassenger())) end('已退出码头竞速')
    const hidden = !!heat || !eligible(rides.vehicle) || mode === 2
    if (launch.hidden !== hidden) launch.hidden = hidden
  }
  function drive(dt, v, u, brake, people) {
    if (!heat) return false
    const state = heat.state
    if (state.lane) {
      // Clock comes from the agreed start time, not accumulated animation
      // frames. Opening a map or a slow renderer cannot shorten a race.
      const t = online.elapsed()
      if (t <= 0) {
        state.count = -t
        render()
        return true
      }
      if (state.stage === 'lights') {
        state.count = 0
        heat.step(0, 0, 0, true)
      }
      dt = Math.min(dt, t)
      state.t = t - dt
    }
    const parts = Math.ceil(dt * 45)
    const move = (t, throttle, steer, b) => rides.drive(t, throttle, steer, b, people)
    for (let i = 0; i < parts; i++) {
      const op = heat.step(dt / parts, v, u, brake, move)
      if (op === 'finish') {
        finish()
        return true
      }
      if (op === 'recover') {
        recover()
        break
      }
    }
    if (heat) {
      if (state.lane) online.report(state)
      render()
    }
    return true
  }
  function key(e) {
    if (!heat) return false
    if (e.code === 'KeyQ') heat.pulse()
    else if (e.code === 'KeyR') recover()
    else if (e.code === 'Escape') end('已退出码头竞速')
    else return false
    e.preventDefault()
    return true
  }
  function act(e) {
    const op = e.target.closest('button')?.dataset.race
    if (!op) return
    if (op === 'back') return closeMenu()
    if (op === 'team') return joinTeam()
    if (op === 'watch') return board()
    if (op === 'go') return online.start()
    if (op === 'wait') return
    if (op === 'crew') {
      closeMenu()
      return net?.open?.()
    }
    if (op === 'advance') {
      if (!solo?.advance()) return
      chosen = cupRoute(solo.cup)
      return start()
    }
    if (op === 'start') {
      solo = championship ? soloChampionship(chosen) : null
      return start()
    }
    if (op === 'cup' || op === 'sprint') championship = op === 'cup'
    if (op === 'quit') return end('已退出码头竞速')
    if (op === 'pulse') return heat?.pulse()
    if (op === 'recover') return recover()
    if (op.startsWith('route')) chosen = Number(op.slice(-1))
    if (op === 'guided' || op === 'manual') assist = op === 'guided'
    choose()
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    closeMenu()
  }
  panel.onclick = strip.onclick = act
  launch.onclick = open
  return {
    open,
    update,
    drive,
    key,
    tickNetwork,
    receive: online.receive,
    get active() {
      return !!heat
    },
  }
}
