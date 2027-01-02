import { changeField, events, newField, tickField, validField } from './fieldMatch.js'

// The same simulation runs offline or on the room owner's device, even
// when the owner is spectating. Only explicit local opt-in moves an avatar.
export function createFieldSession(net, notify = () => {}) {
  let state = newField(),
    owner = null,
    intent = '',
    pending = 0,
    timer = 0,
    inputClock = 0
  const member = () => state.members.find((p) => p.id === net.id && p.game === intent)
  const authority = () => !net.connected || net.hostId === net.id
  const send = (packet) => net.send({ kind: 'field', ...packet })
  function publish() {
    timer = 0
    if (net.connected && authority()) send({ snapshot: state })
  }
  function change() {
    const host = net.connected ? net.hostId : null
    if (owner !== host) {
      const handoff = net.transport === 'relay' && owner && host
      if (!handoff && (owner !== null || !authority())) {
        state = newField()
        intent = ''
        pending = 0
      }
      owner = host
    }
    if (authority() && state.members.length > 0) {
      const peers = net.peers
      for (const p of [...state.members])
        if (p.id !== net.id && !peers.includes(p.id)) {
          changeField(state, p.id, { type: 'leave' })
          publish()
        }
    }
  }
  function accept(id, cmd) {
    const ok = changeField(state, id, cmd)
    if (ok && cmd.type !== 'input') publish()
    if (!ok && cmd?.type === 'join') {
      if (id === net.id) {
        intent = ''
        notify('比赛已发令，请等本轮结束再加入')
      } else send({ declined: id })
    }
    return ok
  }
  function receive(id, msg) {
    if (!net.connected || !net.peers.includes(id) || msg?.kind !== 'field') return
    change()
    if (authority()) {
      if (msg.cmd) accept(id, msg.cmd)
      return
    }
    if (id !== net.hostId) return
    if (msg.declined === net.id && pending) {
      pending = 0
      intent = ''
      notify('比赛已发令，请等本轮结束再加入')
    }
    if (!validField(msg.snapshot)) return
    state = msg.snapshot
    if (member()) pending = 0
  }
  function command(type, params = {}) {
    change()
    if (type === 'join') {
      if (intent || !events.includes(params.game)) return false
      intent = params.game
      pending = authority() ? 0 : 5
    } else if (type === 'leave') {
      if (!intent) return false
      pending = 0
      intent = ''
    } else if (!member()) return false
    const cmd = { ...params, type }
    if (authority()) return accept(net.id, cmd)
    return send({ cmd })
  }
  function step(dt, input) {
    change()
    if (pending > 0 && (pending -= dt) <= 0) {
      pending = 0
      command('leave')
      notify('体育场连接超时，请重新加入')
    }
    if (input && member() && (authority() || (inputClock += dt) >= 0.066)) {
      inputClock = 0
      command('input', input)
    }
    if (!authority() || !state.members.length) return
    tickField(state, dt)
    if ((timer += dt) >= (state.members.some((p) => p.game === 'football') ? 0.055 : 0.084)) publish()
  }
  return {
    receive,
    command,
    step,
    get state() {
      return state
    },
    get me() {
      return member()
    },
    get intent() {
      return intent
    },
    get pending() {
      return !!pending
    },
  }
}
