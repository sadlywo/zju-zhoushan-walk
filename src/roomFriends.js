import { Vector3 } from 'three'
import { crewLimit } from './crewLink.js'
import { createRoomBook, emotes, profileName } from './roomFriendsModel.js'
import { createEmote, emoteTime } from './roomFriendsPose.js'
import './roomFriends.css'

const faces = { wave: '👋', clap: '👏', cheer: '🙌', bow: '🙏' }
const initials = (s) => [...s][0] || '友'
const compact = (value, max) => ([...value].length > max ? [...value].slice(0, max).join('') + '…' : value)
const make = (type, text, klass) => {
  const node = document.createElement(type)
  if (text) node.textContent = text
  if (klass) node.className = klass
  return node
}
const button = (op, text, klass = '', id = '') => {
  const el = make('button', text, klass)
  el.type = 'button'
  el.dataset.room = op
  el.dataset.person = id
  return el
}
const time = (t) => new Date(t).toTimeString().slice(0, 5)
export function createRoomFriends({
  net,
  myDorm,
  notify,
  phone,
  walker,
  hud,
  peer = () => null,
  canPose = () => !hud.inert,
}) {
  const panel = make('dialog')
  panel.id = 'roomFriends'
  panel.setAttribute('aria-label', '队友聊天')
  panel.innerHTML = `<div class="rfTop"><div><small>舟山校区　/　联机</small><h2>队友聊天</h2></div>
 <button data-room="connect">组队</button><button data-room="close">关闭</button></div>
 <div class="rfTabs"><button data-room="chat">小队频道</button><button data-room="list">好友</button></div>
 <p class="rfStatus" role="status"></p><section class="rfChat">
 <div class="rfFeed" role="log" aria-live="polite"></div><div class="rfActions"></div>
 <form class="rfForm"><input maxlength="100" placeholder="说点什么…" aria-label="发送给全队" autocomplete="off"><button type="submit" class="rfGo">发送</button></form>
 </section><section class="rfMembers"></section><small class="rfNote"></small>`
  document.body.append(panel)
  const $ = (sel) => panel.querySelector(sel)
  const input = $('input'),
    feed = $('.rfFeed'),
    members = $('.rfMembers'),
    status = $('.rfStatus')
  const tabs = $('.rfTabs').children
  const join = document.getElementById('crewName')
  if (join && profileName()) join.value = profileName()
  const badge = document.getElementById('crewToggle')
  const notices = new Map(),
    poses = new WeakMap(),
    enabled = new Set(),
    point = new Vector3()
  const actions = $('.rfActions')
  for (const [id, label] of Object.entries(emotes)) actions.append(button('emote', faces[id] + ' ' + label, '', id))
  let tab = 'chat',
    unread = 0,
    lastRoom = '',
    confirmKey = ''
  const model = createRoomBook({ net, myDorm, onLine, onChange: change, onAlert })
  const attendees = () => [...model.roster.values()]
  const hasRequests = () =>
    attendees().filter((p) => p.incoming || p.invite || p.roomInvite || p.roomOffer?.accepted).length
  function attention() {
    const n = hasRequests()
    tabs[0].textContent = '小队频道' + (unread ? ' · ' + unread : '')
    tabs[1].textContent = '好友' + (n ? ' · ' + n + ' 个请求' : '')
    if (badge) badge.classList.toggle('rfWaiting', !!(unread + n))
  }
  function onAlert(text) {
    if (panel.open) status.textContent = text
    else notify(text + ' · 队友聊天')
    attention()
  }
  function appendMessage(line) {
    const own = line.id === net.id
    const row = make('div', '', own ? 'rfLine rfOwn' : 'rfLine')
    const body = make('div')
    body.append(
      make('small', (own ? '我' : line.name) + ' · ' + time(line.at)),
      make('p', line.emote ? faces[line.emote] + ' ' + line.text : line.text),
    )
    row.append(make('b', initials(line.name)), body)
    feed.append(row)
  }
  function onLine(line) {
    const mine = line.id === net.id
    const bubble = make(
      'div',
      line.emote ? faces[line.emote] + ' ' + line.text : compact(line.text, 29),
      mine ? 'rfBubble rfSelf' : 'rfBubble',
    )
    bubble.hidden = true
    notices.get(line.id)?.bubble.remove()
    notices.set(line.id, { bubble, emote: line.emote, t: 0 })
    hud.append(bubble)
    if (panel.open && tab === 'chat') {
      const follow = mine || feed.scrollTop + feed.clientHeight > feed.scrollHeight - 65
      if (!feed.firstElementChild?.classList.contains('rfLine')) feed.replaceChildren()
      appendMessage(line)
      if (feed.childElementCount > 60) feed.firstElementChild.remove()
      if (follow) feed.scrollTop = feed.scrollHeight
    } else if (!mine) {
      unread = Math.min(60, unread + 1)
      attention()
      if (!panel.open) notify(line.name + '　' + compact(line.text, 24))
    }
  }
  function person(name, sub, buttons) {
    const row = make('div', '', 'rfMember'),
      bio = make('div')
    bio.append(make('b', name), make('small', sub))
    const bar = make('div', '', 'rfButtons')
    bar.append(...buttons)
    row.append(make('span', initials(name)), bio, bar)
    members.append(row)
  }
  function forgetButton(id) {
    return button('forget', id === confirmKey ? '确认移除' : '移除', id === confirmKey ? 'rfDanger' : '', id)
  }
  function directory() {
    members.replaceChildren()
    const saved = model.profile.list,
      shown = new Set()
    if (net.connected) {
      members.append(make('h3', '房间队友　' + model.roster.size + ' 人'))
      for (const p of attendees()) {
        const known = model.known(p)
        const controls = []
        let info = p.id === net.hostId ? '房主' : '队员'
        if (known) {
          shown.add(p.key)
          info += ' · 好友'
        }
        if (p.muted) info += ' · 已静音'
        else if (p.incoming) {
          info = '想和你成为好友'
          controls.push(button('ok', '同意', 'rfGo', p.id), button('no', '拒绝', '', p.id))
        } else if (known) {
          if (p.invite) {
            info = '邀你参观寝室 · 两分钟内有效'
            controls.push(button('enter', '参观寝室', 'rfGo', p.id), button('decline', '婉拒', '', p.id))
          } else if (p.offered) info += ' · 邀请已发送'
          else controls.push(button('invite', '邀请串门', 'rfGo', p.id))
          if (p.roomInvite) {
            info = '邀你合住 · 仅同步公共布置，离开即结束'
            controls.push(button('moveIn', '接受合住', 'rfGo', p.id), button('noRoom', '不合住', '', p.id))
          } else if (p.roomOffer) {
            info = p.roomOffer.accepted ? '室友在等你 · 两分钟内会合' : '等待合住确认'
            if (p.roomOffer.accepted) controls.push(button('joinRoom', '进寝室会合', 'rfGo', p.id))
            controls.push(button('cancelRoom', '撤回合住', '', p.id))
          } else if (!model.residence.active) controls.push(button('cohabit', '邀请合住', '', p.id))
          controls.push(forgetButton(p.key))
        } else if (!p.key) info += ' · 正在同步'
        else if (p.sent) info += ' · 已申请'
        else controls.push(button('request', '加好友', 'rfGo', p.id))
        controls.push(button('mute', p.muted ? '取消静音' : '静音', '', p.id))
        person(p.name, info, controls)
      }
    }
    members.append(make('h3', '房间外的好友　' + (saved.size - shown.size) + ' 人'))
    for (const [id, name] of saved) if (!shown.has(id)) person(name, '未在本房间', [forgetButton(id)])
    if (!saved.size || !net.connected || !model.roster.size) {
      const note = make('div', '', 'rfEmpty')
      note.append(
        make('p', '和同学加入同一个房间，双方确认后就能邀请对方参观寝室。'),
        button('connect', net.connected ? '分享房间码' : '去联机组队', 'rfGo'),
      )
      members.append(note)
    }
  }
  function chat() {
    feed.replaceChildren()
    if (!model.history.length) {
      const welcome = make('div', '', 'rfEmpty')
      welcome.append(
        make('h3', net.connected ? '小队频道已开启' : '和同学一起逛校园'),
        make(
          'p',
          model.roster.size
            ? '全队可见。发送下方表情，角色会做出相应动作。'
            : net.connected
              ? '把房间码分享给同学，邀请他们一起玩。'
              : '先创建房间，或用同学分享的房间码加入。',
        ),
      )
      if (!model.roster.size) welcome.append(button('connect', net.connected ? '分享房间码' : '联机组队', 'rfGo'))
      feed.append(welcome)
    } else for (const line of model.history) appendMessage(line)
    for (const el of panel.querySelectorAll('.rfForm input,.rfForm button,.rfActions button'))
      el.disabled = !model.roster.size
    feed.scrollTop = feed.scrollHeight
  }
  function render() {
    const active = tab === 'chat'
    tabs[0].setAttribute('aria-pressed', active)
    tabs[1].setAttribute('aria-pressed', !active)
    $('.rfChat').hidden = !active
    members.hidden = active
    status.textContent =
      (model.profile.name || '同学') +
      (net.connected ? '　·　房间内 ' + net.names.size + '/' + crewLimit + ' 人' : '　·　当前未组队')
    $('.rfNote').textContent = !model.canSave
      ? '无法保存好友，浏览器存储不可用。'
      : active
        ? '聊天仅保留本次组队的最近 60 条。漫游中按回车打开聊天。'
        : '好友按本机联机昵称保存。联机昵称未经认证，请和认识的同学组队。'
    if (active) {
      unread = 0
      chat()
    } else directory()
    attention()
  }
  function change() {
    if (lastRoom !== net.code) {
      input.value = ''
      unread = 0
      lastRoom = net.code
      feed.replaceChildren()
    }
    for (const [id, n] of notices)
      if (!net.connected || (id !== net.id && !model.roster.has(id)) || model.roster.get(id)?.muted) {
        n.bubble.remove()
        notices.delete(id)
      }
    if (panel.open) render()
    else attention()
  }
  function open(section, focus = false) {
    if (!panel.open && document.querySelector('dialog[open]')) return
    model.sync()
    tab = section === 'chat' || section === 'list' ? section : hasRequests() ? 'list' : 'chat'
    confirmKey = ''
    if (!panel.open) {
      panel.showModal()
      expiration = setInterval(model.expire, 1000)
    }
    model.expire()
    render()
    if (focus && !input.disabled) input.focus()
  }
  function act(op, id) {
    if (op === 'close') return panel.close()
    if (op === 'connect') {
      panel.close()
      net.open()
      return
    }
    if (op === 'chat' || op === 'list') return open(op)
    let message
    if (op === 'request') message = model.request(id)
    if (op === 'ok' || op === 'no') message = model.answer(id, op === 'ok')
    if (op === 'invite') message = model.invite(id)
    if (op === 'cohabit') message = model.residence.invite(id)
    if (op === 'cancelRoom') model.residence.cancel(id)
    if (op === 'noRoom') message = model.residence.accept(id, false)
    if (op === 'moveIn' || op === 'joinRoom') {
      if (hud.inert || phone.framing) return (status.textContent = '请先退出当前活动。')
      panel.close()
      message = op === 'moveIn' ? model.residence.accept(id) : model.residence.join(id)
      if (message) open('list')
    }
    if (op === 'mute') model.mute(id)
    if (op === 'forget') {
      if (confirmKey === id) {
        confirmKey = ''
        model.forget(id)
      } else {
        confirmKey = id
        directory()
      }
    }
    if (op === 'enter' || op === 'decline') {
      if (op === 'enter' && (hud.inert || phone.framing)) {
        status.textContent = '请先结束当前活动，再来参观。'
        return
      }
      if (op === 'enter') panel.close()
      message = model.visit(id, op === 'enter')
      if (message && !panel.open) open('list')
    }
    if (op === 'emote') {
      message = model.say('', id)
      if (!message) panel.close()
    }
    if (message) status.textContent = message
  }
  panel.onclick = (e) => {
    const b = e.target.closest('button[data-room]')
    if (b) act(b.dataset.room, b.dataset.person)
  }
  panel.onkeydown = (e) => e.stopPropagation()
  $('.rfForm').onsubmit = (e) => {
    e.preventDefault()
    const error = model.say(input.value)
    if (error) status.textContent = error
    else {
      input.value = ''
      status.textContent = '已发送至小队频道'
    }
    input.focus()
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        e.code !== 'Enter' ||
        e.repeat ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        !net.connected ||
        hud.inert ||
        phone.framing ||
        document.querySelector('dialog[open]') ||
        e.target.closest?.('button:not(#crewToggle),input,textarea')
      )
        return
      e.preventDefault()
      e.stopImmediatePropagation()
      open('chat', true)
    },
    true,
  )
  phone.register('friends', '队友聊天', 'chat', open)
  let expiration
  panel.addEventListener('close', () => clearInterval(expiration))
  const active = document.getElementById('crewActive')
  if (active && !active.querySelector('[data-room="chat"]')) {
    const launch = button('chat', '队友聊天与好友')
    launch.id = 'crewFriends'
    launch.onclick = () => {
      active.closest('dialog').close()
      open()
    }
    active.querySelector('#crewPlay')?.before(launch)
  }
  function reset() {
    for (const pose of enabled) pose.reset()
    enabled.clear()
  }
  function update(dt, camera) {
    if (!notices.size) return
    const rows = []
    for (const [id, n] of notices) {
      const tag = n.bubble
      if ((n.t += dt) > 5.4) {
        tag.remove()
        notices.delete(id)
        continue
      }
      const mine = id === net.id,
        p = mine ? null : peer(id),
        body = mine ? walker.root : p?.avatar?.root?.children[0]
      tag.hidden = true
      if (!body?.visible || (!mine && !p.avatar.root.visible)) continue
      if (n.emote && n.t < emoteTime && (mine ? canPose() : ['walk', 'inside'].includes(p.snapshot?.mode))) {
        if (!poses.has(body)) poses.set(body, createEmote(body))
        const pose = poses.get(body)
        pose.apply(n.emote, n.t)
        enabled.add(pose)
      }
      body.getWorldPosition(point)
      const d = camera.position.distanceTo(point)
      if (d > 40 || d < 1.4) continue
      point.y += mine ? 2 : 2.23 + Math.min(d * 0.035, 1.1)
      point.project(camera)
      if (point.z > 1 || point.z < -1 || Math.abs(point.x) > 0.94 || point.y > 0.94 || point.y < -0.81) continue
      tag.hidden = false
      if (n.viewport !== innerWidth) {
        n.width = tag.offsetWidth
        n.height = tag.offsetHeight
        n.viewport = innerWidth
      }
      const x = (point.x * 0.5 + 0.5) * innerWidth
      n.x = Math.max(n.width / 2 + 8, Math.min(innerWidth - n.width / 2 - 8, x))
      n.y = (0.5 - point.y * 0.5) * innerHeight
      rows.push(n)
    }
    // Shared spawn points often put two avatars within half a metre. Stack
    // their projected bubbles before placing them in the HUD.
    rows.sort((a, b) => b.y - a.y)
    for (const [i, n] of rows.entries()) {
      for (let j = 0; j < i; j++) {
        const other = rows[j]
        if (Math.abs(n.x - other.x) < (n.width + other.width) / 2 + 5) n.y = Math.min(n.y, other.y - other.height - 12)
      }
      const tag = n.bubble
      if (n.y < n.height + 8) {
        tag.hidden = true
        continue
      }
      tag.style.top = n.y + 'px'
      tag.style.left = n.x + 'px'
      tag.style.opacity = String(Math.min(1, 5.4 - n.t))
    }
  }
  return { open, sync: model.sync, receive: model.receive, reset, update }
}
