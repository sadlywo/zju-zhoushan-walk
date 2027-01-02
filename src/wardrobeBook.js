export const wardrobeKey = 'zhoushan.wardrobe.1'
export const shelves = { top: '上衣', shoes: '鞋履', bag: '背包', hair: '发型' }
// Appearance IDs and prices are distinct from any player-provided network data.
export const stock = {
  top: [
    ['standard', '原有造型', 0, '#90a7b5', '#dae3e6'],
    ['sailor', '湖畔水手衫', 12, '#eee7d2', '#1a665b'],
    ['sunset', '晚霞棒球服', 19, '#943f48', '#f1dbc2'],
    ['fog', '雾蓝开衫', 15, '#749ab5', '#f4fbfe'],
    ['regatta', '帆船队外套', 24, '#134b60', '#efa147'],
    ['almond', '杏仁针织衫', 16, '#d4ae7a', '#694938'],
    ['reef', '珊瑚运动衫', 14, '#ec836a', '#ffefdf'],
  ],
  shoes: [
    ['standard', '校园白鞋', 0, '#f4f3eb', '#34506e'],
    ['jade', '薄荷慢跑鞋', 6, '#7bcdc1', '#f1ffd6'],
    ['carbon', '黑曜训练鞋', 9, '#26334a', '#fc9245'],
    ['cider', '赤陶帆布鞋', 7, '#b54c3a', '#fbebcc'],
    ['ice', '雪峰低帮鞋', 8, '#c9d7f3', '#354695'],
  ],
  bag: [
    ['standard', '原有双肩包', 0, '#627785', '#e7ecdf'],
    ['cliff', '岩橙登山包', 12, '#c56734', '#243544'],
    ['spruce', '云杉帆布包', 10, '#416d57', '#d4b68b'],
    ['night', '夜航反光包', 16, '#1c2838', '#50d6dd'],
    ['cream', '燕麦小书包', 11, '#e0cdb2', '#945b64'],
  ],
  hair: [
    ['standard', '原有发型', 0, '#523e33', '#b9a596'],
    ['trim', '清爽短发', 0, '#33251e', '#70574c'],
    ['sweep', '侧分碎发', 0, '#312925', '#68554d'],
    ['bob', '齐颌短发', 0, '#422d2b', '#846864'],
    ['tail', '高马尾', 0, '#231e23', '#766471'],
    ['long', '披肩长发', 0, '#291d20', '#634e55'],
  ],
}
export function wearFrom(raw) {
  const result = {}
  for (const key of Object.keys(stock)) {
    const id = raw?.[key]
    if (typeof id === 'string' && id !== 'standard' && stock[key].some((row) => row[0] === id)) result[key] = id
  }
  return result
}
export function wardrobeBook(student, store) {
  let owned = new Set(),
    wear = {},
    canSave = true
  function sync() {
    try {
      store ??= globalThis.localStorage
      const raw = JSON.parse(store.getItem(wardrobeKey))
      const have = Array.isArray(raw?.owned) ? raw.owned : []
      owned = new Set(
        Object.values(stock)
          .flat()
          .filter(([id, , price]) => price > 0 && have.includes(id))
          .map((row) => row[0]),
      )
      wear = wearFrom(raw?.wear)
      for (const key of Object.keys(wear)) if (!has(key, wear[key])) delete wear[key]
    } catch {
      canSave = false
    }
  }
  function has(key, id) {
    return Object.hasOwn(stock, key) && !!stock[key].find(([k, , price]) => id === k && (price === 0 || owned.has(k)))
  }
  function save() {
    try {
      store.setItem(wardrobeKey, JSON.stringify({ owned: [...owned], wear }))
    } catch {
      canSave = false
    }
  }
  function equip(key, id) {
    if (!Object.hasOwn(stock, key)) return false
    const row = stock[key].find((v) => v[0] === id)
    if (!row) return false
    if (canSave) sync()
    if (!has(key, id)) {
      if (!student.pay('衣橱 · ' + row[1], row[2])) return false
      owned.add(id)
    }
    wear = wearFrom({ ...wear, [key]: id })
    save()
    return true
  }
  sync()
  return {
    get wear() {
      return { ...wear }
    },
    get canSave() {
      return canSave
    },
    has,
    equip,
    sync,
  }
}
