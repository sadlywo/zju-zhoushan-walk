import Peer from 'peerjs'
import { createCampusLink, endpoint } from './campusLink.js'
import { parseCode, crewLimit, makeId } from './crewLink.js'
import peerNotice from '../node_modules/peerjs/LICENSE?raw'
import packNotice from '../node_modules/peerjs-js-binarypack/LICENSE?raw'
import rtcNotice from '../node_modules/webrtc-adapter/LICENSE.md?raw'
import sdpNotice from '../node_modules/sdp/LICENSE?raw'
import emitterNotice from '../node_modules/eventemitter3/LICENSE?raw'
import msgNotice from '../node_modules/@msgpack/msgpack/LICENSE?raw'

export function createCrewNetwork({ onEvent, onChange, notify = () => {} }) {
  const hud = document.querySelector('#hud')
  const toggle = document.createElement('button')
  toggle.id = 'crewToggle'
  toggle.title = '联机组队（O）'
  toggle.setAttribute('aria-label', '联机组队')
  toggle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="9" cy="7.3" r="3.15"/><path d="M2 20v-1.2c0-3.2 2.9-5.2 7-5.2s7 2 7 5.2V20M15 4.5a3 3 0 0 1 0 5.8M18 14c2.6.8 4 2.3 4 4.8V20"/>
  </svg><span>组队</span>`
  hud.querySelector('.tools').prepend(toggle)
  const dialog = document.createElement('dialog')
  dialog.id = 'crewDialog'
  dialog.setAttribute('aria-labelledby', 'crewTitle')
  dialog.innerHTML = `<div class="crewTop"><h2 id="crewTitle">联机组队</h2><button id="crewBack" title="回到游戏" aria-label="回到游戏">×</button></div>
    <p id="crewStatus" role="status"></p>
    <form id="crewSetup">
      <label for="crewName">你的昵称</label>
      <input id="crewName" maxlength="8" placeholder="给自己起个名字" autocomplete="off">
      <button type="button" id="crewCreate" class="crewPrimary">创建房间</button>
      <div class="crewDivider">或加入同学的房间</div>
      <label for="crewCode">房间码或邀请链接</label>
      <div class="crewEntry"><input id="crewCode" placeholder="输入 12 位房间码" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="320"><button class="crewPrimary" id="crewJoin">加入</button></div>
      <p id="crewPrivacy" class="crewNote">仅在建房或加入后联网。跨设备使用 PeerJS 公共信令和 WebRTC，队友可能看到你的网络地址。只和可信的同学分享房间码。</p>
    </form>
    <div id="crewActive" hidden>
      <div class="crewKey"><div>房间码</div><strong id="crewRoom"></strong></div>
      <div class="crewEntry">
        <button id="crewCopy">复制房间码</button>
        <button id="crewInvite">复制邀请链接</button>
      </div>
      <input id="crewManual" readonly hidden aria-label="手动复制">
      <p id="crewCopied" role="status"></p>
      <div class="crewTop"><b>队伍成员</b><span id="crewCount"></span></div>
      <ul id="crewPeople"></ul>
      <p class="crewNote">M4、轿车和 SUV 可坐四人。汽车停稳后，队友在车旁按 Y 申请搭乘，司机按 Y 同意或 U 拒绝，乘客按 E 下车。按 M 选体育馆或网球场，两人进入同一球类后点「匹配队友」。台球与游泳点「联机比赛」，进车按 Q 组队竞速。同一篮球场捡球后按 Y 约赛。按回车聊天或邀请好友合住，在手机「组队委托」一起接单。去体育场可赛跑、散步和踢球。也能到 23 号码头按 E 登船，各自加入科考，或按 N 同接健身、撸猫主线。直连房间随房主离开解散。常驻房间自动移交房主。</p>
      <button id="crewPlay" class="crewPrimary">回到游戏</button>
    </div>
    <button id="crewLeave" hidden>离开房间</button>
    <details><summary>联机组件许可</summary><pre></pre></details>`
  document.body.append(dialog)
  const get = (s) => dialog.querySelector(s)
  const code = get('#crewCode'),
    name = get('#crewName'),
    status = get('#crewStatus')
  get('pre').textContent = [peerNotice, packNotice, rtcNotice, sdpNotice, emitterNotice, msgNotice].join('\n\n')
  const id = makeId()
  name.value = '同学' + id.slice(-3)
  let memberNames = new Map(),
    previousHost = null
  const network = createCampusLink({
    id,
    onEvent,
    onChange,
    createPeer: (key) => {
      if (!navigator.onLine || !globalThis.RTCPeerConnection) throw Error('WebRTC unavailable')
      return new Peer(key, { secure: true, debug: 0 })
    },
    onStatus: render,
  })
  function render() {
    const { connected, pending, hostId, names, problem, transport } = network
    const leader = hostId === id
    const relay = transport === 'relay'
    const target = endpoint()
    get('#crewPrivacy').textContent = target
      ? '使用常驻服务 ' + target + '。仅与可信同学分享房间码。手机「云存档」可更换服务。'
      : '跨设备使用 PeerJS 和 WebRTC，队友可能看到你的网络地址。手机「云存档」可配置常驻服务。'
    get('#crewSetup').hidden = connected || pending
    get('#crewActive').hidden = !connected
    get('#crewLeave').hidden = !connected && !pending
    get('#crewLeave').textContent = pending ? '取消连接' : leader && !relay ? '解散房间' : '离开房间'
    toggle.classList.toggle('crewOn', connected)
    toggle.querySelector('span').textContent = connected ? '组队 ' + names.size : '组队'
    toggle.title = connected ? '查看队伍 · ' + names.size + ' 人（O）' : '联机组队（O）'
    status.dataset.alert = String(!!problem)
    if (!connected) {
      status.textContent = pending
        ? relay
          ? '正在连接校园服务，断线后会自动重试…'
          : '正在联系房主，请保持页面打开…'
        : problem || '最多 ' + crewLimit + ' 人，共同探索舟山校区。'
      if (problem && !dialog.open) notify(problem)
    } else {
      status.textContent = relay
        ? '常驻房间 · 房主离开后自动移交，空房间保留 24 小时。'
        : transport === 'local'
          ? leader
            ? '当前只能从同一浏览器的其他标签页加入。'
            : '已通过同一浏览器连接。'
          : transport === 'connecting'
            ? '本机房间已开启，正在连接跨设备信令…'
            : leader
              ? '跨设备房间已开启，邀请同学加入。'
              : '已连接房主，正在同步校园。'
      get('#crewRoom').textContent = network.code
      get('#crewInvite').disabled = !relay && transport !== 'rtc'
      get('#crewCount').textContent = names.size + ' / ' + crewLimit
      const list = get('#crewPeople')
      list.replaceChildren()
      for (const [key, nick] of names) {
        const item = document.createElement('li')
        const role = document.createElement('span')
        role.textContent = key === hostId ? '房主' : '队员'
        item.append(nick + (key === id ? '（我）' : ''), role)
        list.append(item)
        if (!dialog.open && !memberNames.has(key) && key !== id && previousHost) notify(nick + ' 加入了队伍')
      }
      if (!dialog.open) for (const [key, nick] of memberNames) if (!names.has(key)) notify(nick + ' 离开了队伍')
      if (!dialog.open && !previousHost && !leader) notify('已加入房间 · ' + names.size + ' 人')
    }
    previousHost = hostId
    memberNames = names
  }
  function open() {
    if (dialog.open || document.querySelector('dialog[open]')) return
    render()
    get('#crewManual').hidden = true
    get('#crewCopied').textContent = ''
    dialog.showModal()
  }
  function close() {
    dialog.close()
  }
  toggle.onclick = open
  get('#crewBack').onclick = get('#crewPlay').onclick = close
  get('#crewCreate').onclick = () => network.host(name.value)
  get('#crewSetup').onsubmit = (e) => {
    e.preventDefault()
    if (!code.value.trim()) {
      code.focus()
      status.textContent = '请填写同学分享的房间码。'
      return
    }
    network.join(code.value, name.value)
  }
  get('#crewLeave').onclick = () => {
    if (
      network.transport !== 'relay' &&
      network.hostId === id &&
      network.peers.length &&
      !confirm('解散后所有成员都会退出房间。确认解散吗？')
    )
      return
    if (network.hostId === id) code.value = ''
    network.leave()
    status.textContent = '已返回单人模式。'
  }
  async function copy(value, title) {
    const fallback = get('#crewManual')
    fallback.hidden = true
    try {
      await navigator.clipboard.writeText(value)
      get('#crewCopied').textContent = title + '已复制'
    } catch {
      fallback.value = value
      fallback.hidden = false
      fallback.select()
      get('#crewCopied').textContent = '请手动复制上方内容'
    }
  }
  get('#crewCopy').onclick = () => copy(network.code, '房间码')
  function playingSport() {
    const gym = document.querySelector('#gymGames:not([hidden])')
    if (gym) return gym.dataset.sport
    if (document.querySelector('#tennisUI:not([hidden])')) return 'tennis'
    if (document.querySelector('#pingPong:not([hidden])')) return 'pingpong'
  }
  get('#crewInvite').onclick = () => {
    const link = new URL(location.protocol === 'file:' ? 'https://sadlywo.github.io/zju-zhoushan-walk/' : location.href)
    const field = document.querySelector('#fieldGames:not([hidden])')
    const current = field?.querySelector('.fgPlay:not([hidden])') && field.dataset.game
    link.search = '?start=' + (playingSport() || (field ? 'stadium' : 'harbor'))
    link.hash =
      'crew=' + network.code + (network.transport === 'relay' ? '&relay=1' : '') + (current ? '&event=' + current : '')
    copy(link.href, '邀请链接')
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (dialog.open) {
        e.stopImmediatePropagation()
        if (e.code === 'Escape') {
          e.preventDefault()
          close()
        }
      } else if (
        !e.repeat &&
        e.code === 'KeyO' &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        (!hud.inert || playingSport() || document.querySelector('#voyage:not([hidden])')) &&
        !document.querySelector('dialog[open]')
      ) {
        e.stopImmediatePropagation()
        open()
      }
    },
    true,
  )
  window.addEventListener('pagehide', () => network.leave())
  const invite = parseCode(new URLSearchParams(location.hash.slice(1)).get('crew'))
  if (invite) {
    code.value = invite
    function invitation() {
      if ((hud.inert && !playingSport()) || document.querySelector('dialog[open]')) return
      observer.disconnect()
      open()
      status.textContent =
        new URLSearchParams(location.hash.slice(1)).get('relay') && !endpoint()
          ? '常驻房间邀请。请在手机「云存档」中配置同学使用的服务地址。'
          : '收到了组队邀请。确认房间码后，点击「加入」。'
      get('#crewJoin').focus()
    }
    const observer = new MutationObserver(invitation)
    observer.observe(hud, { attributeFilter: ['inert'] })
    observer.observe(document.querySelector('#start'), { attributeFilter: ['open'] })
    invitation()
  }
  return Object.assign(network, { open })
}
