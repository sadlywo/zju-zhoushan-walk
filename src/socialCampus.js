import { Vector3 } from 'three'
import { libraryFloor, libraryStarts } from './libraryLevels.js'
import { faces } from './faces.js'
import { instructor } from './contacts.js'
import { clearPath } from './encounters.js'
import { moveWithCollisions } from './walker.js'
import { classmates, directory, guides, socialBook, trio } from './socialCampusBook.js'
import { registerStudent } from './socialCampusRoutes.js'
import { socialFeed } from './socialFeed.js'
import './socialCampus.css'

const socialStudents = [...trio, ...classmates]
const groups = [trio, classmates, guides]
const byId = (id) => directory.find((c) => c.id === id)
function stamp(hour) {
  const n = Math.round(hour * 60)
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
}
const button = (id, text, cls = '') =>
  '<button type="button" class="' + cls + '" data-friend="' + id + '">' + text + '</button>'
const portrait = (c) => '<img src="' + faces[c.face].thumb(c.look) + '" alt="">'

export function createSocialCampus(options) {
  const { walker, people, student, clock, entries, colliders, surfaceHeight, notify, setPosition, visit, travelTo } =
    options
  const book = socialBook(student)
  const living = new Map(classmates.map((c, i) => [c.id, registerStudent(options, c, i)]))
  const friends = trio.map((c) => people.find((p) => p.strollGroup && p.name === c.name))
  const lookup = new Map(
    directory.map((c) => [
      c.id,
      living.get(c.id)?.p ?? people.find((p) => p.name === c.name && (p.strollGroup || p.contact || p.volunteer)),
    ]),
  )
  const vehicles = colliders.filter((b) => b.vehicle)
  const dialog = document.createElement('dialog')
  dialog.id = 'socialCampus'
  dialog.setAttribute('aria-label', '海岛通讯录')
  document.body.append(dialog)
  const tag = document.createElement('div')
  tag.id = 'classmateTag'
  tag.hidden = true
  ;(document.getElementById('hud') || document.body).append(tag)
  const pos = walker.root.position
  const last = new Vector3().copy(pos)
  const pin = new Vector3()
  let classmate,
    tab = 0,
    message = '',
    anchor,
    lastStudy = student.s.totalStudy,
    walked = friends[0]?.distance || 0
  let pinned,
    stampAt = -1
  const now = () => clock.s.hour
  const circle = socialFeed(options, { dialog, book, activity, lookup, open, portrait, study: visitStudy })
  for (const daily of living.values()) daily.update(0, now(), pos, vehicles)
  function activity(c) {
    const daily = living.get(c.id)
    if (!daily) return c.place ?? '体育场 · 外侧步道'
    const a = daily.activity
    return a.moving ? '正在去' + a.where : a.where + ' · ' + a.activity
  }
  function nearby(c, place = pos) {
    const actor = lookup.get(c.id)
    if (!actor || actor.invited || actor.airborne || actor.action?.kind === 'fall') return false
    const point = actor.position
    return (
      Math.abs(point.y - place.y) < 0.8 &&
      point.distanceToSquared(place) < (c.job ? 4.6 : 3.15) ** 2 &&
      clearPath(place, point, colliders)
    )
  }
  function spot(room, place) {
    if (room?.e.libraryLevel || room?.e.floorWalls) return
    let nearest,
      dist = Infinity
    for (const c of socialStudents) {
      const actor = lookup.get(c.id)
      const d = actor?.position.distanceToSquared(place)
      if (d < dist && nearby(c, place)) {
        nearest = c
        dist = d
      }
    }
    if (!nearest) return
    const id = pinned && nearby(pinned, place) && !pinned.place ? pinned.id : nearest.id
    return { id: 'socialCampus', person: id, name: byId(id).job ? '和散步三人组聊天' : '和' + byId(id).name + '聊天' }
  }
  function status(c) {
    const s = book.state[c.id]
    if (!c.job) return '好感 ' + s.bond
    if (s.stage === 2) return '已完成'
    if (!s.stage) return '新故事'
    return s.done === c.job.goal ? '待交付' : Math.floor(s.done) + ' / ' + c.job.goal + c.job.unit
  }
  function home() {
    const tabs = ['操场伙伴', '同窗', '校园向导']
    return (
      '<div class="sfHead"><div><small>' +
      stamp(now()) +
      '　/　校园第 ' +
      student.s.day +
      ' 天</small><h2>海岛通讯录</h2></div>' +
      '<span>故事 ' +
      trio.filter((c) => book.state[c.id].stage === 2).length +
      ' / 3</span>' +
      button('close', '关闭') +
      '</div>' +
      '<div class="sfTabs">' +
      tabs.map((v, i) => button('tab' + i, v, i === tab ? 'selected' : '')).join('') +
      '</div>' +
      circle.bar() +
      '<div class="sfList">' +
      groups[tab]
        .map((c) =>
          button(
            c.id,
            portrait(c) +
              '<span><b>' +
              c.name +
              '</b><small>' +
              (c.job ? c.job.name + '　·　好感 ' + book.state[c.id].bond : activity(c)) +
              '</small></span>' +
              '<em>' +
              status(c) +
              '</em><i>›</i>',
            'sfRow',
          ),
        )
        .join('') +
      '</div>' +
      '<footer>' +
      button('feed', '校园动态 · 消息 ›', 'sfLight') +
      (book.canSave ? '每天首次回应增加好感，首次见面还有额外奖励。' : '浏览器禁止存储，退出后本次进度会丢失。') +
      '</footer>'
    )
  }
  function schedule(c) {
    const person = living.get(c.id)
    if (!person)
      return '<p class="sfPlace">' + activity(c) + (c.job ? '　·　结伴散步' : '　·　' + (c.role ?? '新生接待')) + '</p>'
    const current = person.activity
    const hours = person.route.stops.slice(1).map((s) => {
      const on = s.hour === current.hour
      return '<span' + (on ? ' class="sfNow"' : '') + '><time>' + stamp(s.hour) + '</time>' + s.where + '</span>'
    })
    return '<p class="sfPlace">' + activity(c) + '</p><div class="sfPlan">' + hours.join('') + '</div>'
  }
  function quest(c, near) {
    const { job, id } = c
    if (!job) return ''
    const s = book.state[id]
    const complete = s.done === job.goal
    const ctrl =
      !near && (!s.stage || complete)
        ? ''
        : !s.stage
          ? button('accept', '接下委托', 'sfGo')
          : complete
            ? button('claim', '交付并领取 ¥' + job.reward, 'sfGo')
            : id === 'yellowcat'
              ? button('market', '去教超门口', 'sfLight')
              : id === 'bunny'
                ? button('read', '去四楼自习', 'sfLight')
                : ''
    const info = s.stage === 2 ? job.end : complete ? '已经完成，请当面交付。' : job.hint
    return (
      '<section class="sfQuest"><b>' +
      job.name +
      '</b><em>' +
      status(c) +
      '</em><p>' +
      info +
      '</p>' +
      (s.stage === 1 ? '<progress max="' + job.goal + '" value="' + s.done + '"></progress>' : '') +
      (s.stage === 2
        ? '<small>已获得 ¥' + job.reward + '　·　好感 +24</small>'
        : '<div><small>报酬 ¥' +
          job.reward +
          (near || ctrl ? '' : '　·　请当面' + (complete ? '交付' : '接取')) +
          '</small>' +
          ctrl +
          '</div>') +
      '</section>'
    )
  }
  function detail(c) {
    const s = book.state[c.id]
    const near = nearby(c)
    const meet = near ? '<span class="sfHere">已在身边</span>' : button('meet', '去找' + c.name, 'sfGo')
    const chips = c.job
      ? '<div class="sfTabs">' + trio.map((a) => button(a.id, a.name, a === c ? 'selected' : '')).join('') + '</div>'
      : ''
    return (
      '<div class="sfHead">' +
      button('back', '‹ 通讯录') +
      '<small>' +
      stamp(now()) +
      '　·　' +
      (near ? '当面聊' : '留言') +
      '</small>' +
      button('close', '关闭') +
      '</div>' +
      chips +
      '<div class="sfBio">' +
      portrait(c) +
      '<span><b>' +
      c.name +
      ' <em>好感 ' +
      s.bond +
      '</em></b><small>' +
      c.major +
      ' · ' +
      c.trait +
      '</small></span>' +
      meet +
      '</div>' +
      schedule(c) +
      circle.detail(c) +
      quest(c, near) +
      '<div class="sfChat">' +
      c.prompt +
      '</div>' +
      c.choices.map(([label], i) => button('talk' + i, label, 'sfReply')).join('') +
      '<div class="sfAnswer" role="status">' +
      message +
      '</div>'
    )
  }
  function render(top = false) {
    const scroll = dialog.scrollTop
    dialog.innerHTML = classmate ? detail(classmate) : home()
    dialog.scrollTop = top ? 0 : scroll
  }
  function open(id) {
    const c = byId(id)
    classmate = c
    if (c) tab = groups.findIndex((group) => group.includes(c))
    message = ''
    render(true)
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  function location(c) {
    const actor = lookup.get(c.id)
    const target = actor?.position ?? (c.name === instructor.name ? new Vector3(instructor.x, 0, instructor.z) : null)
    if (!target) return
    if (c.name === instructor.name)
      return { x: instructor.x, z: instructor.z, yaw: Math.PI, name: '惠民桥码头 · 林老师' }
    for (const offset of [0, Math.PI / 2, -Math.PI / 2, Math.PI, 0.75, -0.75]) {
      const angle = actor.yaw + offset
      const point = new Vector3(target.x + Math.sin(angle) * 2.1, target.y, target.z + Math.cos(angle) * 2.1)
      moveWithCollisions(point, 0, 0, colliders)
      point.y = surfaceHeight(point.x, point.z, target.y) + 0.005
      if (
        Math.abs(point.y - target.y) > 0.6 ||
        point.distanceTo(target) < 1.1 ||
        point.distanceTo(target) > 2.9 ||
        !clearPath(point, target, colliders)
      )
        continue
      return {
        x: point.x,
        y: point.y,
        z: point.z,
        yaw: Math.atan2(target.x - point.x, point.z - target.z),
        pitch: -0.15,
        indoor: true,
        name: activity(c) + ' · ' + c.name,
      }
    }
  }
  function meet(c) {
    const point = location(c)
    if (!point) {
      message = '附近暂时没有落脚点，等同学走出转角后再试。'
      return render()
    }
    pinned = c
    living.get(c.id)?.wait(14)
    dialog.close()
    setPosition(point)
  }
  function accept() {
    if (!nearby(classmate) || !book.accept(classmate)) return
    if (classmate === trio[0]) {
      walked = friends[0].distance
      last.copy(pos)
    }
    if (classmate === trio[2]) lastStudy = student.s.totalStudy
    message = '接下了「' + classmate.job.name + '」。'
  }
  function claim() {
    if (!nearby(classmate) || !book.claim(classmate)) return
    message = classmate.name + '送来了 ¥' + classmate.job.reward + '。'
  }
  function act(op) {
    if (op === 'close') return dialog.close()
    if (op === 'feed') return circle.feed()
    if (op === 'back') return open()
    if (op.startsWith('tab')) {
      tab = +op.slice(3)
      return open()
    }
    if (byId(op)) return open(op)
    if (!classmate) return
    if (op === 'meet') return meet(classmate)
    if (op === 'read' || op === 'market') {
      dialog.close()
      if (op === 'market') travelTo(13)
      else visitStudy()
      return
    }
    if (op === 'accept') accept()
    if (op === 'claim') claim()
    if (op === 'talk0' || op === 'talk1') {
      const i = op === 'talk0' ? 0 : 1
      const amount = book.reply(classmate, i, nearby(classmate))
      message = classmate.choices[i][1] + (amount ? '　好感 +' + amount : '')
    }
    render()
    if (op.startsWith('talk')) dialog.scrollTop = dialog.scrollHeight
  }
  function visitStudy() {
    const library = entries.find((e) => e.kind === 'library')
    visit(libraryFloor(library, 4), { point: libraryStarts[4] })
  }
  dialog.onclick = (e) => {
    const btn = e.target.closest('[data-friend]')
    if (btn) act(btn.dataset.friend)
  }
  function finish(c) {
    notify('「' + c.job.name + '」完成 · 去操场找' + c.name + '领取报酬')
  }
  function pet(id) {
    if (book.pet(id)) finish(trio[1])
  }
  function update(dt, room, place, camera, car) {
    circle.update(dt, room, car)
    for (const daily of living.values()) daily.update(dt, now(), place, vehicles)
    const blue = friends[0]
    if (blue && book.state.bluebird.stage === 1) {
      const travelled = blue.distance - walked
      const step = last.distanceTo(place)
      if (
        travelled > 0 &&
        travelled < 0.49 &&
        step < 0.78 &&
        step > 0.001 &&
        !room &&
        place.distanceTo(blue.position) < 4.5
      ) {
        if (book.progress(trio[0], Math.min(travelled, step))) finish(trio[0])
      }
      walked = blue.distance
      last.copy(place)
    }
    if (room?.e.kind === 'library' && room.e.libraryLevel === 4) {
      if (book.progress(trio[2], student.s.totalStudy - lastStudy)) finish(trio[2])
    }
    lastStudy = student.s.totalStudy
    if (pinned && !nearby(pinned, place)) pinned = null
    const c = pinned ?? byId(spot(room, place)?.person)
    const actor = lookup.get(c?.id)
    tag.hidden = true
    if (
      !camera ||
      !c?.job ||
      book.state[c.id].stage !== 1 ||
      !actor?.rendered ||
      dialog.open ||
      actor.action?.kind === 'fall'
    )
      return
    pin.copy(actor.position)
    pin.y += 2.02 * actor.height
    pin.project(camera)
    if (Math.abs(pin.x) > 0.82 || pin.y > 0.72 || pin.y < -0.6 || Math.abs(pin.z) > 1) return
    const count = Math.floor(book.state.bluebird.done)
    if (anchor !== c || stampAt !== count) {
      anchor = c
      stampAt = count
      tag.textContent = c.job.name + '　·　' + status(c)
    }
    tag.style.left = (pin.x * 0.5 + 0.5) * 100 + '%'
    tag.style.top = (0.5 - pin.y * 0.5) * 100 + '%'
    tag.hidden = false
  }
  dialog.onclose = () => {
    anchor = null
    book.save()
  }
  return {
    open,
    feed: circle.feed,
    update,
    spot,
    interact: (spot) => open(spot.person),
    pet,
    get friendship() {
      return book.friendship
    },
  }
}
