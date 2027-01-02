import { createCrewNetwork } from './crewNetwork.js'
import { createCrewActors } from './crewActors.js'
import { createShipSession } from './shipSession.js'
import { createDuels } from './duels.js'
import { worldPoint } from './harbor.js'
import { createCarpool } from './carpool.js'
import './crew.css'
import './carpool.css'

const shared = { stroke: 'pet', bench: 'fitness', deadlift: 'fitness', row: 'fitness', squat: 'fitness' }
const titles = { pet: '猫咪的信任', fitness: '力量四项', ocean: '紫金港号科考航次' }
export function teamPlay({ scene, walker, spawn, map, missions, notify }) {
  const actors = createCrewActors({ scene, walker, getOutfit: () => spawn.outfit })
  const positions = new Map(),
    jobs = new Map()
  const net = createCrewNetwork({ onEvent, onChange, notify })
  const session = createShipSession(net)
  const carpool = createCarpool({ net, actors, notify, scene })
  const duels = createDuels(net, { notify, getOutfit: () => spawn.outfit })
  const channels = new Map()
  let field
  let elapsed = 0,
    step = 0
  function onChange() {
    session.change()
    actors.sync(net.peers)
    carpool.sync()
    for (const id of positions.keys())
      if (!net.peers.includes(id)) {
        positions.delete(id)
        jobs.delete(id)
      }
    map.showCrew(positions)
    for (const client of channels.values()) client.sync?.()
  }
  function onEvent(id, msg) {
    if (!msg || !net.peers.includes(id)) return
    if (channels.has(msg.kind)) return channels.get(msg.kind).receive?.(id, msg)
    if (msg.kind === 'carpool') return carpool.receive(id, msg)
    if (msg.kind === 'duel') return duels.receive(id, msg)
    if (msg.kind === 'field') return field?.receive(id, msg)
    if (msg.kind === 'avatar') {
      if (!actors.push(id, { ...msg.person, name: net.names.get(id) })) return
      carpool.avatar(id, msg.person)
      const job = typeof msg.job === 'string' && Object.hasOwn(titles, msg.job) ? msg.job : ''
      if (job && jobs.get(id) !== job && !missions.current && !session.aboard)
        notify('队友正在进行「' + titles[job] + '」· 按 N 接同一主线')
      jobs.set(id, job)
      const [x, z] = msg.person.aboard
        ? worldPoint(session.state.boat.u, session.state.boat.v)
        : [msg.person.x, msg.person.z]
      positions.set(id, { x, z, name: net.names.get(id) })
      map.showCrew(positions)
    } else if (msg.kind === 'task') {
      if (
        typeof msg.action !== 'string' ||
        !Object.hasOwn(shared, msg.action) ||
        missions.current !== shared[msg.action]
      )
        return
      const result = missions.completeAction(msg.action, true)
      if (result) notify('队友协作 · ' + result)
    } else session.receive(id, msg)
  }
  missions.onSharedAction((action) => {
    if (net.connected && Object.hasOwn(shared, action)) net.send({ kind: 'task', action })
  })
  function update(dt, camera, voyage, frame) {
    const { vehicle, pos, yaw, speed, gesture, leap, inside } = frame
    const onboard = session.aboard
    actors.update(dt, camera, voyage.root, voyage.immersed || frame.quiet, onboard, net.id, duels.opponent)
    carpool.frame(dt, frame, camera)
    if (!net.connected || !net.peers.length) return
    elapsed += dt
    if ((step += dt) < 0.095) return
    step = 0
    const mode = carpool.passenger
      ? 'passenger'
      : onboard
        ? 'lab'
        : vehicle
          ? 'ride'
          : leap.airborne
            ? 'jump'
            : inside
              ? 'inside'
              : ['kick', 'punch', 'wave', 'football'].includes(gesture?.kind)
                ? gesture.kind
                : 'walk'
    const person = actors.pack(pos, vehicle?.yaw ?? yaw, frame.paused ? 0 : (vehicle?.speed ?? speed), {
      mode,
      aboard: onboard,
      name: net.nickname,
      outfit: spawn.outfit,
      time: gesture?.time,
      lift: leap.lift,
      tuck: leap.tuck,
      compression: leap.compression,
      guest: carpool.guest,
      passengers: carpool.passengers,
      ride: vehicle?.scooter ? 'scooter' : vehicle?.bike ? 'bike' : vehicle?.kayak ? 'kayak' : vehicle?.type,
      phase: vehicle?.phase ?? elapsed,
      steer: vehicle?.steer,
      effort: vehicle?.effort,
      paint: vehicle?.paint,
      upgrades: vehicle?.upgrades,
      brake: !!vehicle?.brake,
      signal: vehicle?.signal,
    })
    if (person) net.send({ kind: 'avatar', person, job: missions.current })
  }
  return {
    net,
    session,
    update,
    duels,
    carpool,
    peer: actors.peer,
    attach(kind, client) {
      channels.set(kind, client)
    },
    attachField(games) {
      field = games
    },
  }
}
