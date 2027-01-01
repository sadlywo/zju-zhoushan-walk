// Metres from the automatic doors. These anchors also drive the menu camera,
// queue markers and proximity prompts. The prices and student names are fictional.
export const windows = [
  {
    name: '海鲜小炒',
    tag: '现点现炒',
    x: -7.42,
    z: -4.86,
    yaw: Math.PI / 2,
    width: 4.1,
    color: '#156864',
    dishes: [
      ['hairtail', '红烧带鱼', 12, '舟山带鱼段，收浓酱汁', 'fish'],
      ['clam', '葱油沙蛤', 10, '蒜末、葱花，热油激香', 'clam'],
      ['prawn', '盐水海虾', 15, '姜片去腥，蘸醋吃', 'prawn'],
      ['sole', '清蒸龙鱼', 16, '豉油、姜丝，清淡鲜嫩', 'sole'],
    ],
  },
  {
    name: '风味窗口',
    tag: '干锅烤鱼',
    x: -9.12,
    z: -19.5,
    yaw: 0,
    width: 5.75,
    color: '#a24932',
    dishes: [
      ['grill', '香辣烤鱼', 14, '焦香鱼皮，青红椒', 'fish'],
      ['hotpot', '麻辣香锅', 11, '莲藕、豆干、时蔬', 'hotpot'],
      ['pork', '农家回锅肉', 9, '蒜苗、豆瓣酱', 'pork'],
    ],
  },
  {
    name: '大众窗口',
    tag: '家常时蔬',
    x: -3.04,
    z: -19.5,
    yaw: 0,
    width: 5.75,
    color: '#49745a',
    dishes: [
      ['rice', '香米饭', 1, '一碗热米饭', 'rice'],
      ['tomato', '番茄炒蛋', 4, '鸡蛋滑嫩，酸甜开胃', 'tomato'],
      ['greens', '蒜蓉青菜', 3, '大火快炒，爽脆清甜', 'greens'],
      ['rib', '糖醋小排', 7, '撒上焙香的芝麻', 'pork'],
    ],
  },
  {
    name: '西北风味',
    tag: '手工面食',
    x: 3.04,
    z: -19.5,
    yaw: 0,
    width: 5.75,
    color: '#885129',
    dishes: [
      ['noodles', '牛肉拉面', 9, '手拉细面，牛肉清汤', 'noodles'],
      ['buns', '鲜肉小笼', 6, '竹笼现蒸，一份四只', 'buns'],
      ['dumpling', '素三鲜水饺', 8, '木耳、鸡蛋、韭菜', 'dumpling'],
    ],
  },
  {
    name: '西点饮料',
    tag: '甜品小食',
    x: 9.12,
    z: -19.5,
    yaw: 0,
    width: 5.75,
    color: '#9a5850',
    dishes: [
      ['toast', '厚切吐司', 5, '黄油烘烤，外脆里软', 'toast'],
      ['cake', '莓果蛋糕', 7, '酸甜草莓，夹层奶油', 'cake'],
      ['tea', '柠檬冰茶', 4, '现切柠檬，茉莉绿茶', 'tea'],
    ],
  },
]
export const recipes = windows.flatMap(({ dishes }, index) =>
  dishes.map(([id, name, price, detail, shape]) => ({ id, name, price, detail, shape, index })),
)

export const tables = [
  [-2.9, -7.77, '小满', 'prawn', 2, 4],
  [2.9, -7.77, '阿远', 'noodles', 0, 0],
  [-9.83, -10.1, '阿澜', 'clam', 1, 3],
  [9.8, -8.1, '阿宇', 'fish', 1, 1],
  [-2.9, -11.75, '周周', 'tomato', 0, 2],
  [-9.83, -14.48, '小越', 'hotpot', 1, 0],
  [9.8, -13.02, '明月', 'buns', 2, 3],
  [2.9, -16.03, '舟舟', 'cake', 2, 2],
  [-2.9, -16.03],
  [9.8, -16.7],
]
export const steamer = { x: 4.88, z: -12.925 }
export const orderingPoint = { x: -5.6, z: -4.86 }
export const seatX = -0.445
export const seatZ = 0.72
export const seatPlacement = (index, guest = false) => {
  const [x, z] = tables[index]
  return { x: x + seatX, z: z + (guest ? -seatZ : seatZ), yaw: guest ? 0 : Math.PI }
}
export function diningSpot(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || z > -0.24) return
  // Let the existing E prompt for the collectible win at all angles.
  if (Math.hypot(x - steamer.x, z - steamer.z) < 1.88) return
  if (z > -5.94 && x > -6.92 && x < 2.5)
    return { id: 'canteen', name: x < -1.75 ? '海鲜小炒 · 点菜' : '知味馆 · 点餐', stall: 0 }
  for (const [index, stall] of windows.entries()) {
    const c = Math.cos(stall.yaw),
      s = Math.sin(stall.yaw)
    const right = (x - stall.x) * c - (z - stall.z) * s
    const front = (x - stall.x) * s + (z - stall.z) * c
    if (Math.abs(right) <= stall.width / 2 + 0.1 && front > 0 && front < 2.45)
      return { id: 'canteen', name: stall.name + ' · 点菜', stall: index }
  }
  let distance = 2.28,
    nearest
  for (const [i, [u, v, name]] of tables.entries()) {
    const d = Math.hypot(x - u, z - v)
    if (name && d < distance) {
      distance = d
      nearest = { id: 'canteen', name: '和' + name + '拼桌', table: i, stall: 0 }
    }
  }
  if (nearest) return nearest
  if (Math.hypot(x - 3.58, z + 3.7) < 2.3) return { id: 'canteen', name: '自助点餐', stall: 0 }
}
export function chooseDish(cart, id) {
  const item = recipes.find((recipe) => recipe.id === id)
  if (!item) return cart
  if (cart.includes(item)) return cart.filter((dish) => dish !== item)
  return cart.length < 3 ? [...cart, item] : cart
}
