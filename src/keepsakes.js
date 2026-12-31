import { pointAt, programs } from './rooms.js'
import { roomDiscoveries } from './interiorLayouts.js'
import { dormRooms, dormRoomAt } from './dorms.js'
import { LIBRARY_RISE } from './librarySteps.js'
import { pavilionX } from './libraryBase.js'
import { STONE } from './locations.js'

// The order is the page order. Saved progress always uses the stable id.
const notes = [
  [
    'gate',
    '入学纪念章',
    '沿着南门花坛走，寻找校名正中的石缝。',
    '石缝里夹着一枚新生纪念章，背面刻着第一次报到的日期。',
    '轻叩',
  ],
  [
    'stone',
    '求是拓片',
    '走到大学精神石刻字的一侧。',
    '一页薄纸上留下了石纹和墨色，边角有干花压过的痕迹。',
    '读一读',
  ],
  [
    'court',
    '凝思亭风铃',
    '从图书馆穿过中庭，看看亭子朝南的木柱。',
    '风铃下的小木牌画着八角飞檐。轻轻一晃，像是风穿过了天井。',
    '查看',
  ],
  [
    'market',
    '教超猫爪贴',
    '教超收银台靠门的那块小屏幕，边框好像翘起来了。',
    '贴纸背面写着「橘白那只今天已经吃过了」。',
    '查看',
  ],
  [
    'dorm',
    '潮间带扇贝',
    '龙泉南楼 101，找找室友留在架子上的海边标本。',
    '一枚有淡粉色放射纹的扇贝，壳缝里还藏着一粒沙。',
    '打开',
  ],
  [
    'dorm2',
    '海岛电台磁带',
    '龙泉北楼 104，试试那台老机器的调频旋钮。',
    '磁带盒的曲目栏只写了一行小字，台风过后的第一场虫鸣。',
    '调试',
  ],
  [
    'dorm3',
    '晚霞底片',
    '遵义南楼 103，谁把一卷胶片忘在了取景器旁？',
    '底片对着窗光，能认出启真塔的剪影和海面的落日。',
    '检查',
  ],
  [
    'dorm4',
    '远航瓶中船',
    '遵义北楼 102，看看小船的陈列架。',
    '玻璃瓶里的小帆船挂着手缝的蓝旗，船尾写着「泊舟」。',
    '查看',
  ],
  [
    'library',
    '群岛海图书签',
    '阅览室里，有人把一张地图摊在了桌上。',
    '书签上刻着群岛的轮廓。一条红色航线从书脊伸向远海。',
    '细读',
  ],
  [
    'teaching',
    '涌浪手摇仪',
    '讲台旁有一件能让水面起伏的教具。',
    '转动小小的手柄，几片蓝色薄片就能演示一次波峰的传递。',
    '启动',
  ],
  [
    'student',
    '迎新夜票根',
    '到社团活动室，试试舞台上的扩音设备。',
    '纸票上印着八点入场，背面有三位同学的签名。',
    '试用',
  ],
  [
    'canteen',
    '知味蒸笼扣',
    '跟着面点窗口的蒸汽找一找。',
    '竹编纹路的小挂扣里，躺着一枚热气腾腾的白瓷包子。',
    '揭开',
  ],
  [
    'office',
    '报到日号码牌',
    '服务大厅办事，第一件事是排队。',
    '排到的竟然是 001 号，盖章的日期正好是开学那天。',
    '按下',
  ],
  [
    'medical',
    '校医室刻度尺',
    '接待区域里，有一排从地面开始的刻度。',
    '尺背上留着两道铅笔印，和去年比又长高了一点。',
    '测量',
  ],
  [
    'hotel',
    '海际黄铜钥匙',
    '前台那件会发出叮声的小东西值得试试。',
    '钥匙的齿形像海浪，旧木牌上刻着「听潮」。',
    '按响',
  ],
  [
    'history',
    '科考航次邮票',
    '海洋学科展厅有一艘不会离港的船。',
    '邮票上的科考船划开白浪，右上角还有一枚圆形的出航邮戳。',
    '观察',
  ],
  [
    'engineering',
    '深海舷窗徽章',
    '在深海压力筒的圆窗边，找找螺栓之间的反光。',
    '徽章嵌着一圈铜铆钉，蓝玻璃里游过一条小鱼。',
    '擦拭',
  ],
  [
    'science',
    '海底岩芯切片',
    '地质室里，沿着整齐排列的沉积层找。',
    '从灰褐到浅黄，一条细细的贝屑层横贯切片。',
    '打开',
  ],
  [
    'robot',
    '潜航员镜头盖',
    '到智海楼本楼，和水下机器人的眼睛对视。',
    '小小的防水镜头盖连着一根橙色安全绳。',
    '对焦',
  ],
  [
    'harbor',
    '港湾浮标灯',
    '港口沙盘上的一点红光正在引导船只。',
    '微型浮标的底座刻着泊位号，灯罩里还藏着一只海鸥。',
    '点亮',
  ],
]

const outside = {
  gate: { place: '南门广场', target: '校名石', x: -3, y: 1.42, z: 289.11, stand: [-3, 293.23] },
  stone: {
    place: STONE.name,
    target: '石刻题字',
    x: STONE.x - 0.82,
    y: 1.37,
    z: STONE.z,
    stand: [STONE.x - 2, STONE.z],
  },
  court: {
    place: '凝思亭',
    target: '南侧木柱',
    x: pavilionX,
    y: LIBRARY_RISE + 1.66,
    z: -1.4,
    stand: [pavilionX, -0.3],
  },
}
const roomNumber = { dorm: '101', dorm2: '104', dorm3: '103', dorm4: '102' }
const checkout = { x: -3.653, y: 1.52, z: -2.76, target: '收银屏', stand: [-3.653, -1.48] }

export function keepsakes(entries) {
  return notes.map(([id, name, clue, story, verb], index) => {
    const note = { id, name, clue, story, verb, index }
    if (outside[id]) return { ...note, ...outside[id] }
    const entry = entries.find((e) => e.kind === id && (id !== 'robot' || e.name === '智海楼'))
    const bedroom = dormRooms(id).find((r) => r.number === roomNumber[id])
    const anchor = bedroom?.object ?? (id === 'market' ? checkout : roomDiscoveries[id])
    const [x, z] = pointAt(entry, anchor.x, anchor.z)
    const area = bedroom?.name ?? (id === 'market' ? '收银区' : programs[id][Number(anchor.side > 0)])
    return {
      ...note,
      entry,
      bedroom,
      area,
      place: id === 'medical' ? '校医院' : entry.name,
      target: anchor.target ?? anchor.name,
      x,
      y: entry.base + anchor.y,
      z,
      stand: pointAt(entry, ...anchor.stand),
      side: anchor.side,
    }
  })
}

export function approachable(item, pos, room) {
  if (item.entry !== room?.e || Math.abs(pos.y - item.y) > 2.3) return false
  if (item.bedroom && dormRoomAt(room.e.kind, room.x, room.z) !== item.bedroom) return false
  if (item.side && (room.x * item.side < 2.32 || room.z > -4.75)) return false
  // Require the accessible side of the furniture, even across thin partitions.
  const distance = Math.hypot(pos.x - item.stand[0], pos.z - item.stand[1])
  if (distance > (item.bedroom ? 0.86 : 1.45)) return false
  return item.id === 'gate' || Math.hypot(pos.x - item.x, pos.z - item.z) < 2.12
}

export const lifeKey = 'zju-zhoushan-life-v1'
export function createLifeSave(items, cats, read, write, warn) {
  let raw
  try {
    raw = JSON.parse(read())
  } catch {
    /* A blocked store still allows play. */
  }
  const badges = new Set(
    items.filter((i) => Array.isArray(raw?.items) && raw.items.includes(i.id)).map((i) => i.id),
  )
  const bonds = Object.fromEntries(
    cats.map((c) => {
      const n = raw?.bonds?.[c.id]
      return [c.id, Number.isInteger(n) ? Math.max(0, Math.min(n, 5)) : 0]
    }),
  )
  function resolve(address) {
    if (typeof address?.kind !== 'string' || !Object.hasOwn(roomNumber, address.kind)) return null
    const { kind, number, bed } = address
    const r = dormRooms(kind).find((r) => r.number === number)
    return r?.beds.some((b) => b.number === bed) ? { kind, number, bed } : null
  }
  let home = resolve(raw?.home)
  function persist() {
    try {
      write(JSON.stringify({ home, items: [...badges], bonds }))
    } catch {
      warn('浏览器未允许存档，进度仅在本次漫游有效')
    }
  }
  return {
    badges,
    bonds,
    get home() {
      return home
    },
    move(address) {
      const destination = resolve(address)
      if (address && !destination) return false
      home = destination
      persist()
      return true
    },
    collect(item) {
      if (!items.includes(item) || badges.has(item.id)) return false
      badges.add(item.id)
      persist()
      return true
    },
    pet(id) {
      if (!Object.hasOwn(bonds, id) || bonds[id] >= 5) return
      bonds[id]++
      persist()
    },
  }
}
