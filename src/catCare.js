import * as T from 'three'
export function careBook(cats, student, storage) {
  const key = 'zs.catcare.1'
  const data = {}
  function clean(name) {
    return String(name || '')
      .replace(/[^\p{L}\p{N}·]/gu, '')
      .slice(0, 7)
  }
  let raw
  try {
    raw = JSON.parse(storage?.getItem(key))
  } catch {}
  for (const c of cats) {
    const record = raw?.[c.id]
    const nick = clean(record?.nick)
    if (nick) c.name = nick
    data[c.id] = {
      nick,
      day: Math.max(0, Math.floor(+record?.day || 0)),
      meals: Math.max(0, Math.floor(+record?.meals || 0)),
    }
  }
  function persist() {
    try {
      storage?.setItem(key, JSON.stringify(data))
    } catch {}
  }
  return {
    data,
    rename(cat, input) {
      const nick = clean(input)
      if (!nick) return false
      data[cat.id].nick = cat.name = nick
      persist()
      return true
    },
    feed(cat) {
      const d = data[cat.id]
      if (!student || d.day === student.s.day || !student.pay('校园猫粮 · ' + cat.name, 2)) return false
      d.day = student.s.day
      d.meals++
      persist()
      return true
    },
  }
}
function bowl() {
  const group = new T.Group()
  function part(geo, color, x, y, z) {
    const o = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.53 }))
    o.position.set(x, y, z)
    group.add(o)
  }
  part(new T.CylinderGeometry(0.074, 0.088, 0.04, 32), 0x168981, 0, 0.02, 0)
  part(new T.TorusGeometry(0.073, 0.007, 8, 32).rotateX(Math.PI / 2), 0xeef7e7, 0, 0.04, 0)
  for (let i = 0; i < 49; i++) {
    const r = 0.061 * Math.sqrt((i % 33) / 33),
      a = i * 2.4
    part(
      new T.IcosahedronGeometry(0.008, 0),
      i % 2 ? 0xb5693b : 0x80441e,
      Math.cos(a) * r,
      0.046 + Math.max(0, 0.025 - r * 0.4),
      Math.sin(a) * r,
    )
  }
  group.position.set(0.063, 0.012, -0.361)
  return group
}
export function petControls(view, care, save, title, refresh) {
  const controls = document.createElement('div')
  controls.className = 'careControls'
  controls.innerHTML =
    '<button type="button" data-pet="name">起昵称</button><button type="button" data-pet="feed">喂猫粮 ¥2</button><small></small>'
  view.append(controls)
  const editor = document.createElement('dialog')
  editor.className = 'careName'
  editor.innerHTML =
    '<form method="dialog"><label>给猫咪取一个昵称<input maxlength="7" required placeholder="最多七个字" autocomplete="off"></label><button value="back" formnovalidate>取消</button><button value="save">保存</button></form>'
  editor.onkeydown = (e) => e.stopPropagation()
  document.body.append(editor)
  const dish = bowl(),
    input = editor.querySelector('input'),
    note = controls.querySelector('small')
  let cat, t
  editor.onclose = () => {
    if (!cat || editor.returnValue !== 'save') return
    if (care.rename(cat, input.value)) {
      title.textContent = cat.name + ' · 原名 ' + cat.id
      note.textContent = '它记住了这个名字'
    } else note.textContent = '请使用文字或数字'
  }
  controls.onclick = (e) => {
    if (!cat) return
    if (e.target.dataset.pet === 'name') {
      input.value = cat.name
      editor.returnValue = ''
      editor.showModal()
      input.select()
    } else if (e.target.dataset.pet === 'feed') {
      if (!care.feed(cat)) {
        note.textContent = '今天已经吃过，或校园卡余额不足'
        return
      }
      save.pet(cat.id)
      refresh()
      note.textContent = '吃饱啦 · 已喂养 ' + care.data[cat.id].meals + ' 天'
      t = 5.6
      cat.root.add(dish)
    }
  }
  return {
    show(target) {
      cat = target
      t = 0
      note.textContent = care.data[cat.id].meals ? '已喂养 ' + care.data[cat.id].meals + ' 天' : ''
    },
    hide() {
      dish.removeFromParent()
      cat = null
      t = 0
    },
    update(dt) {
      if (t > 0) {
        t -= dt
        dish.scale.setScalar(Math.min(1, Math.max(0, (5.6 - t) * 4), Math.max(0, t * 4)))
        if (t <= 0) dish.removeFromParent()
      }
    },
  }
}
