import { serviceAddress, serviceKey, endpoint } from './campusLink.js'
import { capture, install, transfer, freshKey, validSnapshot } from './cloudVault.js'
import './cloudSave.css'
const idKey = 'campus.backup.profile'
const pending = 'campus.backup.restore'
export function applyRestore() {
  let saved
  try {
    saved = sessionStorage.getItem(pending)
  } catch {
    return
  }
  if (!saved) return
  try {
    sessionStorage.removeItem(pending)
    const { snapshot, profile } = JSON.parse(saved)
    install(localStorage, snapshot)
    if (profile) localStorage.setItem(idKey, JSON.stringify(profile))
    else localStorage.removeItem(idKey)
  } catch {
    alert('存档恢复未完成。请检查浏览器是否允许本地存储。')
  }
}
function description(snap) {
  try {
    const s = JSON.parse(snap.items['zhoushan.student.1'])
    return (
      '第 ' +
      s.day +
      ' 天　·　' +
      (s.program?.years?.length || 0) +
      ' 个学年结业　·　余额 ¥' +
      (s.cash / 100).toFixed(2)
    )
  } catch {
    return '没有可读的学籍'
  }
}
export function createCloudSave({ student, phone, notify, net }) {
  const el = document.createElement('dialog')
  el.id = 'cloudSave'
  el.setAttribute('aria-label', '云存档与联机')
  el.innerHTML = `<div class="cvHead"><div><small>舟山　/　个人存档</small><h2>云存档与联机</h2></div><button data-cloud="close">关闭</button></div>
 <section><b>本机进度</b><p id="cvLocal"></p>
 <button data-cloud="export">导出进度</button><button data-cloud="import">导入文件</button><input type="file" accept=".json" hidden></section>
 <section><label>常驻服务地址<input id="cvUrl" type="url" inputmode="url" autocomplete="off" placeholder="https://…"></label>
 <button data-cloud="connect">检查并连接</button><button data-cloud="off">改为直连</button>
 <p id="cvMode"></p></section>
 <section id="cvBackup"><label>个人恢复码<input id="cvKey" type="password" autocomplete="off" spellcheck="false" maxlength="43" placeholder="新建存档或粘贴已有的恢复码"></label>
 <button data-cloud="new">生成新码</button><button data-cloud="see">显示</button><button data-cloud="copy">复制</button>
 <p>请将恢复码保存在私人设备。凭码可读取或更改存档，遗失后无法找回。只使用可信服务。手机相册和联机私信留在本机。</p>
 <button data-cloud="save">备份到云端</button><button data-cloud="preview">预览云存档</button>
 <div id="cvPreview" hidden><p></p><button data-cloud="restore">恢复并重载</button><button data-cloud="overwrite">用本机进度覆盖云端</button></div></section>
 <p id="cvStatus" role="status"></p>`
  document.body.append(el)
  const q = (id) => el.querySelector(id)
  const url = q('#cvUrl'),
    key = q('#cvKey'),
    label = q('#cvStatus'),
    preview = q('#cvPreview')
  let latest = null,
    busy = false,
    known
  const status = (text) => (label.textContent = text)
  function local() {
    student.sync()
    student.save()
    const snap = capture(localStorage)
    if (!validSnapshot(snap)) throw Error('请允许保存本机存档。')
    return snap
  }
  function reset() {
    latest = null
    preview.hidden = true
    status('')
  }
  function display() {
    reset()
    key.type = 'password'
    q('[data-cloud=see]').textContent = '显示'
    url.value = endpoint()
    q('#cvMode').textContent = url.value
      ? '常驻模式 · 下次组队使用此地址，云存档仅在手动操作时传输。'
      : '当前为直连模式。无需服务即可导出进度。'
    q('#cvBackup').hidden = !url.value
    known = JSON.parse(localStorage.getItem(idKey) || 'null')
    if (known?.url !== url.value) known = null
    key.value = known?.secret || ''
    q('#cvLocal').textContent = description(local())
    if (known) status('已同步版本 ' + known.revision + ' · ' + new Date(known.updated).toLocaleString())
  }
  function open() {
    if (document.querySelector('dialog[open]')) return
    try {
      display()
      el.showModal()
    } catch {
      notify('云存档需要本机存储权限。')
    }
  }
  function replace(snapshot, profile) {
    if (!validSnapshot(snapshot)) throw Error('无法识别该进度。')
    if (!confirm(description(snapshot) + '。恢复将替换本机进度并刷新页面，建议先导出，关闭其他游戏标签页。继续吗？'))
      return
    sessionStorage.setItem(pending, JSON.stringify({ snapshot, profile }))
    location.reload()
  }
  function inspect() {
    if (net.connected || net.pending) throw Error('请离开当前房间后再切换服务。')
  }
  async function action(op) {
    if (op === 'close') return el.close()
    if (op === 'export') {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([JSON.stringify(local())], { type: 'application/json' }))
      a.download = '舟山进度-' + new Date().toISOString().slice(0, 10) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      return status('已导出本机进度，请妥善保管文件。')
    }
    if (op === 'import') return q('[type=file]').click()
    if (op === 'off') {
      inspect()
      localStorage.setItem(serviceKey, '')
      return display()
    }
    if (op === 'connect') {
      inspect()
      const addr = serviceAddress(url.value.trim())
      if (!addr) throw Error('请填写 HTTPS 服务根地址。本机可以使用 http://127.0.0.1:5610。')
      const r = await fetch(addr + '/health', {
        redirect: 'error',
        credentials: 'omit',
        signal: AbortSignal.timeout(10000),
      })
      if (!r.ok || (await r.json()).api !== 1) throw Error('没有找到校园服务。')
      localStorage.setItem(serviceKey, addr)
      display()
      return status('已连接校园服务。按 O 即可组队。')
    }
    if (op === 'new') {
      reset()
      key.value = freshKey()
      return status('请先复制并妥善保管，再备份。')
    }
    if (op === 'see') {
      key.type = key.type === 'text' ? 'password' : 'text'
      q('[data-cloud=see]').textContent = key.type === 'text' ? '隐藏' : '显示'
      return
    }
    if (op === 'copy') {
      if (!key.value) throw Error('请先生成恢复码。')
      try {
        await navigator.clipboard.writeText(key.value)
        return status('恢复码已复制，请私下保管。')
      } catch {
        key.type = 'text'
        key.select()
        return status('请手动复制恢复码。')
      }
    }
    const addr = endpoint(),
      secret = key.value.trim()
    if (!addr || addr !== url.value.trim()) throw Error('请先检查并连接此地址。')
    if (op === 'restore' && latest) return replace(latest.snapshot, latest.profile)
    const pull = op === 'preview'
    if (op === 'overwrite' && (!latest || !confirm('确认用当前设备的进度覆盖预览的云存档？'))) return
    const revision = op === 'overwrite' ? latest.profile.revision : known?.secret === secret ? known.revision : 0
    status('正在同步…')
    const result = await transfer(addr, secret, pull ? null : { snapshot: local(), revision })
    const profile = { url: addr, secret, revision: result.revision, updated: result.updated }
    if (pull) {
      latest = { snapshot: result.snapshot, profile }
      preview.hidden = false
      q('#cvPreview p').textContent = description(result.snapshot) + '　·　' + new Date(result.updated).toLocaleString()
      status('正在预览云端版本 ' + result.revision + '，本机进度未改动。')
    } else {
      localStorage.setItem(idKey, JSON.stringify(profile))
      display()
      status('已加密备份 · 版本 ' + result.revision + '，请保管恢复码。')
    }
  }
  q('[type=file]').onchange = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file || file.size > 1000000) return status('请选择小于 1 MB 的进度文件。')
    try {
      replace(JSON.parse(await file.text()), null)
    } catch {
      status('无法读取此文件。')
    }
  }
  url.oninput = key.oninput = reset
  el.onclick = async (e) => {
    const op = e.target.dataset.cloud
    if (!op || busy) return
    busy = url.disabled = key.disabled = true
    try {
      await action(op)
    } catch (err) {
      status(err.name === 'TypeError' || err.name === 'TimeoutError' ? '连接失败，请检查服务或网络。' : err.message)
    } finally {
      busy = url.disabled = key.disabled = false
    }
  }
  el.oncancel = (e) => {
    if (busy) e.preventDefault()
  }
  el.onkeydown = (e) => e.stopPropagation()
  phone.register('cloudSave', '云存档', 'cloud', open)
  return { open }
}
