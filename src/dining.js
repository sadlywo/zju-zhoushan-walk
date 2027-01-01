import { diningFloor } from './canteen.js'
import { diningScene } from './diningScene.js'
import { windows, tables, recipes, chooseDish, diningSpot } from './canteenPlan.js'
import './dining.css'

const exchanges = [
  ['这道菜怎么吃？', '带鱼趁热吃，拌点米饭。沙蛤蘸一点醋就很鲜。', '下次一起点两个菜，咱俩换着尝。'],
  ['下午去哪儿？', '我去惠民桥码头找林老师，要不要去紫金港号看看？', '好呀。去码头要先找到林老师，我们在栈桥上集合。'],
  ['你最近在忙什么？', '我们在整理海上实习数据。吃完去东海实验室自习吧。', '我先去占个位置，长桌旁边见。'],
  ['饭后去散步吗？', '去操场走一圈吧。总能碰到那三个手挽手的同学。', '好呀，我们在跑道边等你。'],
]

const money = (items) => items.reduce((sum, item) => sum + item.price, 0)
function button(op, text, style = '', other = '') {
  return '<button type="button" data-dine="' + op + '" class="' + style + '" ' + other + '>' + text + '</button>'
}

import { yuan } from './studentLife.js'

export function createDining({ student, walker, entries, end, onExit, notify, getOutfit }) {
  const entry = entries.find((e) => e.kind === 'canteen')
  const floor = diningFloor(entry)
  if (!floor) return
  const world = diningScene(floor, walker, getOutfit)
  const exit = end ?? onExit
  const root = document.createElement('section')
  root.id = 'dining'
  root.hidden = true
  root.setAttribute('aria-label', '知味馆就餐')
  root.innerHTML =
    '<div class="mealTop"><div><strong>知味馆</strong> <span>舟山校区　/　一楼</span></div>' +
    button('leave', '离开　×') +
    '</div><div class="mealBox"></div>'
  document.body.append(root)
  const box = root.querySelector('.mealBox')
  let pack,
    offered,
    cart = [],
    stall = 0,
    table = 0,
    mode = '',
    bites = 0,
    time = 0,
    bite = 0,
    topic = 0,
    conversation = 0
  let camera,
    originalFov,
    closeup = false
  let tickets = 0
  function spot(room) {
    if (mode || room?.e !== entry) return
    offered = diningSpot(room.x, room.z)
    return offered
  }
  function start() {
    if (mode) return
    table = offered?.table ?? 0
    if (!tables[table][2]) table = 0
    stall = offered?.stall ?? 0
    time = bites = bite = conversation = 0
    cart = []
    topic = table % exchanges.length
    closeup = false
    world.start(table)
    mode = 'order'
    menu()
  }
  function stop() {
    if (!mode) return
    world.stop()
    if (camera) {
      camera.fov = originalFov
      camera.updateProjectionMatrix()
    }
    if (pack?.left) notify?.('剩余餐食已打包 · 按 Z 查看餐袋')
    pack=null
    if (bites === 3) notify?.('光盘行动 · 用餐完成')
    mode = ''
    offered = camera = null
    root.hidden = true
    box.replaceChildren()
  }
  function present(content) {
    root.hidden = false
    root.dataset.stage = mode
    box.innerHTML = content
  }
  function menu() {
    const current = windows[stall]
    const list = recipes.filter((recipe) => recipe.index === stall)
    const selected = cart.findLast((d) => d.index === stall)
    world.setWindow(stall, selected?.shape)
    const nav = windows
      .map((w, i) => button('stall', w.name, '', 'data-window="' + i + '" aria-pressed="' + (i === stall) + '"'))
      .join('')
    const goods = list
      .map((item) => {
        const added = cart.includes(item)
        return button(
          'pick',
          '<span><b>' +
            item.name +
            '</b><small>' +
            item.detail +
            '</small></span><span>¥ ' +
            item.price +
            '</span><i>' +
            (added ? '✓' : '+') +
            '</i>',
          'mealOption',
          'data-dish="' + item.id + '" aria-pressed="' + added + '"',
        )
      })
      .join('')
    const ticket = cart
      .map((g) =>
        button('pick', g.name + ' ×', 'mealChip', 'data-remove="' + g.id + '" aria-label="去掉' + g.name + '"'),
      )
      .join('')
    present(
      '<div class="mealNav">' +
        nav +
        '</div><div class="mealItems"><div class="mealHead"><h2>' +
        current.name +
        '</h2><small>' +
        current.tag +
        '</small></div>' +
        goods +
        '</div><div class="mealTicket">' +
        (ticket || '可跨窗口单点，最多三样') +
        '</div><div class="mealPay"><div>¥ ' +
        money(cart) +
        ' <small>余额 '+yuan(student.s.cash)+'</small></div>' +
        button('order', !cart.length?'请选择菜品':student.s.bag.length>=8?'餐袋已满':money(cart)*100>student.s.cash?'余额不足':'下单就餐　→', 'mealGo', cart.length&&student.s.bag.length<8&&money(cart)*100<=student.s.cash ? '' : 'disabled') +
        '</div>',
    )
  }
  function order() {
    if (mode !== 'order' || !cart.length) return
    pack=student.purchase('meal',cart.map(d=>d.name).join(' · '),money(cart),18+18*cart.length)
    if(!pack)return
    tickets++
    mode = 'cook'
    time = 0
    world.setWindow(cart[0].index, cart[0].shape)
    world.cook()
    present(
      '<small>' +
        windows[cart[0].index].name +
        '　/　取餐号 ' +
        String(tickets).padStart(3, '0') +
        '</small><h2>正在备餐</h2><p>' +
        cart.map((d) => d.name).join('　') +
        '</p><progress value="0" max="1.8"></progress>',
    )
  }
  function tableCard() {
    const name = tables[table][2]
    const [first, answer, reply] = exchanges[topic]
    const detail =
      topic === 0 && cart[0].index !== 0
        ? '你这份' + cart[0].name + '看起来不错。我最喜欢海鲜窗口的葱油沙蛤，想不想下次一起试试？'
        : answer
    const text =
      conversation === 1
        ? detail
        : conversation === 2
          ? reply
          : bites === 3
            ? '吃饱了！记得把托盘送到门口的回收台。'
            : bites === 2
              ? '这顿饭真不错。吃完再去湖边走走吧。'
              : bites === 1
                ? '你点的' + cart[0].name + '看着真不错。'
                : '这里有空位，坐！我刚才还在想，今天能遇见谁呢。'
    const say = conversation === 1 ? '一起吧！' : conversation === 2 ? '换个话题' : first
    const title = bites === 3 ? '用餐完成' : '同桌用餐'
    present(
      '<div class="mealHead"><h2>' +
        title +
        '</h2>' +
        button('camera', closeup ? '看同桌' : '看餐盘') +
        '</div><p class="mealReceipt">' +
        cart.map((d) => d.name).join(' · ') +
        '　¥ ' +
        money(cart) +
        '　饱腹 '+Math.round(student.s.food)+'</p><div class="mealTalk" aria-live="polite">' +
        (conversation ? '<small>我　' + (conversation === 1 ? first : '一起吧！') + '</small>' : '') +
        '<p><b>' +
        name +
        '</b>　' +
        text +
        '</p></div>' +
        '<div class="mealActions">' +
        button('chat', say) +
        (bites < 3 ? button('eat', '吃一口　' + bites + '/3', 'mealGo') : button('leave', '收好餐盘　→', 'mealGo')) +
        '</div>',
    )
  }
  function choose(op, node) {
    if (op === 'leave') return exit()
    if (mode === 'order') {
      if (op === 'order') return order()
      if (op === 'stall') {
        stall = Number(node.dataset.window)
        menu()
      }
      if (op === 'pick') {
        const next = chooseDish(cart, node.dataset.dish ?? node.dataset.remove)
        if (next === cart) {
          box.querySelector('.mealTicket').setAttribute('data-full', '')
          return
        }
        cart = next
        menu()
      }
    } else if (mode === 'eat') {
      if (op === 'camera') closeup = !closeup
      if (op === 'chat') {
        conversation = (conversation + 1) % 3
        if (!conversation) topic = (topic + 1) % exchanges.length
      }
      if (op === 'eat' && bites < 3 && !bite) bite = 0.001
      tableCard()
      if (bite) box.querySelector('[data-dine="eat"]').disabled = true
    }
  }
  root.onclick = (e) => {
    const btn = e.target.closest('button[data-dine]')
    if (btn) choose(btn.dataset.dine, btn)
  }
  function key(e) {
    if (e.code === 'Escape' || e.code === 'KeyE') return false
    if (e.repeat) return true
    if (e.code === 'Enter' || e.code === 'Space') {
      if (document.activeElement?.closest('#dining button')) return true
      e.preventDefault()
      choose(mode === 'eat' ? (bites === 3 ? 'leave' : 'eat') : 'order')
    }
    if (e.code === 'KeyG' && mode === 'eat') choose('chat')
    if (mode === 'order' && /^Digit[1-4]$/.test(e.code))
      box.querySelectorAll('[data-dish]')[Number(e.code.at(-1)) - 1]?.click()
    return true
  }
  function update(dt, lens) {
    if (!mode) return
    if (!camera) {
      camera = lens
      originalFov = lens.fov
    }
    time += dt
    if (mode === 'cook') {
      box.querySelector('progress').value = time
      if (time >= 1.8) {
        mode = 'eat'
        time = 0
        world.sit(cart)
        tableCard()
      }
    }
    if (bite > 0) {
      bite += dt / 1.73
      if (bite >= 1) {
        student.eat(pack)
        bites++
        bite = conversation = 0
        tableCard()
      }
    }
    world.update(dt, true, bite, 1 - (bites + (bite > 0.55 ? 1 : 0)) / 3, conversation > 0)
    world.camera(lens, closeup)
  }
  return { spot, start, stop, key, update }
}
