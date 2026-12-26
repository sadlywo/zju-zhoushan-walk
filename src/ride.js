import * as T from 'three'
import { clearPath } from './encounters.js'
import { $, notify } from './ui.js'

export function transport(traffic, cycles, walls) {
  let mount = null,
    nearby = null,
    brake = false,
    preferred = null
  const status = $('#rideStatus'),
    stop = $('#brake')
  const controls = (v) => (v.bike ? cycles : traffic)
  const vehicles = [...traffic.cars, ...cycles.bikes]
  stop.onpointerdown = (e) => {
    stop.setPointerCapture(e.pointerId)
    brake = true
  }
  stop.onlostpointercapture = () => (brake = false)
  function refresh(pos, mode, indoor) {
    status.hidden = !mount || mode === 2
    $('#social').hidden = !!mount || mode === 2
    $('#run').hidden = !!mount
    nearby = null
    if (mount) {
      const text = (mount.speed * 3.6).toFixed(0)
      if (status.firstElementChild.textContent !== text) status.firstElementChild.textContent = text
      stop.classList.toggle('applied', mount.brake === true)
    } else if (!indoor && mode !== 2) {
      if (
        preferred &&
        pos.distanceTo(preferred.position) < 3.1 &&
        clearPath(pos, preferred.position, walls, preferred.body)
      ) {
        nearby = preferred
        return
      }
      preferred = null
      for (const v of vehicles) {
        const d = pos.distanceTo(v.position)
        if (
          d < 12 &&
          (!nearby || d < pos.distanceTo(nearby.position)) &&
          clearPath(pos, v.position, walls, v.body)
        )
          nearby = v
      }
    }
  }
  function canEnter() {
    return nearby && nearby.position.distanceToSquared(current) <= 4.5 ** 2
  }
  const current = new T.Vector3()
  return {
    vehicles,
    get vehicle() {
      return mount
    },
    get nearby() {
      return nearby
    },
    get label() {
      return mount ? '下车' : canEnter() ? (nearby.bike ? '骑单车' : '驾驶汽车') : ''
    },
    refresh(pos, ...args) {
      current.copy(pos)
      refresh(pos, ...args)
    },
    getPoint(bike, car = null) {
      const v = car || (bike ? cycles.bikes[0] : traffic.cars[0])
      if (!v) return null
      const p = controls(v).exit(v)
      if (p) preferred = v
      return p
        ? { x: p.x, z: p.z, yaw: Math.atan2(v.position.x - p.x, p.z - v.position.z), name: v.name }
        : null
    },
    board() {
      if (!canEnter() || !controls(nearby).enter(nearby)) return false
      preferred = null
      mount = nearby
      nearby = null
      notify(mount.name + ' · 前后移动，左右转向')
      return true
    },
    leave(force = false) {
      if (!mount) return null
      const p = controls(mount).exit(mount, force)
      if (!p) {
        notify('旁边空间不足，请移到空旷处再下车')
        return null
      }
      brake = false
      mount = null
      return p
    },
    drive(dt, v, u, space, people) {
      controls(mount).drive(mount, dt, v, u, space || brake, people)
    },
  }
}
