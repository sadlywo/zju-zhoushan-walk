import * as T from 'three'
import { clearPath } from './encounters.js'
import { boardingRange } from './traffic.js'
import { $, notify } from './ui.js'

export function transport(traffic, cycles, walls, paddling) {
  let mount = null,
    nearby = null,
    brake = false,
    preferred = null
  const status = $('#rideStatus'),
    stop = $('#brake')
  const controls = (v) => (v.kayak ? paddling : v.bike ? cycles : traffic)
  const range = (v) => (v.kayak ? 5.34 : boardingRange(v))
  // Keep the original parking and cycle numbers stable. A takeover changes
  // the car's state, never its position in the map's list or its marker ID.
  const vehicles = [
    ...traffic.cars.filter((v) => !v.body.autonomous),
    ...cycles.bikes,
    ...traffic.cars.filter((v) => v.body.autonomous),
  ]
  const boardable = [...vehicles, ...paddling.boats]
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
      const text = (mount.speed * 3.6).toFixed(mount.kayak ? 1 : 0)
      if (status.firstElementChild.textContent !== text) status.firstElementChild.textContent = text
      stop.classList.toggle('applied', mount.brake === true)
    } else if (!indoor && mode !== 2) {
      if (
        preferred &&
        pos.distanceTo(preferred.position) <= boardingRange(preferred) &&
        clearPath(pos, preferred.position, walls, preferred.body)
      ) {
        nearby = preferred
        return
      }
      preferred = null
      for (const v of boardable) {
        const d = pos.distanceTo(v.position)
        if (
          d < 12 &&
          Math.abs(v.position.y - pos.y) < 1.7 &&
          (!nearby || d < pos.distanceTo(nearby.position)) &&
          clearPath(pos, v.position, walls, v.body)
        )
          nearby = v
      }
    }
  }
  function canEnter() {
    return nearby && nearby.position.distanceToSquared(current) <= range(nearby) ** 2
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
      if (mount) return mount.kayak ? '返岸下艇' : '下车'
      if (!canEnter()) return ''
      if (nearby.kayak) return '上艇 · 0' + nearby.number
      if (nearby.bike) return nearby.body.fallen ? '扶起骑行' : '骑单车'
      if (nearby.body.autonomous) return nearby.type === 'bus' ? '接管巴士' : '接管车辆'
      return nearby.type === 'm4' ? '驾驶 M4' : nearby.type === 'bus' ? '驾驶巴士' : '驾驶汽车'
    },
    refresh(pos, ...args) {
      current.copy(pos)
      refresh(pos, ...args)
    },
    getPoint(bike, car = null) {
      const v = car || (bike ? cycles.bikes[0] : traffic.cars[0])
      if (!v) return null
      const p = controls(v).exit(v)
      if (!p) return null
      preferred = v
      if (v.body.autonomous) traffic.requestStop(v)
      return {
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: Math.atan2(v.position.x - p.x, p.z - v.position.z),
        name: v.body.autonomous ? v.name + ' · 临停 10 秒，可接管' : v.name,
      }
    },
    board() {
      if (!canEnter() || !clearPath(current, nearby.position, walls, nearby.body)) return false
      const takeover = nearby.body?.autonomous
      if (!controls(nearby).enter(nearby)) {
        if (nearby.body?.fallen) notify('请等单车停稳、周围腾出空间再扶起')
        return false
      }
      preferred = null
      mount = nearby
      nearby = null
      stop.querySelector('span').textContent = mount.kayak ? '停艇' : '刹车'
      if (!mount.kayak) notify((takeover ? '已接管 ' : '') + mount.name + ' · 前后移动，左右转向')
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
