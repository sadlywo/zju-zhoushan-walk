import { stock, shelves, wardrobeBook } from './wardrobeBook.js'
import { createDriver } from './driverPose.js'
import './wardrobe.css'

const price = (cents) => '¥' + (cents / 100).toFixed(2).replace(/\.00$/, '')
const btn = (op, text, cls = '') => '<button data-dress="' + op + '" class="' + cls + '">' + text + '</button>'
export function createWardrobe(options) {
  const { student, spawn, phone } = options
  const book = wardrobeBook(student)
  const driver = createDriver(options)
  const windowView = document.createElement('dialog')
  windowView.id = 'wardrobe'
  windowView.setAttribute('aria-label', '校园衣橱')
  windowView.innerHTML =
    '<div class="wdTitle"><div><small>舟山校区　 /　 试衣间</small><h2>校园衣橱</h2></div><b></b>' +
    btn('close', '关闭') +
    '</div>' +
    '<div class="wdSplit"><div class="wdModel"><span>拖动旋转</span>' +
    btn('size', '全身') +
    '</div>' +
    '<div class="wdStore"><div class="wdKinds"></div><div class="wdItems"></div><div class="wdBuy"></div>' +
    '<div class="wdStatus" role="status"></div></div></div>'
  document.body.append(windowView)
  const $ = (s) => windowView.querySelector(s)
  const canvas = document.getElementById('preview'),
    place = document.createComment('试衣预览')
  let kind = 'top',
    trial,
    full = false,
    raf,
    notice = '',
    last
  const current = () => book.wear[kind] || 'standard'
  const draw = (now) => {
    if (!windowView.open) return
    spawn.viewer.draw(Math.min(0.1, (now - last) / 1000))
    last = now
    raf = requestAnimationFrame(draw)
  }
  function render() {
    const o = spawn.outfit
    const [id, label, cost] = stock[kind].find((item) => item[0] === trial)
    const carry = kind === 'bag' || o.pack
    const same = trial === current() && carry === o.pack
    const owned = book.has(kind, trial)
    spawn.viewer.show(o.look, o.face, !full && kind === 'hair', o.build, carry, { ...book.wear, [kind]: trial })
    $('.wdTitle b').textContent = '校园卡　' + price(student.s.cash)
    $('.wdKinds').innerHTML = Object.entries(shelves)
      .map(([k, name]) => btn(k, name, k === kind ? 'picked' : ''))
      .join('')
    $('.wdItems').innerHTML = stock[kind]
      .map(([v, title, amount, a, b]) => {
        const worn = current() === v && (kind !== 'bag' || o.pack)
        return btn(
          'item-' + v,
          '<i style="--base:' +
            a +
            ';--edge:' +
            b +
            '"></i><span>' +
            title +
            '</span><small>' +
            (worn ? '使用中' : book.has(kind, v) ? '已拥有' : '¥' + amount) +
            '</small>',
          v === trial ? 'picked' : '',
        )
      })
      .join('')
    $('.wdBuy').innerHTML =
      '<div><b>' +
      label +
      '</b><small>' +
      (owned ? '已拥有' : '购买后永久解锁') +
      '</small></div>' +
      (kind === 'bag' && o.pack ? btn('off', '卸下') : '') +
      (same ? '<strong>使用中</strong>' : btn('apply', owned ? '穿戴' : '购买并穿戴 ¥' + cost, 'wdCommit'))
    $('.wdStatus').textContent =
      notice || (book.canSave ? '可免费试穿，购买后从校园卡扣款。' : '浏览器存储不可用，关闭后进度会丢失。')
    $('[data-dress=size]').textContent = full ? '细看' : '全身'
  }
  function select(key) {
    kind = key
    trial = current()
    notice = ''
    full = false
    spawn.viewer.frame(kind)
    $('.wdItems').scrollTop = 0
    render()
  }
  function open() {
    if (windowView.open || document.querySelector('dialog[open]')) return
    if (book.canSave) book.sync()
    canvas.replaceWith(place)
    $('.wdModel').append(canvas)
    windowView.showModal()
    spawn.viewer.reset()
    select(kind)
    last = performance.now()
    draw(last)
  }
  windowView.onclick = (e) => {
    const op = e.target.closest('button')?.dataset.dress
    if (!op) return
    if (op === 'close') return windowView.close()
    if (Object.hasOwn(stock, op)) return select(op)
    notice = ''
    if (op.startsWith('item-')) trial = op.slice(5)
    else if (op === 'apply') {
      if (book.equip(kind, trial)) {
        spawn.setWear(book.wear, kind === 'bag' || spawn.outfit.pack)
        notice = book.canSave ? '已保存这套搭配。' : '已穿戴，当前浏览器无法保存。'
      } else notice = '余额不足。可到图书馆归架赚取报酬。'
    } else if (op === 'off') {
      spawn.setWear(book.wear, false)
      notice = '已卸下背包。'
    } else if (op === 'size') {
      full = !full
      spawn.viewer.frame(full ? '' : kind)
    }
    render()
  }
  windowView.onkeydown = (e) => e.stopPropagation()
  windowView.onclose = () => {
    cancelAnimationFrame(raf)
    place.replaceWith(canvas)
    spawn.viewer.reset()
  }
  phone.register('wardrobe', '校园衣橱', 'profile', open)
  return { open, ...driver }
}
