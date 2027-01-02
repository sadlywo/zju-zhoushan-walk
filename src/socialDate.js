import { Color } from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { frontSeat } from './crewActors.js'
import { dress } from './appearance.js'
import { updatePortrait } from './faces.js'
import { driverSeat } from './drivetrain.js'
import { labels } from './socialJournal.js'

const hooks = { meal: 'dinnerBuddy', study: 'studyBuddy', tennis: 'tennisBuddy' }
const tips = {
  meal: '按 E 到窗口点餐，吃完三口',
  study: '按 E 选座自习 15 秒',
  tennis: '完成一分网球对打',
  drive: '按 E 上车，驾驶 150 米',
}
export function socialDate(
  { scene, walker, student, team, entries, visit, setPosition, rides, tennis, isBusy, notify },
  { lookup, journal, study, close },
) {
  const data = walker.root.userData
  let date,
    person,
    rider,
    elapsed = 0
  function cancel() {
    if (!date) return
    if (date.car) delete date.car.companion
    for (const name of Object.values(hooks)) delete data[name]
    if (person) person.visible = false
    const actor = lookup.get(date.c.id)
    if (actor) actor.invited = false
    date = null
  }
  function complete(plan) {
    if (plan !== date || plan.done) return
    const { gain, end } = journal.complete(plan.c, plan.key)
    plan.done = true
    notify(
      '和' + plan.c.name + labels[plan.key] + '完成' + (gain ? ' · 好感 +' + gain : '') + (end ? ' · 收到新留言' : ''),
    )
  }
  function seat(car, dt) {
    const chair = driverSeat(car)
    if (!chair || team?.carpool?.passengers?.[0]) {
      if (person) person.visible = false
      return false
    }
    if (!person) {
      person = clone(walker.root)
      while (person.children.length > 1) person.remove(person.children.at(-1))
      person.name = '副驾同学'
      person.children[0].position.set(0, 0, 0)
      scene.add(person)
      rider = frontSeat(person)
      person.visible = false
    }
    if (!person.visible) dress(person, date.buddy.look, date.buddy)
    person.visible = true
    person.position.copy(car.position)
    person.rotation.set(0, car.body?.rot ?? Math.PI - car.yaw, 0)
    rider.apply(chair, (elapsed += dt))
    updatePortrait(person, dt)
    return true
  }
  function start(c, key) {
    if (!Object.hasOwn(labels, key) || (c.place && !c.room)) return
    if (isBusy?.() || tennis.active || team?.carpool?.passenger) return notify('先结束当前活动再邀请吧')
    let point
    if (key === 'drive') {
      const m4 = rides.vehicles.find((v) => v.type === 'm4')
      point = m4 && rides.getPoint(false, m4)
      if (!point) return notify('M4 附近暂时没有空位')
    }
    cancel()
    close()
    const actor = lookup.get(c.id)
    const plan = (date = { key, c, progress: 0, total: student.s.totalStudy })
    const buddy = (plan.buddy = {
      id: c.id,
      name: c.name,
      major: c.major,
      npc: true,
      look: c.look,
      face: c.face,
      outfit: actor?.outfit,
      shirt: actor?.shirt ?? new Color(c.color),
      build: c.job ? 2 : c.look,
      onDone: () => complete(plan),
    })
    if (hooks[key]) data[hooks[key]] = buddy
    if (key === 'meal')
      visit(
        entries.find((e) => e.kind === 'canteen'),
        'left',
      )
    if (key === 'study') study()
    if (key === 'tennis') tennis.start()
    if (key === 'drive') setPosition(point)
    notify(c.name + '接受了邀请 · ' + tips[key])
  }
  function update(dt, room, car) {
    if (!date) return
    const { c, key, done } = date
    const actor = lookup.get(c.id)
    const dining = room?.e.kind === 'canteen'
    const library = room?.e.libraryLevel === 4
    if (key === 'drive') {
      if (car && seat(car, dt)) {
        car.companion = true
        if (date.car === car && !done) {
          const metres = car.position.distanceTo(date.last)
          if (metres < Math.min(10, dt * 120 + 0.3) && Math.abs(car.speed) > 0.4) date.progress += metres
          if (date.progress >= 150) complete(date)
          else if (date.progress >= (date.next ?? 50)) {
            notify(c.name + ' · 还剩 ' + Math.ceil(150 - date.progress) + ' 米')
            date.next = (date.next ?? 50) + 50
          }
        }
        date.last ??= car.position.clone()
        date.last.copy(car.position)
        date.car = car
        if (actor && !actor.strollGroup) actor.invited = true
      } else if (date.car) cancel()
      return
    }
    if (key === 'tennis' && !tennis.active) return cancel()
    if (done && !isBusy?.() && key !== 'tennis') return cancel()
    if (actor && !actor.strollGroup)
      actor.invited = !!((key === 'meal' && dining && isBusy?.()) || key === 'tennis' || (key === 'study' && library))
    if (key === 'study') {
      if (library && !done && isBusy?.()) {
        date.progress += Math.max(0, student.s.totalStudy - date.total)
        if (date.progress >= 15) complete(date)
      }
      date.total = student.s.totalStudy
    }
  }
  return {
    cancel,
    start,
    update,
    get current() {
      return date && !date.done ? date : null
    },
    tips,
  }
}
