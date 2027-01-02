import { makeId } from './crewLink.js'
import { outfit } from './crewActors.js'
import { findRoom, visitorPlan } from './dormPlan.js'

// Only common furnishings travel with a cohabitation offer. Do not share
// the host's shop inventory, computer, desk, bedding, progress or balance.
export function commonPlan(raw) {
  const p = visitorPlan(raw)
  if (!p) return
  for (const k of Object.keys(p.placed)) if (!['rug', 'seat'].includes(k)) delete p.placed[k]
  return p
}
export const actions = { idle: '坐下聊聊', read: '自习', wave: '打招呼', sleep: '休息' }
const offerTime = 120000
export function createResidence({ net, send, known, connected, myDorm, now, onAlert, onChange }) {
  let session
  function end(notify = true, exit = true) {
    const prev = session
    if (!prev) return
    session = null
    if (notify) send('leaveRoom', { to: prev.id, token: prev.token })
    if (exit && prev.open) myDorm.leaveShared?.()
    onChange()
  }
  function drop(p) {
    if (p.id === session?.id) end(true)
    p.roomOffer = p.roomInvite = null
  }
  function expire(p) {
    if (session?.id === p.id && session.waiting && session.until <= now()) {
      end()
      onAlert('已超时，合住邀请失效')
    }
    let changed = false
    for (const k of ['roomInvite', 'roomOffer'])
      if (p[k]?.until <= now()) {
        p[k] = null
        changed = true
      }
    return changed
  }
  function invite(id) {
    const p = connected(id)
    if (!known(p) || p.muted) return '先成为好友，再邀请合住。'
    if (session || p.roomOffer || p.roomInvite) return '当前已有合住邀请。'
    const plan = commonPlan(myDorm.snapshot())
    if (!plan) return '请先到寝室办理入住。'
    const token = makeId()
    p.roomOffer = { plan, token, until: now() + offerTime }
    if (!send('roomOffer', { to: id, token, plan })) {
      p.roomOffer = null
      return '合住邀请未送出。'
    }
    onChange()
    return ''
  }
  function sendAction(action) {
    if (!session || session.waiting) return
    const { id, token, host } = session
    if (action === 'lamp' || action === 'rug') {
      if (host) {
        session[action] = !session[action]
        myDorm.updateShared(action, session[action])
        return send('roomObject', { to: id, token, action, on: session[action] })
      }
      return send('roomSwitch', { to: id, token, action })
    }
    if (Object.hasOwn(actions, action)) return send('roomAction', { to: id, token, action })
  }
  function enter(p, offer, host) {
    const { token, plan } = offer
    session = {
      id: p.id,
      token,
      host,
      open: true,
      waiting: !host,
      until: now() + offerTime,
      lamp: true,
      rug: !!plan.placed.rug,
    }
    const ok = myDorm.share?.(plan, {
      host,
      id: p.id,
      name: p.name,
      ready: host,
      onExit: () => end(true, false),
      change: sendAction,
    })
    if (!ok) {
      session = null
      return false
    }
    return true
  }
  function accept(id, yes = true) {
    const p = connected(id)
    if (!known(p) || p.muted || session || !p.roomInvite || p.roomInvite.until <= now()) return '邀请已失效。'
    const offer = p.roomInvite
    if (yes && !enter(p, offer, false)) return '先退出当前活动再合住。'
    p.roomInvite = null
    if (!send('roomReply', { to: id, token: offer.token, yes })) {
      if (yes) end(false)
      return '回复未送出。'
    }
    onChange()
    return ''
  }
  function join(id) {
    const p = connected(id)
    if (!known(p) || p.muted || session || !p.roomOffer?.accepted || p.roomOffer.until <= now()) return '邀请已失效。'
    const offer = p.roomOffer
    if (!enter(p, offer, true)) return '请先退出当前活动再会合。'
    p.roomOffer = null
    if (!send('roomReady', { to: id, token: offer.token, style: outfit(myDorm.outfit?.()) })) {
      end(false)
      return '会合失败。'
    }
    onChange()
    return ''
  }
  function cancel(id) {
    const p = connected(id)
    if (!p?.roomOffer) return
    send('leaveRoom', { to: id, token: p.roomOffer.token })
    p.roomOffer = null
    onChange()
  }
  function receive(p, data) {
    if (!known(p) || p.muted) return
    const { op, token, action } = data
    const reply = (name, obj = {}) => send(name, { token, to: p.id, ...obj })
    if (op === 'roomOffer') {
      if (session || p.roomInvite || now() - (p.lastRoom ?? -Infinity) < 2500) return
      const plan = commonPlan(data.plan)
      if (!plan) return
      p.lastRoom = now()
      p.roomInvite = { token, plan, until: now() + offerTime }
      onAlert(p.name + ' 邀你合住寝室')
      return onChange()
    }
    if (op === 'roomReply') {
      if (token !== p.roomOffer?.token || typeof data.yes !== 'boolean') return
      if (p.roomOffer.until <= now() || session) {
        p.roomOffer = null
        return reply('leaveRoom')
      }
      if (data.yes) {
        p.roomOffer.accepted = true
        p.roomOffer.until = now() + offerTime
        onAlert(p.name + ' 已到，打开好友页进寝室会合')
      } else {
        p.roomOffer = null
        onAlert(p.name + ' 婉拒了合住')
      }
      return onChange()
    }
    if (op === 'leaveRoom') {
      if (token === p.roomOffer?.token) p.roomOffer = null
      if (token === p.roomInvite?.token) p.roomInvite = null
      if (session?.id === p.id && token === session.token) {
        end(false)
        onAlert(p.name + ' 已离开合住房间')
      }
      return onChange()
    }
    if (!session || session.id !== p.id || session.token !== token) return
    if (op === 'roomReady' && session.waiting) {
      session.waiting = false
      myDorm.updateShared('ready', outfit(data.style))
      return reply('roomHere', { style: outfit(myDorm.outfit?.()) })
    }
    if (session.waiting) return
    if (op === 'roomHere' && session.host) return myDorm.updateShared('ready', outfit(data.style))
    if (op === 'roomAction' && Object.hasOwn(actions, action)) return myDorm.updateShared('action', action)
    if (action !== 'lamp' && action !== 'rug') return
    if (op === 'roomSwitch' && session.host) return sendAction(action)
    if (op === 'roomObject' && !session.host && typeof data.on === 'boolean') {
      session[action] = data.on
      myDorm.updateShared(action, data.on)
    }
  }
  return {
    invite,
    accept,
    join,
    cancel,
    expire,
    receive,
    drop,
    get active() {
      return !!session
    },
  }
}
