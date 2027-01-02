import { cleanName, makeId } from './crewLink.js'
import { visitorPlan } from './dormPlan.js'
import { createResidence } from './sharedResidence.js'

export const lastNickname = 'zhoushan.peerName.1'
export const emotes = Object.freeze({ wave: '挥手', clap: '鼓掌', cheer: '加油', bow: '谢谢' })
const valid = (id) => typeof id === 'string' && /^[A-HJ-NP-Z2-9]{12}$/.test(id)
const validEmote = (id) => typeof id === 'string' && Object.hasOwn(emotes, id)
export function chatText(value) {
  if (typeof value !== 'string' || value.length > 500) return ''
  return [
    ...value
      .replace(/[\p{C}<>]/gu, ' ')
      .replace(/\s+/gu, ' ')
      .trim(),
  ]
    .slice(0, 100)
    .join('')
}
export function profileName(storage) {
  try {
    return cleanName((storage ?? globalThis.localStorage).getItem(lastNickname))
  } catch {
    return ''
  }
}
// Browser profiles are convenience labels, never authentication. Separate
// nicknames let local tabs play together without sharing one friends list.
function loadProfile(name, store) {
  const key = 'zhoushan.peers.1.' + encodeURIComponent(name)
  let data
  try {
    store ??= globalThis.localStorage
    data = JSON.parse(store.getItem(key))
  } catch {}
  const id = valid(data?.id) ? data.id : makeId()
  const list = new Map()
  if (Array.isArray(data?.friends))
    for (const f of data.friends.slice(0, 60)) {
      const nick = cleanName(f?.name)
      if (valid(f?.id) && nick && f.id !== id) list.set(f.id, nick)
    }
  function save() {
    try {
      store.setItem(key, JSON.stringify({ id, friends: [...list].map(([id, name]) => ({ id, name })) }))
      store.setItem(lastNickname, name)
      return true
    } catch {
      return false
    }
  }
  return { id, name, list, save }
}

export function createRoomBook({
  net,
  myDorm,
  store,
  now = Date.now,
  onChange = () => {},
  onLine = () => {},
  onAlert = () => {},
}) {
  const roster = new Map(),
    history = []
  let me = loadProfile(profileName(store), store),
    persist = true,
    room = '',
    visiting = '',
    last = -Infinity
  const send = (op, extra) => net.send({ kind: 'friends', op, ...extra })
  const save = () => (persist = me.save())
  const known = (p) => !!p && !!p.key && me.list.get(p.key) === p.name
  const connected = (id) => roster.get(id)
  const residence = createResidence({ net, send, known, connected, myDorm, now, onAlert, onChange })
  function expire() {
    let changed = false
    for (const p of roster.values()) {
      if (residence.expire(p)) changed = true
      if (p.sent && p.sentUntil <= now()) {
        p.sent = null
        changed = true
      }
      if (p.incoming && p.incomingUntil <= now()) {
        p.incoming = null
        changed = true
      }
      for (const key of ['invite', 'offered'])
        if (p[key] && p[key].until <= now()) {
          p[key] = null
          changed = true
        }
    }
    if (changed) onChange()
  }
  const clear = (p) => {
    residence.drop(p)
    p.incoming = p.sent = p.invite = p.offered = null
    if (visiting === p.id) {
      visiting = ''
      myDorm.guest(null)
    }
  }
  const remove = (p) => {
    clear(p)
    roster.delete(p.id)
  }
  function sync() {
    const current = net.connected ? net.code : ''
    if (current !== room) {
      room = current
      history.length = 0
      last = -Infinity
      for (const p of roster.values()) remove(p)
      if (current) {
        const name = cleanName(net.nickname)
        if (name !== me.name) me = loadProfile(name, store)
        save()
      }
    }
    const names = net.names
    for (const p of roster.values()) if (!names.has(p.id)) remove(p)
    if (current)
      for (const [id, name] of names) {
        if (id === net.id || roster.has(id)) continue
        const p = {
          id,
          name: cleanName(name),
          key: '',
          muted: false,
          chatAt: -Infinity,
          askAt: -Infinity,
          requestedAt: -Infinity,
          inviteAt: -Infinity,
        }
        roster.set(id, p)
        send('profile', { to: id, key: me.id })
      }
    onChange()
  }
  function record(id, name, text, emote) {
    const line = { id, name, text, emote, at: now() }
    history.push(line)
    if (history.length > 60) history.shift()
    onLine(line)
  }
  function say(value, emote) {
    if (!net.connected || !roster.size) return '先邀请一位队友加入房间。'
    const text = emote ? emotes[emote] : chatText(value)
    if (emote ? !validEmote(emote) : !text) return '输入聊天内容后再发送。'
    if (now() - last < 550) return '稍等一下再发下一条。'
    if (!send('chat', emote ? { emote } : { text })) return '消息未送出，请检查连接。'
    last = now()
    record(net.id, me.name, text, emote)
    return ''
  }
  function remember(p) {
    if (!p.key || p.key === me.id || (me.list.size >= 60 && !known(p))) return false
    me.list.set(p.key, p.name)
    p.incoming = p.sent = null
    save()
    return true
  }
  function forget(key) {
    if (!me.list.has(key)) return
    for (const p of roster.values())
      if (known(p) && p.key === key) {
        clear(p)
        send('remove', { to: p.id })
      }
    me.list.delete(key)
    save()
    onChange()
  }
  function mute(id) {
    const p = connected(id)
    if (!p) return
    p.muted = !p.muted
    if (p.muted) clear(p)
    onChange()
  }
  function request(id) {
    const p = connected(id)
    if (!p || p.muted || known(p) || !p.key || p.sent) return '请确认队友仍在房间。'
    if (me.list.size >= 60) return '好友上限为 60 人。'
    if (me.id === p.key) return '同一浏览器联机请使用不同昵称。'
    const token = makeId()
    if (now() - p.requestedAt < 3200) return '稍等一下再发起新的申请。'
    p.sent = token
    p.requestedAt = now()
    p.sentUntil = now() + 121000
    if (!send('request', { to: id, token })) {
      p.sent = null
      return '请求未送出。'
    }
    onChange()
    return ''
  }
  function answer(id, yes) {
    const p = connected(id)
    if (!p || p.muted || !p.incoming) return '好友申请已失效。'
    if (yes && me.list.size >= 60 && !known(p)) return '好友上限为 60 人。'
    if (!send('answer', { to: id, yes, token: p.incoming })) return '回复未送出。'
    p.incoming = null
    if (yes) remember(p)
    onChange()
    return ''
  }
  function invite(id) {
    const p = connected(id)
    if (!known(p) || p.muted) return '先成为好友再邀请。'
    if (p.offered && p.offered.until > now()) return '邀请已发出，请稍等。'
    const plan = visitorPlan(myDorm.snapshot())
    if (!plan) return '先到宿舍选一张床，办好入住后再邀朋友来吧。'
    const token = makeId()
    p.offered = { token, until: now() + 120000 }
    if (!send('invite', { to: id, token, plan })) {
      p.offered = null
      return '邀请未送出。'
    }
    onChange()
    return ''
  }
  function visit(id, yes) {
    const p = connected(id)
    if (yes && residence.active) return '请先离开合住房间。'
    if (!known(p) || p.muted || !p.invite || p.invite.until <= now()) {
      if (p) p.invite = null
      onChange()
      return '邀请已过期，请好友重新发起。'
    }
    const { plan, token } = p.invite
    if (yes && !myDorm.guest(plan, p.name)) return '请先退出当前活动再参观。'
    if (yes) visiting = id
    p.invite = null
    send('visit', { to: id, yes, token })
    onChange()
    return ''
  }
  function receive(from, data) {
    const p = connected(from)
    if (!p || !net.connected || data?.kind !== 'friends' || typeof data.op !== 'string') return
    const op = data.op,
      t = now()
    if (op === 'chat') {
      if (p.muted || data.to !== undefined || t - p.chatAt < 480) return
      const { emote } = data
      if (emote !== undefined && !validEmote(emote)) return
      const text = emote ? emotes[emote] : chatText(data.text)
      if (!text) return
      p.chatAt = t
      return record(from, p.name, text, emote)
    }
    if (data.to !== net.id) return
    if (op === 'profile') {
      if (p.key || !valid(data.key) || [...roster.values()].some((other) => other.key === data.key)) return
      p.key = data.key
      return onChange()
    }
    if (!p.key || p.key === me.id) return
    if (op === 'remove' && known(p)) {
      clear(p)
      me.list.delete(p.key)
      save()
      return onChange()
    }
    const { token, yes } = data
    if (p.muted || !valid(token)) return
    if (op.startsWith('room') || op === 'leaveRoom') return residence.receive(p, data)
    if (op === 'request') {
      expire()
      if (t - p.askAt < 3000 || p.incoming) return
      p.askAt = t
      if (known(p) || p.sent) {
        // Simultaneous requests count as mutual consent.
        if (remember(p)) send('answer', { to: from, token, yes: true })
      } else {
        p.incoming = token
        p.incomingUntil = t + 120000
        onAlert(p.name + ' 想加你为好友')
      }
    } else if (op === 'answer' && p.sent === token && typeof yes === 'boolean') {
      p.sent = null
      if (yes && remember(p)) onAlert('已和 ' + p.name + ' 成为好友')
      if (!yes) onAlert(p.name + ' 婉拒了好友申请')
    } else if (op === 'invite' && known(p) && t - p.inviteAt > 3000) {
      const plan = visitorPlan(data.plan)
      if (!plan) return
      p.inviteAt = t
      p.invite = { plan, token, until: t + 120000 }
      onAlert(p.name + ' 邀你参观寝室')
    } else if (op === 'visit' && p.offered?.token === token && typeof yes === 'boolean' && p.offered.until > t) {
      p.offered = null
      onAlert(p.name + (yes ? ' 正在参观你的寝室' : ' 婉拒了参观邀请'))
    } else return
    onChange()
  }
  return {
    residence,
    sync,
    receive,
    expire,
    say,
    request,
    answer,
    invite,
    visit,
    forget,
    mute,
    known,
    history,
    roster,
    get profile() {
      return me
    },
    get canSave() {
      return persist
    },
  }
}
