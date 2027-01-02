import { fronts, stamp } from './islandTime.js'
import { icon } from './ui.js'
import { yuan } from './studentLife.js'
import './islandPhone.css'

const glyph =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18.5h4M11 5h2"/></svg>'
const marks = {
  graduate: 'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7',
  chat: 'M21 11a9 8 0 0 1-12 7l-6 2 1-5a9 8 0 1 1 17-4ZM7 10h10M7 13h7',
  mask: 'M2 8q10-4 20 0v6q-4 6-8 0l-2-3-2 3q-4 6-8 0zM2 8V3M7 17v2q-4 3-5-1',
  rover: 'M5 7h14v10H5zM9 4h6M2 5v14M22 5v14M8 20h8M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  catch: 'M3 9q7-8 15 2l4-3v9l-4-3Q10 24 2 12zM7 10v2M11 7q4 6 0 11',
  cash: 'M2 6h19v14H2zM3 6l14-4v4m4 5h-6v4h6',
  tasks: 'M12 6h10m-10 6h10m-10 6h10M2 5l2 2 4-4M2 11l2 2 4-4M2 17l2 2 4-4',
  book: 'M2 4q6-2 10 1 4-3 10-1v16q-5-2-10-1-5-1-10 1zM12 5v14',
  card: 'M2 5h20v14H2zM2 10h20M6 15h3',
  cloud: 'M5 18a4 4 0 1 1 1-8 6 6 0 0 1 12 1 3.6 3.6 0 1 1 0 7z',
  tune: 'M3 6h8m4 0h6m-18 6h4m4 0h10m-18 6h11m4 0h3M11 4v4h4V4zM7 10v4h4v-4zM14 16v4h4v-4z',
  album: 'M3 4h18v16H3zM3 17l7-7 6 6 3-3 2 2m-5-7h1',
}
const sym = (n) =>
  marks[n] ? '<svg viewBox="0 0 24 24" fill="none"><path d="' + marks[n] + '"/></svg>' : icon(n)
const qnames = ['省电', '均衡', '高清', '极致']
const albumKey = 'zs.photos.1'
const groups = [
  ['校园', ['career', 'semester', 'events', 'research', 'map', 'explore', 'tasks']],
  ['联机', ['crew', 'contracts', 'friends', 'contacts', 'feed']],
  ['海洋', ['ocean', 'tide', 'dive', 'rov', 'angling']],
  ['生活', ['myDorm', 'life', 'card', 'wallet', 'personal', 'wardrobe', 'delivery', 'garage']],
  ['工具', ['cloudSave', 'weather', 'photo', 'album', 'screen', 'immersive']],
]
const quick = ['map', 'career', 'explore', 'crew', 'contracts', 'ocean', 'cloudSave', 'semester']
const synonyms = {
  explore: '教学楼 楼梯 电梯 食堂 宿舍 阳台 图书馆 智海楼 东海实验室 商业街 惠民桥 码头 公路',
  career: '大学 毕业 学期 校历',
  semester: '考试 课程 学期',
  crew: '组队 房间 邀请',
  contracts: '合作 任务',
  tide: '滩涂 潮汐',
  ocean: '沉船 探险',
  angling: '钓鱼 鱼获',
  rov: '遥控 潜艇',
  card: '背包 睡觉 成就 自习',
  myDorm: '宿舍 装修 家具',
  personal: '脸型 外观',
  wardrobe: '换装 衣服',
  garage: '汽车 超跑',
  delivery: '配送 跑腿',
  cloudSave: '备份 恢复 账号 同步',
  screen: '画质 设置',
  weather: '时间 季节',
}
const winterNames = { drizzle: '小雪', rain: '大雪', storm: '暴风雪' }
export function createIslandPhone({
  hud,
  clock,
  card,
  changeWorld,
  setQuality,
  quality,
  notify,
  photo,
  immersive,
  zoom,
  canUse,
  onLook,
  enterCamera,
  season = () => null,
}) {
  const $ = (s) => document.querySelector(s)
  const toggle = document.createElement('button')
  toggle.id = 'pocket'
  toggle.title = '校园手机（Tab）'
  toggle.setAttribute('aria-label', '校园手机')
  toggle.innerHTML = glyph + '<span>手机</span>'
  $('.tools').prepend(toggle)
  const modal = document.createElement('dialog')
  modal.id = 'islandPhone'
  modal.setAttribute('aria-label', '舟山校园手机')
  document.body.append(modal)
  const cam = document.createElement('div')
  cam.id = 'photoFrame'
  cam.hidden = true
  cam.innerHTML =
    '<div><button data-lens="back">返回</button><button data-lens="zoom">1×</button><button data-lens="snap" aria-label="拍摄">' +
    icon('camera') +
    '</button><button data-lens="album">相册</button></div>'
  document.body.append(cam)
  let page = 'home',
    album = [],
    lens = 1
  try {
    album = JSON.parse(localStorage.getItem(albumKey))
      .filter((p) => p.img?.startsWith('data:image/jpeg;base64,'))
      .slice(0, 12)
  } catch {}
  const apps = new Map()
  function register(id, title, symbol, run, shade) {
    apps.set(id, { title, symbol, run, shade })
  }
  const click = (id) => () => $('#' + id).click()
  register('map', '地图', 'map', click('map'))
  register('card', '校园卡', 'card', () => card.open())
  register('wallet', '钱包', 'cash', () => card.open(1))
  register('tasks', '委托', 'tasks', click('missionHub'))
  register('life', '生活手账', 'book', click('lifeToggle'))
  register('crew', '联机', 'wave', click('crewToggle'))
  register('personal', '造型', 'profile', click('personal'))
  register('weather', '天气', 'cloud', () => draw('weather'))
  register('photo', '相机', 'camera', cameraOn)
  register('album', '相册', 'album', () => draw('album'))
  register('immersive', '沉浸漫游', 'eye', immersive)
  register('screen', '显示设置', 'tune', () => draw('screen'))
  function cameraOn() {
    if (!canUse()) return notify('请回到漫游画面再拍摄')
    enterCamera()
    lens = 1
    cam.querySelector('[data-lens=zoom]').textContent = '1×'
    document.body.classList.add('framing')
    cam.hidden = false
  }
  function cameraOff() {
    zoom(1)
    document.body.classList.remove('framing')
    cam.hidden = true
  }
  cam.onclick = (e) => {
    const op = e.target.closest('button')?.dataset.lens
    if (op === 'snap') return photo(false)
    if (op === 'zoom') {
      lens = lens === 1 ? 1.7 : lens === 1.7 ? 3 : 1
      zoom(lens)
      e.target.textContent = lens + '×'
      return
    }
    if (!op) return
    cameraOff()
    if (op === 'album') open('album')
  }
  const option = (type, key, title, checked) =>
    '<button data-' + type + '="' + key + '" aria-pressed="' + !!checked + '">' + title + '</button>'
  function directory() {
    const tools = document.createElement('div')
    tools.className = 'phBrowse'
    tools.innerHTML =
      '<input type="search" aria-label="搜索应用" placeholder="搜索应用或功能" autocomplete="off" enterkeyhint="search">' +
      '<div class="phCategories" role="group" aria-label="应用分类">' +
      ['全部', ...groups.map(([name]) => name)]
        .map((name) => '<button type="button" data-group="' + name + '">' + name + '</button>')
        .join('') +
      '</div>'
    const main = modal.querySelector('main')
    main.before(tools)
    const area = main.querySelector('.phDirectory'),
      input = tools.querySelector('input')
    const banner = main.querySelector('.phBanner')
    const known = new Set(groups.flatMap(([, ids]) => ids))
    const other = [...apps.keys()].filter((id) => !known.has(id))
    const palette = ['#19665e', '#205675', '#ae5a39', '#506097', '#906828', '#2c706f']
    const indexed = [...apps.keys()]
    let category = '全部'
    function render() {
      const q = input.value.trim().toLowerCase()
      const all = category === '全部'
      banner.hidden = !all || !!q
      tools
        .querySelectorAll('button')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === category)))
      area.replaceChildren()
      const printed = new Set()
      function section(label, ids) {
        const grid = document.createElement('div')
        grid.className = 'phApps'
        for (const id of ids) {
          const app = apps.get(id)
          if (!app || printed.has(id)) continue
          const name = [app.title, id, label, synonyms[id]].join(' ').toLowerCase()
          if (q && !q.split(/\s+/).every((part) => name.includes(part))) continue
          const tile = document.createElement('button')
          tile.dataset.app = id
          const mark = document.createElement('i')
          mark.style.background = app.shade || palette[indexed.indexOf(id) % palette.length]
          mark.innerHTML = sym(app.symbol)
          mark.setAttribute('aria-hidden', 'true')
          tile.append(mark, document.createTextNode(app.title))
          grid.append(tile)
          printed.add(id)
        }
        if (!grid.childElementCount) return
        const heading = document.createElement('h3')
        heading.textContent = label
        area.append(heading, grid)
      }
      if (all && !q) section('快速入口', quick)
      for (const [label, ids] of groups)
        if (all || category === label) section(label, label === '工具' ? [...ids, ...other] : ids)
      if (!printed.size)
        area.innerHTML =
          '<p role="status">没有匹配的应用。试试更短的关键词。</p><button class="phPrimary" data-group="全部">显示全部</button>'
      main.scrollTop = 0
    }
    function select(name) {
      category = name
      input.value = ''
      input.blur()
      render()
    }
    tools.onclick = (e) => {
      const name = e.target.closest('[data-group]')?.dataset.group
      if (name) select(name)
    }
    area.onclick = (e) => {
      if (e.target.closest('[data-group]')) select('全部')
    }
    input.oninput = () => {
      category = '全部'
      render()
    }
    input.onkeydown = (e) => {
      if (e.isComposing) return
      if (e.key === 'Escape' && input.value) {
        e.preventDefault()
        select('全部')
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        const results = area.querySelectorAll('[data-app]')
        if (results.length === 1) results[0].click()
        else results[0]?.focus()
      }
    }
    render()
  }
  function draw(next) {
    const s = clock.s
    page = next
    const title = apps.get(next)?.title || '舟山校园'
    let body = ''
    if (next === 'home') {
      body =
        '<div class="phBanner"><div><b>' +
        stamp(s.hour) +
        '</b><small>校园日 ' +
        card.model.s.day +
        '　·　' +
        s.label +
        '</small></div><button data-app="wallet">校园余额<strong>' +
        yuan(card.model.s.cash) +
        '</strong></button></div><section class="phDirectory" aria-label="应用列表"></section>'
    } else if (next === 'weather') {
      body =
        '<div class="phBanner"><div><b>' +
        stamp(s.hour) +
        '</b><small>舟山　·　' +
        s.label +
        '</small></div>' +
        sym(s.cloud > 0.5 ? 'cloud' : s.phase === 'night' ? 'moon' : 'sun') +
        '</div>' +
        '<h3>岛上天气</h3><div class="phGrid">' +
        Object.entries({ auto: ['自动变化'], ...fronts })
          .map(([k, v]) =>
            option('weather', k, season() === 'winter' ? (winterNames[k] ?? v[0]) : v[0], s.weather === k),
          )
          .join('') +
        '</div>' +
        '<h3>时段</h3><div class="phGrid">' +
        [
          [6, '日出'],
          [10, '上午'],
          [14, '午后'],
          [18, '黄昏'],
          [21, '夜晚'],
        ]
          .map(([h, n]) => option('hour', h, n, Math.floor(s.hour) === h))
          .join('') +
        '</div>' +
        '<h3>时钟</h3><div class="phGrid">' +
        [
          [0, '固定'],
          [1, '正常'],
          [3, '快进'],
        ]
          .map(([k, n]) => option('speed', k, n, k === s.speed))
          .join('') +
        '</div><p>正常速度下，40 秒相当于校园中的一小时。回寝室睡觉后才会结算当天的学习与运动。天气为游戏模拟。</p>'
    } else if (next === 'screen') {
      body =
        '<h3>画面精细度</h3><div class="phGrid">' +
        qnames.map((n, i) => option('quality', i, n, i === quality())).join('') +
        '</div>' +
        '<p>按设备性能动态调整渲染分辨率。档位决定像素上限、阴影、草木、水面与街景范围。</p><h3>快捷操作</h3><div class="phGrid"><button data-app="immersive">沉浸漫游</button><button data-app="full">切换全屏</button><button data-app="help">操作指南</button></div>'
    } else if (next === 'album') {
      body =
        '<h3>我的校园　' +
        album.length +
        ' / 12</h3><section class="phAlbum"></section><p>本机保留最近 12 张缩略图。点击照片保存副本，按 P 可直接下载原图。</p><button class="phPrimary" data-app="photo">去拍摄</button>'
    }
    modal.innerHTML =
      '<header><button data-app="' +
      (page === 'home' ? 'help' : 'home') +
      '">' +
      (page === 'home' ? icon('help') : '‹') +
      '</button><b>' +
      title +
      '</b><button data-app="exit" aria-label="关闭手机">×</button></header><main>' +
      body +
      '</main>'
    if (next === 'home') directory()
    if (next === 'album')
      for (const shot of album) {
        const a = document.createElement('a'),
          image = document.createElement('img')
        image.src = shot.img
        a.href = shot.img
        a.download = shot.name + '.jpg'
        a.append(image, document.createTextNode(shot.name))
        modal.querySelector('section').append(a)
      }
  }
  function open(to = 'home') {
    if (!canUse()) return
    draw(to)
    modal.showModal()
    onLook(true)
  }
  toggle.onclick = () => open()
  modal.addEventListener('close', () => onLook(false))
  modal.onkeydown = (e) => {
    if (e.code === 'Tab' && !e.shiftKey && e.target === modal) {
      e.preventDefault()
      modal.close()
    }
    e.stopPropagation()
  }
  modal.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const { app, hour, speed, weather, quality: q } = b.dataset
    if (q !== undefined) {
      setQuality(+q)
      return draw('screen')
    }
    if (hour || speed || weather) {
      changeWorld({ hour: Number(hour), speed: Number(speed), weather })
      return draw('weather')
    }
    if (!app) return
    if (['weather', 'screen', 'home', 'album'].includes(app)) return draw(app)
    modal.close()
    onLook(false)
    if (app === 'exit') return
    if (['help', 'full'].includes(app)) return click(app)()
    apps.get(app)?.run()
  }
  function capture(canvas, place) {
    const t = document.createElement('canvas')
    const scale = Math.min(1, 570 / Math.max(canvas.width, canvas.height))
    t.width = Math.round(canvas.width * scale)
    t.height = Math.round(canvas.height * scale)
    t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height)
    album.unshift({
      name: place + ' · ' + stamp(clock.s.hour) + ' ' + clock.s.label,
      img: t.toDataURL('image/jpeg', 0.83),
    })
    if (album.length > 12) album.pop()
    try {
      localStorage.setItem(albumKey, JSON.stringify(album))
    } catch {
      notify('存储空间不足，相册仅在本次漫游中保留')
    }
    if (!cam.hidden) {
      cam.animate([{ background: '#fffc' }, { background: 'transparent' }], { duration: 350 })
      cam.querySelector('[data-lens=album]').textContent = '相册 ' + album.length
    }
  }
  function key(e) {
    if (!cam.hidden) {
      if (['Escape', 'Tab', 'KeyH'].includes(e.code)) {
        cameraOff()
        return true
      }
      if (['Enter', 'Space'].includes(e.code)) {
        if (!e.repeat) photo(false)
        return true
      }
      if (
        ![
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'KeyP',
          'ShiftLeft',
          'ShiftRight',
          'ArrowLeft',
          'ArrowUp',
          'ArrowRight',
          'ArrowDown',
        ].includes(e.code)
      )
        return true
    }
    if (e.code === 'Tab' && !modal.open && canUse()) {
      open()
      return true
    }
    return false
  }
  return {
    open,
    register,
    key,
    capture,
    get framing() {
      return !cam.hidden
    },
  }
}
