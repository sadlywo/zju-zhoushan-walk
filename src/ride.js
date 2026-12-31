import * as T from 'three'
import { clearPath } from './encounters.js'
import { boardingRange } from './traffic.js'
import { gearFor, grandTourers } from './drivetrain.js'
import { $, notify } from './ui.js'
import { chargeRadius } from './scooter.js'
import './scooter.css'

function chargeMeter(status) {
  const panel = document.createElement('div')
  panel.id = 'chargeMeter'
  panel.hidden = true
  panel.innerHTML = '<b></b><small></small>'
  status.append(panel)
  const percent = panel.firstElementChild
  const label = panel.lastElementChild
  let previous
  return (bike) => {
    panel.hidden = !bike?.scooter
    if (panel.hidden) return
    const remaining = Math.ceil(bike.battery * 10) / 10
    const distance = Math.ceil(bike.distanceToCharger)
    let route
    if (bike.charging) route = '正在充电'
    else if (bike.docked) route = remaining === 100 ? '电量充足' : '停稳充电'
    else {
      const { x, z } = bike.charger
      const bearing = Math.atan2(x - bike.body.x, z - bike.body.z)
      const arrow = '↑↗→↘↓↙←↖'[Math.round((bike.body.rot - bearing) * 4 / Math.PI) & 7]
      route = arrow + ' ' + bike.charger.name + ' ' + distance + ' m'
    }
    const title = remaining ? '⚡ ' + remaining + '%' : '没电 · 推行'
    if (previous === title + route) return
    previous = title + route
    percent.textContent = title
    label.textContent = route
    panel.classList.toggle('empty', remaining <= 15 && !bike.charging)
  }
}

export function transport(traffic, cycles, walls, paddling) {
  let mount = null,
    nearby = null,
    brake = false,
    preferred = null
  const status = $('#rideStatus'),
    gear = $('#gear'),
    stop = $('#brake')
  const showCharge = chargeMeter(status)
  const controls = (v) => (v.kayak ? paddling : v.bike ? cycles : traffic)
  const range = (v) => (v.kayak ? 5.34 : boardingRange(v))
  // Keep the original parking and cycle numbers stable. A takeover changes
  // the car's state, never its position in the map's list or its marker ID.
  const vehicles = [
    ...traffic.cars.filter((v) => !v.body.autonomous),
    ...cycles.bikes,
    ...traffic.cars.filter((v) => v.body.autonomous),
    ...cycles.scooters,
  ]
  const boardable = [...vehicles, ...paddling.boats]
  stop.onpointerdown = (e) => {
    stop.setPointerCapture(e.pointerId)
    brake = true
  }
  stop.onlostpointercapture = () => (brake = false)
  function refresh(pos, mode, indoor) {
    status.hidden = !mount || mode === 2
    showCharge(mount)
    $('#social').hidden = !!mount || mode === 2
    $('#run').hidden = !!mount
    nearby = null
    if (mount) {
      gear.hidden = !!(mount.bike || mount.kayak)
      const text = ((gear.hidden ? mount.speed : Math.abs(mount.speed)) * 3.6).toFixed(mount.kayak ? 1 : 0)
      if (!gear.hidden && gear.textContent !== gearFor(mount)) gear.textContent = gearFor(mount)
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
      if (nearby.scooter) return nearby.body.fallen ? '扶起电瓶车' : '骑电瓶车'
      if (nearby.bike) return nearby.body.fallen ? '扶起骑行' : '骑单车'
      if (nearby.model?.label) return (nearby.body.autonomous ? '接管 ' : '驾驶 ') + nearby.model.label
      if (nearby.body.autonomous) return nearby.type === 'bus' ? '接管巴士' : '接管车辆'
      if (nearby.drawExotic) return '驾驶 ' + grandTourers[nearby.type].label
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
        if (nearby.body?.fallen) notify('请等车辆停稳、周围腾出空间再扶起')
        return false
      }
      preferred = null
      mount = nearby
      nearby = null
      stop.querySelector('span').textContent = mount.kayak ? '停艇' : '刹车'
      const nearGate = mount.type === 'm4' && mount.position.distanceToSquared({ x: -9.2, y: 0, z: 316.2 }) < 4
      if (mount.scooter) notify(mount.name + ' · 充电桩 ' + chargeRadius + ' 米内停稳自动充电')
      else if (!mount.kayak) notify((takeover ? '已接管 ' : '') + mount.name +
        (nearGate ? ' · 先向左转，从石墙左侧入校' : ' · 前后移动，左右转向'))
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
