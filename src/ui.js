import { donghaiFootprints } from './donghai.js'
import { portRoads, portRoadAt, seaOpening, quays, worldPoint, harbor, islands, quayAngle } from './harbor.js'
import { chargingSites } from './scooter.js'
import { pavilionX, zhihaiDoor } from './libraryBase.js'
import { programs, roomName } from './rooms.js'
import { dormRooms } from './dorms.js'
import { drawOpenPlan } from './interiorLayouts.js'
import { gym, gymUpstairs } from './gym.js'
import { trailPath } from './towerTrail.js'
import { contacts } from './contacts.js'
import { faces } from './faces.js'
import sites from './lakeSites.json' with { type: 'json' }
const icons = {
  weight: '<path d="M2 10v4m3-7v10m3-12v14m8-14v14m3-12v10m3-7v4M8 12h8"/>',
  paw: '<ellipse cx="4" cy="10" rx="1.6" ry="2.4"/><ellipse cx="9" cy="6" rx="1.6" ry="2.4"/><ellipse cx="15" cy="6" rx="1.6" ry="2.4"/><ellipse cx="20" cy="10" rx="1.6" ry="2.4"/><path d="M6 15q6-10 12 0c4 7-2 6-6 5s-10 2-6-5Z"/>',
  moon: '<path d="M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15Zm-2-13v6m-3-3h6"/>',
  beacon: '<path d="M5 21h14M8 21l1-10h6l1 10M7 11h10M9 10V6h6v4M8 6l4-4 4 4M2 6l4 2-4 2m20-4-4 2 4 2M9 16l6-2"/>',
  kayak:
    '<path d="M2 15q10 4 20-1l-3 5H5Zm7-3 2-4h3l3 3M6 7l13 9M3 3l4 1 1 3-3-1Z"/><circle cx="14" cy="4" r="2"/>',
  kick: '<circle cx="15" cy="4.5" r="2"/><path d="m19 10-4-3-6 5-6 1m8-3 2 4 9-6m-9 6-5 6-6 0M8 4h-6m3 4H2"/>',
  basketball:
    '<circle cx="12" cy="12" r="10"/><path d="M4.9 4.9 19.1 19.1M4.9 19.1 19.1 4.9M2 12a10 10 0 0 0 10-10m0 20a10 10 0 0 1 10-10"/>',
  profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2Z"/>',
  car: '<path d="m3 11 2.5-6h13l2.5 6v7H3Zm0 0h18M6 18v2m12-2v2M6 14h2m8 0h2"/>',
  bike: '<circle cx="5.5" cy="16" r="4"/><circle cx="18.5" cy="16" r="4"/><path d="m5.5 16 4-8h6.5l-4.5 8h-6m6 0L8 5H6m12.5 11-4-12H18"/>',
  wave: '<path d="M5 13 3 9a1.4 1.4 0 0 1 2.5-1.2L8 12 5.2 5a1.4 1.4 0 0 1 2.6-1l2.9 6-2-6.5a1.4 1.4 0 0 1 2.7-.8L14 10l-.9-4.6A1.4 1.4 0 0 1 16 5l1.5 8 1.2-2a1.55 1.55 0 0 1 2.8 1.3c-1.2 4-1.7 8.9-7 9.5C9 22 7 18 5 13ZM2 16q1 4 4 5M19 3l2 3"/>',
  fist: '<path d="m5 20-2-8V7c0-2 3-2.5 4-.5V5c0-2.5 4-2.5 4 0v-.5c0-2.3 4-2.3 4 0v1c0-2.3 4-2 4 .5v4l2 2v4l-3 4ZM7 6v4m4-5v5m4-5v4m4 1h-7c-2 0-2 3 0 3h3l-2 3M6 20v2m11-2v2"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  rotate: '<path d="M20 10c-4-4-18-3-18 2s16 6 20 1M16 6l4 4-5 1M11 4v16"/>',
  door: '<path d="M3 21h18M5 21V4L16 2v19M16 5h3v16M12 12v1"/>',
  walk: '<circle cx="14" cy="4" r="2"/><path d="m6 13 1-4 5-2 3 5 4 1M12 8l-2 7 5 3 1 4m-6-7-2 4-4 2"/>',
  eye: '<path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  bird: '<path d="m2 10 10-6 10 6-10 6ZM3 15l9 5 9-5"/>',
  sun: '<circle cx="12" cy="12" r="4.3"/><path d="M2 12h2m16 0h2M12 2v2m0 16v2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  sunset: '<path d="M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 2v5m-3-3 3 3 3-3M2 10l2 1m18-1-2 1"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4l1 2v9l-1 2H3l-1-2V9Z"/><circle cx="12" cy="13" r="4"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.7 2.7 0 1 1 4 2.4Q12 12 12 14m0 3v.2"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  expand: '<path d="M14 4h6v6M4 14v6h6M20 4l-6 6m-4 4-6 6"/>',
  mouse: '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
}
export const $ = (sel) => document.querySelector(sel)
export const icon = (name) => '<svg aria-hidden="true" viewBox="0 0 24 24">' + icons[name] + '</svg>'
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
let timer
export function notify(msg) {
  const el = $('#toast')
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => el.classList.remove('show'), 1900)
}
import { stops as homeStops, STONE } from './locations.js'
const buildingName = (s) => s === '医务楼' ? '校医院' : s.replace('舟山校区', '')
export function setupMap(data, jump, entries, visit, vehicles, locateVehicle, campus, meet, perimeter, findFriends) {
  const stops = campus?.stops ?? homeStops
  const buildings = campus ? data.buildings : [...data.buildings, ...donghaiFootprints]
  const frame = campus?.frame ?? { x: 72, z: 296, size: 1660 }
  function placePin(pin, x, z) {
    pin.style.left = 50 + (100 * (x - frame.x)) / frame.size + '%'
    pin.style.top = 50 + (100 * (z - frame.z)) / frame.size + '%'
  }
  const atlas = $('#atlas'),
    mini = $('#locator'),
    big = $('#overview')
  let goal = null,
    course = null,
    under = false
  let last = '',
    cx = 0,
    cz = 0
  function render(canvas, px, pz, heading, isBig) {
    const g = canvas.getContext('2d'),
      w = canvas.width,
      h = canvas.height
    const scale = isBig ? w / frame.size : 1.76
    const ox = isBig ? frame.x : px,
      oz = isBig ? frame.z : pz
    g.fillStyle = '#d0e0cf'
    g.fillRect(0, 0, w, h)
    g.save()
    g.translate(w / 2, h / 2)
    g.scale(scale, scale)
    g.translate(-ox, -oz)
    function path(points, fill, line = 0) {
      g.beginPath()
      for (const [x, z] of points) g.lineTo(x, z)
      if (line) {
        g.strokeStyle = fill
        g.lineWidth = line
        g.stroke()
      } else {
        g.fillStyle = fill
        g.fill()
      }
    }
    g.lineJoin = 'round'
    g.lineCap = 'round'
    for (const border of data.boundaries ?? [data.boundary]) path(border, '#e8ebdb')
    for (const a of data.green) path(a.points, '#b7d9b0')
    if (data.river) path(data.river, '#a1cfdb')
    for (const a of data.water) path(a.points, '#86c6d9')
    for (const a of data.sports)
      path(a.points, a.kind === 'basketball' ? '#e59159' : a.kind === 'tennis' ? '#4b96ad' : '#d9aa8f')
    for (const a of data.roads) path(a.points, '#fafaf7', a.width + 2)
    if (!campus) {
      path(trailPath, '#ae7442', 4)
      if (isBig || pz>240) {
        path(seaOpening,'#80bdcf')
        for (const [a,b,rx,rz] of islands) {
          g.beginPath()
          g.ellipse(...worldPoint(a,b),rx,rz,-quayAngle,0,Math.PI*2)
          g.fillStyle='#8ebc86'
          g.fill()
        }
        for (const {points,width} of portRoads) path(points,'#fffef2',width+2)
        for (const {points} of portRoads) path(points,'#bc8847',isBig?5:1.45)
        for (const [u,v,width,depth] of quays)
          path([worldPoint(u-width/2,v),worldPoint(u+width/2,v)],'#e7e2d5',depth)
        path([worldPoint(-15,8),worldPoint(15,8)],'#1a516d',5.6)
        path([[64,1021],worldPoint(0,-27)],'#bc8847',4)
      }
      path(trailPath, '#ffdf96', 2.2)
      path(
        [
          [-70, 352],
          [118, 352],
          [118, 491],
          [-70, 491],
        ],
        '#e5ebd9',
      )
      for (const x of [-18, 12])
        path(
          [
            [x, 324],
            [x, 387],
          ],
          '#fff',
          10,
        )
      path(
        [
          [-65, 387],
          [101, 387],
          [101, 477],
          [-65, 477],
          [-65, 387],
        ],
        '#fff',
        9,
      )
      path(
        [
          [33, 387],
          [33, 477],
        ],
        '#fff',
        9,
      )
    }
    for (const a of buildings) {
      path(a.points, '#c39482')
      path(a.points.concat([a.points[0]]), '#9e766720', 1)
    }
    if (!campus) {
      g.fillStyle = '#fafaf7'
      g.fillRect(-31, 282, 57, 36)
      g.fillStyle = '#9aaba2'
      g.fillRect(-17, 286, 28, 6)
      g.save()
      g.translate(151.185, -302.195)
      g.rotate(0.797)
      g.fillRect(-19, -2.5, 38, 5)
      g.restore()
    }
    if (!campus){
      g.fillStyle='#74a29e'
      g.fillRect(18.9,-89.72,8.4,55.52)
      g.fillStyle='#f4e3cd'
      g.fillRect(32.5,-1.4,17.3,11.8)
      g.fillStyle='#a79a87'
      for(let j=0;j<7;j++)g.fillRect(38+j*1.75,-1.4,.49,11.8)
    }
    if (!isBig && !campus) {
      for (const s of [-1, 1]) {
        g.fillStyle = '#e3daca'
        g.fillRect(-10.25, s * 34, 20.5, s * 17.4)
        g.fillStyle = '#948a7c'
        for (const z of [39, 41, 43, 47, 49, 51]) g.fillRect(-10.25, s * z, 20.5, 0.7)
      }
      g.fillStyle = '#39594d'
      g.font = 'bold 8px Microsoft YaHei'
      g.textAlign = 'center'
      for (const b of data.buildings) if (b.w > 39) g.fillText(buildingName(b.name), b.x, b.z + 3)
      g.fillText('智海楼', zhihaiDoor.x, zhihaiDoor.z - 3)
      g.fillText(STONE.name, STONE.x, STONE.z - 7)
      g.fillStyle = '#73675a'
      g.fillRect(STONE.x - 1, STONE.z - 3, 2, 6)
    }
    if (!campus) {
      path(
        [
          [160, 279],
          [160, 243],
        ],
        '#6c7889',
        11,
      )
      if (under && !isBig) {
        g.fillStyle = '#536773'
        g.fillRect(112, 213, 60, 30)
        for (const z of [217, 239])
          for (let i = 0; i < (z === 217 ? 19 : 13); i++) {
            g.fillStyle = '#96c6cd'
            g.fillRect(114 + 3 * i, z - 2, 2.4, 4)
          }
      }
    }
    for (const points of perimeter.paths) path(points, '#526565', isBig ? 2.35 : 1.55)
    for (const points of perimeter.rails) path(points, '#83918d', isBig ? 2 : 1.35)
    for (const points of perimeter.gates) path(points, '#207c56', isBig ? 5 : 3)
    if (!isBig) {
      g.fillStyle = '#123d56'
      g.font = 'bold 9px Microsoft YaHei'
      g.textAlign = 'center'
      for (const a of data.sports)
        if (a.kind === 'tennis') g.fillText('网球', a.x, a.z + 2.8)
    }
    if (course && course.gates[course.next]) {
      path(
        course.gates.map((g) => [g.x, g.z]),
        '#d9f5f6',
        1.4,
      )
      course.gates.forEach((gate, i) => {
        const d = i === course.next ? 3.5 : 2.2
        g.fillStyle = i === course.next ? '#ff7d16' : i < course.next ? '#20865c' : '#285985'
        g.beginPath()
        g.arc(gate.x, gate.z, d, 0, Math.PI * 2)
        g.fill()
      })
    }
    if (campus && !isBig) {
      g.font = 'bold 8px Microsoft YaHei'
      g.textAlign = 'center'
      g.fillStyle = '#314e48'
      for (const b of buildings) {
        if (b.name && Math.hypot(b.x - px, b.z - pz) < 180)
          g.fillText(b.name, b.x, b.z + 3, Math.max(31, b.w))
      }
    }
    if (goal) {
      g.beginPath()
      g.arc(goal.x, goal.z, 9, 0, 2 * Math.PI)
      g.fillStyle = '#ffaf3d88'
      g.fill()
      g.strokeStyle = '#b35a11'
      g.lineWidth = 2
      g.stroke()
    }
    if (!campus) for (const {x,z} of chargingSites) {
      g.save()
      g.translate(x,z)
      g.scale(1/scale,1/scale)
      g.fillStyle='#066b59'
      g.beginPath()
      g.arc(0,0,isBig?8:5,0,2*Math.PI)
      g.fill()
      g.fillStyle='#fff9b8'
      g.beginPath()
      g.moveTo(1,-5);g.lineTo(-3,1);g.lineTo(0,1);g.lineTo(-1,5);g.lineTo(3,-1);g.lineTo(0,-1);g.fill()
      g.restore()
    }
    if (crewPins && heading!==null)for(const {x,z,name} of crewPins.values()){
      g.save()
      g.translate(x,z)
      g.scale(1/scale,1/scale)
      g.beginPath()
      g.arc(0,0,10,0,2*Math.PI)
      g.fillStyle='#006b5a'
      g.fill()
      g.strokeStyle='#effdf9'
      g.lineWidth=3
      g.stroke()
      g.textAlign='center'
      g.font='bold 19px Microsoft YaHei'
      g.strokeText(name,0,-17)
      g.fillText(name,0,-17)
      g.restore()
    }
    if (heading !== null) {
      g.translate(px, pz)
      g.rotate(heading)
      g.scale(1 / scale, 1 / scale)
      g.fillStyle = '#2376a92b'
      g.beginPath()
      g.moveTo(0, 0)
      g.arc(0, 0, 59, -2.18, -0.96)
      g.fill()
      g.shadowColor = '#0d425477'
      g.shadowBlur = 7
      path(
        [
          [0, -23],
          [16, 17],
          [0, 10],
          [-16, 17],
        ],
        '#047bc3',
      )
      path(
        [
          [0, -23],
          [16, 17],
          [0, 10],
          [-16, 17],
          [0, -23],
        ],
        '#fff',
        4,
      )
    }
    g.restore()
    g.save()
    g.translate(38, 50)
    g.fillStyle = '#264c52'
    g.font = 'bold 20px Arial'
    g.textAlign = 'center'
    g.fillText('N', -9, -20)
    g.rotate((-(data.meta.rotationDegrees || 0) * Math.PI) / 180)
    path(
      [
        [0, -18],
        [10, 16],
        [0, 10],
        [-10, 16],
      ],
      '#254953',
    )
    path(
      [
        [0, -18],
        [10, 16],
        [0, 10],
      ],
      '#76939c',
    )
    g.restore()
  }
  function update(x, z, heading, force = false, room = null, deck = false, route = null, basement = false) {
    under = basement
    course = route
    const key = [
      Math.round(x * 3),
      Math.round(z * 3),
      Math.round(heading * 40),
      room?.e.name,
      deck,
      course?.next,
      under,
    ].join()
    if (last === key && !force) return
    last = key
    cx = x
    cz = z
    if (room) floorPlan(mini, room, heading, deck)
    else render(mini, x, z, heading, false)
    if (atlas.open) render(big, x, z, heading, true)
    const nearest = stops.map(([name, u, v]) => [name, Math.hypot(u - x, v - z)])
    if (!campus) {
      for (const site of sites) nearest.push([site.name, Math.hypot(x - site.x, z - site.z)])
      // A courtyard building's centroid may be much farther away than the
      // fishing pier opposite its entrance. Include the actual doors nearby.
      for (const entry of entries) {
        const d = Math.hypot(x - entry.x, z - entry.z)
        if (d < 8.5) nearest.push([buildingName(entry.name), d])
      }
    }
    for (const b of buildings)
      if (b.name && b.w > 22) nearest.push([buildingName(b.name), Math.hypot(b.x - x, b.z - z)])
    if (room) $('#place').textContent = buildingName(room.e.name) + ' · ' + roomName(room.e, room.x, room.z, deck)
    else if (under) $('#place').textContent = 'B1 · 地下停车场'
    else if (route) $('#place').textContent = '湖上训练'
    else if (campus) $('#place').textContent = nearest.sort((a, b) => a[1] - b[1])[0][0]
    else if (z>925 && x+z>1040) $('#place').textContent = harbor[0]
    else if (portRoadAt(x,z)) $('#place').textContent = portRoadAt(x,z)
    else if (Math.hypot(x - pavilionX, z + 5) < 7.3) $('#place').textContent = '凝思亭'
    else if (Math.abs(x - zhihaiDoor.x) < zhihaiDoor.half && z >= zhihaiDoor.z && z < 51.4)
      $('#place').textContent = zhihaiDoor.name
    else if (Math.hypot(x - STONE.x, z - STONE.z) < 10)
      $('#place').textContent = innerWidth < 650 ? STONE.name : '竺可桢 · ' + STONE.name
    else if (Math.abs(x + 4) < 32 && z > 110 && z < 263) $('#place').textContent = '校园中轴'
    else $('#place').textContent = nearest.sort((a, b) => a[1] - b[1])[0][0]
  }
  stops.forEach(([name, x, z], i) => {
    const dot = document.createElement('button'),
      row = document.createElement('button')
    placePin(dot, x, z)
    dot.title = name
    dot.textContent = i + 1
    row.innerHTML = '<small>' + String(i + 1).padStart(2, '0') + '</small>' + name + '<span></span>'
    dot.onclick = row.onclick = () => {
      atlas.close()
      jump(i)
    }
    $('#dots').append(dot)
    $('#places').append(row)
  })
  const fleet = vehicles.map((v, i) => {
    const row = document.createElement('button'),
      dot = document.createElement('button')
    const name = v.bike ? 'bike' : 'car'
    row.innerHTML = '<i>' + icon(name) + '</i><span></span><b></b>'
    row.querySelector('span').textContent = v.name
    dot.className = name
    dot.title = v.name
    if (v.drawExotic) row.dataset.model = dot.dataset.model = v.type
    dot.textContent = i + 1
    row.onclick = dot.onclick = () => {
      atlas.close()
      locateVehicle(v)
    }
    row.onmouseenter = () => dot.classList.add('selected')
    row.onmouseleave = () => dot.classList.remove('selected')
    $('#fleet').append(row)
    $('#fleetPins').append(dot)
    return { row, dot, v }
  })
  function populatePeople() {
    const group = findFriends?.()
    if ($('#personList').childElementCount) {
      if (group) placePin($('#strollPin'),group.x,group.z)
      return
    }
    const list = group ? [{ ...group, role:'散步', place:'体育场外侧步道 · G 打招呼' }, ...contacts] : contacts
    for (const person of list) {
      const row = document.createElement('button'), pin = document.createElement('button')
      const { x, z, face, look, role, name, place } = person
      const image = faces[face].thumb(look)
      pin.title = name + ' · ' + place
      if (person.destination) pin.id = 'strollPin'
      pin.innerHTML = '<img alt="" src="'+image+'">'
      placePin(pin,x,z)
      row.innerHTML = pin.innerHTML + '<span><b>'+name+' · '+role+'</b><small>'+place+'</small></span>'
      row.onmouseenter = () => pin.classList.add('selected')
      row.onmouseleave = () => pin.classList.remove('selected')
      pin.onclick = row.onclick = () => {
        atlas.close()
        meet(person.destination ? findFriends().destination : {x, z:z+2.35, yaw:0, name:place+' · '+name})
      }
      $('#personPins').append(pin)
      $('#personList').append(row)
    }
  }
  function chooseTab(which) {
    const show = which === true,
      cars = which === 'cars',
      people = which === 'people'
    if (people) populatePeople()
    $('#peopleTab').setAttribute('aria-pressed', people)
    $('#personPins').hidden = $('#personPanel').hidden = !people
    $('#fleetTab').setAttribute('aria-pressed', cars)
    $('#buildingTab').setAttribute('aria-pressed', show)
    $('#landmarkTab').setAttribute('aria-pressed', !show && !cars && !people)
    $('#fleetPanel').hidden = $('#fleetPins').hidden = !cars
    $('#entryPanel').hidden = $('#entryDots').hidden = !show
    $('#landmarkList').hidden = $('#dots').hidden = show || cars || people
    if (cars) {
      fleet.forEach(({ row, dot, v }) => {
        const { x, z } = v.position
        if (!campus && v.drawExotic) dot.classList.toggle('atGate', Math.abs(x) < 27 && z > 296 && z < 330)
        placePin(dot, x, z)
        const tag = v.body.fallen ? '已倒地' : v.scooter ? '电瓶车 '+Math.round(v.battery)+'%' : v.type === 'm4' ? '主车' : v.drawExotic ? '超跑' : v.body.autonomous ? '可接管' : v.bike ? '单车' : '停放'
        row.dataset.status = dot.dataset.status = v.body.driven ? '驾驶中' : tag
        row.querySelector('b').textContent =
          row.dataset.status + ' · ' + Math.round(Math.hypot(cx - x, cz - z)) + ' m'
      })
      $('#fleet').scrollTop = 0
    }
    if (show) {
      $('#findEntry').value = ''
      filterEntries()
    }
  }
  const filterEntries = () => {
    const q = $('#findEntry').value.trim().toLowerCase()
    const rows = $('#entryList').children
    let found = 0
    entries.forEach((e, i) => {
      const aliases = [e.name, buildingName(e.name), ...programs[e.kind].slice(0, 3)]
      if(e.kind==='library')aliases.push('归架','勤工助学','大堂','自习','连廊','四楼')
      if(e.kind==='makers')aliases.push('空中连廊','食堂','风力发电')
      if(e.kind==='maxwell')aliases.push('拿铁','甜品','咖啡','Maxwell')
      if(e.kind==='market') aliases.push('食品','教超','库迪小站','咖啡','COTTI')
      if(e.studyDepth) aliases.push('自习','学生休息交流室','单人静室','私密自习室','会议桌')
      if(e.kind==='canteen') aliases.push('食堂','点菜','海鲜小炒')
      if(e.kind==='parcel') aliases.push('取件','包裹','快递')
      if (e.residence) aliases.push('宿舍', '两人间', '三人间', ...dormRooms(e.kind).map(r => r.name))
      if (e.gym) aliases.push('二楼篮球场', '2F', '二层', '乒乓球', '台球', '游泳', '健身房', '卧推', '硬拉', '划船', '深蹲')
      const hide = !aliases.join(' ').toLowerCase().includes(q)
      rows[i].hidden = $('#entryDots').children[i].hidden = hide
      if (!hide) found++
    })
    $('#entryList').classList.toggle('empty', !found)
    $('#entryList').scrollTop = 0
  }
  $('#findEntry').oninput = filterEntries
  $('#fleetTab').onclick = () => chooseTab('cars')
  $('#peopleTab').hidden = !!campus
  $('#peopleTab').onclick = () => chooseTab('people')
  $('#buildingTab').onclick = () => chooseTab(true)
  $('#landmarkTab').onclick = () => chooseTab(false)
  entries.forEach((e, i) => {
    const row = document.createElement('div')
    const dot = document.createElement('button')
    const label = e.twinDepth ? '入住登记 · 101–106 · 103–106 双人间' : e.residence ? '入住登记 · 101–104 · 两人间 / 三人间' :
      !campus && e.kind==='library' ? '一楼归架 · 二楼大堂 · 四楼自习' :
      e.studyDepth ? '观测数据 · 交流室 · 单人静室' : e.kind==='market' ? '库迪小站 · 鲜食 · 文具日用' :
      e.kind==='makers'?'图书馆 ⟷ 知味馆 · 海上风电实验' :
      e.kind==='maxwell'?'拿铁 · 甜品 · 校园卡点单' :
      e.kind==='canteen' ? '海鲜小炒 · 图书馆连廊' :
      programs[e.kind].slice(0, 2).filter(Boolean).join(' · ') + (e.gym ? ' · 台球 · 游泳 · 二楼篮球场' : '')
    const name = !campus && e.kind === 'medical' ? '校医院（医务楼）' : e.name
    row.innerHTML =
      '<button class="enter" title="直接进入' +
      name +
      '"><b><em>' +
      String(i + 1).padStart(2, '0') +
      '</em>' +
      name +
      '</b><span>' +
      label +
      '</span></button><button class="porch" title="前往' +
      name +
      '门口">门口</button>'
    dot.textContent = i + 1
    dot.title = name
    dot.dataset.building = e.id === zhihaiDoor.id ? e.id : e.kind
    placePin(dot, e.x, e.z)
    row.querySelector('.enter').onclick = dot.onclick = () => {
      atlas.close()
      visit(e, 'inside')
    }
    row.querySelector('.porch').onclick = () => {
      atlas.close()
      visit(e, 'outside')
    }
    row.onmouseenter = () => dot.classList.add('selected')
    row.onmouseleave = () => dot.classList.remove('selected')
    $('#entryList').append(row)
    $('#entryDots').append(dot)
  })
  $('#buildings').onclick = () => {
    chooseTab(true)
    atlas.showModal()
    last = ''
  }
  $('#map').onclick = $('#openMap').onclick = () => {
    chooseTab(false)
    atlas.showModal()
    document.querySelectorAll('#places span').forEach((span, i) => {
      const [, x, z] = stops[i]
      span.textContent = Math.round(Math.hypot(cx - x, cz - z)) + ' m'
    })
    last = ''
  }
  $('#help').onclick = () => $('#guide').showModal()
  document.querySelectorAll('dialog.panel').forEach((el) => {
    el.querySelector('.close').onclick = () => el.close()
    el.onclick = (e) => {
      if (e.target === el && !el.matches(':hover')) el.close()
    }
  })
  // Move only the button, keeping the actual arrival and highlighted goal
  // at their surveyed coordinates, even when the chart resizes on a phone.
  {
    const layers = campus ? ['#chart', '#dots', '#entryDots', '#fleetPins'] : ['#chart', '#dots']
    const observer = new ResizeObserver(() => {
      for (const id of layers) {
        const layer = $(id)
        const size = layer.parentElement.id === 'paper' ? $('#paper').clientWidth : $('#chart').clientWidth
        if (!size || layer.hidden) continue
        const pins = Array.from(layer.querySelectorAll('button:not([hidden])'), el => ({
          el, x: parseFloat(el.style.left) * size / 100, z: parseFloat(el.style.top) * size / 100,
          r: el.offsetWidth / 2, dx: 0, dz: 0,
        }))
        for (let pass = 0; pass < 12; pass++) {
          for (let i = 0; i < pins.length; i++) {
            const a = pins[i]
            for (const b of pins.slice(i + 1)) {
              const u = a.x + a.dx - b.x - b.dx, v = a.z + a.dz - b.z - b.dz
              const length = Math.hypot(u, v)
              const overlap = a.r + b.r + 1 - length
              if (overlap <= 0) continue
              const x = (length ? u / length : 1) * overlap / 2
              const z = (length ? v / length : 0) * overlap / 2
              a.dx += x
              a.dz += z
              b.dx -= x
              b.dz -= z
            }
            a.dx = Math.min(size - a.r - a.x, Math.max(a.r - a.x, a.dx))
            a.dz = Math.min(size - a.r - a.z, Math.max(a.r - a.z, a.dz))
          }
        }
        for (const {el, dx, dz} of pins) el.style.translate = dx + 'px ' + dz + 'px'
      }
    })
    for (const id of [...layers, '#paper']) observer.observe($(id))
  }
  let crewPins=null
  update.showCrew=pins=>{crewPins=pins;last=''}
  update.placePin = placePin
  update.mark = (point) => {
    if (goal?.x === point?.x && goal?.z === point?.z) return
    goal = point
    last = ''
    stops.forEach(([,x,z], i) => {
      const selected = !!goal && Math.hypot(x - goal.x, z - goal.z) < 3
      for (const parent of ['#dots', '#places'])
        $(parent).children[i].classList.toggle('objective', selected)
    })
  }
  update.drawBase = (canvas) => render(canvas, 0, 0, null, true)
  return update
}

function floorPlan(canvas, { e, x, z }, heading, deck) {
  const g = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height
  const upper = e.gym && gymUpstairs(x, z)
  const width = upper ? gym.half : e.half,
    depth = upper ? gym.back - gym.top : e.libraryLevel ? e.d : e.studyDepth || e.twinDepth || (e.hall || e.passage || width < 10 || e.kind==='canteen'&&e.openPlan ? e.d : 15.25)
  if (upper) z += gym.top
  const scale = Math.min((w - 58) / (width * 2), (h - 54) / depth)
  const roomPrograms = programs[e.kind]
  g.fillStyle = '#163148'
  g.fillRect(0, 0, w, h)
  g.save()
  g.translate(w / 2, h / 2 + (depth * scale) / 2)
  g.scale(scale, scale)
  g.fillStyle = '#d4e6e2'
  g.fillRect(-width, -depth, 2 * width, depth)
  g.fillStyle = '#43d0ac'
  g.fillRect(-1.24, -0.22, 2.48, 0.46)
  g.font = 'bold ' + 18 / scale + 'px Microsoft YaHei'
  g.textAlign = 'center'
  if(e.kind==='makers'){
    g.fillStyle='#154550'
    g.fillText('知味馆',0,-depth+4,7.7)
    g.fillStyle='#79c6be';g.fillRect(-4,-37,8,18)
    g.fillStyle='#153c47';g.fillText('海创',0,-26,7.7)
    g.fillText('图书馆',0,-2.6,7.7)
  }else if(e.libraryLevel){
    g.fillStyle='#15535e'
    g.fillText(e.libraryLevel===4?'四楼 · 自习室':'二楼 · 共享大堂',0,-10,18)
    g.fillText('电梯',-7.89,-3.2,4.3)
    if(e.libraryLevel===2)g.fillText('连廊',0,-16.2,6.3)
  }else if(e.kind==='oceanLab'||e.kind==='maxwell'){
    g.fillStyle='#195467'
    g.fillText(e.kind==='maxwell'?'点单吧台':'水下机器人',0,-10,11)
    g.fillText(e.kind==='maxwell'?'窗边座位':'智海楼',0,-4.8,9)
  }else if (upper) {
    const mid = gym.center + gym.top
    g.fillStyle = '#d29d6a'
    g.fillRect(-14.56, mid - 7.94, 29.12, 15.88)
    g.strokeStyle = '#fff6df'
    g.lineWidth = .22
    g.strokeRect(-14, mid - 7.5, 28, 15)
    g.fillStyle = '#fff6df'
    g.fillRect(-.11, mid - 7.5, .22, 15)
    g.beginPath()
    g.arc(0, mid, 1.8, 0, 2 * Math.PI)
    g.stroke()
    for (const side of [-1, 1]) {
      g.fillStyle = '#276187'
      g.fillRect(side * 11.1 - 2.9, mid - 2.45, 5.8, 4.9)
      g.fillStyle = '#fff6df'
      g.beginPath()
      g.arc(12.5 * side, mid, .56, 0, 2 * Math.PI)
      g.fill()
    }
    g.fillStyle = '#19435e'
    g.fillText('2F  篮球场', 0, mid - 10.3)
  } else if (e.hall) {
    g.fillStyle = '#4598b3'
    if (e.kind === 'round') {
      g.beginPath()
      g.arc(0, -depth / 2, 22.5, 0, 2 * Math.PI)
      g.fill()
    } else if (e.kind === 'coastal') {
      g.fillRect(-37.5, -19, 75, 2)
      g.fillRect(-28.5, -8.5, 25, 1)
      for (const a of [15, 23]) {
        g.beginPath()
        g.arc(a, -8.7, 1.85, 0, 2 * Math.PI)
        g.fill()
      }
    } else g.fillRect(-25, -depth / 2 - 7.5, 50, 15)
    g.fillStyle = e.kind === 'coastal' ? '#244864' : 'white'
    g.font = 'bold ' + 26 / scale + 'px Microsoft YaHei'
    g.fillText(roomPrograms[0], 0, -depth / 2 + 1, 2 * width - 6)
  } else if (e.residence) {
    for (const r of dormRooms(e.kind)) {
      const rear = r.capacity === 2
      const left = r.side < 0 ? -10.32 : 2.42
      g.fillStyle = rear ? '#e6ae72' : '#80bbb4'
      g.fillRect(left, rear ? r.z-1.47 : -11.7, 7.9, rear ? 2.94 : 6.8)
      g.fillStyle = '#eff8f3'
      if (rear) g.fillRect(r.side * 2.42 - .4, r.z-.82, .8, 1.64)
      else g.fillRect(r.x - 1.1, -5.24, 2.2, .69)
      g.fillStyle = '#112f43'
      g.fillText(r.number + ' · ' + r.capacity + '人', left + 3.95, rear ? r.z+.47 : -8, 7.35)
    }
    g.fillText('登记处', -7.9, -2.63, 4)
  } else if (['parcel','laundry','market'].includes(e.kind) || (e.openPlan && e.kind==='canteen')) {
    const zones = {
      market:[['冷柜', '库迪小站'],['食品','日用'],['收银','鲜果']],
      parcel:[['A 架','B 架'],['取件台','打包台']],
      laundry:[['洗衣机','烘干机'],['洗涤区','整理台']],
      canteen:[['餐饮窗口','面食小点'],['座位','座位'],['海鲜小炒','堂食区']]
    }[e.kind]
    const h=depth/zones.length
    zones.forEach((row,i)=>row.forEach((label,j)=>{
      const x=(j-.5)*(width+1.3),z=h*(i+.5)-depth
      g.fillStyle=i+j===1?'#dfb17a':'#7db9b7'
      g.fillRect(x-width/2+1,z-h/2+.65,width-2,h-1.3)
      g.fillStyle='#143448'
      g.fillText(label,x,z+.35,width-2.4)
    }))
  } else if (e.openPlan) {
    drawOpenPlan(g, e.kind, depth, roomPrograms)
  } else if (width > 10) {
    if (e.gym) {
      g.fillStyle = '#367b85'
      for (let i = 0; i < 12; i++) g.fillRect(-2.12, -gym.foot - .74 * i, 4.24, .4)
      g.fillStyle = '#153545'
      g.fillText('↑ 2F', 0, -13.9, 4)
    }
    for (const s of [-1, 1]) {
      if (e.gym) {
        g.fillStyle = s < 0 ? '#8ecfcb' : '#ecbe8a'
        g.fillRect(s * 10.8 - 8.3, -15, 16.6, 10)
        g.fillStyle = '#18394a'
        g.fillText(roomPrograms[+(s > 0)], s * 10.8, -12.1, 12)
        g.fillText(s>0?'游泳馆':'台球室',s*13.8,-1.73,8.5)
        const labels = s < 0 ? ['03','02','01'] : ['卧推','硬拉','划船','深蹲']
        labels.forEach((name,i)=>g.fillText(name,s*10.8+((i+.5)/labels.length-.5)*16,-7.8,3.6))
        continue
      }
      g.fillStyle = '#72acb4'
      g.fillRect(s * 6.4 - 4, -15, 8, 10)
      g.fillStyle = '#e2f0eb'
      g.fillRect(s * 6.4 - 1.18, -5.25, 2.36, 0.47)
      if (depth > 15.25 && !e.studyDepth) {
        g.fillStyle = '#284457'
        g.fillRect(s * 6.4 - 4.19, -depth, 8.38, depth - 15)
      }
      g.fillStyle = '#102f41'
      g.fillText(roomPrograms[+(s > 0)], s * 6.4, -9.5, 7.55)
    }
    if (e.studyDepth) {
      g.fillStyle='#e2b77c'
      g.fillRect(-5,-26,10,10)
      g.fillStyle='#142d41'
      g.fillText('交流室 · 自习',0,-20,9.5)
      g.fillText('静室',-7.7,-20,4)
      g.fillText('茶歇',7.7,-20,4)
    }
  } else {
    g.fillStyle = '#184459'
    g.fillText(roomPrograms[deck ? 1 : 0], 0, -depth + 0.94)
  }
  g.fillStyle = '#fff'
  g.fillText(upper ? '下楼' : '出口', 0, 21 / scale)
  g.translate(x, z)
  g.rotate(heading + e.rot)
  g.scale(1 / scale, 1 / scale)
  g.beginPath()
  g.moveTo(0, -20)
  g.lineTo(14, 14)
  g.lineTo(0, 7)
  g.lineTo(-14, 14)
  g.closePath()
  g.fillStyle = '#0074b5'
  g.fill()
  g.strokeStyle = 'white'
  g.lineWidth = 3
  g.stroke()
  g.restore()
}
