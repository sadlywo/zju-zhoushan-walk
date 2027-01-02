import { dormRoomAt } from './dorms.js'
import { yuan } from './studentLife.js'
import {
  createDormSave,
  findRoom,
  visitorPlan,
  goods,
  inventory,
  accepts,
  slotOf,
  propose,
  furnitureBox,
  roommate,
  tideGame,
} from './dormPlan.js'
import { dormScene } from './dormScene.js'
import { actions as meetingActions, commonPlan } from './sharedResidence.js'
import './myDorm.css'

const button = (op, label, kind = '') =>
  '<button type="button" class="' + kind + '" data-room-op="' + op + '">' + label + '</button>'
const guide = {
  bed: '按当前床位铺设，换下的床品保存在衣柜。',
  computer: '加装宽屏和氛围灯，保留原有键鼠。',
  shelf: '在书桌上方拖动摆件，或用方向键微调。',
  floor: '在地面点选或拖动，方向键微调，R 旋转。',
}
const html = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export function createMyDorm({
  scene,
  student,
  walker,
  getOutfit,
  entries,
  life,
  notify,
  clock,
  card,
  visit,
  begin,
  onExit,
  colliders = [],
}) {
  let storage
  try {
    storage = localStorage
  } catch {}
  const save = createDormSave(student, storage, notify)
  const layer = document.createElement('section')
  layer.id = 'myDorm'
  layer.hidden = true
  layer.innerHTML = '<div class="dormSurface"></div><aside aria-label="个人寝室"></aside>'
  document.body.append(layer)
  const surface = layer.firstChild,
    panel = layer.lastChild
  let stage,
    site,
    entry,
    guest,
    shared,
    guestName,
    game,
    preview,
    section,
    mode,
    active = false,
    t = 0,
    controlHint = '',
    key = ''
  const walls = []
  const current = () => guest?.placed || save.layout(site)
  const now = () => clock?.s?.hour ?? 12
  function clearWalls() {
    for (const b of walls) {
      const i = colliders.indexOf(b)
      if (i >= 0) colliders.splice(i, 1)
    }
    walls.length = 0
  }
  function layout() {
    clearWalls()
    const placed = current()
    for (const item of Object.values(placed)) {
      const b = furnitureBox(site, item, entry)
      if (b) {
        walls.push(b)
        colliders.push(b)
      }
    }
    stage.arrange(placed, preview)
  }
  function install(address) {
    const currentSite = findRoom(address)
    if (!currentSite) return false
    const target = entries.find((e) => e.kind === address.kind)
    if (!target) return false
    const uid = (guest ? 'host/' : 'mine/') + currentSite.key
    if (uid !== key) {
      site = currentSite
      entry = target
      key = uid
      stage ??= dormScene(scene, walker)
      stage.bind(entry, site, getOutfit?.())
      layout()
    }
    return true
  }
  function atHome(room) {
    const home = life.home
    return !!home && room?.e.kind === home.kind && dormRoomAt(home.kind, room.x, room.z)?.number === home.number
  }
  function refresh(dt, room) {
    if (active) return
    if (!life.home || room?.e.kind !== life.home.kind) {
      if (stage) stage.anchor.visible = false
      if (key && (!life.home || findRoom(life.home)?.key !== site.key)) {
        clearWalls()
        key = ''
      }
      return
    }
    if (!install(life.home)) return
    stage.anchor.visible = true
    stage.animate(dt, now())
  }
  function open() {
    if (active) return
    const address = guest?.home || life.home
    if (!address) {
      life.go(
        'desk',
        entries.find((e) => e.kind === 'dorm'),
      )
      life.open('home')
      return
    }
    save.sync()
    if (!install(address)) return
    const { bed } = site
    visit(entry, { point: [bed.x, bed.z, Math.atan2(bed.anchor[0] - bed.x, bed.z - bed.anchor[2])] })
    begin()
  }
  function start() {
    if (!install(guest?.home || life.home)) return onExit()
    active = true
    save.sync()
    layout()
    stage.anchor.visible = true
    layer.hidden = false
    show('life')
  }
  function stop() {
    active = false
    const leave = shared?.onExit
    delete walker.root.userData.roomPeer
    shared = null
    game = preview = null
    layer.hidden = true
    panel.innerHTML = ''
    if (stage) {
      stage.stop()
      stage.anchor.visible = false
    }
    if (guest) {
      guest = null
      key = ''
      clearWalls()
    } else if (site) stage.arrange(current())
    student.flush()
    leave?.()
  }
  function snapshot() {
    save.sync()
    const mine = findRoom(life.home)
    return mine ? visitorPlan({ home: mine.address, placed: save.layout(mine) }) : null
  }
  function guestVisit(data, name = '队友') {
    if (shared) return false
    if (active && guest) onExit()
    if (!data) return true
    if (active) return false
    guest = visitorPlan(data)
    if (!guest) return false
    guestName = String(name).slice(0, 20)
    open()
    return true
  }
  function share(data, options) {
    if (active) return false
    const plan = commonPlan(data)
    if (!plan) return false
    const site = findRoom(plan.home)
    const hostBed = site.bed.number,
      guestBed = site.room.beds.find((b) => b !== site.bed)?.number
    if (!guestBed) return false
    guest = plan
    guestName = options.name
    shared = {
      ...options,
      mine: 'idle',
      peer: 'idle',
      style: getOutfit?.(),
      lamp: true,
      rug: !!plan.placed.rug,
      own: options.host ? hostBed : guestBed,
      other: options.host ? guestBed : hostBed,
      joined: Date.now(),
      selfTime: 0,
      otherTime: 0,
      together: 0,
    }
    open()
    if (!active) {
      guest = shared = null
      return false
    }
    walker.root.userData.roomPeer = options.id
    return true
  }
  function updateShared(name, value) {
    if (!active || !shared) return
    if (name === 'ready') {
      shared.ready = true
      shared.peerStyle = value
    }
    if (name === 'action') {
      shared.peer = value
      shared.otherTime = 0
    }
    if (name === 'lamp') shared.lamp = value
    if (name === 'rug') {
      shared.rug = value
      if (value) guest.placed.rug = propose(site, 'rug', guest.placed)
      else delete guest.placed.rug
      stage.arrange(current())
    }
    draw()
  }
  function sharedHome() {
    const { mine, own, peer, other, name, ready, lamp, rug } = shared
    const line = (person, bed, act) =>
      '<span><b>' + person + '</b>　' + bed + ' 号床 · ' + meetingActions[act] + '</span>'
    return (
      '<h2>合住 · ' +
      site.room.number +
      ' 室</h2><div class="dormMates">' +
      line('我', own, mine) +
      (ready ? line(html(name), other, peer) : '<span>等 ' + html(name) + ' 从好友页进入寝室…</span>') +
      '</div>' +
      (ready
        ? '<p class="dormCaption" id="sharedStudy"></p><div class="dormGrid">' +
          button('wave', '向室友挥手') +
          button(mine === 'read' ? 'idle' : 'read', mine === 'read' ? '放下书本' : '书桌自习', 'primary') +
          button('lamp', lamp ? '关闭台灯' : '打开台灯') +
          button('rug', rug ? '收起地毯' : '铺上地毯') +
          button(mine === 'sleep' ? 'idle' : 'sleep', mine === 'sleep' ? '回到书桌' : '回自己床位') +
          button('view:' + (mode === 'floor' ? 'life' : 'floor'), mode === 'floor' ? '房间全景' : '俯视房间') +
          '</div>'
        : '') +
      '<small>仅本次合住 · 个人衣柜和床品不共享。任一方离开，恢复原寝室与布置。</small>'
    )
  }
  function mates() {
    return site.room.beds
      .filter((b) => b !== site.bed)
      .map((b) => {
        const mate = roommate(site, b, now())
        return '<span><b>' + mate.name + '</b>　' + b.number + ' 号床 · ' + mate.label + '</span>'
      })
      .join('')
  }
  function home() {
    if (shared) return sharedHome()
    const who = guest ? html(guestName) + '的寝室' : '我的寝室'
    const info =
      '<p class="dormCaption">' + entry.name + '　·　' + site.room.name + '　/　' + site.bed.number + ' 号床</p>'
    const actions = guest
      ? button('view:bed', '看床铺') +
        button('view:computer', '看书桌') +
        button('view:floor', '看布置') +
        button('life', '房间全景')
      : button('shop', '布置我的寝室　↗', 'primary wide') +
        button('read', '书桌自习') +
        button('play', '电脑游戏') +
        button('shower', '去淋浴') +
        button('sleep', '回床睡觉')
    return (
      '<h2>' +
      who +
      '</h2>' +
      info +
      '<div class="dormGrid">' +
      actions +
      '</div>' +
      '<h3>室友动态</h3><div class="dormMates">' +
      mates() +
      '</div>' +
      '<small>' +
      (guest ? '串门参观 · 不会改动对方家具和校园卡。' : '早课、午休和晚自习按岛上时间安排。') +
      '</small>'
    )
  }
  function shop() {
    let view = '<h2>寝室小铺</h2><div class="dormList">'
    for (const id of inventory) {
      const [title, price] = goods[id]
      const text = current()[slotOf(id)]?.id === id ? '已布置' : save.state.owned.includes(id) ? '已购' : '¥' + price
      view += button('pick:' + id, title + '<small>' + text + '</small>', preview?.id === id ? 'picked' : '')
    }
    view += '</div>'
    if (!preview) return view + '<p class="dormHint">请先收起一件物品，腾出位置。</p>' + button('life', '返回寝室')
    const { id } = preview
    const [, price, type] = goods[id]
    const have = save.state.owned.includes(id)
    const on = current()[slotOf(id)]?.id === id
    const move = type === 'shelf' || type === 'floor'
    const install = have ? '保存位置' : '购买并布置　¥' + price
    if (move)
      view +=
        '<div class="dormMoves">' +
        [
          ['left', '←'],
          ['up', '↑'],
          ['down', '↓'],
          ['right', '→'],
          ['turn', '旋转'],
        ]
          .map(([k, v]) => button(k, v))
          .join('') +
        '</div>'
    return (
      view +
      '<p class="dormHint">' +
      (controlHint || guide[type]) +
      '</p><div class="dormRow">' +
      button('life', '返回') +
      (on ? button('put', '收起') : '') +
      button('place', install, 'primary') +
      '</div>'
    )
  }
  function actions() {
    const back = button('life', '返回寝室')
    if (section === 'read')
      return (
        '<h2>书桌自习</h2><strong id="dormTick"></strong><p>每天读一点，进度自动记入校园卡。</p>' +
        button('life', '结束自习', 'primary wide')
      )
    if (section === 'shower')
      return (
        '<h2>宿舍淋浴间</h2><progress max="7" value="0"></progress><p id="dormBath">淋浴中… 每天首次淋浴可缓解疲劳。</p>' +
        back
      )
    if (section === 'sleep')
      return (
        '<h2>准备休息</h2><p>确认过夜后，结算今天的记录。</p>' +
        button('confirm', '查看今日结算', 'primary wide') +
        back
      )
    if (section === 'result')
      return (
        '<h2>潮汐捕手</h2><strong>' +
        game.state.hits +
        ' / 8</strong><p>个人最佳 ' +
        save.state.score +
        '　精神 +' +
        (game.state.hits + 2) +
        '　疲劳 +4</p>' +
        button('play', '再来一局', 'primary wide') +
        back
      )
    return (
      '<h2>潮汐捕手</h2><p>光点进入绿色区域时按空格或点接住。</p><div class="dormMeter"><i></i><b></b></div><p id="dormRound"></p>' +
      button('tap', '接住　空格', 'primary wide') +
      '<div class="dormRow">' +
      button('view:' + (mode === 'gaming' ? 'play' : 'gaming'), '切换视角') +
      back +
      '</div>'
    )
  }
  function draw() {
    panel.innerHTML =
      '<header><span>舟山　/　宿舍生活</span><b>' +
      yuan(student.s.cash) +
      '</b>' +
      button('exit', '离开 ×') +
      '</header>' +
      (section === 'life' ? home() : section === 'shop' ? shop() : actions())
  }
  function show(next) {
    if (section === 'read') student.flush()
    section = next
    t = 0
    mode = next
    controlHint = ''
    game = next === 'play' ? tideGame() : null
    preview = section === 'shop' ? propose(site, 'sea', current()) : null
    stage.arrange(current(), preview)
    draw()
  }
  function reposition(p) {
    const step = goods[p.id][2] === 'floor' ? 0.025 : 0.005
    p.x = Math.round(p.x / step) * step
    p.z = Math.round(p.z / step) * step
    if (accepts(site, p, current())) {
      preview = p
      stage.arrange(current(), preview)
      controlHint = ''
    } else
      controlHint =
        goods[p.id][2] === 'shelf'
          ? '请放在搁板内，避开已有摆件。'
          : site.twin
            ? '双人间的柜凳放在两床之间，保留中间过道。'
            : '请避让通道、床位和藏品。'
    panel.querySelector('.dormHint').textContent = controlHint || guide[goods[p.id][2]]
  }
  function op(action) {
    if (action === 'exit') return onExit()
    if (shared) {
      if (!shared.ready) return
      if (action === 'view:floor' || action === 'view:life') mode = action.slice(5)
      else if (action === 'lamp' || action === 'rug') shared.change(action)
      else if (Object.hasOwn(meetingActions, action)) {
        shared.mine = action
        shared.selfTime = 0
        shared.change(action)
      }
      return draw()
    }
    if (action.startsWith('view:')) {
      mode = action.slice(5)
      return draw()
    }
    if (guest && action !== 'life') return
    if (action === 'confirm' && section === 'sleep') {
      onExit()
      return card.open('sleep')
    }
    if (action === 'tap' && section === 'play') return game.tap()
    if (['shop', 'read', 'play', 'sleep', 'shower', 'life'].includes(action)) return show(action)
    if (section !== 'shop') return
    if (action.startsWith('pick:')) {
      const id = action.slice(5)
      preview = propose(site, id, current())
      controlHint = ''
      stage.arrange(current(), preview)
      return draw()
    }
    if (!preview) return
    const id = preview.id,
      type = goods[id][2]
    if (action === 'place' || action === 'put') {
      if (action === 'place') {
        controlHint = save.place(site, preview) ? '布置成功 · 已存入个人寝室' : '余额不足或位置被占用，未扣费。'
      } else {
        save.remove(site, id)
        controlHint = '已收回衣柜，可以免费重新摆放。'
        preview = null
      }
      layout()
      if (!preview) {
        section = 'life'
        mode = 'life'
      }
      return draw()
    }
    if (type !== 'shelf' && type !== 'floor') return
    const dist = type === 'floor' ? 0.075 : 0.015
    const p = { ...preview }
    if (action === 'turn') p.turn = (p.turn + 1) % 4
    if (action === 'left') p.x -= dist
    if (action === 'right') p.x += dist
    if (action === 'up') p.z -= dist
    if (action === 'down') p.z += dist
    reposition(p)
  }
  panel.onclick = (e) => {
    const btn = e.target.closest('[data-room-op]')
    if (btn) op(btn.dataset.roomOp)
  }
  function select(e) {
    if (section !== 'shop' || !preview) return
    const p = stage.pick(e.clientX, e.clientY)
    if (p) reposition({ ...preview, x: p[0], z: p[1] })
  }
  surface.onpointerdown = (e) => {
    surface.setPointerCapture(e.pointerId)
    select(e)
  }
  surface.onpointermove = (e) => {
    if (surface.hasPointerCapture(e.pointerId)) select(e)
  }
  function keypress(e) {
    const action = {
      ArrowLeft: 'left',
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowRight: 'right',
      KeyR: 'turn',
      Space: 'tap',
    }[e.code]
    if (!action || !(section === 'shop' || (section === 'play' && action === 'tap'))) return false
    if (action === 'tap' && section !== 'play') return false
    e.preventDefault()
    if (!e.repeat || action !== 'tap') op(action)
    return true
  }
  let prevHour = ''
  function update(dt, camera) {
    t += dt
    let action
    if (shared) {
      const s = shared
      if (!s.ready && Date.now() - s.joined > 120000) return onExit()
      s.selfTime += dt
      s.otherTime += dt
      if (s.mine === 'wave' && s.selfTime >= 1.75) {
        s.mine = 'idle'
        draw()
      }
      if (s.peer === 'wave' && s.otherTime >= 1.75) {
        s.peer = 'idle'
        draw()
      }
      if (s.mine === 'read') {
        student.study(dt, false)
        if (s.peer === 'read') s.together += dt
      }
      if (s.ready) {
        const value = '今日学习 ' + Math.floor(student.s.study) + ' 秒 · 同桌专注 ' + Math.floor(s.together) + ' 秒'
        const line = panel.querySelector('#sharedStudy')
        if (line.textContent !== value) line.textContent = value
      }
    } else if (section === 'life') {
      const stamp = Math.floor(now() * 60)
      if (stamp !== prevHour) {
        panel.querySelector('.dormMates').innerHTML = mates()
        prevHour = stamp
      }
    } else if (section === 'read') {
      student.study(dt, false)
      panel.querySelector('#dormTick').textContent = '今日学习 ' + Math.floor(student.s.study) + ' 秒'
      action = 'read'
    } else if (section === 'shower') {
      action = 'shower'
      panel.querySelector('progress').value = t
      if (t >= 7) {
        const restored = save.finish('shower')
        show('life')
        notify(restored ? '洗漱完毕 · 精神 +6　疲劳 −12' : '洗漱完毕 · 今天已经恢复过了')
        action = undefined
      }
    } else if (section === 'sleep') action = 'sleep'
    else if (section === 'play') {
      game.tick(dt)
      if (game.state.done) {
        save.finish('game', game.state.hits)
        section = 'result'
        draw()
      } else {
        const { round, t: time, hits, tip } = game.state
        const meter = panel.querySelector('.dormMeter')
        meter.firstChild.style.left = 100 * (game.centre() - 0.127) + '%'
        meter.lastChild.style.left = 100 * time + '%'
        panel.querySelector('#dormRound').textContent =
          round + 1 + ' / 8　·　' + hits + ' 次接住　' + (round ? tip : '')
      }
      action = 'play'
    }
    if (section === 'result') action = 'play'
    stage.animate(dt, now(), action, game, t, shared)
    stage.draw(camera, panel, section, mode, shared)
  }
  return {
    share,
    leaveShared: () => {
      if (shared && active) onExit()
    },
    updateShared,
    outfit: getOutfit,
    open,
    start,
    stop,
    key: keypress,
    refresh,
    update,
    atHome,
    snapshot,
    guest: guestVisit,
    get active() {
      return active
    },
  }
}
