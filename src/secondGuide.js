import { PI } from './kit.js'
import { worldPoint, quayAngle } from './harbor.js'
import { dormRoomAt, dormRooms } from './dorms.js'
import { shops, shopEntry } from './secondDistrict.js'
import { rise } from './secondInteriors.js'

export const chartData = [
  ['东海潮汐', '月球和太阳的引潮力使海面周期变化。主要太阴半日分潮 M₂ 的周期约 12 小时 25 分钟。'],
  ['近岸光学', '测量透射光时，先记录空白参比，再测样品。透过率 T 是样品光强和空白光强的比值。'],
  ['港湾与航标', '港内靠泊时，用缆绳约束船体前后、横向位移。船舷的护舷缓冲船和码头之间的接触。'],
]
const sample = [63, 42, 75, 28]

export function createGuide({
  student,
  notify,
  visit,
  setPosition,
  phone,
  buildings,
  towers,
  previous,
  goSuite,
  liftPoint,
  entries,
}) {
  const dialog = document.createElement('dialog')
  dialog.id = 'shoreGuide'
  dialog.setAttribute('aria-labelledby', 'shoreTitle')
  const sheet = document.createElement('style')
  sheet.textContent = `
    #shoreGuide{width:min(398px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 44px);
      margin:auto;padding:0;border:0;border-radius:20px;overflow:auto;background:#f6f5ef;color:#193b42;
      box-shadow:0 16px 70px #071d2d70;overscroll-behavior:contain}
    #shoreGuide::backdrop{background:#051d2759}
    #shoreGuide header{position:relative;inset:auto;display:block;padding:18px 52px 18px 21px;
      background:linear-gradient(127deg,#10434a,#18635f);color:white}
    #shoreGuide small{color:#f4cc85;font-weight:600;font-size:11px;letter-spacing:2px}
    #shoreGuide h2{font:bold 20px/1.35 "Microsoft YaHei",sans-serif;margin:6px 0 0}
    #shoreGuide p{margin:14px 20px 0;font:14px/1.68 "Microsoft YaHei",sans-serif}
    #shoreGuide section{display:grid;gap:7px;padding:16px 17px 20px}
    #shoreGuide button{display:flex;align-items:center;text-align:left;justify-content:space-between;
      width:100%;height:auto;min-height:45px;font:600 14px/1.45 "Microsoft YaHei",sans-serif;
      padding:10px 14px;border-radius:11px;color:#15474b;border:1px solid #cadad3;background:white;cursor:pointer}
    #shoreGuide button:focus-visible,#shoreGuide button:hover{background:#e0f2ed;outline:2px solid #519e96}
    #shoreGuide button b{font-size:12px;color:#326e69;margin-left:9px;flex-shrink:0}
    #shoreGuide header button{position:absolute;top:17px;right:14px;font:24px/1 sans-serif;color:white;
      justify-content:center;background:#ffffff17;padding:0;width:36px;height:36px;min-height:36px;border:none}
    #shoreGuide header button:hover{background:#ffffff32}
    #shoreGuide progress{display:block;width:100%;accent-color:#1a7768;margin:12px 0 0}
  `
  document.head.append(sheet)
  document.body.append(dialog)
  let timer,
    read,
    bathed = 0
  const records = new Map(),
    locker = new Map()
  function panel(context, title, description, buttons) {
    clearInterval(timer)
    document.exitPointerLock?.()
    dialog.innerHTML =
      '<header><small>' +
      context +
      '</small><h2 id="shoreTitle">' +
      title +
      '</h2><button aria-label="关闭">×</button></header>'
    const p = document.createElement('p')
    p.textContent = description
    dialog.append(p)
    dialog.querySelector('button').onclick = () => dialog.close()
    const list = document.createElement('section')
    dialog.append(list)
    for (const [text, fn, hint] of buttons) {
      const btn = document.createElement('button')
      btn.textContent = text
      const note = document.createElement('b')
      note.textContent = hint || '→'
      btn.append(note)
      btn.onclick = () => {
        if (!dialog.open) return
        dialog.close()
        fn()
      }
      list.append(btn)
    }
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    return p
  }
  function open() {
    const room = previous()
    const bedroom = room?.e.residence && dormRoomAt(room.e.kind, room.x, room.z)
    panel('舟山  /  EXPLORER', '楼宇与街区', '可步行探索，也可以选一处直接前往。到电梯口可选择步行楼梯。', [
      ...(bedroom ? [['独卫与生活阳台', () => goSuite(room.e, bedroom), bedroom.number]] : []),
      ...buildings.map((e) => [e.name, () => lift(towers.get(e), -1), storeyCount(e)]),
      ['寝室生活区', dorm, '独卫 · 阳台'],
      [
        '知味馆',
        () =>
          visit(
            entries.find((e) => e.kind === 'canteen'),
            'left',
          ),
        '点餐 · 回收',
      ],
      ['海天大道 · 商业街', market, '餐厅 · 便利店'],
      ['滨海公路 · 西码头', quay, '港口导览'],
    ])
  }
  function storeyCount(e) {
    return towers.get(e).names.length + ' 层'
  }
  function floor(tower, index) {
    const entry = tower.floors[index]
    read = null
    visit(entry, { point: index === 0 ? liftPoint : [-7.531, -3.451, PI / 2] })
    notify(entry.name + '  ·  ' + (index + 1) + 'F ' + tower.names[index])
  }
  function lift(tower, index, stair = false) {
    const { names, e, stairs } = tower
    const destinations = []
    if (!stair && index > 0 && tower.floors[index].tag === 'floor') {
      const go = (point) => () => visit(tower.floors[index], { point })
      if (e.kind === 'library') {
        destinations.push(['书架与阅览席', go([0, -4.074, 0]), '本层'])
      } else if (e.kind === 'robot' && index === 1) {
        destinations.push(['数字教室', go([-5.953, -6.702, 0]), '本层'], ['教师办公室', go([5.963, -6.681, 0]), '本层'])
      } else {
        destinations.push(
          ['光谱分析室', go([-4.16, -7.407, 0]), '本层'],
          ['数据工作站', go([4.163, -6.649, 0]), '本层'],
        )
      }
    }
    function ride(dest) {
      if (index < 0 || stair || index === dest) return floor(tower, dest)
      const line = panel('垂直交通  /  LIFT', '前往 ' + (dest + 1) + 'F', names[dest], [
        ['直接到达', () => floor(tower, dest)],
      ])
      const bar = document.createElement('progress')
      bar.max = Math.abs(dest - index)
      line.append(bar)
      let current = index
      timer = setInterval(() => {
        if (!dialog.open) return clearInterval(timer)
        current += Math.sign(dest - current)
        bar.value = Math.abs(current - index)
        dialog.querySelector('h2').textContent = '电梯  ·  ' + (current + 1) + 'F'
        if (current === dest) {
          clearInterval(timer)
          dialog.close()
          floor(tower, dest)
        }
      }, 490)
    }
    function walk() {
      const n = Math.max(0, index)
      const top = n === names.length - 1
      visit({ ...stairs, base: stairs.base + n * rise }, { point: [top ? 1.189 : -1.189, -1.316, 0] })
      notify('左侧向上、右侧向下 · 在半层折返，回到出口进入楼层')
    }
    panel(
      index < 0 ? '楼宇导航  /  DIRECTORY' : stair ? '步行楼梯  /  STAIRS' : '电梯  /  LIFT',
      e.name,
      stair
        ? '沿扶手走到半层平台，转身从另一侧继续。楼层平台有出口。'
        : index < 0
          ? '选择起点，或由一楼开始爬楼。'
          : '当前楼层为 ' + (index + 1) + 'F。选择目的层或使用步行楼梯。',
      [
        ...destinations,
        ...names.map((label, i) => [
          i + 1 + 'F    ' + label,
          () => ride(i),
          i === index ? '本层' : index < 0 ? '前往' : '乘梯',
        ]),
        ...(stair ? [] : [['走楼梯', walk, '步行']]),
      ],
    )
  }
  function books(room) {
    panel('海洋文献  /  STACKS', '专题阅览', '选择一份短读材料，合上手册后在阅览室内阅读。停留时长计入今日学习。', [
      ...chartData.map(([title, text]) => [
        title,
        () => {
          panel('阅览  /  READING', title, text, [
            [
              '开始阅读',
              () => {
                read = room.e
                notify('正在阅读《' + title + '》 · 离开本层结束')
              },
            ],
          ])
        },
      ]),
      ...(read
        ? [
            [
              '结束阅读',
              () => {
                read = null
                notify('已结束阅读')
              },
            ],
          ]
        : []),
      ['电梯与楼梯', () => lift(towers.get(room.e), 2)],
    ])
  }
  function classroom(office) {
    if (office)
      return panel('教师办公室  /  202', '潮汐答疑', chartData[0][1], [
        [
          '去 201 练习',
          () => {
            visit(previous().e, { point: [-5.971, -6.481, 0] })
          },
        ],
      ])
    const solve = (answer) =>
      panel(
        '数字教室  /  201',
        answer ? '回答正确' : '再想一想',
        answer
          ? '一个周期约 12 小时 25 分钟，两周期约 24 小时 50 分钟。'
          : '同一分潮的两次高潮相隔一个周期，再过一个周期就是第三次高潮。',
        [
          [
            answer ? '完成练习' : '重新作答',
            () => {
              if (!answer) classroom(false)
            },
          ],
        ],
      )
    panel('数字教室  /  201', '潮汐周期', '只考虑 M₂ 分潮，从一次高潮到第三次高潮，大约经过多久？', [
      ['12 小时 25 分钟', () => solve(false)],
      ['24 小时 50 分钟', () => solve(true)],
      ['6 小时 12 分钟', () => solve(false)],
    ])
  }
  function optics(computer, e) {
    if (!records.has(e)) records.set(e, { step: 0, id: 0 })
    const run = records.get(e),
      transmission = sample[run.id % 4]
    const title = '海洋光学  /  透过率测量'
    if (computer) {
      if (run.step < 2)
        return panel(title, '尚无样品数据', '在中廊另一侧的分析仪完成参比标定和样品采集，再来换算透过率。', [
          ['去光谱分析室', () => visit(previous().e, { point: [-4.16, -7.531, 0] })],
        ])
      const answer = (n) =>
        panel(
          title,
          n === transmission ? '计算正确' : '重新核对',
          '透过率 = 样品读数 ÷ 空白读数 × 100%。吸收和散射都会使透射光减弱。',
          [
            n === transmission
              ? [
                  '保存本次结果',
                  () => {
                    run.step = 0
                    run.id++
                    notify('光学测量完成 · 透过率 ' + n + '%')
                  },
                ]
              : ['重新计算', () => optics(true, e)],
          ],
        )
      return panel(title, '反演工作站', '空白读数 2000，样品读数 ' + transmission * 20 + '。计算透过率。', [
        ...[transmission, 100 - transmission, 100].sort((a, b) => a - b).map((n) => [n + '%', () => answer(n)]),
      ])
    }
    const next = () => {
      run.step++
      optics(false, e)
    }
    const workstation = () => visit(previous().e, { point: [4.163, -6.649, 0] })
    const pages = [
      ['参比标定', '使用空白比色皿记录入射光。保持波长和光程不变。', ['记录空白读数', next]],
      ['采集样品', '空白读数 2000。转动样品盘，测量未知水样。', ['测量水样 ' + (run.id + 1), next]],
      [
        '数据已送达工作站',
        '水样透射光读数 ' + transmission * 20 + '。前往对面工作站换算透过率。',
        ['去反演工作站', workstation],
      ],
    ]
    const [heading, text, button] = pages[run.step]
    panel(title, heading, text, [button])
  }
  function market() {
    panel('海天大道  /  MARKET', '南门东侧商业街', '从南门出发沿海天大道往东，四家店铺在右侧。走进店内选购商品。', [
      ...shops.map(([name], i) => [
        name,
        () => setPosition({ ...shopEntry(i), z: 353.553, yaw: PI, indoor: true }),
        shops[i][3][0][0],
      ]),
    ])
  }
  function menu(i) {
    const [name, english, , list] = shops[i]
    panel(
      english,
      name,
      '结账使用校园卡。食品可以在这里享用，也可以带走。',
      list.map(([title, cost, food]) => [
        title,
        () => {
          const pack = student.purchase(i === 0 ? 'meal' : 'snack', title, cost, food)
          if (!pack) return
          panel(name, '已购买 · ' + title, '饱腹 +' + food + '，现在吃吗？', [
            [
              '在店里享用',
              () => {
                while (pack.left > 0 && student.eat(pack)) {}
                notify(title + ' · 已用餐')
              },
            ],
            ['打包带走', () => notify('已放入餐袋')],
          ])
        },
        '¥ ' + cost,
      ]),
    )
  }
  function quay() {
    function go(u, v, yaw, name) {
      const [x, z] = worldPoint(u, v)
      setPosition({ x, z, name, yaw: yaw - quayAngle, indoor: true })
    }
    panel(
      '惠民桥  /  WHARF',
      '港口与滨海公路',
      '码头停车场西边接滨海公路，可开车前往。西码头有吊机、工作艇和系泊设施。',
      [
        ['惠民桥停车场', () => go(-26, -32, -PI / 2, '惠民桥停车场'), '道路入口'],
        ['西码头栈桥', () => go(-141, -23, PI, '西码头'), '观景'],
        ['认识系泊设施', () => panel('港务手册', '系缆桩与护舷', chartData[2][1], [['返回', quay]])],
      ],
    )
  }
  function dorm() {
    const buildings = entries.filter((e) => e.residence)
    panel(
      '生活区  /  DORMS',
      '寝室生活区',
      '在寝室中央使用「独卫与阳台」或在手机打开楼宇导览。',
      buildings.map((e) => [
        e.name,
        () =>
          panel(
            '生活区',
            e.name,
            '选择房间进入。',
            dormRooms(e.kind).map((b) => [b.name, () => visit(e, { point: [b.x, b.z, b.yaw] }), b.capacity + ' 人间']),
          ),
      ]),
    )
  }
  function bath({ e, x, z }) {
    const b = e.bedroom
    const state = locker.get(b) || { drying: false }
    locker.set(b, state)
    const back = () => visit(e.origin, { point: [b.x, b.z, b.yaw] })
    const shower = () => {
      if (bathed > 0) return notify('刚刚洗漱过了')
      bathed = 120
      student.adjust(0, 2, -3)
      student.flush?.()
      notify('洗漱完毕 · 精神 +2，疲劳 -3')
    }
    const hang = () => {
      state.drying = !state.drying
      notify(state.drying ? '衣物已挂上阳台晾衣架' : '衣物已收进储物柜')
    }
    panel(e.origin.name, b.name + ' · ' + e.zoneName(x, z), '面向阳台时右侧是独卫，左侧是储物柜。卧室门在背后。', [
      ...(z > -2
        ? [[state.drying ? '收衣服' : '挂上衣服', hang]]
        : x < -0.59
          ? [['在独卫洗漱', shower]]
          : [['查看储物柜', () => notify(state.drying ? '衣物正在阳台晾晒' : '柜里有干净的衣服和浴巾')]]),
      ['返回寝室', back],
    ])
  }
  function update(dt, room) {
    bathed = Math.max(0, bathed - dt)
    if (read && read !== room?.e) read = null
    if (read && dt > 0 && !dialog.open) student.study(dt, true)
  }
  phone.register('explore', '楼宇导览', 'map', open)
  return { open, update, lift, floor, books, optics, classroom, menu, quay, bath, goSuite }
}
