const icons = {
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
import { stops } from './locations.js'
export function setupMap(data, jump) {
  const atlas = $('#atlas'),
    mini = $('#locator'),
    big = $('#overview')
  let last = '',
    cx = 0,
    cz = 0
  function render(canvas, px, pz, heading, isBig) {
    const g = canvas.getContext('2d'),
      w = canvas.width,
      h = canvas.height
    const scale = isBig ? w / 902 : 1.76
    const ox = isBig ? 72 : px,
      oz = isBig ? -75 : pz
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
    path(data.boundary, '#e8ebdb')
    for (const a of data.green) path(a.points, '#b7d9b0')
    for (const a of data.water) path(a.points, '#86c6d9')
    for (const a of data.sports) path(a.points, '#d9aa8f')
    for (const a of data.roads) path(a.points, '#fafaf7', a.width + 2)
    for (const a of data.buildings) {
      path(a.points, '#c39482')
      path(a.points.concat([a.points[0]]), '#9e766720', 1)
    }
    g.fillStyle = '#fafaf7'
    g.fillRect(-31, 282, 57, 36)
    g.fillStyle = '#9aaba2'
    g.fillRect(-17, 286, 28, 6)
    if (!isBig) {
      g.fillStyle = '#39594d'
      g.font = 'bold 8px Microsoft YaHei'
      g.textAlign = 'center'
      for (const b of data.buildings) if (b.w > 39) g.fillText(b.name.replace('舟山校区', ''), b.x, b.z + 3)
    }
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
    g.restore()
    g.save()
    g.translate(38, 50)
    g.fillStyle = '#264c52'
    g.font = 'bold 20px Arial'
    g.textAlign = 'center'
    g.fillText('N', -9, -20)
    g.rotate((-data.meta.rotationDegrees * Math.PI) / 180)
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
  function update(x, z, heading, force = false) {
    const key = [Math.round(x * 2), Math.round(z * 2), Math.round(heading * 40)].join()
    if (last === key && !force) return
    last = key
    cx = x
    cz = z
    render(mini, x, z, heading, false)
    if (atlas.open) render(big, x, z, heading, true)
    const nearest = stops.map(([name, u, v]) => [name, Math.hypot(u - x, v - z)])
    for (const b of data.buildings)
      if (b.w > 22) nearest.push([b.name.replace('舟山校区', ''), Math.hypot(b.x - x, b.z - z)])
    if (Math.abs(x + 4) < 32 && z > 110 && z < 263) $('#place').textContent = '校园中轴'
    else $('#place').textContent = nearest.sort((a, b) => a[1] - b[1])[0][0]
  }
  stops.forEach(([name, x, z], i) => {
    const dot = document.createElement('button'),
      row = document.createElement('button')
    dot.style.left = 50 + (x - 72) / 9.02 + '%'
    dot.style.top = 50 + (z + 75) / 9.02 + '%'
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
  $('#map').onclick = $('#openMap').onclick = () => {
    atlas.showModal()
    document.querySelectorAll('#places span').forEach((span, i) => {
      const [, x, z] = stops[i]
      span.textContent = Math.round(Math.hypot(cx - x, cz - z)) + ' m'
    })
    last = ''
  }
  $('#help').onclick = () => $('#guide').showModal()
  document.querySelectorAll('dialog').forEach((el) => {
    el.querySelector('.close').onclick = () => el.close()
    el.onclick = (e) => {
      if (e.target === el && !el.matches(':hover')) el.close()
    }
  })
  return update
}
