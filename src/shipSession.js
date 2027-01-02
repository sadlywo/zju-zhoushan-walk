import { responsible, swapDuty, validRecommendations } from './shipWatch.js'
import { crewLimit } from './crewLink.js'
import { newCruise, tickCruise, applyOrder, stations } from './expedition.js'
import { topSpeed } from './voyageMotion.js'

// The room owner simulates one ship. Passengers send only inputs and lab
// actions. In single player the same authority runs without a transport.
const neutral = [0, 0, false]
function validInputs(v) {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    [-1, 0, 1].includes(v[0]) &&
    [-1, 0, 1].includes(v[1]) &&
    typeof v[2] === 'boolean'
  )
}
const indexIn = (i, end) => Number.isInteger(i) && i >= -1 && i <= end
function validState(r) {
  const b = r?.boat
  return (
    b &&
    [b.u, b.v, b.speed, b.yaw, b.rudder, b.rate, b.log, b.clear].every(Number.isFinite) &&
    Math.abs(b.u) <= 1110 &&
    b.v >= -250 &&
    b.v < 1350 &&
    Math.abs(b.speed) <= topSpeed + 0.01 &&
    Math.abs(b.rate) < 1 &&
    Math.abs(b.rudder) <= 1 &&
    Math.abs(b.yaw) < 1e6 &&
    b.log >= 0 &&
    b.log < 1e9 &&
    typeof b.warning === 'string' &&
    b.warning.length < 80 &&
    indexIn(r.index, 4) &&
    indexIn(r.phase, 3) &&
    indexIn(r.wrong, 2) &&
    Number.isSafeInteger(r.revision) &&
    (r.phase === -1 || !!stations[r.index]) &&
    Number.isFinite(r.progress) &&
    r.progress >= 0 &&
    r.progress <= 1 &&
    typeof r.auto === 'boolean' &&
    typeof r.report === 'boolean'
  )
}

export function createShipSession(net) {
  let state = newCruise(),
    captain = null,
    aboard = false,
    owner = null,
    members = []
  const recommendations = new Map()
  const permitted = (id, type) =>
    members.includes(id) && (type === 'begin' || type === 'vote' || responsible(members, type, state) === id)
  let inputs = neutral,
    timer = 0,
    timeout = 0,
    awaiting = false
  const authority = () => !net.connected || net.hostId === net.id
  const pilots = () => members.includes(net.id) && captain === net.id
  function broadcast() {
    if (!net.connected || !authority()) return
    net.send({ kind: 'ship', state, captain, members, votes: members.map((id) => recommendations.get(id) ?? -1) })
  }
  function roster(id, active) {
    if (active === members.includes(id)) return
    members = active ? [...members, id] : members.filter((who) => who !== id)
    recommendations.clear()
    if (!members.includes(captain)) {
      captain = members[0] ?? null
      inputs = neutral
      if (!captain) state = newCruise()
    }
    broadcast()
  }
  function change() {
    const next = net.connected ? net.hostId : null
    if (next !== owner) {
      // A relay host change keeps the last agreed coordinates and working
      // stations. The new authority removes the departing player below.
      const takeover = net.transport === 'relay' && next && owner
      owner = next
      recommendations.clear()
      inputs = neutral
      awaiting = !authority()
      if (!takeover) {
        members = aboard ? [net.id] : []
        captain = aboard ? net.id : null
        if (!authority() || !aboard) state = newCruise()
      }
      if (!authority()) net.send({ kind: 'aboard', active: aboard })
      else if (takeover) roster(net.id, aboard)
    }
    if (authority()) {
      for (const id of members) if (id !== net.id && !net.peers.includes(id)) roster(id, false)
      broadcast()
    }
  }
  function seat(active) {
    aboard = active
    inputs = neutral
    if (authority()) roster(net.id, active)
    else {
      awaiting = active
      net.send({ kind: 'aboard', active })
    }
  }
  function accept(id, order) {
    if (!members.includes(id) || !order || order.revision !== state.revision) return
    const { type, value } = order
    if (typeof type !== 'string' || !permitted(id, type)) return
    if (type === 'vote') {
      if (
        state.phase !== 3 ||
        state.progress !== 1 ||
        permitted(id, 'answer') ||
        !Number.isInteger(value) ||
        !stations[state.index]?.choices[value] ||
        recommendations.get(id) === value
      )
        return
      // A vote cannot change the active revision or
      // invalidate a recorder's answer already travelling over the network.
      recommendations.set(id, value)
      broadcast()
      return
    }
    if (type === 'handover' || type === 'assign') {
      if (id !== captain || members.length < 2) return
      if (type === 'handover') members.push(members.shift())
      else if (!swapDuty(members, value)) return
      captain = members[0]
      timeout = 0
      inputs = neutral
      state.revision++
    } else {
      if (!applyOrder(state, order, id === captain)) return
      // Larger crews rotate the working stations after each report, without
      // forcing a change of course or helmsman.
      if (type === 'resume' && members.length > 4 && stations[state.index]) {
        // Give all eight members a working role within four stations.
        const shift = members.length === 8 ? 2 : 1
        members.push(...members.splice(1, shift))
      }
    }
    recommendations.clear()
    broadcast()
  }
  function command(type, value) {
    const order = { type, value, revision: state.revision }
    if (authority()) accept(net.id, order)
    else if (aboard && !awaiting) net.send({ kind: 'order', order })
  }
  function receive(id, msg) {
    if (!msg || !net.connected || !net.peers.includes(id)) return
    if (!authority()) {
      if (id !== net.hostId || msg.kind !== 'ship' || !validState(msg.state) || !Array.isArray(msg.members)) return
      const ids = msg.members
      if (
        ids.length > crewLimit ||
        new Set(ids).size !== ids.length ||
        ids.some((who) => typeof who !== 'string' || who.length > 30 || (who !== net.id && !net.peers.includes(who))) ||
        (ids.length ? ids[0] !== msg.captain : msg.captain !== null) ||
        (msg.votes !== undefined && !validRecommendations(msg.votes, ids, msg.state, stations[msg.state.index]))
      )
        return
      state = msg.state
      members = ids.slice()
      recommendations.clear()
      msg.votes?.forEach((v, i) => {
        if (v >= 0) recommendations.set(ids[i], v)
      })
      captain = msg.captain
      awaiting = aboard && !members.includes(net.id)
      return
    }
    if (msg.kind === 'aboard' && typeof msg.active === 'boolean') roster(id, msg.active)
    if (msg.kind === 'order') accept(id, msg.order)
    if (msg.kind === 'drive' && captain === id && validInputs(msg.input)) {
      inputs = msg.input
      timeout = 0
    }
  }
  function update(dt, local = neutral) {
    if (!authority()) {
      timer += dt
      if (aboard && timer >= 0.09) {
        timer = 0
        if (awaiting) net.send({ kind: 'aboard', active: true })
        else if (pilots()) net.send({ kind: 'drive', input: local })
      }
      return
    }
    if (!captain) return
    timeout += dt
    tickCruise(state, dt, pilots() ? local : timeout > 0.65 ? neutral : inputs)
    if ((timer += dt) >= 0.09) {
      timer = 0
      broadcast()
    }
  }
  return {
    seat,
    command,
    receive,
    change,
    update,
    can(type) {
      return !awaiting && permitted(net.id, type)
    },
    get members() {
      return members.slice()
    },
    get votes() {
      return members.map((id) => recommendations.get(id) ?? -1)
    },
    get state() {
      return state
    },
    get captain() {
      return captain
    },
    get waiting() {
      return awaiting
    },
    get count() {
      return members.length
    },
    get aboard() {
      return aboard
    },
    get pilot() {
      return pilots()
    },
    get authority() {
      return authority()
    },
  }
}
